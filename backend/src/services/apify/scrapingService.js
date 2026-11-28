// src/services/apify/scrapingService.js - Instagram hashtag scraping via Apify

import { apifyClient } from './client.js';
import { APIFY_CONFIG, ACTOR_INPUTS, ACTOR_RUN_TIMEOUT, ACTOR_STATUS_POLL_INTERVAL, ACTOR_STATUS } from './constants.js';
import { supabase } from '../../config/supabase.js';
import * as creditsService from '../creditsService.js';

/**
 * Sleep utility
 * @param {number} ms - Milliseconds to sleep
 * @returns {Promise<void>}
 */
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Scrape Instagram hashtag leads using Apify
 * @param {object} params - Scraping parameters
 * @param {string} params.campaignId - Scraping campaign ID
 * @param {string} params.hashtag - Hashtag to scrape (without #)
 * @param {number} params.targetCount - Number of leads to collect
 * @param {string} params.leadListId - Lead list ID to save leads to
 * @param {string} params.userId - User ID
 * @returns {Promise<object>} - { success: true, collected: number } OR { success: false, error: string }
 */
export async function scrapeHashtagLeads(params) {
    const {
        campaignId,
        hashtag,
        targetCount = 1000,
        leadListId,
        userId
    } = params;

    let transactionId = null;

    try {
        console.log(`[ApifyScraper] Starting hashtag scraping for campaign: ${campaignId}, hashtag: ${hashtag}`);

        // 1. Reserve credits
        transactionId = await creditsService.reserveCredits(
            userId,
            targetCount,
            'apify_hashtag',
            campaignId
        );

        console.log(`[ApifyScraper] Credits reserved. Transaction ID: ${transactionId}`);

        // 2. Start Apify actor
        const actorInput = ACTOR_INPUTS.hashtag_search(hashtag, targetCount);
        console.log(`[ApifyScraper] Actor input:`, JSON.stringify(actorInput, null, 2));
        const run = await apifyClient.startActorRun(
            APIFY_CONFIG.ACTORS.INSTAGRAM_SCRAPER,
            actorInput
        );

        console.log(`[ApifyScraper] Actor started. Run ID: ${run.id}, Dataset ID: ${run.datasetId}`);

        // 3. Update campaign with actor info
        await supabase
            .from('scraping_campaigns')
            .update({
                source_provider: 'apify',
                apify_actor_id: run.id,
                apify_dataset_id: run.datasetId,
                credits_reserved: targetCount,
                credit_transaction_id: transactionId,
                status: 'running',
                started_at: new Date().toISOString()
            })
            .eq('id', campaignId);

        // 4. Poll for completion (timeout after 1 hour)
        await monitorActorRun(run.id, campaignId);

        console.log(`[ApifyScraper] Actor run completed successfully`);

        // 5. Fetch results from dataset
        const results = await apifyClient.getDatasetItems(run.datasetId, {
            limit: targetCount
        });

        console.log(`[ApifyScraper] Fetched ${results.items.length} items from dataset`);

        // 6. Transform and save leads
        const leads = transformApifyResults(results.items, hashtag);
        const savedCount = await saveLeads({
            leads,
            campaignId,
            leadListId,
            sourceType: 'apify_hashtag',
            sourceValue: hashtag
        });

        console.log(`[ApifyScraper] Saved ${savedCount} leads`);

        // 7. Deduct actual credits (refund unused)
        await creditsService.deductCredits(transactionId, savedCount);

        console.log(`[ApifyScraper] Credits deducted: ${savedCount}`);

        // 8. Update lead list count
        await updateLeadListCount(leadListId, savedCount);

        // 9. Mark campaign complete
        await supabase
            .from('scraping_campaigns')
            .update({
                status: 'completed',
                leads_collected: savedCount,
                credits_consumed: savedCount,
                completed_at: new Date().toISOString()
            })
            .eq('id', campaignId);

        console.log(`[ApifyScraper] Hashtag scraping completed: ${savedCount} leads collected`);

        return { success: true, collected: savedCount };

    } catch (error) {
        console.error(`[ApifyScraper] Hashtag scraping failed:`, error);

        // Refund reserved credits on failure
        if (transactionId) {
            await creditsService.refundCredits(transactionId, error.message);
        }

        await supabase
            .from('scraping_campaigns')
            .update({
                status: 'error',
                error_message: error.message,
                completed_at: new Date().toISOString()
            })
            .eq('id', campaignId);

        return {
            success: false,
            error: error.message
        };
    }
}

/**
 * Monitor actor run until completion
 * @param {string} runId - Actor run ID
 * @param {string} campaignId - Campaign ID
 * @returns {Promise<object>} - Completed run info
 * @throws {Error} - If run fails or times out
 */
async function monitorActorRun(runId, campaignId) {
    const startTime = Date.now();

    while (true) {
        const run = await apifyClient.getActorRunStatus(runId);

        console.log(`[ApifyScraper] Actor run status: ${run.status}`);

        if (run.status === ACTOR_STATUS.SUCCEEDED) {
            return run;
        }

        if (run.status === ACTOR_STATUS.FAILED || run.status === ACTOR_STATUS.ABORTED) {
            throw new Error(`Actor run ${run.status.toLowerCase()}`);
        }

        // Check for timeout
        const elapsed = Date.now() - startTime;
        if (elapsed > ACTOR_RUN_TIMEOUT) {
            console.log(`[ApifyScraper] Actor run timeout after ${elapsed}ms. Aborting...`);
            await apifyClient.abortActorRun(runId);
            throw new Error('Actor run timeout exceeded 1 hour');
        }

        // Update campaign progress
        const progress = Math.min(90, Math.floor((elapsed / ACTOR_RUN_TIMEOUT) * 100));
        await supabase
            .from('scraping_campaigns')
            .update({
                progress_data: {
                    phase: 'running',
                    progress,
                    message: `Apify actor running... (${Math.floor(elapsed / 1000)}s elapsed)`
                }
            })
            .eq('id', campaignId);

        await sleep(ACTOR_STATUS_POLL_INTERVAL);
    }
}

/**
 * Transform Apify hashtag results to lead format
 * @param {array} items - Apify dataset items (Instagram posts)
 * @param {string} hashtag - Hashtag being scraped
 * @returns {array} - Transformed leads
 */
function transformApifyResults(items, hashtag) {
    const seenUsernames = new Set();
    const leads = [];

    for (const post of items) {
        // Extract post author - with multiple fallbacks
        const username = post.ownerUsername || post.owner?.username;

        if (!username) {
            console.warn('[ApifyScraper] Post missing owner username, skipping');
            continue;
        }

        // Deduplicate (same user can have multiple posts)
        if (seenUsernames.has(username)) {
            continue;
        }

        seenUsernames.add(username);

        leads.push({
            username,
            profile_data: {
                displayName: post.ownerFullName || post.owner?.fullName || username,
                profileImage: post.ownerAvatar || post.owner?.profilePicUrl || '',
                isVerified: post.ownerIsVerified || post.owner?.isVerified || false,
                followersCount: post.ownerFollowersCount || post.owner?.followersCount || 0,
                bio: post.owner?.biography || '',
                isPrivate: post.owner?.isPrivate || false,
                // Store engagement data from the post
                postEngagement: {
                    likesCount: post.likesCount || 0,
                    commentsCount: post.commentsCount || 0,
                    hashtag: hashtag
                },
                raw: post // Store full Apify data for reference
            }
        });
    }

    console.log(`[ApifyScraper] Transformed ${leads.length} unique leads from ${items.length} posts`);

    return leads;
}

/**
 * Save leads to database
 * @param {object} params - Save parameters
 * @param {array} params.leads - Leads to save
 * @param {string} params.campaignId - Campaign ID
 * @param {string} params.leadListId - Lead list ID
 * @param {string} params.sourceType - Source type
 * @param {string} params.sourceValue - Source value (hashtag)
 * @returns {Promise<number>} - Number of leads saved
 */
async function saveLeads(params) {
    const { leads, campaignId, leadListId, sourceType, sourceValue } = params;

    if (!leads || leads.length === 0) {
        return 0;
    }

    try {
        // Prepare lead records for insertion
        const leadRecords = leads.map(lead => ({
            scraping_campaign_id: campaignId,
            username: lead.username,
            profile_data: lead.profile_data,
            source_type: sourceType,
            source_value: sourceValue,
            status: 'new',
            is_filtered: null,  // Explicitly set to null so AI qualification can find these leads
            ai_qualification_score: null,
            priority: null,
            collected_at: new Date().toISOString(),
            created_at: new Date().toISOString()
        }));

        // Insert leads in batch, ignoring duplicates
        const { data, error } = await supabase
            .from('scraping_campaign_leads')
            .upsert(leadRecords, {
                onConflict: 'scraping_campaign_id,username',
                ignoreDuplicates: true
            })
            .select();

        if (error) {
            console.error('[ApifyScraper] Error saving leads:', error);
            throw error;
        }

        const actualInserted = data?.length || 0;
        console.log(`[ApifyScraper] Saved ${actualInserted} new leads (${leadRecords.length - actualInserted} duplicates skipped)`);

        return actualInserted;

    } catch (error) {
        console.error('[ApifyScraper] Error saving leads:', error);
        throw error;
    }
}

/**
 * Scrape Instagram profile leads using Apify
 * @param {object} params - Scraping parameters
 * @param {string} params.campaignId - Scraping campaign ID
 * @param {string} params.searchTerm - Username or keyword to search
 * @param {number} params.targetCount - Number of leads to collect
 * @param {string} params.leadListId - Lead list ID to save leads to
 * @param {string} params.userId - User ID
 * @returns {Promise<object>} - { success: true, collected: number } OR { success: false, error: string }
 */
export async function scrapeProfileLeads(params) {
    const {
        campaignId,
        searchTerm,
        targetCount = 1000,
        leadListId,
        userId
    } = params;

    let transactionId = null;

    try {
        console.log(`[ApifyScraper] Starting profile search for campaign: ${campaignId}, term: ${searchTerm}`);

        // 1. Validate search term
        if (!searchTerm || searchTerm.trim().length === 0) {
            throw new Error('Search term is required');
        }

        // 2. Reserve credits
        transactionId = await creditsService.reserveCredits(
            userId,
            targetCount,
            'apify_profile',
            campaignId
        );

        console.log(`[ApifyScraper] Credits reserved. Transaction ID: ${transactionId}`);

        // 3. Start Apify actor
        const actorInput = ACTOR_INPUTS.profile_search(searchTerm, targetCount);
        const run = await apifyClient.startActorRun(
            APIFY_CONFIG.ACTORS.INSTAGRAM_SCRAPER,
            actorInput
        );

        console.log(`[ApifyScraper] Actor started. Run ID: ${run.id}, Dataset ID: ${run.datasetId}`);

        // 4. Update campaign with actor info
        await supabase
            .from('scraping_campaigns')
            .update({
                source_provider: 'apify',
                apify_actor_id: run.id,
                apify_dataset_id: run.datasetId,
                credits_reserved: targetCount,
                credit_transaction_id: transactionId,
                status: 'running',
                started_at: new Date().toISOString()
            })
            .eq('id', campaignId);

        // 5. Poll for completion
        await monitorActorRun(run.id, campaignId);

        console.log(`[ApifyScraper] Actor run completed successfully`);

        // 6. Fetch results from dataset
        const results = await apifyClient.getDatasetItems(run.datasetId, {
            limit: targetCount
        });

        console.log(`[ApifyScraper] Fetched ${results.items.length} items from dataset`);

        // 7. Transform and save leads
        const leads = transformProfileResults(results.items, searchTerm);
        const savedCount = await saveLeads({
            leads,
            campaignId,
            leadListId,
            sourceType: 'apify_profile',
            sourceValue: searchTerm
        });

        console.log(`[ApifyScraper] Saved ${savedCount} leads`);

        // 8. Deduct actual credits
        await creditsService.deductCredits(transactionId, savedCount);

        console.log(`[ApifyScraper] Credits deducted: ${savedCount}`);

        // 9. Update lead list count
        await updateLeadListCount(leadListId, savedCount);

        // 10. Mark campaign complete
        await supabase
            .from('scraping_campaigns')
            .update({
                status: 'completed',
                leads_collected: savedCount,
                credits_consumed: savedCount,
                completed_at: new Date().toISOString()
            })
            .eq('id', campaignId);

        console.log(`[ApifyScraper] Profile scraping completed: ${savedCount} leads collected`);

        return { success: true, collected: savedCount };

    } catch (error) {
        console.error(`[ApifyScraper] Profile scraping failed:`, error);

        // Provide more specific error messages
        let errorMessage = error.message;
        if (error.code === 'RATE_LIMIT_EXCEEDED') {
            errorMessage = 'APIFY rate limit exceeded. Please try again in 1 hour.';
        } else if (error.code === 'AUTHENTICATION_FAILED') {
            errorMessage = 'APIFY authentication failed. Please contact support.';
        } else if (error.code === 'SERVICE_ERROR') {
            errorMessage = 'APIFY service temporarily unavailable. Please try again later.';
        }

        // Refund reserved credits on failure
        if (transactionId) {
            await creditsService.refundCredits(transactionId, errorMessage);
        }

        await supabase
            .from('scraping_campaigns')
            .update({
                status: 'error',
                error_message: errorMessage,
                completed_at: new Date().toISOString()
            })
            .eq('id', campaignId);

        return {
            success: false,
            error: errorMessage
        };
    }
}

/**
 * Transform Apify profile search results to lead format
 * @param {array} items - Apify dataset items (Instagram profiles/posts)
 * @param {string} searchTerm - Search term used
 * @returns {array} - Transformed leads
 */
function transformProfileResults(items, searchTerm) {
    const seenUsernames = new Set();
    const leads = [];

    for (const profile of items) {
        // Extract profile data - adapt to actual APIFY response structure
        const username = profile.username || profile.ownerUsername;

        if (!username) {
            console.warn('[ApifyScraper] Profile missing username, skipping');
            continue;
        }

        // Deduplicate
        if (seenUsernames.has(username)) {
            continue;
        }

        seenUsernames.add(username);

        leads.push({
            username,
            profile_data: {
                displayName: profile.fullName || profile.name || profile.ownerFullName || username,
                profileImage: profile.profilePicUrl || profile.profileImage || profile.ownerAvatar || '',
                isVerified: profile.isVerified || profile.ownerIsVerified || false,
                followersCount: profile.followersCount || profile.ownerFollowersCount || 0,
                followingCount: profile.followingCount || 0,
                bio: profile.biography || '',
                isPrivate: profile.isPrivate || false,
                postsCount: profile.postsCount || 0,
                externalUrl: profile.externalUrl || '',
                category: profile.category || '',
                searchTerm: searchTerm,
                raw: profile // Store full data for debugging
            }
        });
    }

    console.log(`[ApifyScraper] Transformed ${leads.length} unique profile leads from ${items.length} results`);

    return leads;
}

/**
 * Update lead list count
 * @param {string} leadListId - Lead list ID
 * @param {number} increment - Number to increment by
 */
async function updateLeadListCount(leadListId, increment) {
    try {
        // Try using RPC function
        const { error: rpcError } = await supabase.rpc('increment_lead_list_count', {
            list_id: leadListId,
            increment_by: increment
        });

        if (rpcError) {
            // RPC failed, update manually
            const { data: listData } = await supabase
                .from('lead_lists')
                .select('lead_count')
                .eq('id', leadListId)
                .single();

            const newCount = (listData?.lead_count || 0) + increment;

            await supabase
                .from('lead_lists')
                .update({ lead_count: newCount })
                .eq('id', leadListId);
        }
    } catch (error) {
        console.error('[ApifyScraper] Error updating lead count:', error);
        // Non-critical, continue
    }
}
