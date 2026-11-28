/**
 * QuotaManager Service
 *
 * Enforces daily DM quota limits for Infinite Outreach campaigns.
 * Tracks quota remaining, decrements on each DM send, and manages daily resets.
 *
 * Critical: This service is called after EVERY successful DM send to enforce limits.
 */

import { supabase } from '../../config/supabase.js';

class QuotaManager {
    /**
     * Decrement quota after DM(s) sent
     * @param {string} campaignId - Infinite campaign ID
     * @param {number} count - Number of DMs sent (default 1)
     * @returns {Promise<Object>} { remaining, met: boolean, campaign }
     */
    async decrementQuota(campaignId, count = 1) {
        try {
            // Get current campaign state
            const { data: campaign, error: fetchError } = await supabase
                .from('infinite_outreach_campaigns')
                .select('*')
                .eq('id', campaignId)
                .single();

            if (fetchError) {
                throw new Error(`Failed to fetch campaign: ${fetchError.message}`);
            }

            if (!campaign) {
                throw new Error(`Campaign ${campaignId} not found`);
            }

            // Calculate new quota
            const newQuotaRemaining = Math.max(0, campaign.daily_quota_remaining - count);
            const newTotalSent = campaign.total_dms_sent_today + count;
            const quotaMet = newQuotaRemaining <= 0;

            // Update campaign
            const updates = {
                daily_quota_remaining: newQuotaRemaining,
                total_dms_sent_today: newTotalSent,
                updated_at: new Date().toISOString()
            };

            // If quota met, update status
            if (quotaMet && campaign.status !== 'quota_reached') {
                updates.status = 'quota_reached';
            }

            const { data: updatedCampaign, error: updateError } = await supabase
                .from('infinite_outreach_campaigns')
                .update(updates)
                .eq('id', campaignId)
                .select()
                .single();

            if (updateError) {
                throw new Error(`Failed to update campaign quota: ${updateError.message}`);
            }

            // Update daily quota log
            await this._updateQuotaLog(campaign.account_id, campaignId, count);

            console.log(`[QuotaManager] Decremented quota for campaign ${campaignId}: ${count} DMs sent, ${newQuotaRemaining} remaining`);

            return {
                remaining: newQuotaRemaining,
                met: quotaMet,
                campaign: updatedCampaign
            };
        } catch (error) {
            console.error(`[QuotaManager] Error decrementing quota:`, error);
            throw error;
        }
    }

    /**
     * Get current quota status
     * @param {string} campaignId - Infinite campaign ID
     * @returns {Promise<Object>} { target, remaining, sent_today, reset_at, status }
     */
    async getQuotaStatus(campaignId) {
        try {
            const { data: campaign, error } = await supabase
                .from('infinite_outreach_campaigns')
                .select('daily_dm_target, daily_quota_remaining, total_dms_sent_today, quota_reset_at, status')
                .eq('id', campaignId)
                .single();

            if (error) {
                throw new Error(`Failed to fetch quota status: ${error.message}`);
            }

            if (!campaign) {
                throw new Error(`Campaign ${campaignId} not found`);
            }

            return {
                target: campaign.daily_dm_target,
                remaining: campaign.daily_quota_remaining,
                sent_today: campaign.total_dms_sent_today,
                reset_at: campaign.quota_reset_at,
                status: campaign.status,
                percentage_used: Math.round((campaign.total_dms_sent_today / campaign.daily_dm_target) * 100)
            };
        } catch (error) {
            console.error(`[QuotaManager] Error getting quota status:`, error);
            throw error;
        }
    }

    /**
     * Reset quota for campaign (called at midnight UTC)
     * @param {string} campaignId - Infinite campaign ID
     * @returns {Promise<Object>} Updated campaign
     */
    async resetQuota(campaignId) {
        try {
            const { data: campaign, error: fetchError } = await supabase
                .from('infinite_outreach_campaigns')
                .select('*')
                .eq('id', campaignId)
                .single();

            if (fetchError || !campaign) {
                throw new Error(`Campaign ${campaignId} not found`);
            }

            // Calculate next reset time (tomorrow midnight UTC)
            const now = new Date();
            const tomorrowMidnight = new Date(Date.UTC(
                now.getUTCFullYear(),
                now.getUTCMonth(),
                now.getUTCDate() + 1,
                0, 0, 0, 0
            ));

            // Update campaign
            const updates = {
                daily_quota_remaining: campaign.daily_dm_target,
                total_dms_sent_today: 0,
                quota_reset_at: tomorrowMidnight.toISOString(),
                updated_at: new Date().toISOString()
            };

            // If was quota_reached, change back to running
            if (campaign.status === 'quota_reached') {
                updates.status = 'running';
            }

            const { data: updatedCampaign, error: updateError } = await supabase
                .from('infinite_outreach_campaigns')
                .update(updates)
                .eq('id', campaignId)
                .select()
                .single();

            if (updateError) {
                throw new Error(`Failed to reset quota: ${updateError.message}`);
            }

            // Create new quota log entry for today
            await this._createQuotaLogEntry(
                campaign.account_id,
                campaignId,
                campaign.daily_dm_target,
                tomorrowMidnight
            );

            console.log(`[QuotaManager] Reset quota for campaign ${campaignId}: ${campaign.daily_dm_target} DMs available`);

            return updatedCampaign;
        } catch (error) {
            console.error(`[QuotaManager] Error resetting quota:`, error);
            throw error;
        }
    }

    /**
     * Check if quota is met
     * @param {string} campaignId - Infinite campaign ID
     * @returns {Promise<boolean>}
     */
    async isQuotaMet(campaignId) {
        try {
            const { data: campaign, error } = await supabase
                .from('infinite_outreach_campaigns')
                .select('daily_quota_remaining, status')
                .eq('id', campaignId)
                .single();

            if (error || !campaign) {
                console.error(`[QuotaManager] Campaign ${campaignId} not found`);
                return true; // Fail safe: assume quota met if campaign not found
            }

            return campaign.daily_quota_remaining <= 0 || campaign.status === 'quota_reached';
        } catch (error) {
            console.error(`[QuotaManager] Error checking quota:`, error);
            return true; // Fail safe
        }
    }

    /**
     * Reset all campaign quotas (cron job at midnight UTC)
     * @returns {Promise<Object>} { resetCount, errors }
     */
    async resetAllQuotas() {
        try {
            console.log('[QuotaManager] Running daily quota reset for all active campaigns...');

            // Get all campaigns that need reset (running or quota_reached)
            const { data: campaigns, error } = await supabase
                .from('infinite_outreach_campaigns')
                .select('*')
                .in('status', ['running', 'quota_reached']);

            if (error) {
                throw new Error(`Failed to fetch campaigns for reset: ${error.message}`);
            }

            if (!campaigns || campaigns.length === 0) {
                console.log('[QuotaManager] No campaigns to reset');
                return { resetCount: 0, errors: [] };
            }

            console.log(`[QuotaManager] Resetting ${campaigns.length} campaigns...`);

            const errors = [];
            let resetCount = 0;

            // Reset each campaign
            for (const campaign of campaigns) {
                try {
                    await this.resetQuota(campaign.id);
                    resetCount++;
                } catch (error) {
                    console.error(`[QuotaManager] Failed to reset campaign ${campaign.id}:`, error);
                    errors.push({
                        campaignId: campaign.id,
                        error: error.message
                    });
                }
            }

            console.log(`[QuotaManager] Daily quota reset complete: ${resetCount} campaigns reset, ${errors.length} errors`);

            return { resetCount, errors };
        } catch (error) {
            console.error(`[QuotaManager] Error in resetAllQuotas:`, error);
            throw error;
        }
    }

    /**
     * Update daily quota log with new DMs sent
     * @private
     */
    async _updateQuotaLog(accountId, campaignId, dmsSent) {
        try {
            const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

            // Check if entry exists for today
            const { data: existing, error: fetchError } = await supabase
                .from('daily_dm_quota_log')
                .select('*')
                .eq('account_id', accountId)
                .eq('date', today)
                .single();

            if (existing) {
                // Update existing entry
                const newDmsSent = existing.dms_sent + dmsSent;
                const quotaMet = newDmsSent >= existing.daily_target;

                const updates = {
                    dms_sent: newDmsSent,
                    quota_met: quotaMet
                };

                if (quotaMet && !existing.quota_met_at) {
                    updates.quota_met_at = new Date().toISOString();
                }

                await supabase
                    .from('daily_dm_quota_log')
                    .update(updates)
                    .eq('id', existing.id);
            } else {
                // Create new entry (shouldn't happen in normal flow, but handle it)
                await this._createQuotaLogEntry(accountId, campaignId, dmsSent, new Date());
            }
        } catch (error) {
            // Don't throw - quota log is secondary tracking
            console.error(`[QuotaManager] Error updating quota log:`, error);
        }
    }

    /**
     * Create new quota log entry for a date
     * @private
     */
    async _createQuotaLogEntry(accountId, campaignId, dailyTarget, resetAt) {
        try {
            const today = new Date().toISOString().split('T')[0];

            // Check if entry already exists
            const { data: existing } = await supabase
                .from('daily_dm_quota_log')
                .select('id')
                .eq('account_id', accountId)
                .eq('date', today)
                .single();

            if (existing) {
                console.log(`[QuotaManager] Quota log entry already exists for ${accountId} on ${today}`);
                return;
            }

            await supabase
                .from('daily_dm_quota_log')
                .insert({
                    account_id: accountId,
                    campaign_id: campaignId,
                    date: today,
                    daily_target: dailyTarget,
                    dms_sent: 0,
                    quota_met: false,
                    reset_at: resetAt.toISOString()
                });

            console.log(`[QuotaManager] Created quota log entry for ${accountId} on ${today}`);
        } catch (error) {
            console.error(`[QuotaManager] Error creating quota log entry:`, error);
        }
    }

    /**
     * Get quota history for a campaign
     * @param {string} campaignId - Infinite campaign ID
     * @param {number} days - Number of days to fetch (default 30)
     * @returns {Promise<Array>} Quota log entries
     */
    async getQuotaHistory(campaignId, days = 30) {
        try {
            const { data, error } = await supabase
                .from('daily_dm_quota_log')
                .select('*')
                .eq('campaign_id', campaignId)
                .order('date', { ascending: false })
                .limit(days);

            if (error) {
                throw new Error(`Failed to fetch quota history: ${error.message}`);
            }

            return data || [];
        } catch (error) {
            console.error(`[QuotaManager] Error getting quota history:`, error);
            throw error;
        }
    }
}

// Export singleton instance
export default new QuotaManager();
