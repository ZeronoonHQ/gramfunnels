/**
 * CreditGuard Service
 *
 * Monitors user lead credits and pauses/resumes infinite outreach campaigns
 * when credits are exhausted or become available.
 *
 * Called before every Apify scraping job in the loop coordinator.
 */

import { supabase } from '../../config/supabase.js';
import { getCreditBalance } from '../creditsService.js';

class CreditGuard {
    /**
     * Check if user has sufficient lead credits before scraping
     * @param {string} userId - User ID
     * @param {number} estimatedLeads - Estimated number of leads to scrape
     * @returns {Promise<Object>} { hasCredits: boolean, available: number, total: number, used: number }
     */
    async checkCredits(userId, estimatedLeads) {
        try {
            const balance = await getCreditBalance(userId);

            const hasCredits = balance.available >= estimatedLeads;

            if (!hasCredits) {
                console.warn(
                    `[CreditGuard] Insufficient credits for user ${userId}. ` +
                    `Available: ${balance.available}, Required: ${estimatedLeads}`
                );
            } else {
                console.log(
                    `[CreditGuard] Credits check passed for user ${userId}. ` +
                    `Available: ${balance.available}, Required: ${estimatedLeads}`
                );
            }

            return {
                hasCredits,
                available: balance.available,
                total: balance.total,
                used: balance.used,
                plan_type: balance.plan_type
            };
        } catch (error) {
            console.error(`[CreditGuard] Error checking credits:`, error);
            // Fail safe: assume no credits on error
            return {
                hasCredits: false,
                available: 0,
                total: 0,
                used: 0,
                error: error.message
            };
        }
    }

    /**
     * Pause campaign due to insufficient credits
     * @param {string} campaignId - Infinite campaign ID
     * @param {string} reason - Pause reason (e.g., 'Insufficient lead credits')
     * @returns {Promise<Object>} Updated campaign
     */
    async pauseCampaignDueToCredits(campaignId, reason = 'Insufficient lead credits') {
        try {
            console.log(`[CreditGuard] Pausing campaign ${campaignId}: ${reason}`);

            // Get campaign details
            const { data: campaign, error: fetchError } = await supabase
                .from('infinite_outreach_campaigns')
                .select('*, workflows(*)')
                .eq('id', campaignId)
                .single();

            if (fetchError || !campaign) {
                throw new Error(`Campaign ${campaignId} not found`);
            }

            // Don't pause if already paused or stopped
            if (['paused', 'stopped'].includes(campaign.status)) {
                console.log(`[CreditGuard] Campaign ${campaignId} already ${campaign.status}`);
                return campaign;
            }

            // Update campaign status to paused
            const { data: updatedCampaign, error: updateError } = await supabase
                .from('infinite_outreach_campaigns')
                .update({
                    status: 'paused',
                    stopped_at: new Date().toISOString(),
                    updated_at: new Date().toISOString()
                })
                .eq('id', campaignId)
                .select()
                .single();

            if (updateError) {
                throw new Error(`Failed to pause campaign: ${updateError.message}`);
            }

            // Create in-app notification for user
            await this._createNotification(
                campaign.user_id,
                campaignId,
                'campaign_paused',
                'Infinite Campaign Paused - Credits Exhausted',
                `Your campaign "${campaign.name}" has been paused because you've run out of lead credits. Add more credits to resume.`,
                { reason, available_credits: 0 }
            );

            console.log(`[CreditGuard] Campaign ${campaignId} paused successfully`);

            return updatedCampaign;
        } catch (error) {
            console.error(`[CreditGuard] Error pausing campaign:`, error);
            throw error;
        }
    }

    /**
     * Resume campaign when credits become available
     * @param {string} campaignId - Infinite campaign ID
     * @returns {Promise<Object>} Updated campaign
     */
    async resumeCampaignWithCredits(campaignId) {
        try {
            console.log(`[CreditGuard] Attempting to resume campaign ${campaignId}`);

            // Get campaign details
            const { data: campaign, error: fetchError } = await supabase
                .from('infinite_outreach_campaigns')
                .select('*')
                .eq('id', campaignId)
                .single();

            if (fetchError || !campaign) {
                throw new Error(`Campaign ${campaignId} not found`);
            }

            // Only resume if currently paused
            if (campaign.status !== 'paused') {
                throw new Error(`Campaign status is ${campaign.status}, cannot resume`);
            }

            // Check if user has credits now
            const { hasCredits, available } = await this.checkCredits(campaign.user_id, 50); // Check for at least 50 credits

            if (!hasCredits) {
                throw new Error(`Still insufficient credits. Available: ${available}, Required: at least 50`);
            }

            // Update campaign status to running
            const { data: updatedCampaign, error: updateError } = await supabase
                .from('infinite_outreach_campaigns')
                .update({
                    status: 'running',
                    stopped_at: null,
                    updated_at: new Date().toISOString()
                })
                .eq('id', campaignId)
                .select()
                .single();

            if (updateError) {
                throw new Error(`Failed to resume campaign: ${updateError.message}`);
            }

            // Create notification
            await this._createNotification(
                campaign.user_id,
                campaignId,
                'campaign_resumed',
                'Infinite Campaign Resumed',
                `Your campaign "${campaign.name}" has been resumed. You now have ${available} lead credits available.`,
                { available_credits: available }
            );

            console.log(`[CreditGuard] Campaign ${campaignId} resumed successfully`);

            return updatedCampaign;
        } catch (error) {
            console.error(`[CreditGuard] Error resuming campaign:`, error);
            throw error;
        }
    }

    /**
     * Get all campaigns paused due to credits for a user
     * @param {string} userId - User ID
     * @returns {Promise<Array>} Paused campaigns
     */
    async getPausedCampaigns(userId) {
        try {
            const { data, error } = await supabase
                .from('infinite_outreach_campaigns')
                .select('*')
                .eq('user_id', userId)
                .eq('status', 'paused')
                .order('stopped_at', { ascending: false });

            if (error) {
                throw new Error(`Failed to fetch paused campaigns: ${error.message}`);
            }

            return data || [];
        } catch (error) {
            console.error(`[CreditGuard] Error getting paused campaigns:`, error);
            throw error;
        }
    }

    /**
     * Auto-resume paused campaigns when user adds credits
     * Called after user purchases credits
     * @param {string} userId - User ID
     * @returns {Promise<Object>} { resumedCount, errors }
     */
    async autoResumePausedCampaigns(userId) {
        try {
            console.log(`[CreditGuard] Checking for paused campaigns to auto-resume for user ${userId}`);

            // Get user's current credit balance
            const balance = await getCreditBalance(userId);

            if (balance.available < 50) {
                console.log(`[CreditGuard] Insufficient credits (${balance.available}) to auto-resume campaigns`);
                return { resumedCount: 0, errors: [] };
            }

            // Get paused campaigns
            const pausedCampaigns = await this.getPausedCampaigns(userId);

            if (pausedCampaigns.length === 0) {
                console.log(`[CreditGuard] No paused campaigns found for user ${userId}`);
                return { resumedCount: 0, errors: [] };
            }

            console.log(`[CreditGuard] Found ${pausedCampaigns.length} paused campaigns. Attempting to resume...`);

            const errors = [];
            let resumedCount = 0;

            for (const campaign of pausedCampaigns) {
                try {
                    await this.resumeCampaignWithCredits(campaign.id);
                    resumedCount++;
                } catch (error) {
                    console.error(`[CreditGuard] Failed to resume campaign ${campaign.id}:`, error);
                    errors.push({
                        campaignId: campaign.id,
                        campaignName: campaign.name,
                        error: error.message
                    });
                }
            }

            console.log(`[CreditGuard] Auto-resume complete: ${resumedCount} campaigns resumed, ${errors.length} errors`);

            return { resumedCount, errors };
        } catch (error) {
            console.error(`[CreditGuard] Error in autoResumePausedCampaigns:`, error);
            throw error;
        }
    }

    /**
     * Create in-app notification for user
     * @private
     */
    async _createNotification(userId, campaignId, type, title, message, metadata = {}) {
        try {
            // Check if notifications table exists
            const { data: tableExists } = await supabase
                .from('information_schema.tables')
                .select('table_name')
                .eq('table_schema', 'public')
                .eq('table_name', 'notifications')
                .single();

            if (!tableExists) {
                console.warn('[CreditGuard] Notifications table does not exist. Skipping notification creation.');
                return;
            }

            await supabase
                .from('notifications')
                .insert({
                    user_id: userId,
                    type,
                    title,
                    message,
                    metadata: {
                        campaign_id: campaignId,
                        ...metadata
                    },
                    read: false,
                    created_at: new Date().toISOString()
                });

            console.log(`[CreditGuard] Created notification for user ${userId}: ${title}`);
        } catch (error) {
            // Don't throw - notifications are nice-to-have
            console.error(`[CreditGuard] Error creating notification:`, error);
        }
    }

    /**
     * Check if campaign should be paused before scraping
     * This is the main method called by loopCoordinator before each scraping cycle
     * @param {string} campaignId - Infinite campaign ID
     * @param {number} estimatedLeads - Estimated leads to scrape
     * @returns {Promise<Object>} { canProceed: boolean, reason?: string, available?: number }
     */
    async validateCreditsForCycle(campaignId, estimatedLeads) {
        try {
            // Get campaign to get user_id
            const { data: campaign, error } = await supabase
                .from('infinite_outreach_campaigns')
                .select('user_id, name')
                .eq('id', campaignId)
                .single();

            if (error || !campaign) {
                return {
                    canProceed: false,
                    reason: 'Campaign not found',
                    available: 0
                };
            }

            // Check credits
            const creditCheck = await this.checkCredits(campaign.user_id, estimatedLeads);

            if (!creditCheck.hasCredits) {
                // Pause campaign
                await this.pauseCampaignDueToCredits(
                    campaignId,
                    `Insufficient credits. Available: ${creditCheck.available}, Required: ${estimatedLeads}`
                );

                return {
                    canProceed: false,
                    reason: 'insufficient_credits',
                    available: creditCheck.available,
                    required: estimatedLeads
                };
            }

            return {
                canProceed: true,
                available: creditCheck.available,
                required: estimatedLeads
            };
        } catch (error) {
            console.error(`[CreditGuard] Error validating credits for cycle:`, error);
            return {
                canProceed: false,
                reason: 'validation_error',
                error: error.message
            };
        }
    }
}

// Export singleton instance
export default new CreditGuard();
