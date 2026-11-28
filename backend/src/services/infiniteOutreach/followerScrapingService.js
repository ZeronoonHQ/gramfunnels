/**
 * Follower Scraping Service for Infinite Outreach
 *
 * Handles scraping followers/following from Instagram via Unipile API
 * with per-target-account deduplication.
 */

import { supabase } from '../../config/supabase.js';
import { unipileClient } from '../unipile/client.js';

/**
 * Sleep utility for rate limiting
 * @param {number} ms - Milliseconds to sleep
 */
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Scrape followers or following with per-target-account deduplication
 *
 * @param {object} params
 * @param {string} params.workflowId - Workflow ID
 * @param {string} params.sourceId - workflow_audience_sources ID
 * @param {string} params.targetAccountUsername - e.g., '@nike'
 * @param {string} params.sourceType - 'followers' or 'following'
 * @param {number} params.targetCount - Leads needed
 * @param {string} params.scrapingCampaignId - Scraping campaign ID
 * @param {string} params.unipileAccountId - Unipile account ID
 * @param {string} params.accountId - Database account ID
 * @param {string} params.userId - User ID
 * @param {string} params.leadListId - Lead list ID
 * @returns {Promise<object>} - { collected, newFollowers, duplicatesSkipped, totalFetched }
 */
export async function scrapeFollowersWithDedup(params) {
    const {
        workflowId,
        sourceId,
        targetAccountUsername,
        sourceType,
        targetCount,
        scrapingCampaignId,
        unipileAccountId,
        accountId,
        userId,
        leadListId
    } = params;

    try {
        console.log(`[FollowerScraping] Starting ${sourceType} scraping for ${targetAccountUsername}`);
        console.log(`[FollowerScraping] Target count: ${targetCount}, Unipile account: ${unipileAccountId}`);

        // ========================================
        // 1. FETCH HISTORICAL SEEN FOLLOWERS
        // ========================================
        console.log(`[FollowerScraping] Fetching historical seen followers for ${targetAccountUsername}...`);

        const { data: history, error: historyError } = await supabase
            .from('follower_scraping_history')
            .select('follower_username')
            .eq('workflow_id', workflowId)
            .eq('source_id', sourceId)
            .eq('target_account_username', targetAccountUsername);

        if (historyError) {
            console.error('[FollowerScraping] Error fetching history:', historyError);
            throw historyError;
        }

        const seenUsernames = new Set((history || []).map(h => h.follower_username.toLowerCase()));
        console.log(`[FollowerScraping] ${seenUsernames.size} previously seen followers for ${targetAccountUsername}`);

        // ========================================
        // 2. FETCH FOLLOWERS FROM UNIPILE
        // ========================================
        let cursor = null;
        let totalFetched = 0;
        let newFollowers = [];
        const maxToFetch = Math.max(targetCount * 3, 300); // Fetch extra to account for duplicates

        console.log(`[FollowerScraping] Fetching from Unipile (max: ${maxToFetch})...`);

        while (newFollowers.length < targetCount && totalFetched < maxToFetch) {
            try {
                // Call appropriate Unipile method based on source type
                const response = sourceType === 'followers'
                    ? await unipileClient.getFollowers(unipileAccountId, null, 100, cursor)
                    : await unipileClient.getFollowing(unipileAccountId, null, 100, cursor);

                if (!response || !response.items || response.items.length === 0) {
                    console.log(`[FollowerScraping] No more results from Unipile`);
                    break;
                }

                const { items, cursor: nextCursor } = response;

                console.log(`[FollowerScraping] Fetched batch of ${items.length} followers (cursor: ${nextCursor ? 'yes' : 'no'})`);

                // ========================================
                // 3. IN-MEMORY FILTER: REMOVE SEEN FOLLOWERS
                // ========================================
                const unseen = items.filter(follower => {
                    const username = follower.username?.toLowerCase();
                    return username && !seenUsernames.has(username);
                });

                console.log(`[FollowerScraping] Batch: ${items.length} total, ${unseen.length} new, ${items.length - unseen.length} duplicates`);

                newFollowers.push(...unseen);
                totalFetched += items.length;

                cursor = nextCursor;

                // Stop if no more pages
                if (!cursor) {
                    console.log(`[FollowerScraping] Reached end of follower list`);
                    break;
                }

                // Rate limit protection
                await sleep(1000);

            } catch (error) {
                console.error(`[FollowerScraping] Error fetching batch:`, error);
                // Don't throw - return what we have so far
                break;
            }
        }

        console.log(`[FollowerScraping] Total fetched: ${totalFetched}, New followers found: ${newFollowers.length}`);

        // ========================================
        // 4. TRIM TO TARGET COUNT
        // ========================================
        const leadsToSave = newFollowers.slice(0, targetCount);
        const duplicatesSkipped = newFollowers.length - leadsToSave.length;

        console.log(`[FollowerScraping] Saving ${leadsToSave.length} leads (${duplicatesSkipped} extra new followers not needed)`);

        // ========================================
        // 5. SAVE TO scraping_campaign_leads
        // ========================================
        let savedCount = 0;

        if (leadsToSave.length > 0) {
            savedCount = await saveLeads({
                leads: leadsToSave,
                campaignId: scrapingCampaignId,
                accountId,
                sourceType,
                sourceValue: targetAccountUsername
            });
        }

        // ========================================
        // 6. UPDATE follower_scraping_history
        // ========================================
        if (leadsToSave.length > 0) {
            console.log(`[FollowerScraping] Updating follower history with ${leadsToSave.length} new followers...`);

            const historyRecords = leadsToSave.map(follower => ({
                workflow_id: workflowId,
                source_id: sourceId,
                target_account_username: targetAccountUsername,
                source_type: sourceType,
                follower_username: follower.username,
                follower_platform_id: follower.id || null,
                first_seen_at: new Date().toISOString(),
                last_seen_at: new Date().toISOString(),
                times_scraped: 1
            }));

            const { error: historyUpsertError } = await supabase
                .from('follower_scraping_history')
                .upsert(historyRecords, {
                    onConflict: 'workflow_id,source_id,target_account_username,follower_username',
                    ignoreDuplicates: false
                });

            if (historyUpsertError) {
                console.error('[FollowerScraping] Error updating history:', historyUpsertError);
                // Non-critical - don't throw
            } else {
                console.log(`[FollowerScraping] History updated successfully`);
            }
        }

        // ========================================
        // 7. UPDATE CAMPAIGN STATUS
        // ========================================
        await supabase
            .from('scraping_campaigns')
            .update({
                status: 'completed',
                leads_collected: savedCount,
                completed_at: new Date().toISOString()
            })
            .eq('id', scrapingCampaignId);

        console.log(`[FollowerScraping] ✅ Complete: ${savedCount} new followers saved for ${targetAccountUsername}`);

        return {
            collected: savedCount,
            newFollowers: savedCount,
            duplicatesSkipped: totalFetched - newFollowers.length + duplicatesSkipped,
            totalFetched
        };

    } catch (error) {
        console.error('[FollowerScraping] Fatal error:', error);

        // Mark campaign as failed
        await supabase
            .from('scraping_campaigns')
            .update({
                status: 'error',
                error_message: error.message,
                completed_at: new Date().toISOString()
            })
            .eq('id', scrapingCampaignId);

        throw error;
    }
}

/**
 * Save leads to scraping_campaign_leads table
 * @param {object} params
 * @param {Array} params.leads - Array of follower objects from Unipile
 * @param {string} params.campaignId - Scraping campaign ID
 * @param {string} params.accountId - Unipile account ID (stored in scraping_campaign_leads.account_id as text)
 * @param {string} params.sourceType - 'followers' or 'following'
 * @param {string} params.sourceValue - Target account username
 * @returns {Promise<number>} - Number of leads saved
 */
async function saveLeads(params) {
    const { leads, campaignId, accountId, sourceType, sourceValue } = params;

    try {
        console.log(`[FollowerScraping] Saving ${leads.length} leads to database...`);

        // Transform Unipile follower data to lead records
        const leadRecords = leads.map(follower => ({
            scraping_campaign_id: campaignId,
            // Note: account_id field exists in schema as text, storing Unipile account ID
            account_id: accountId,
            // lead_list_id removed - doesn't exist in scraping_campaign_leads schema
            username: follower.username,
            source_type: sourceType,
            source_value: sourceValue,
            profile_data: {
                id: follower.id,
                username: follower.username,
                full_name: follower.name || follower.username,
                is_verified: follower.is_verified || false,
                is_private: follower.is_private || false,
                profile_picture_url: follower.profile_picture_url || null,
                messaging_id: follower.messaging_id || null
            },
            status: 'new',
            is_filtered: null,  // Explicitly set to null so AI qualification can find these leads
            ai_qualification_score: null,
            priority: null,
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
            console.error('[FollowerScraping] Error saving leads:', error);
            throw error;
        }

        const actualInserted = data?.length || 0;
        console.log(`[FollowerScraping] Saved ${actualInserted} new leads (${leadRecords.length - actualInserted} duplicates skipped)`);

        // Update lead list count
        try {
            const { error: rpcError } = await supabase.rpc('increment_lead_list_count', {
                list_id: leadListId,
                increment_by: actualInserted
            });

            if (rpcError) {
                // RPC failed, update manually
                console.warn('[FollowerScraping] RPC failed, updating lead count manually');

                const { data: listData } = await supabase
                    .from('lead_lists')
                    .select('lead_count')
                    .eq('id', leadListId)
                    .single();

                if (listData) {
                    const newCount = (listData.lead_count || 0) + actualInserted;
                    await supabase
                        .from('lead_lists')
                        .update({ lead_count: newCount })
                        .eq('id', leadListId);
                }
            }
        } catch (err) {
            console.warn('[FollowerScraping] Error updating lead count:', err.message);
            // Non-critical
        }

        return actualInserted;

    } catch (error) {
        console.error('[FollowerScraping] Error saving leads:', error);
        throw error;
    }
}

/**
 * Export the main function with an alias for clarity
 */
export const scrapeFollowingWithDedup = scrapeFollowersWithDedup;
