/**
 * Post Discovery Service
 *
 * Task executor for discovering LinkedIn posts from various sources
 * Handles keyword search, influencer profiles, and company pages
 */

import { supabase } from '../../../config/supabase.js';
import { CONFIG } from '../config.js';
import { linkedInIntentClient } from '../client.js';
import { selectWatcherAccount, releaseWatcherAccount } from './watcherAccountPool.js';
import { batchUpsertTrackedPosts, filterNewPosts } from '../utils/deduplication.js';
import { normalizePost, isPostTooOld, calculateNextCheckTime } from '../utils/unipileHelper.js';
import { incrementUsageCounter, sleep } from '../utils/rateLimiter.js';
import { intentQueue } from '../index.js';

/**
 * Execute post discovery task
 * @param {object} taskPayload - Task data from Bull queue
 * @returns {Promise<object>} - Execution result
 */
export async function executePostDiscovery(taskPayload) {
    const { campaign_id, source_id, source_type, source_value } = taskPayload;

    console.log(
        `[PostDiscovery] Starting discovery for campaign ${campaign_id}, ` +
        `source ${source_type}: ${source_value}`
    );

    let watcherAccount = null;

    try {
        // Select watcher account at runtime
        watcherAccount = await selectWatcherAccount('search');

        // Get campaign settings including new limit fields
        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('max_post_age_days, max_posts_per_source_per_run')
            .eq('id', campaign_id)
            .single();

        // Bail out if campaign was deleted - avoid wasting API calls
        if (!campaign) {
            console.warn(`[PostDiscovery] Campaign ${campaign_id} not found (deleted?), skipping discovery`);
            if (watcherAccount) {
                await releaseWatcherAccount(watcherAccount.id, true);
            }
            return {
                success: false,
                skipped: true,
                reason: 'campaign_deleted',
                postsDiscovered: 0,
                postsInserted: 0
            };
        }

        const maxPostAgeDays = campaign?.max_post_age_days || CONFIG.DEFAULT_MAX_POST_AGE_DAYS;
        const maxPostsPerSource = campaign?.max_posts_per_source_per_run || CONFIG.DEFAULT_MAX_POSTS_PER_SOURCE_PER_RUN || 50;

        // Discover posts based on source type
        let rawPosts = [];

        switch (source_type) {
            case CONFIG.SOURCE_TYPES.KEYWORD:
                rawPosts = await discoverPostsByKeyword(watcherAccount, source_value, maxPostsPerSource);
                break;

            case CONFIG.SOURCE_TYPES.INFLUENCER_PROFILE:
                rawPosts = await discoverPostsByInfluencer(watcherAccount, source_value, maxPostsPerSource);
                break;

            case CONFIG.SOURCE_TYPES.COMPANY_PAGE:
                rawPosts = await discoverPostsByCompany(watcherAccount, source_value, maxPostsPerSource);
                break;

            default:
                throw new Error(`Unknown source type: ${source_type}`);
        }

        console.log(`[PostDiscovery] Discovered ${rawPosts.length} raw posts (limit: ${maxPostsPerSource} per source)`);

        // Debug: Log first raw post structure to understand post ID format
        if (rawPosts.length > 0) {
            console.log('[PostDiscovery] Sample raw post FULL structure:', JSON.stringify(rawPosts[0], null, 2));
        }

        // Filter out old posts and already tracked posts
        const recentPosts = rawPosts.filter(post => {
            const postedAt = post.created_at || post.posted_at;
            return !isPostTooOld(postedAt, maxPostAgeDays);
        });

        console.log(`[PostDiscovery] ${recentPosts.length} posts within age limit (${maxPostAgeDays} days)`);

        // Normalize posts
        const normalizedPosts = recentPosts.map(post => normalizePost(post, campaign_id, source_id));

        // Filter out already tracked posts
        const newPosts = await filterNewPosts(campaign_id, normalizedPosts);

        console.log(`[PostDiscovery] ${newPosts.length} new posts to track`);

        // Batch insert new posts
        let insertedCount = 0;
        if (newPosts.length > 0) {
            insertedCount = await batchUpsertTrackedPosts(newPosts);
        }

        // Update source last_fetched_at
        if (insertedCount > 0) {
            // Increment posts_discovered counter using RPC
            const { error: sourceError } = await supabase.rpc('increment_posts_discovered', {
                source_id: source_id,
                increment_by: insertedCount
            });

            if (sourceError) {
                console.error('[PostDiscovery] Error incrementing source posts_discovered:', sourceError);
            }
        }

        // Update source timestamp
        await supabase
            .from('linkedin_intent_campaign_sources')
            .update({
                last_fetched_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            })
            .eq('id', source_id);

        // Update campaign stats
        if (insertedCount > 0) {
            // Increment total_posts_tracked counter using RPC
            const { error: campaignError } = await supabase.rpc('increment_posts_tracked', {
                campaign_id: campaign_id,
                increment_by: insertedCount
            });

            if (campaignError) {
                console.error('[PostDiscovery] Error incrementing campaign total_posts_tracked:', campaignError);
            }
        }

        // Update campaign timestamp
        await supabase
            .from('linkedin_intent_campaigns')
            .update({
                last_run_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            })
            .eq('id', campaign_id);

        // Increment usage counter for watcher account
        await incrementUsageCounter(watcherAccount.id, 'search', 1);

        // Release account (success)
        await releaseWatcherAccount(watcherAccount.id, true);

        console.log(
            `[PostDiscovery] ✓ Discovery complete: ${insertedCount} new posts tracked ` +
            `(${rawPosts.length} discovered, ${recentPosts.length} recent, ${newPosts.length} new)`
        );

        // Enqueue engagement collection jobs for all recent posts (both new and existing)
        // This will collect reactions and comments from these posts to generate leads
        if (recentPosts.length > 0) {
            let enqueuedCount = 0;

            for (const post of recentPosts) {
                try {
                    // Extract post ID using same logic as normalizePost()
                    // Prefer social_id (LinkedIn URN format) which is required by comments/reactions APIs
                    const postId = post.social_id || post.id || post.post_id;

                    if (!postId) {
                        console.error(`[PostDiscovery] Post ID is missing from raw post:`, post);
                        continue;
                    }

                    console.log(`[PostDiscovery] Looking up tracked post for LinkedIn post ID: ${postId}`);

                    // Get the tracked_post_id from database
                    const { data: trackedPost, error: lookupError } = await supabase
                        .from('linkedin_intent_tracked_posts')
                        .select('id')
                        .eq('campaign_id', campaign_id)
                        .eq('linkedin_post_id', postId)
                        .single();

                    if (lookupError) {
                        console.error(`[PostDiscovery] Database lookup error for ${postId}:`, lookupError);
                        continue;
                    }

                    if (!trackedPost) {
                        console.error(`[PostDiscovery] Tracked post not found in database for ${postId} (campaign: ${campaign_id})`);
                        continue;
                    }

                    const taskPayload = {
                        task_type: 'engagement_collection',
                        campaign_id: campaign_id,
                        tracked_post_id: trackedPost.id,
                        post_id: postId
                    };

                    await intentQueue.add('engagement_collection', taskPayload, {
                        jobId: `engagement_${campaign_id}_${trackedPost.id}_${Date.now()}`,
                        removeOnComplete: true
                    });

                    enqueuedCount++;
                } catch (error) {
                    const postId = post.id || post.post_id || 'unknown';
                    console.error(`[PostDiscovery] Failed to enqueue engagement collection for post ${postId}:`, error.message);
                }
            }

            console.log(`[PostDiscovery] Enqueued ${enqueuedCount} engagement collection jobs for discovered posts`);
        }

        return {
            success: true,
            postsDiscovered: rawPosts.length,
            postsRecent: recentPosts.length,
            postsNew: newPosts.length,
            postsInserted: insertedCount
        };

    } catch (error) {
        console.error('[PostDiscovery] Error:', error);

        // Release account (error)
        if (watcherAccount) {
            await releaseWatcherAccount(watcherAccount.id, false, error);
        }

        throw error;
    }
}

/**
 * Discover posts by keyword search
 * @private
 */
async function discoverPostsByKeyword(watcherAccount, keyword, maxItems = 50) {
    console.log(`[PostDiscovery] Searching for keyword: "${keyword}" (limit: ${maxItems})`);

    const posts = await linkedInIntentClient.fetchAllWithPagination(
        async (cursor) => {
            await sleep(CONFIG.API_RATE_LIMIT_DELAY_MS); // Rate limit
            return await linkedInIntentClient.searchPostsByKeyword(
                watcherAccount.unipile_account_id,
                keyword,
                { cursor, limit: CONFIG.DEFAULT_PAGE_SIZE }
            );
        },
        5, // Max 5 pages per search
        maxItems // NEW: maxItems from campaign config
    );

    return posts;
}

/**
 * Discover posts by influencer profile
 * @private
 */
async function discoverPostsByInfluencer(watcherAccount, profileUrl, maxItems = 50) {
    console.log(`[PostDiscovery] Fetching posts from influencer: ${profileUrl} (limit: ${maxItems})`);

    const posts = await linkedInIntentClient.fetchAllWithPagination(
        async (cursor) => {
            await sleep(CONFIG.API_RATE_LIMIT_DELAY_MS);
            return await linkedInIntentClient.getInfluencerPosts(
                watcherAccount.unipile_account_id,
                profileUrl,
                { cursor, limit: CONFIG.DEFAULT_PAGE_SIZE }
            );
        },
        5, // Max 5 pages
        maxItems // NEW: maxItems from campaign config
    );

    return posts;
}

/**
 * Discover posts by company page
 * @private
 */
async function discoverPostsByCompany(watcherAccount, companySlug, maxItems = 50) {
    console.log(`[PostDiscovery] Fetching posts from company: ${companySlug} (limit: ${maxItems})`);

    const posts = await linkedInIntentClient.fetchAllWithPagination(
        async (cursor) => {
            await sleep(CONFIG.API_RATE_LIMIT_DELAY_MS);
            return await linkedInIntentClient.getCompanyPosts(
                watcherAccount.unipile_account_id,
                companySlug,
                { cursor, limit: CONFIG.DEFAULT_PAGE_SIZE }
            );
        },
        5, // Max 5 pages
        maxItems // NEW: maxItems from campaign config
    );

    return posts;
}

/**
 * Get discovery statistics for a campaign
 * @param {string} campaignId - Campaign ID
 * @returns {Promise<object>} - Discovery stats
 */
export async function getDiscoveryStats(campaignId) {
    const { data: sources } = await supabase
        .from('linkedin_intent_campaign_sources')
        .select('*')
        .eq('campaign_id', campaignId);

    const { data: posts } = await supabase
        .from('linkedin_intent_tracked_posts')
        .select('id, is_active, created_at')
        .eq('campaign_id', campaignId);

    return {
        totalSources: sources?.length || 0,
        activeSources: sources?.filter(s => s.is_active).length || 0,
        totalPostsDiscovered: sources?.reduce((sum, s) => sum + (s.posts_discovered || 0), 0) || 0,
        totalPostsTracked: posts?.length || 0,
        activePostsTracked: posts?.filter(p => p.is_active).length || 0,
        lastDiscovery: sources?.reduce((latest, s) => {
            const fetched = new Date(s.last_fetched_at || 0);
            return fetched > latest ? fetched : latest;
        }, new Date(0))
    };
}

export default {
    executePostDiscovery,
    getDiscoveryStats
};
