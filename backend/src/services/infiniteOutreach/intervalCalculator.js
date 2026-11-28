/**
 * Interval Calculator Service
 *
 * Intelligently calculates optimal loop intervals for infinite outreach campaigns
 * based on daily targets and historical performance.
 *
 * Core Strategy: Quota-Driven Dynamic Scheduling
 * - Spreads cycles evenly across 24 hours to meet daily quota
 * - Adapts based on actual lead collection performance
 * - Prevents wasted API calls and optimizes credit usage
 */

import { supabase } from '../../config/supabase.js';

class IntervalCalculator {
    /**
     * Calculate optimal loop interval for campaign
     * @param {object} campaign - Campaign data with daily_dm_target
     * @param {object} performance - Optional historical performance metrics
     * @returns {number} - Optimal interval in hours
     */
    calculateOptimalInterval(campaign, performance = null) {
        const { daily_dm_target } = campaign;

        // 1. Estimate leads per cycle based on historical data or defaults
        const estimated_leads_per_cycle = this._estimateLeadsPerCycle(campaign, performance);

        // 2. Calculate how many cycles needed to meet daily quota
        const cyclesNeeded = Math.ceil(daily_dm_target / estimated_leads_per_cycle);

        // 3. Distribute cycles evenly over 24 hours
        let interval = 24 / cyclesNeeded;

        // 4. Apply safety constraints
        // Min: 2 hours (prevent API spam)
        // Max: 12 hours (ensure at least 2 cycles/day)
        interval = Math.max(2, Math.min(12, interval));

        // 5. Round to nearest 0.5 for cleaner scheduling (2.0, 2.5, 3.0, etc.)
        interval = Math.round(interval * 2) / 2;

        console.log(`[IntervalCalculator] Calculated interval: ${interval}h (target: ${daily_dm_target} DMs, est. ${estimated_leads_per_cycle} leads/cycle, ${cyclesNeeded} cycles needed)`);

        return interval;
    }

    /**
     * Estimate leads per cycle based on historical data or intelligent defaults
     * @private
     * @param {object} campaign - Campaign data
     * @param {object} performance - Performance metrics from recent cycles
     * @returns {number} - Estimated leads per cycle
     */
    _estimateLeadsPerCycle(campaign, performance) {
        // If we have enough historical data (3+ cycles), use rolling average
        if (performance?.avg_leads_per_cycle && performance.cycles_run >= 3) {
            console.log(`[IntervalCalculator] Using historical average: ${performance.avg_leads_per_cycle.toFixed(1)} leads/cycle from ${performance.cycles_run} cycles`);
            return performance.avg_leads_per_cycle;
        }

        // For new campaigns, use intelligent defaults based on source type characteristics
        // These are conservative estimates to avoid over-aggressive scheduling
        const defaultEstimates = {
            hashtag: 30,        // Apify hashtag scraping (paid, moderate yield)
            followers: 50,      // Unipile followers (free, higher cap)
            following: 50,      // Unipile following (free, higher cap)
            contact_list: 40    // Contact lists (depends on list size, usually good yield)
        };

        // TODO: In future, query workflow_audience_sources to get weighted average
        // based on actual source types in this campaign
        // For now, use conservative default
        const defaultEstimate = 35;

        console.log(`[IntervalCalculator] Using default estimate: ${defaultEstimate} leads/cycle (no historical data)`);
        return defaultEstimate;
    }

    /**
     * Adjust interval dynamically during campaign execution
     * Called after each cycle to adapt to actual performance
     *
     * @param {string} campaignId - Campaign ID
     * @returns {Promise<boolean>} - True if interval was adjusted, false otherwise
     */
    async adjustInterval(campaignId) {
        try {
            // 1. Get campaign details
            const campaign = await this._getCampaignWithStats(campaignId);
            if (!campaign) {
                console.error(`[IntervalCalculator] Campaign ${campaignId} not found`);
                return false;
            }

            // 2. Get recent performance metrics
            const performance = await this._getRecentPerformance(campaignId);

            // 3. Calculate new optimal interval
            const newInterval = this.calculateOptimalInterval(campaign, performance);
            const currentInterval = campaign.loop_interval_hours;

            // 4. Only update if interval changed significantly (±1 hour threshold)
            // This prevents constant micro-adjustments
            if (Math.abs(newInterval - currentInterval) >= 1) {
                await this._updateCampaignInterval(campaignId, newInterval);
                console.log(`[IntervalCalculator] ✅ Adjusted interval for campaign ${campaignId}: ${currentInterval}h → ${newInterval}h`);
                return true;
            }

            console.log(`[IntervalCalculator] No adjustment needed for campaign ${campaignId}: ${currentInterval}h (calculated: ${newInterval}h)`);
            return false;

        } catch (error) {
            console.error(`[IntervalCalculator] Error adjusting interval for ${campaignId}:`, error);
            return false;
        }
    }

    /**
     * Get campaign with current stats
     * @private
     */
    async _getCampaignWithStats(campaignId) {
        const { data, error } = await supabase
            .from('infinite_outreach_campaigns')
            .select('id, daily_dm_target, loop_interval_hours, status')
            .eq('id', campaignId)
            .single();

        if (error) {
            console.error('[IntervalCalculator] Error fetching campaign:', error);
            return null;
        }

        return data;
    }

    /**
     * Get recent performance metrics (last 20 cycles for rolling average)
     * @private
     * @param {string} campaignId - Campaign ID
     * @returns {Promise<object|null>} - Performance metrics or null if no data
     */
    async _getRecentPerformance(campaignId) {
        const { data: cycles, error } = await supabase
            .from('infinite_campaign_cycles')
            .select('leads_scraped, dms_sent')
            .eq('campaign_id', campaignId)
            .order('created_at', { ascending: false })
            .limit(20);

        if (error || !cycles || cycles.length === 0) {
            return null;
        }

        // Calculate rolling averages
        const avgLeads = cycles.reduce((sum, c) => sum + (c.leads_scraped || 0), 0) / cycles.length;
        const avgDMs = cycles.reduce((sum, c) => sum + (c.dms_sent || 0), 0) / cycles.length;

        return {
            avg_leads_per_cycle: avgLeads,
            avg_dms_per_cycle: avgDMs,
            cycles_run: cycles.length
        };
    }

    /**
     * Update campaign's loop interval
     * @private
     */
    async _updateCampaignInterval(campaignId, newInterval) {
        const { error } = await supabase
            .from('infinite_outreach_campaigns')
            .update({
                loop_interval_hours: newInterval,
                updated_at: new Date().toISOString()
            })
            .eq('id', campaignId);

        if (error) {
            console.error('[IntervalCalculator] Error updating interval:', error);
            throw error;
        }
    }

    /**
     * Get recommended interval for display purposes (without saving)
     * Useful for showing users what interval will be used before campaign starts
     *
     * @param {number} dailyDmTarget - Daily DM target
     * @returns {number} - Recommended interval in hours
     */
    getRecommendedInterval(dailyDmTarget) {
        return this.calculateOptimalInterval({ daily_dm_target: dailyDmTarget });
    }
}

// Export singleton instance
export default new IntervalCalculator();
