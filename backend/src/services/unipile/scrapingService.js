// src/services/unipile/scrapingService.js - Lead scraping service for Instagram/LinkedIn via Unipile

import { unipileClient } from './client.js';
import { supabase } from '../../config/supabase.js';

/**
 * Scrape followers from a Unipile account
 * @param {object} params - Scraping parameters
 * @param {string} params.campaignId - Scraping campaign ID
 * @param {string} params.accountId - Social account ID (database)
 * @param {string} params.unipileAccountId - Unipile account ID
 * @param {string} params.userId - Optional user ID to get followers for (defaults to account owner)
 * @param {number} params.targetCount - Number of leads to collect
 * @param {string} params.leadListId - Lead list ID to save leads to
 * @param {object} params.filters - Filters to apply to leads
 * @returns {Promise<object>} - { success: true, collected: number } OR { success: false, error: string }
 */
export async function scrapeFollowers(params) {
    const {
        campaignId,
        accountId,
        unipileAccountId,
        userId = null,
        targetCount = 1000,
        leadListId,
        filters = {}
    } = params;

    try {
        console.log(`[UnipileScraper] Starting follower scraping for campaign: ${campaignId}`);

        let collectedCount = 0;
        let cursor = null;
        const batchSize = 100; // Max allowed by Unipile API

        while (collectedCount < targetCount) {
            // Fetch batch of followers
            const { items, cursor: nextCursor } = await unipileClient.getFollowers(
                unipileAccountId,
                userId,
                Math.min(batchSize, targetCount - collectedCount),
                cursor
            );

            if (!items || items.length === 0) {
                console.log(`[UnipileScraper] No more followers to fetch`);
                break;
            }

            // Filter leads based on criteria
            const filteredLeads = applyFilters(items, filters);

            // Limit to target count to avoid exceeding the requested amount
            const remainingSlots = targetCount - collectedCount;
            const leadsToSave = filteredLeads.slice(0, remainingSlots);

            // Save leads to database
            const savedCount = await saveLeads({
                leads: leadsToSave,
                campaignId,
                accountId,
                leadListId,
                sourceType: 'followers',
                sourceValue: userId || 'self'
            });

            collectedCount += savedCount;

            // Update campaign progress
            await updateCampaignProgress(campaignId, collectedCount);

            console.log(`[UnipileScraper] Progress: ${collectedCount}/${targetCount} followers collected`);

            // Check if we've reached the end
            if (!nextCursor) {
                console.log(`[UnipileScraper] Reached end of followers list`);
                break;
            }

            cursor = nextCursor;

            // Small delay to avoid rate limits
            await sleep(1000);
        }

        // Mark campaign as completed
        await supabase
            .from('scraping_campaigns')
            .update({
                status: 'completed',
                completed_at: new Date().toISOString(),
                leads_collected: collectedCount
            })
            .eq('id', campaignId);

        console.log(`[UnipileScraper] Follower scraping completed: ${collectedCount} leads collected`);

        return {
            success: true,
            collected: collectedCount
        };

    } catch (error) {
        console.error(`[UnipileScraper] Follower scraping failed:`, error);

        // Mark campaign as failed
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
 * Scrape following list from a Unipile account
 * @param {object} params - Scraping parameters
 * @param {string} params.campaignId - Scraping campaign ID
 * @param {string} params.accountId - Social account ID (database)
 * @param {string} params.unipileAccountId - Unipile account ID
 * @param {string} params.userId - Optional user ID to get following for (defaults to account owner)
 * @param {number} params.targetCount - Number of leads to collect
 * @param {string} params.leadListId - Lead list ID to save leads to
 * @param {object} params.filters - Filters to apply to leads
 * @returns {Promise<object>} - { success: true, collected: number } OR { success: false, error: string }
 */
export async function scrapeFollowing(params) {
    const {
        campaignId,
        accountId,
        unipileAccountId,
        userId = null,
        targetCount = 1000,
        leadListId,
        filters = {}
    } = params;

    try {
        console.log(`[UnipileScraper] Starting following scraping for campaign: ${campaignId}`);

        let collectedCount = 0;
        let cursor = null;
        const batchSize = 100; // Max allowed by Unipile API

        while (collectedCount < targetCount) {
            // Fetch batch of following
            const { items, cursor: nextCursor } = await unipileClient.getFollowing(
                unipileAccountId,
                userId,
                Math.min(batchSize, targetCount - collectedCount),
                cursor
            );

            if (!items || items.length === 0) {
                console.log(`[UnipileScraper] No more following to fetch`);
                break;
            }

            // Filter leads based on criteria
            const filteredLeads = applyFilters(items, filters);

            // Limit to target count to avoid exceeding the requested amount
            const remainingSlots = targetCount - collectedCount;
            const leadsToSave = filteredLeads.slice(0, remainingSlots);

            // Save leads to database
            const savedCount = await saveLeads({
                leads: leadsToSave,
                campaignId,
                accountId,
                leadListId,
                sourceType: 'following',
                sourceValue: userId || 'self'
            });

            collectedCount += savedCount;

            // Update campaign progress
            await updateCampaignProgress(campaignId, collectedCount);

            console.log(`[UnipileScraper] Progress: ${collectedCount}/${targetCount} following collected`);

            // Check if we've reached the end
            if (!nextCursor) {
                console.log(`[UnipileScraper] Reached end of following list`);
                break;
            }

            cursor = nextCursor;

            // Small delay to avoid rate limits
            await sleep(1000);
        }

        // Mark campaign as completed
        await supabase
            .from('scraping_campaigns')
            .update({
                status: 'completed',
                completed_at: new Date().toISOString(),
                leads_collected: collectedCount
            })
            .eq('id', campaignId);

        console.log(`[UnipileScraper] Following scraping completed: ${collectedCount} leads collected`);

        return {
            success: true,
            collected: collectedCount
        };

    } catch (error) {
        console.error(`[UnipileScraper] Following scraping failed:`, error);

        // Mark campaign as failed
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
 * Scrape comment authors from an Instagram post
 * @param {object} params - Scraping parameters
 * @param {string} params.campaignId - Scraping campaign ID
 * @param {string} params.accountId - Social account ID (database)
 * @param {string} params.unipileAccountId - Unipile account ID
 * @param {string} params.postId - Instagram post ID (shortcode)
 * @param {number} params.targetCount - Number of leads to collect
 * @param {string} params.leadListId - Lead list ID to save leads to
 * @param {object} params.filters - Filters to apply to leads
 * @returns {Promise<object>} - { success: true, collected: number } OR { success: false, error: string }
 */
export async function scrapePostComments(params) {
    const {
        campaignId,
        accountId,
        unipileAccountId,
        postId,
        targetCount = 1000,
        leadListId,
        filters = {}
    } = params;

    try {
        console.log(`[UnipileScraper] Starting post comments scraping for campaign: ${campaignId}, post: ${postId}`);

        let collectedCount = 0;
        let cursor = null;
        const batchSize = 100; // Max allowed by Unipile API
        const seenUsernames = new Set(); // Track unique commenters

        while (collectedCount < targetCount) {
            // Fetch batch of comments (returns comment authors)
            const { items, cursor: nextCursor } = await unipileClient.getPostComments(
                unipileAccountId,
                postId,
                Math.min(batchSize, targetCount - collectedCount),
                cursor
            );

            if (!items || items.length === 0) {
                console.log(`[UnipileScraper] No more comments to fetch`);
                break;
            }

            // Deduplicate - same user can comment multiple times
            const uniqueLeads = items.filter(lead => {
                const username = lead.username || lead.id;
                if (seenUsernames.has(username)) {
                    return false;
                }
                seenUsernames.add(username);
                return true;
            });

            // Apply filters (verified_only, exclude_private)
            const filteredLeads = applyFilters(uniqueLeads, filters);

            // Limit to target count
            const remainingSlots = targetCount - collectedCount;
            const leadsToSave = filteredLeads.slice(0, remainingSlots);

            // Save leads to database
            const savedCount = await saveLeads({
                leads: leadsToSave,
                campaignId,
                accountId,
                leadListId,
                sourceType: 'post_comments',
                sourceValue: postId
            });

            collectedCount += savedCount;

            // Update campaign progress
            await updateCampaignProgress(campaignId, collectedCount);

            console.log(`[UnipileScraper] Progress: ${collectedCount}/${targetCount} comment authors collected`);

            // Check if we've reached the end
            if (!nextCursor) {
                console.log(`[UnipileScraper] Reached end of comments`);
                break;
            }

            cursor = nextCursor;

            // Small delay to avoid rate limits
            await sleep(1000);
        }

        // Mark campaign as completed
        await supabase
            .from('scraping_campaigns')
            .update({
                status: 'completed',
                completed_at: new Date().toISOString(),
                leads_collected: collectedCount
            })
            .eq('id', campaignId);

        console.log(`[UnipileScraper] Post comments scraping completed: ${collectedCount} leads collected`);

        return {
            success: true,
            collected: collectedCount
        };

    } catch (error) {
        console.error(`[UnipileScraper] Post comments scraping failed:`, error);

        // Mark campaign as failed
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
 * Apply filters to leads
 * @param {array} leads - Raw leads from Unipile API
 * @param {object} filters - Filter criteria
 * @returns {array} - Filtered leads
 *
 * Note: Unipile's followers/following list endpoints don't include followers_count,
 * following_count, or bio. Only basic profile info is available without additional API calls.
 */
function applyFilters(leads, filters) {
    if (!filters || Object.keys(filters).length === 0) {
        return leads;
    }

    return leads.filter(lead => {
        // Verified only filter - this IS available in the list response
        if (filters.verified_only && !lead.is_verified) {
            return false;
        }

        // Private accounts filter
        if (filters.exclude_private && lead.is_private) {
            return false;
        }

        // Note: The following filters are NOT available in the basic list response
        // and would require fetching each user's full profile separately:
        // - min_followers / max_followers (lead.followers_count not in response)
        // - bio_keywords (lead.bio not in response)
        //
        // If these filters are needed, we'd need to:
        // 1. Fetch the full profile for each user using getUserProfile()
        // 2. This would be much slower and could hit rate limits
        // 3. Consider implementing this as an optional "detailed scraping" mode

        return true;
    });
}

/**
 * Save leads to database
 * @param {object} params - Save parameters
 * @param {array} params.leads - Leads to save
 * @param {string} params.campaignId - Campaign ID
 * @param {string} params.accountId - Account ID
 * @param {string} params.leadListId - Lead list ID
 * @param {string} params.sourceType - Source type (followers, following)
 * @param {string} params.sourceValue - Source value
 * @returns {Promise<number>} - Number of leads saved
 */
async function saveLeads(params) {
    const { leads, campaignId, accountId, leadListId, sourceType, sourceValue } = params;

    if (!leads || leads.length === 0) {
        return 0;
    }

    try {
        // Prepare lead records for insertion
        // Note: lead_list_id is stored in scraping_campaigns table, not in scraping_campaign_leads
        const leadRecords = leads.map(lead => ({
            scraping_campaign_id: campaignId,
            account_id: accountId,
            username: lead.username || lead.id,
            profile_data: {
                id: lead.id,
                messaging_id: lead.messaging_id,
                username: lead.username,
                displayName: lead.name, // Unipile uses 'name' not 'display_name'
                bio: lead.bio || '', // Not included in list response, would need separate profile fetch
                followersCount: lead.followers_count || 0, // Not included in list response
                followingCount: lead.following_count || 0, // Not included in list response
                isVerified: lead.is_verified || false,
                isPrivate: lead.is_private || false,
                isFavorite: lead.is_favorite || false,
                profileImage: lead.profile_picture_url, // Unipile uses 'profile_picture_url'
                raw: lead // Store full raw data for reference
            },
            source_type: sourceType,
            source_value: sourceValue,
            status: 'new',
            collected_at: new Date().toISOString(),
            created_at: new Date().toISOString()
        }));

        // Insert leads in batch, ignoring duplicates
        // The database has a unique constraint on (scraping_campaign_id, username)
        const { data, error } = await supabase
            .from('scraping_campaign_leads')
            .upsert(leadRecords, {
                onConflict: 'scraping_campaign_id,username',
                ignoreDuplicates: true
            })
            .select();

        if (error) {
            console.error('[UnipileScraper] Error saving leads:', error);
            throw error;
        }

        const actualInserted = data?.length || 0;
        console.log(`[UnipileScraper] Saved ${actualInserted} new leads (${leadRecords.length - actualInserted} duplicates skipped)`);

        // Update lead list count
        try {
            const { error: rpcError } = await supabase.rpc('increment_lead_list_count', {
                list_id: leadListId,
                increment_by: actualInserted
            });

            if (rpcError) {
                // RPC failed or doesn't exist, update manually
                console.warn('[UnipileScraper] RPC failed, updating lead count manually:', rpcError.message);

                // Fetch current count and update
                const { data: listData, error: fetchError } = await supabase
                    .from('lead_lists')
                    .select('lead_count')
                    .eq('id', leadListId)
                    .single();

                if (!fetchError && listData) {
                    const newCount = (listData.lead_count || 0) + actualInserted;
                    const { error: updateError } = await supabase
                        .from('lead_lists')
                        .update({ lead_count: newCount })
                        .eq('id', leadListId);

                    if (updateError) {
                        console.error('[UnipileScraper] Failed to update lead count:', updateError);
                    }
                }
            }
        } catch (err) {
            console.warn('[UnipileScraper] Error updating lead count:', err.message);
            // Non-critical, continue
        }

        return actualInserted;

    } catch (error) {
        console.error('[UnipileScraper] Error saving leads:', error);
        throw error;
    }
}

/**
 * Update campaign progress
 * @param {string} campaignId - Campaign ID
 * @param {number} leadsCollected - Number of leads collected so far
 */
async function updateCampaignProgress(campaignId, leadsCollected) {
    try {
        await supabase
            .from('scraping_campaigns')
            .update({
                leads_collected: leadsCollected,
                updated_at: new Date().toISOString()
            })
            .eq('id', campaignId);
    } catch (error) {
        console.error('[UnipileScraper] Error updating campaign progress:', error);
        // Don't throw - this is not critical
    }
}

/**
 * Sleep utility
 * @param {number} ms - Milliseconds to sleep
 * @returns {Promise<void>}
 */
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Main entry point for Unipile scraping
 * Routes to the appropriate scraping function based on source type
 * @param {object} params - Scraping parameters
 * @returns {Promise<object>} - Scraping result
 */
export async function scrapeLeads(params) {
    const { sourceType } = params;

    switch (sourceType) {
        case 'followers':
            return await scrapeFollowers(params);
        case 'following':
            return await scrapeFollowing(params);
        case 'post_comments':
            return await scrapePostComments(params);
        default:
            throw new Error(`Unsupported source type: ${sourceType}`);
    }
}
