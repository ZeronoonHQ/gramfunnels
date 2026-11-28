/**
 * Daily Limits Service
 *
 * Tracks and enforces per-campaign daily limits for:
 *   - Posts checked
 *   - Events collected
 *   - Leads sent to AI qualification
 *   - Leads successfully qualified (success limit)
 *
 * All limits are stored in linkedin_intent_daily_campaign_limits.
 * Rows are created on-demand (upsert) and purged after 7 days via reset_daily_campaign_limits().
 */

import { supabase } from '../../../config/supabase.js';
import { CONFIG } from '../config.js';

// ============================================================
// Public API
// ============================================================

/**
 * Upsert today's limits row for a campaign and return it.
 * @param {string} campaignId
 * @returns {Promise<object>}
 */
export async function getOrCreateTodayLimits(campaignId) {
    const today = new Date().toISOString().split('T')[0];

    const { error: upsertError } = await supabase
        .from('linkedin_intent_daily_campaign_limits')
        .upsert({ campaign_id: campaignId, date: today }, { onConflict: 'campaign_id,date' });

    if (upsertError) {
        throw new Error(`[DailyLimits] Failed to upsert limits row: ${upsertError.message}`);
    }

    const { data, error } = await supabase
        .from('linkedin_intent_daily_campaign_limits')
        .select('*')
        .eq('campaign_id', campaignId)
        .eq('date', today)
        .single();

    if (error) {
        throw new Error(`[DailyLimits] Failed to fetch limits row: ${error.message}`);
    }

    return data;
}

/**
 * Check whether the campaign has hit its daily posts-checked limit.
 * @param {string} campaignId
 * @param {object} campaign - Campaign record (must include daily_max_posts_checked)
 * @returns {Promise<{blocked: boolean, reason: string, remaining: number}>}
 */
export async function checkPostsLimit(campaignId, campaign) {
    try {
        const limits = await getOrCreateTodayLimits(campaignId);

        const userLimit = campaign.daily_max_posts_checked ?? CONFIG.DAILY_LIMITS.DEFAULT_DAILY_MAX_POSTS_CHECKED;
        const effectiveLimit = Math.min(userLimit, CONFIG.DAILY_LIMITS.HARD_MAX_POSTS_PER_DAY);
        const checked = limits.posts_checked_today ?? 0;

        if (checked >= effectiveLimit) {
            return {
                blocked: true,
                reason: `Daily posts-checked limit reached (${checked}/${effectiveLimit})`,
                remaining: 0
            };
        }

        return { blocked: false, reason: null, remaining: effectiveLimit - checked };
    } catch (error) {
        console.error(`[DailyLimits] checkPostsLimit error for ${campaignId}:`, error.message);
        return { blocked: false, reason: null, remaining: Infinity };
    }
}

/**
 * Check whether the campaign has hit its daily events-collected limit.
 * @param {string} campaignId
 * @param {object} campaign
 * @returns {Promise<{blocked: boolean, reason: string, remaining: number}>}
 */
export async function checkEventsLimit(campaignId, campaign) {
    try {
        const limits = await getOrCreateTodayLimits(campaignId);

        const userLimit = campaign.daily_max_events_checked ?? CONFIG.DAILY_LIMITS.DEFAULT_DAILY_MAX_EVENTS_CHECKED;
        const effectiveLimit = Math.min(userLimit, CONFIG.DAILY_LIMITS.HARD_MAX_EVENTS_PER_DAY);
        const collected = limits.events_collected_today ?? 0;

        if (collected >= effectiveLimit) {
            return {
                blocked: true,
                reason: `Daily events-collected limit reached (${collected}/${effectiveLimit})`,
                remaining: 0
            };
        }

        return { blocked: false, reason: null, remaining: effectiveLimit - collected };
    } catch (error) {
        console.error(`[DailyLimits] checkEventsLimit error for ${campaignId}:`, error.message);
        return { blocked: false, reason: null, remaining: Infinity };
    }
}

/**
 * Check whether the campaign has hit its daily AI-qualification limit.
 * @param {string} campaignId
 * @param {object} campaign
 * @returns {Promise<{blocked: boolean, reason: string, remaining: number}>}
 */
export async function checkAILimit(campaignId, campaign) {
    try {
        const limits = await getOrCreateTodayLimits(campaignId);

        const limit = campaign.daily_ai_qualification_limit ?? CONFIG.DAILY_LIMITS.DEFAULT_DAILY_AI_QUALIFICATION_LIMIT;
        const sent = limits.leads_sent_to_ai_today ?? 0;

        if (sent >= limit) {
            return {
                blocked: true,
                reason: `Daily AI qualification limit reached (${sent}/${limit}). Remaining leads will be processed tomorrow.`,
                remaining: 0
            };
        }

        return { blocked: false, reason: null, remaining: limit - sent };
    } catch (error) {
        console.error(`[DailyLimits] checkAILimit error for ${campaignId}:`, error.message);
        return { blocked: false, reason: null, remaining: Infinity };
    }
}

/**
 * Check whether the campaign has hit its success limit
 * (target = senderAccount.daily_connection_limit × SUCCESS_LIMIT_BUFFER_MULTIPLIER).
 * This is always auto-calculated — never user-configurable.
 *
 * @param {string} campaignId
 * @param {object} campaign
 * @param {object} senderAccount - Must include daily_connection_limit
 * @returns {Promise<{blocked: boolean, reason: string}>}
 */
export async function checkSuccessLimit(campaignId, campaign, senderAccount) {
    try {
        const limits = await getOrCreateTodayLimits(campaignId);

        const dailyConnectionLimit = senderAccount?.daily_connection_limit ?? CONFIG.DEFAULT_DAILY_CONNECTION_LIMIT;
        const target = Math.ceil(dailyConnectionLimit * CONFIG.DAILY_LIMITS.SUCCESS_LIMIT_BUFFER_MULTIPLIER);
        const qualified = limits.leads_qualified_today ?? 0;

        if (qualified >= target) {
            return {
                blocked: true,
                reason: `Daily success limit reached (${qualified}/${target} leads qualified)`
            };
        }

        return { blocked: false, reason: null };
    } catch (error) {
        console.error(`[DailyLimits] checkSuccessLimit error for ${campaignId}:`, error.message);
        return { blocked: false, reason: null };
    }
}

// ============================================================
// Increment helpers
// ============================================================

/**
 * Increment posts_checked_today counter.
 * @param {string} campaignId
 * @param {number} count
 */
export async function incrementPostsChecked(campaignId, count = 1) {
    await _increment(campaignId, 'posts_checked_today', count);
}

/**
 * Increment events_collected_today counter.
 * @param {string} campaignId
 * @param {number} count
 */
export async function incrementEventsCollected(campaignId, count = 1) {
    await _increment(campaignId, 'events_collected_today', count);
}

/**
 * Increment leads_scored_today counter.
 * @param {string} campaignId
 * @param {number} count
 */
export async function incrementLeadsScored(campaignId, count = 1) {
    await _increment(campaignId, 'leads_scored_today', count);
}

/**
 * Increment leads_sent_to_ai_today counter.
 * @param {string} campaignId
 * @param {number} count
 */
export async function incrementLeadsSentToAI(campaignId, count = 1) {
    await _increment(campaignId, 'leads_sent_to_ai_today', count);
}

/**
 * Increment leads_qualified_today counter.
 * Also sets success_limit_reached flag if the target has been met.
 *
 * @param {string} campaignId
 * @param {number} count
 * @param {object} [senderAccount] - Pass to auto-set success_limit_reached flag
 */
export async function incrementLeadsQualified(campaignId, count = 1, senderAccount = null) {
    const newTotal = await _increment(campaignId, 'leads_qualified_today', count);

    if (senderAccount) {
        const dailyConnectionLimit = senderAccount.daily_connection_limit ?? CONFIG.DEFAULT_DAILY_CONNECTION_LIMIT;
        const target = Math.ceil(dailyConnectionLimit * CONFIG.DAILY_LIMITS.SUCCESS_LIMIT_BUFFER_MULTIPLIER);

        if (newTotal >= target) {
            const today = new Date().toISOString().split('T')[0];
            await supabase
                .from('linkedin_intent_daily_campaign_limits')
                .update({ success_limit_reached: true, updated_at: new Date().toISOString() })
                .eq('campaign_id', campaignId)
                .eq('date', today);
        }
    }
}

// ============================================================
// Private helpers
// ============================================================

/**
 * Call the increment_daily_campaign_counter RPC.
 * @param {string} campaignId
 * @param {string} field
 * @param {number} delta
 * @returns {Promise<number>} - New value of the counter
 */
async function _increment(campaignId, field, delta = 1) {
    try {
        const { data, error } = await supabase.rpc('increment_daily_campaign_counter', {
            p_campaign_id: campaignId,
            p_field: field,
            p_delta: delta
        });

        if (error) {
            console.error(`[DailyLimits] RPC increment error (${field}):`, error.message);
            return 0;
        }

        return data ?? 0;
    } catch (error) {
        console.error(`[DailyLimits] _increment error (${field}):`, error.message);
        return 0;
    }
}

export default {
    getOrCreateTodayLimits,
    checkPostsLimit,
    checkEventsLimit,
    checkAILimit,
    checkSuccessLimit,
    incrementPostsChecked,
    incrementEventsCollected,
    incrementLeadsScored,
    incrementLeadsSentToAI,
    incrementLeadsQualified
};
