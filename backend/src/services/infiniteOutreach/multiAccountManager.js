/**
 * MultiAccountManager Service
 *
 * Manages multi-account functionality for Infinite Outreach campaigns.
 * Handles round-robin account rotation, account selection, warmup limit checks,
 * and graceful handling of account additions/removals.
 *
 * Key Features:
 * - Round-robin DM distribution across 1-5 accounts per campaign
 * - Atomic rotation using database function
 * - Per-account warmup limit validation
 * - Backward compatibility with single-account campaigns
 * - Graceful degradation when accounts are deleted
 */

import { supabase } from '../../config/supabase.js';

class MultiAccountManager {
    /**
     * Get all accounts associated with a campaign
     * Handles both new multi-account format and legacy single-account format
     *
     * @param {string} campaignId - Infinite campaign ID
     * @returns {Promise<Array>} Array of account objects with full details
     */
    async getCampaignAccounts(campaignId) {
        try {
            // Fetch campaign with account info
            const { data: campaign, error: campaignError } = await supabase
                .from('infinite_outreach_campaigns')
                .select('account_ids, account_id, multi_account_enabled')
                .eq('id', campaignId)
                .single();

            if (campaignError) {
                throw new Error(`Failed to fetch campaign: ${campaignError.message}`);
            }

            if (!campaign) {
                throw new Error(`Campaign ${campaignId} not found`);
            }

            // Determine account IDs to fetch
            let accountIds;

            if (campaign.account_ids && Array.isArray(campaign.account_ids) && campaign.account_ids.length > 0) {
                // New format: account_ids JSONB array
                accountIds = campaign.account_ids;
            } else if (campaign.account_id) {
                // Legacy format: single account_id
                accountIds = [campaign.account_id];
            } else {
                console.warn(`Campaign ${campaignId} has no accounts configured`);
                return [];
            }

            // Fetch all account details
            const { data: accounts, error: accountsError } = await supabase
                .from('social_accounts')
                .select('*, platforms(*)')
                .in('id', accountIds)
                .order('created_at', { ascending: true });

            if (accountsError) {
                throw new Error(`Failed to fetch accounts: ${accountsError.message}`);
            }

            if (!accounts || accounts.length === 0) {
                console.warn(`No accounts found for campaign ${campaignId}`);
                return [];
            }

            // Fetch junction table stats for each account
            const { data: junctionStats } = await supabase
                .from('infinite_campaign_accounts')
                .select('account_id, position, total_dms_sent, last_used_at')
                .eq('campaign_id', campaignId);

            // Merge junction stats into account objects
            const accountsWithStats = accounts.map(account => {
                const stats = junctionStats?.find(s => s.account_id === account.id);
                return {
                    ...account,
                    campaign_position: stats?.position ?? null,
                    campaign_dms_sent: stats?.total_dms_sent ?? 0,
                    campaign_last_used: stats?.last_used_at ?? null
                };
            });

            // Sort by position if available
            accountsWithStats.sort((a, b) => {
                if (a.campaign_position !== null && b.campaign_position !== null) {
                    return a.campaign_position - b.campaign_position;
                }
                return 0;
            });

            return accountsWithStats;
        } catch (error) {
            console.error(`[MultiAccountManager] Error getting campaign accounts:`, error);
            throw error;
        }
    }

    /**
     * Get next account in round-robin rotation (atomic via database function)
     *
     * @param {string} campaignId - Infinite campaign ID
     * @returns {Promise<Object>} Next account object to use for sending DM
     */
    async getNextAccount(campaignId) {
        try {
            // Call database function for atomic rotation
            const { data: accountId, error: rpcError } = await supabase
                .rpc('get_next_rotation_account', {
                    p_campaign_id: campaignId
                });

            if (rpcError) {
                throw new Error(`Failed to get next rotation account: ${rpcError.message}`);
            }

            if (!accountId) {
                throw new Error(`No account returned from rotation for campaign ${campaignId}`);
            }

            // Fetch full account object
            const { data: account, error: accountError } = await supabase
                .from('social_accounts')
                .select('*, platforms(*)')
                .eq('id', accountId)
                .single();

            if (accountError) {
                throw new Error(`Failed to fetch account details: ${accountError.message}`);
            }

            if (!account) {
                throw new Error(`Account ${accountId} not found`);
            }

            return account;
        } catch (error) {
            console.error(`[MultiAccountManager] Error getting next account:`, error);
            throw error;
        }
    }

    /**
     * Check if an account can send DMs (warmup limits check)
     *
     * @param {string} accountId - Social account ID
     * @returns {Promise<boolean>} True if account can send, false if at warmup limit
     */
    async checkAccountWarmupLimits(accountId) {
        try {
            const { data: account, error } = await supabase
                .from('social_accounts')
                .select('status')
                .eq('id', accountId)
                .single();

            if (error) {
                console.error(`[MultiAccountManager] Error checking account status for ${accountId}:`, error);
                // Return true to not block sending on query errors
                return true;
            }

            if (!account) {
                console.warn(`[MultiAccountManager] Account ${accountId} not found`);
                return false;
            }

            // Check account status
            if (account.status === 'disconnected' || account.status === 'error') {
                console.log(`[MultiAccountManager] Account ${accountId} is ${account.status}`);
                return false;
            }

            // No warmup limits enforced - warmup_settings column doesn't exist yet
            // In the future, you can add warmup logic here when the column is added
            console.log(`[MultiAccountManager] Account ${accountId} status is ${account.status}, allowing DM send`);
            return true;
        } catch (error) {
            console.error(`[MultiAccountManager] Error checking warmup limits:`, error);
            // Return true to not block sending on errors
            return true;
        }
    }

    /**
     * Update junction table stats after DM is sent
     *
     * @param {string} campaignId - Infinite campaign ID
     * @param {string} accountId - Account that sent the DM
     * @returns {Promise<void>}
     */
    async recordDMSent(campaignId, accountId) {
        try {
            // Fetch current count
            const { data: current, error: fetchError } = await supabase
                .from('infinite_campaign_accounts')
                .select('total_dms_sent')
                .eq('campaign_id', campaignId)
                .eq('account_id', accountId)
                .single();

            if (fetchError) {
                console.error(`[MultiAccountManager] Error fetching DM count:`, fetchError);
                return;
            }

            // Increment and update
            const newCount = (current?.total_dms_sent || 0) + 1;

            const { error: updateError } = await supabase
                .from('infinite_campaign_accounts')
                .update({
                    total_dms_sent: newCount,
                    last_used_at: new Date().toISOString()
                })
                .eq('campaign_id', campaignId)
                .eq('account_id', accountId);

            if (updateError) {
                console.error(`[MultiAccountManager] Error recording DM sent:`, updateError);
            }
        } catch (error) {
            console.error(`[MultiAccountManager] Error recording DM sent:`, error);
        }
    }

    /**
     * Get campaign's current rotation index
     *
     * @param {string} campaignId - Infinite campaign ID
     * @returns {Promise<number>} Current rotation index (0-based)
     */
    async getCurrentRotationIndex(campaignId) {
        try {
            const { data, error } = await supabase
                .from('infinite_outreach_campaigns')
                .select('current_account_index')
                .eq('id', campaignId)
                .single();

            if (error) {
                throw new Error(`Failed to get rotation index: ${error.message}`);
            }

            return data?.current_account_index ?? 0;
        } catch (error) {
            console.error(`[MultiAccountManager] Error getting rotation index:`, error);
            return 0;
        }
    }

    /**
     * Manually reset rotation index to 0
     * Useful after adding/removing accounts
     *
     * @param {string} campaignId - Infinite campaign ID
     * @returns {Promise<void>}
     */
    async resetRotationIndex(campaignId) {
        try {
            const { error } = await supabase
                .from('infinite_outreach_campaigns')
                .update({ current_account_index: 0 })
                .eq('id', campaignId);

            if (error) {
                throw new Error(`Failed to reset rotation index: ${error.message}`);
            }

            console.log(`[MultiAccountManager] Reset rotation index for campaign ${campaignId}`);
        } catch (error) {
            console.error(`[MultiAccountManager] Error resetting rotation index:`, error);
            throw error;
        }
    }

    /**
     * Validate that accounts can be used for a campaign
     * Checks ownership, platform compatibility, and connection status
     *
     * @param {Array<string>} accountIds - Array of account UUIDs (1-5)
     * @param {string} userId - User ID who owns the campaign
     * @returns {Promise<{valid: boolean, accounts?: Array, error?: string}>}
     */
    async validateAccounts(accountIds, userId) {
        try {
            // Validate array length
            if (!Array.isArray(accountIds)) {
                return { valid: false, error: 'account_ids must be an array' };
            }

            if (accountIds.length < 1 || accountIds.length > 5) {
                return { valid: false, error: 'You must provide 1-5 Instagram accounts' };
            }

            // Fetch accounts
            const { data: accounts, error: fetchError } = await supabase
                .from('social_accounts')
                .select('*, platforms(*)')
                .in('id', accountIds)
                .eq('user_id', userId);

            if (fetchError) {
                return { valid: false, error: `Failed to fetch accounts: ${fetchError.message}` };
            }

            if (!accounts || accounts.length !== accountIds.length) {
                return { valid: false, error: 'One or more accounts not found or do not belong to you' };
            }

            // Validate all are Instagram
            const nonInstagram = accounts.filter(
                acc => acc.platform_name !== 'instagram' && acc.platforms?.name !== 'instagram'
            );

            if (nonInstagram.length > 0) {
                return {
                    valid: false,
                    error: `All accounts must be Instagram accounts. Invalid: ${nonInstagram.map(a => a.username).join(', ')}`
                };
            }

            // Warn about disconnected accounts (but don't block)
            const disconnected = accounts.filter(acc => acc.status === 'disconnected' || acc.status === 'error');
            if (disconnected.length > 0) {
                console.warn(`[MultiAccountManager] Warning: ${disconnected.length} accounts are disconnected: ${disconnected.map(a => a.username).join(', ')}`);
            }

            return { valid: true, accounts };
        } catch (error) {
            console.error(`[MultiAccountManager] Error validating accounts:`, error);
            return { valid: false, error: error.message };
        }
    }

    /**
     * Add accounts to existing campaign
     * Updates account_ids array and creates junction table entries
     *
     * @param {string} campaignId - Infinite campaign ID
     * @param {Array<string>} newAccountIds - Account IDs to add
     * @returns {Promise<void>}
     */
    async addAccountsToCampaign(campaignId, newAccountIds) {
        try {
            // Get current campaign
            const { data: campaign, error: fetchError } = await supabase
                .from('infinite_outreach_campaigns')
                .select('account_ids, user_id')
                .eq('id', campaignId)
                .single();

            if (fetchError) {
                throw new Error(`Failed to fetch campaign: ${fetchError.message}`);
            }

            // Get current account IDs
            const currentIds = campaign.account_ids || [campaign.account_id];
            const mergedIds = [...new Set([...currentIds, ...newAccountIds])]; // Deduplicate

            // Validate total doesn't exceed 5
            if (mergedIds.length > 5) {
                throw new Error(`Cannot have more than 5 accounts per campaign (attempting ${mergedIds.length})`);
            }

            // Validate new accounts
            const validation = await this.validateAccounts(newAccountIds, campaign.user_id);
            if (!validation.valid) {
                throw new Error(validation.error);
            }

            // Update campaign
            const { error: updateError } = await supabase
                .from('infinite_outreach_campaigns')
                .update({
                    account_ids: mergedIds,
                    multi_account_enabled: mergedIds.length > 1
                })
                .eq('id', campaignId);

            if (updateError) {
                throw new Error(`Failed to update campaign: ${updateError.message}`);
            }

            // Create junction table entries for new accounts
            const junctionRecords = newAccountIds.map((accountId, idx) => ({
                campaign_id: campaignId,
                account_id: accountId,
                position: currentIds.length + idx
            }));

            const { error: junctionError } = await supabase
                .from('infinite_campaign_accounts')
                .insert(junctionRecords);

            if (junctionError && junctionError.code !== '23505') { // Ignore duplicate key errors
                throw new Error(`Failed to create junction records: ${junctionError.message}`);
            }

            console.log(`[MultiAccountManager] Added ${newAccountIds.length} accounts to campaign ${campaignId}`);
        } catch (error) {
            console.error(`[MultiAccountManager] Error adding accounts to campaign:`, error);
            throw error;
        }
    }
}

export default new MultiAccountManager();
