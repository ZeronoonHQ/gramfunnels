/**
 * Rate Limiter Utilities
 *
 * Track API usage against watcher account limits and enforce cooldowns
 */

import { supabase } from '../../../config/supabase.js';
import { CONFIG } from '../config.js';

/**
 * Check if watcher account has capacity for a specific action
 * @param {string} accountId - Watcher account ID
 * @param {string} actionType - 'search', 'profile_view', or 'post_fetch'
 * @returns {Promise<{hasCapacity: boolean, remaining: number}>}
 */
export async function checkAccountCapacity(accountId, actionType) {
    const { data: account, error } = await supabase
        .from('linkedin_intent_watcher_accounts')
        .select('*')
        .eq('id', accountId)
        .single();

    if (error || !account) {
        throw new Error(`Watcher account not found: ${accountId}`);
    }

    let currentCount, dailyLimit;

    switch (actionType) {
        case 'search':
            currentCount = account.search_count_today;
            dailyLimit = account.daily_search_limit;
            break;
        case 'profile_view':
            currentCount = account.profile_view_count_today;
            dailyLimit = account.daily_profile_view_limit;
            break;
        case 'post_fetch':
            currentCount = account.post_fetch_count_today;
            dailyLimit = account.daily_post_fetch_limit;
            break;
        default:
            throw new Error(`Unknown action type: ${actionType}`);
    }

    const remaining = dailyLimit - currentCount;
    const hasCapacity = remaining > 0;

    return { hasCapacity, remaining };
}

/**
 * Increment usage counter for watcher account
 * @param {string} accountId - Watcher account ID
 * @param {string} actionType - 'search', 'profile_view', or 'post_fetch'
 * @param {number} count - Number to increment by (default: 1)
 * @returns {Promise<void>}
 */
export async function incrementUsageCounter(accountId, actionType, count = 1) {
    let columnName;

    switch (actionType) {
        case 'search':
            columnName = 'search_count_today';
            break;
        case 'profile_view':
            columnName = 'profile_view_count_today';
            break;
        case 'post_fetch':
            columnName = 'post_fetch_count_today';
            break;
        default:
            throw new Error(`Unknown action type: ${actionType}`);
    }

    // Atomic increment using Postgres
    const { error } = await supabase
        .rpc('increment_watcher_usage', {
            account_id: accountId,
            column_name: columnName,
            increment_by: count
        });

    if (error) {
        // Fallback to manual increment if RPC doesn't exist
        const { data: account } = await supabase
            .from('linkedin_intent_watcher_accounts')
            .select(columnName)
            .eq('id', accountId)
            .single();

        if (account) {
            await supabase
                .from('linkedin_intent_watcher_accounts')
                .update({
                    [columnName]: account[columnName] + count,
                    updated_at: new Date().toISOString()
                })
                .eq('id', accountId);
        }
    }
}

/**
 * Set account on cooldown
 * @param {string} accountId - Watcher account ID
 * @param {number} durationMinutes - Cooldown duration in minutes
 * @param {string} reason - Reason for cooldown
 * @returns {Promise<void>}
 */
export async function setAccountCooldown(accountId, durationMinutes = CONFIG.WATCHER_COOLDOWN_DURATION_MINUTES, reason = null) {
    const cooldownUntil = new Date();
    cooldownUntil.setMinutes(cooldownUntil.getMinutes() + durationMinutes);

    const { error } = await supabase
        .from('linkedin_intent_watcher_accounts')
        .update({
            cooldown_until: cooldownUntil.toISOString(),
            next_available_at: cooldownUntil.toISOString(),
            last_error_message: reason,
            last_error_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        })
        .eq('id', accountId);

    if (error) {
        console.error('[RateLimiter] Error setting cooldown:', error);
        throw error;
    }

    console.log(`[RateLimiter] Account ${accountId} set on cooldown until ${cooldownUntil.toISOString()}`);
}

/**
 * Clear account cooldown
 * @param {string} accountId - Watcher account ID
 * @returns {Promise<void>}
 */
export async function clearAccountCooldown(accountId) {
    const { error } = await supabase
        .from('linkedin_intent_watcher_accounts')
        .update({
            cooldown_until: null,
            next_available_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        })
        .eq('id', accountId);

    if (error) {
        console.error('[RateLimiter] Error clearing cooldown:', error);
        throw error;
    }
}

/**
 * Update account health score
 * @param {string} accountId - Watcher account ID
 * @param {number} delta - Change in health score (positive or negative)
 * @returns {Promise<number>} - New health score
 */
export async function updateHealthScore(accountId, delta) {
    const { data: account } = await supabase
        .from('linkedin_intent_watcher_accounts')
        .select('health_score')
        .eq('id', accountId)
        .single();

    if (!account) {
        throw new Error(`Watcher account not found: ${accountId}`);
    }

    const newHealthScore = Math.max(0, Math.min(100, account.health_score + delta));

    const { error } = await supabase
        .from('linkedin_intent_watcher_accounts')
        .update({
            health_score: newHealthScore,
            updated_at: new Date().toISOString()
        })
        .eq('id', accountId);

    if (error) {
        console.error('[RateLimiter] Error updating health score:', error);
        throw error;
    }

    return newHealthScore;
}

/**
 * Record error for account
 * @param {string} accountId - Watcher account ID
 * @param {Error} error - Error object
 * @returns {Promise<void>}
 */
export async function recordAccountError(accountId, error) {
    const { data: account } = await supabase
        .from('linkedin_intent_watcher_accounts')
        .select('consecutive_errors, health_score')
        .eq('id', accountId)
        .single();

    if (!account) return;

    const consecutiveErrors = (account.consecutive_errors || 0) + 1;
    const healthPenalty = -5; // Reduce health by 5 points per error

    await supabase
        .from('linkedin_intent_watcher_accounts')
        .update({
            consecutive_errors: consecutiveErrors,
            last_error_message: error.message,
            last_error_at: new Date().toISOString(),
            health_score: Math.max(0, account.health_score + healthPenalty),
            updated_at: new Date().toISOString()
        })
        .eq('id', accountId);

    // If too many errors, set status to error
    if (consecutiveErrors >= CONFIG.WATCHER_MAX_CONSECUTIVE_ERRORS) {
        await supabase
            .from('linkedin_intent_watcher_accounts')
            .update({
                status: CONFIG.WATCHER_STATUS.ERROR,
                updated_at: new Date().toISOString()
            })
            .eq('id', accountId);

        console.error(`[RateLimiter] Account ${accountId} marked as ERROR after ${consecutiveErrors} consecutive errors`);
    }
}

/**
 * Reset error counter for account (after successful operation)
 * @param {string} accountId - Watcher account ID
 * @returns {Promise<void>}
 */
export async function resetAccountErrors(accountId) {
    const { error } = await supabase
        .from('linkedin_intent_watcher_accounts')
        .update({
            consecutive_errors: 0,
            last_error_message: null,
            updated_at: new Date().toISOString()
        })
        .eq('id', accountId);

    if (error) {
        console.error('[RateLimiter] Error resetting errors:', error);
    }
}

/**
 * Sleep/delay utility
 * @param {number} ms - Milliseconds to sleep
 * @returns {Promise<void>}
 */
export function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

export default {
    checkAccountCapacity,
    incrementUsageCounter,
    setAccountCooldown,
    clearAccountCooldown,
    updateHealthScore,
    recordAccountError,
    resetAccountErrors,
    sleep
};
