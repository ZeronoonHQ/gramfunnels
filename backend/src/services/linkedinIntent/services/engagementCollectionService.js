/**
 * Engagement Collection Service
 *
 * Task executor for collecting comments and reactions from tracked posts
 * Normalizes engagement data into events
 */

import { supabase } from '../../../config/supabase.js';
import { CONFIG } from '../config.js';
import { linkedInIntentClient } from '../client.js';
import { selectWatcherAccount, releaseWatcherAccount } from './watcherAccountPool.js';
import { batchUpsertEvents, filterNewEvents } from '../utils/deduplication.js';
import { normalizeComment, normalizeReaction, calculateNextCheckTime } from '../utils/unipileHelper.js';
import { incrementUsageCounter, sleep } from '../utils/rateLimiter.js';

/**
 * Execute engagement collection task
 * @param {object} taskPayload - Task data from Bull queue
 * @returns {Promise<object>} - Execution result
 */
export async function executeEngagementCollection(taskPayload) {
    const { campaign_id, tracked_post_id, post_id } = taskPayload;

    console.log(
        `[EngagementCollection] Starting collection for campaign ${campaign_id}, ` +
        `post ${post_id}`
    );

    let watcherAccount = null;

    try {
        // Select watcher account at runtime
        watcherAccount = await selectWatcherAccount('post_fetch');

        // Get campaign settings including new limit fields
        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('max_comments_per_post, max_reactions_per_post')
            .eq('id', campaign_id)
            .single();

        // Bail out if campaign was deleted - avoid wasting API calls
        if (!campaign) {
            console.warn(`[EngagementCollection] Campaign ${campaign_id} not found (deleted?), skipping collection`);
            if (watcherAccount) {
                await releaseWatcherAccount(watcherAccount.id, true);
            }
            return {
                success: false,
                skipped: true,
                reason: 'campaign_deleted',
                commentsCollected: 0,
                reactionsCollected: 0,
                eventsTotal: 0,
                eventsNew: 0,
                eventsInserted: 0,
                uniqueEngagers: 0
            };
        }

        const maxComments = campaign?.max_comments_per_post || CONFIG.DEFAULT_MAX_COMMENTS_PER_POST || 100;
        const maxReactions = campaign?.max_reactions_per_post || CONFIG.DEFAULT_MAX_REACTIONS_PER_POST || 100;

        // Fetch comments and reactions with campaign limits
        const [comments, reactions] = await Promise.all([
            fetchAllComments(watcherAccount, post_id, maxComments),
            fetchAllReactions(watcherAccount, post_id, maxReactions)
        ]);

        console.log(
            `[EngagementCollection] Fetched ${comments.length} comments (limit: ${maxComments}) and ` +
            `${reactions.length} reactions (limit: ${maxReactions})`
        );

        // Debug: Log first comment/reaction structure if present
        if (comments.length > 0) {
            console.log('[EngagementCollection] Sample comment structure:', JSON.stringify(comments[0], null, 2));
        }
        if (reactions.length > 0) {
            console.log('[EngagementCollection] Sample reaction structure:', JSON.stringify(reactions[0], null, 2));
        }

        // Normalize to events
        const commentEvents = comments.map(c => normalizeComment(c, campaign_id, tracked_post_id));
        const reactionEvents = reactions.map(r => normalizeReaction(r, campaign_id, tracked_post_id));

        const allEvents = [...commentEvents, ...reactionEvents];

        console.log(`[EngagementCollection] Normalized ${allEvents.length} total events`);

        // Filter out already collected events
        const newEvents = await filterNewEvents(campaign_id, allEvents);

        console.log(`[EngagementCollection] ${newEvents.length} new events to insert`);

        // Batch insert new events
        let insertedCount = 0;
        if (newEvents.length > 0) {
            insertedCount = await batchUpsertEvents(newEvents);
        }

        // Count unique engagers
        const uniqueEngagers = new Set(
            allEvents
                .map(e => e.engager_linkedin_id)
                .filter(id => id !== null && id !== undefined)
        );

        // Update tracked post stats
        // First get current check_count
        const { data: currentPost } = await supabase
            .from('linkedin_intent_tracked_posts')
            .select('check_count')
            .eq('id', tracked_post_id)
            .single();

        await supabase
            .from('linkedin_intent_tracked_posts')
            .update({
                comment_count: comments.length,
                reaction_count: reactions.length,
                unique_engagers_count: uniqueEngagers.size,
                last_checked_at: new Date().toISOString(),
                next_check_at: calculateNextCheckTime(
                    new Date(),
                    CONFIG.ENGAGEMENT_CHECK_FREQUENCY_MINUTES
                ),
                check_count: (currentPost?.check_count || 0) + 1,
                updated_at: new Date().toISOString()
            })
            .eq('id', tracked_post_id);

        // Update campaign stats
        // First get current total_events_collected
        const { data: currentCampaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('total_events_collected')
            .eq('id', campaign_id)
            .single();

        await supabase
            .from('linkedin_intent_campaigns')
            .update({
                total_events_collected: (currentCampaign?.total_events_collected || 0) + insertedCount,
                last_run_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            })
            .eq('id', campaign_id);

        // Increment usage counter for watcher account
        await incrementUsageCounter(watcherAccount.id, 'post_fetch', 1);

        // Release account (success)
        await releaseWatcherAccount(watcherAccount.id, true);

        console.log(
            `[EngagementCollection] ✓ Collection complete: ${insertedCount} new events ` +
            `(${allEvents.length} total, ${uniqueEngagers.size} unique engagers)`
        );

        return {
            success: true,
            commentsCollected: comments.length,
            reactionsCollected: reactions.length,
            eventsTotal: allEvents.length,
            eventsNew: newEvents.length,
            eventsInserted: insertedCount,
            uniqueEngagers: uniqueEngagers.size
        };

    } catch (error) {
        console.error('[EngagementCollection] Error:', error);

        // Release account (error)
        if (watcherAccount) {
            await releaseWatcherAccount(watcherAccount.id, false, error);
        }

        // Still update the next_check_at to avoid getting stuck
        try {
            await supabase
                .from('linkedin_intent_tracked_posts')
                .update({
                    next_check_at: calculateNextCheckTime(
                        new Date(),
                        CONFIG.ENGAGEMENT_CHECK_FREQUENCY_MINUTES * 2 // Double the interval on error
                    ),
                    updated_at: new Date().toISOString()
                })
                .eq('id', tracked_post_id);
        } catch (updateError) {
            console.error('[EngagementCollection] Error updating next_check_at:', updateError);
        }

        throw error;
    }
}

/**
 * Fetch all comments for a post (with pagination)
 * @private
 */
async function fetchAllComments(watcherAccount, postId, maxComments = 100) {
    console.log(`[EngagementCollection] Fetching comments for post ${postId} (limit: ${maxComments})`);

    try {
        const comments = await linkedInIntentClient.fetchAllWithPagination(
            async (cursor) => {
                await sleep(CONFIG.API_RATE_LIMIT_DELAY_MS);
                return await linkedInIntentClient.getPostComments(
                    watcherAccount.unipile_account_id,
                    postId,
                    { cursor, limit: CONFIG.MAX_ITEMS_PER_PAGE }
                );
            },
            10, // Max 10 pages of comments
            maxComments // NEW: maxItems from campaign config
        );

        return comments;

    } catch (error) {
        console.error('[EngagementCollection] Error fetching comments:', error);

        // Don't fail the entire task if comments fail
        if (error.response?.status === 404) {
            console.log('[EngagementCollection] Post not found or no comments available');
            return [];
        }

        throw error;
    }
}

/**
 * Fetch all reactions for a post (with pagination)
 * @private
 */
async function fetchAllReactions(watcherAccount, postId, maxReactions = 100) {
    console.log(`[EngagementCollection] Fetching reactions for post ${postId} (limit: ${maxReactions})`);

    try {
        const reactions = await linkedInIntentClient.fetchAllWithPagination(
            async (cursor) => {
                await sleep(CONFIG.API_RATE_LIMIT_DELAY_MS);
                return await linkedInIntentClient.getPostReactions(
                    watcherAccount.unipile_account_id,
                    postId,
                    { cursor, limit: CONFIG.MAX_ITEMS_PER_PAGE }
                );
            },
            10, // Max 10 pages of reactions
            maxReactions // NEW: maxItems from campaign config
        );

        return reactions;

    } catch (error) {
        console.error('[EngagementCollection] Error fetching reactions:', error);

        // Don't fail the entire task if reactions fail
        if (error.response?.status === 404) {
            console.log('[EngagementCollection] Post not found or no reactions available');
            return [];
        }

        throw error;
    }
}

/**
 * Deactivate old posts that are past the tracking window
 * @param {string} campaignId - Campaign ID
 * @returns {Promise<number>} - Number of posts deactivated
 */
export async function deactivateOldPosts(campaignId) {
    console.log(`[EngagementCollection] Checking for old posts to deactivate in campaign ${campaignId}...`);

    try {
        // Get campaign settings
        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('max_post_age_days')
            .eq('id', campaignId)
            .single();

        if (!campaign) {
            return 0;
        }

        const maxPostAgeDays = campaign.max_post_age_days || CONFIG.DEFAULT_MAX_POST_AGE_DAYS;
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - maxPostAgeDays);

        // Deactivate posts older than cutoff
        const { data, error } = await supabase
            .from('linkedin_intent_tracked_posts')
            .update({
                is_active: false,
                updated_at: new Date().toISOString()
            })
            .eq('campaign_id', campaignId)
            .eq('is_active', true)
            .lt('posted_at', cutoffDate.toISOString())
            .select('id');

        if (error) {
            console.error('[EngagementCollection] Error deactivating old posts:', error);
            return 0;
        }

        const count = data?.length || 0;

        if (count > 0) {
            console.log(
                `[EngagementCollection] ✓ Deactivated ${count} posts older than ` +
                `${maxPostAgeDays} days`
            );
        }

        return count;

    } catch (error) {
        console.error('[EngagementCollection] Error in deactivateOldPosts:', error);
        return 0;
    }
}

/**
 * Get engagement collection statistics for a campaign
 * @param {string} campaignId - Campaign ID
 * @returns {Promise<object>} - Collection stats
 */
export async function getCollectionStats(campaignId) {
    const { data: events } = await supabase
        .from('linkedin_intent_events')
        .select('event_type, is_processed')
        .eq('campaign_id', campaignId);

    const { data: posts } = await supabase
        .from('linkedin_intent_tracked_posts')
        .select('is_active, check_count')
        .eq('campaign_id', campaignId);

    const totalComments = events?.filter(e => e.event_type === CONFIG.EVENT_TYPES.COMMENT).length || 0;
    const totalReactions = events?.filter(e => e.event_type === CONFIG.EVENT_TYPES.REACTION).length || 0;
    const unprocessedEvents = events?.filter(e => !e.is_processed).length || 0;

    return {
        totalEvents: events?.length || 0,
        totalComments,
        totalReactions,
        unprocessedEvents,
        processedEvents: (events?.length || 0) - unprocessedEvents,
        postsTracked: posts?.length || 0,
        activePosts: posts?.filter(p => p.is_active).length || 0,
        avgChecksPerPost: posts?.length > 0
            ? posts.reduce((sum, p) => sum + (p.check_count || 0), 0) / posts.length
            : 0
    };
}

export default {
    executeEngagementCollection,
    deactivateOldPosts,
    getCollectionStats
};
