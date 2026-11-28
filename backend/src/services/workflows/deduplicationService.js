// src/services/workflows/deduplicationService.js - Lead deduplication for workflows
import { supabase } from '../../config/supabase.js';

class DeduplicationService {
    /**
     * Filter out leads that have already been contacted
     * @param {string[]} leadUsernames - Array of usernames to check
     * @param {string} userId - User ID to scope the deduplication
     * @param {Object} dmConfig - DM configuration from workflow
     * @param {string} accountId - Social account ID
     * @returns {Promise<string[]>} Filtered lead usernames (not contacted)
     */
    async filterContactedLeads(leadUsernames, userId, dmConfig = {}, accountId = null) {
        try {
            const {
                exclude_previously_messaged = true,
                exclude_scope = 'account' // 'account' or 'user'
            } = dmConfig;

            // If deduplication is disabled, return all leads
            if (!exclude_previously_messaged) {
                console.log('[DeduplicationService] Deduplication disabled, returning all leads');
                return leadUsernames;
            }

            if (leadUsernames.length === 0) {
                return [];
            }

            // Build query based on scope
            let query = supabase
                .from('dm_logs')
                .select('target_username')
                .in('target_username', leadUsernames);

            if (exclude_scope === 'account' && accountId) {
                // Scope: Only exclude if messaged from THIS specific account
                query = query.eq('account_id', accountId);
            } else {
                // Scope: Exclude if messaged from ANY account belonging to this user
                // Need to join with campaigns/social_accounts to get user_id
                const { data: campaigns } = await supabase
                    .from('campaigns')
                    .select('id')
                    .eq('user_id', userId);

                if (campaigns && campaigns.length > 0) {
                    const campaignIds = campaigns.map(c => c.id);
                    query = query.in('campaign_id', campaignIds);
                }
            }

            const { data: contactedLeads, error } = await query;

            if (error) {
                console.error('[DeduplicationService] Error querying contacted leads:', error);
                // On error, return all leads to avoid blocking workflow
                return leadUsernames;
            }

            // Create set of contacted usernames for O(1) lookup
            const contactedSet = new Set(
                (contactedLeads || []).map(log => log.target_username.toLowerCase())
            );

            // Filter out contacted leads
            const filteredLeads = leadUsernames.filter(
                username => !contactedSet.has(username.toLowerCase())
            );

            const removedCount = leadUsernames.length - filteredLeads.length;
            console.log(
                `[DeduplicationService] Filtered ${removedCount} previously contacted leads ` +
                `(${filteredLeads.length}/${leadUsernames.length} remaining)`
            );

            return filteredLeads;

        } catch (error) {
            console.error('[DeduplicationService] Deduplication error:', error);
            // On error, return all leads to avoid blocking workflow
            return leadUsernames;
        }
    }

    /**
     * Get leads from a scraping campaign that haven't been contacted
     * @param {string} scrapingCampaignId - Scraping campaign UUID
     * @param {string} userId - User ID
     * @param {Object} dmConfig - DM configuration
     * @param {string} accountId - Social account ID
     * @param {number} limit - Maximum number of leads to return
     * @returns {Promise<Array>} Array of lead objects
     */
    async getUncontactedLeads(scrapingCampaignId, userId, dmConfig = {}, accountId = null, limit = 1000) {
        try {
            // Get all leads from scraping campaign
            const { data: leads, error: leadsError } = await supabase
                .from('scraping_campaign_leads')
                .select('id, username, profile_data')
                .eq('scraping_campaign_id', scrapingCampaignId)
                .eq('is_filtered', false) // Only non-filtered leads
                .limit(limit);

            if (leadsError) {
                console.error('[DeduplicationService] Error fetching scraping leads:', leadsError);
                return [];
            }

            if (!leads || leads.length === 0) {
                return [];
            }

            // Extract usernames
            const allUsernames = leads.map(lead => lead.username);

            // Filter out contacted ones
            const uncontactedUsernames = await this.filterContactedLeads(
                allUsernames,
                userId,
                dmConfig,
                accountId
            );

            // Create set for fast lookup
            const uncontactedSet = new Set(uncontactedUsernames.map(u => u.toLowerCase()));

            // Return full lead objects for uncontacted leads
            const uncontactedLeads = leads.filter(
                lead => uncontactedSet.has(lead.username.toLowerCase())
            );

            return uncontactedLeads;

        } catch (error) {
            console.error('[DeduplicationService] Error getting uncontacted leads:', error);
            return [];
        }
    }

    /**
     * Check if a workflow has enough uncontacted leads to start DM campaign
     * @param {string} scrapingCampaignId - Scraping campaign UUID
     * @param {string} userId - User ID
     * @param {Object} dmConfig - DM configuration
     * @param {string} accountId - Social account ID
     * @param {number} threshold - Minimum leads required
     * @returns {Promise<Object>} { hasEnough: boolean, count: number }
     */
    async checkLeadThreshold(scrapingCampaignId, userId, dmConfig = {}, accountId = null, threshold = 50) {
        try {
            const uncontactedLeads = await this.getUncontactedLeads(
                scrapingCampaignId,
                userId,
                dmConfig,
                accountId,
                threshold + 100 // Fetch a bit more to be safe
            );

            const count = uncontactedLeads.length;
            const hasEnough = count >= threshold;

            console.log(
                `[DeduplicationService] Threshold check: ${count} uncontacted leads ` +
                `(threshold: ${threshold}, sufficient: ${hasEnough})`
            );

            return {
                hasEnough,
                count,
                leads: uncontactedLeads
            };

        } catch (error) {
            console.error('[DeduplicationService] Error checking threshold:', error);
            return { hasEnough: false, count: 0, leads: [] };
        }
    }
}

// Export singleton instance
const deduplicationService = new DeduplicationService();
export default deduplicationService;
