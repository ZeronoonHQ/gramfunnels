/**
 * Watcher Account Pool Service
 *
 * Manages the pool of watcher accounts with runtime selection
 * NO BINDING to campaigns or sources - accounts selected dynamically when tasks execute
 */

import { supabase } from '../../../config/supabase.js';
import { CONFIG } from '../config.js';

/**
 * Select an available watcher account at runtime
 * Prioritizes: active status, health score, capacity, least recently used
 * @param {string} actionType - 'search', 'profile_view', or 'post_fetch'
 * @returns {Promise<object>} - Selected watcher account
 * @throws {Error} - If no available accounts
 */
export async function selectWatcherAccount(actionType = 'post_fetch') {
    console.log(`[WatcherAccountPool] Selecting watcher account for action: ${actionType}`);

    // Find healthy account with capacity
    const { data: accounts, error } = await supabase
        .from('linkedin_intent_watcher_accounts')
        .select('*')
        .eq('status', CONFIG.WATCHER_STATUS.ACTIVE)
        .gt('health_score', CONFIG.WATCHER_HEALTH_THRESHOLD)
        .is('cooldown_until', null)
        .lte('next_available_at', new Date().toISOString())
        .order('health_score', { ascending: false })
        .order('last_used_at', { ascending: true });

    if (error) {
        console.error('[WatcherAccountPool] Error fetching accounts:', error);
        throw new Error('Failed to fetch watcher accounts');
    }

    if (!accounts || accounts.length === 0) {
        throw new Error('No available watcher accounts - all accounts are in cooldown or inactive');
    }

    // Filter by action-specific capacity
    const accountsWithCapacity = accounts.filter(account => {
        return hasCapacity(account, actionType);
    });

    if (accountsWithCapacity.length === 0) {
        throw new Error(`No watcher accounts with capacity for ${actionType} - daily limits reached`);
    }

    // Select the best account (already sorted by health + last used)
    const selectedAccount = accountsWithCapacity[0];

    // Update last_used_at atomically
    await supabase
        .from('linkedin_intent_watcher_accounts')
        .update({
            last_used_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        })
        .eq('id', selectedAccount.id);

    console.log(
        `[WatcherAccountPool] Selected account ${selectedAccount.account_name} ` +
        `(health: ${selectedAccount.health_score}, last used: ${selectedAccount.last_used_at})`
    );

    return selectedAccount;
}

/**
 * Check if account has capacity for a specific action type
 * @private
 */
function hasCapacity(account, actionType) {
    switch (actionType) {
        case 'search':
            return account.search_count_today < account.daily_search_limit;
        case 'profile_view':
            return account.profile_view_count_today < account.daily_profile_view_limit;
        case 'post_fetch':
            return account.post_fetch_count_today < account.daily_post_fetch_limit;
        default:
            return true;
    }
}

/**
 * Release account after use (optional - mainly for error handling)
 * @param {string} accountId - Watcher account ID
 * @param {boolean} success - Whether the operation succeeded
 * @param {Error} error - Error if operation failed
 */
export async function releaseWatcherAccount(accountId, success = true, error = null) {
    if (success) {
        // Reset error counter on success
        await supabase
            .from('linkedin_intent_watcher_accounts')
            .update({
                consecutive_errors: 0,
                last_error_message: null,
                updated_at: new Date().toISOString()
            })
            .eq('id', accountId);

        console.log(`[WatcherAccountPool] Released account ${accountId} (success)`);
    } else {
        // Determine if this is an account-level error or data-level error
        const isAccountError = isAccountLevelError(error);

        if (!isAccountError) {
            // Data validation errors - don't penalize the account
            console.log(
                `[WatcherAccountPool] Released account ${accountId} (data error, no penalty): ${error?.message}`
            );
            return;
        }

        // Account-level error - increment error counter and penalize
        const { data: account } = await supabase
            .from('linkedin_intent_watcher_accounts')
            .select('consecutive_errors, health_score')
            .eq('id', accountId)
            .single();

        if (account) {
            const consecutiveErrors = (account.consecutive_errors || 0) + 1;
            const healthPenalty = -5;

            await supabase
                .from('linkedin_intent_watcher_accounts')
                .update({
                    consecutive_errors: consecutiveErrors,
                    last_error_message: error?.message,
                    last_error_at: new Date().toISOString(),
                    health_score: Math.max(0, account.health_score + healthPenalty),
                    updated_at: new Date().toISOString()
                })
                .eq('id', accountId);

            // Set to error status if too many failures
            if (consecutiveErrors >= CONFIG.WATCHER_MAX_CONSECUTIVE_ERRORS) {
                await supabase
                    .from('linkedin_intent_watcher_accounts')
                    .update({
                        status: CONFIG.WATCHER_STATUS.ERROR,
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', accountId);

                console.error(
                    `[WatcherAccountPool] Account ${accountId} marked as ERROR after ` +
                    `${consecutiveErrors} consecutive errors`
                );
            }
        }

        console.error(`[WatcherAccountPool] Released account ${accountId} (account error): ${error?.message}`);
    }
}

/**
 * Determine if an error is account-level (should penalize) or data-level (should not penalize)
 * @private
 * @param {Error} error - The error to check
 * @returns {boolean} - True if account-level error, false if data-level error
 */
function isAccountLevelError(error) {
    if (!error) return false;

    // Extract status code from various error formats
    const statusCode = error.statusCode || error.response?.status || error.status;
    const errorMessage = error.message?.toLowerCase() || '';
    const errorType = error.response?.data?.type || error.errorType || '';

    // Account-level errors (should penalize account):
    // - 401 Unauthorized (auth issues)
    // - 403 Forbidden (permission issues)
    // - 429 Rate Limited (account hitting rate limits)
    // - Network errors (ECONNREFUSED, ETIMEDOUT, ENOTFOUND)
    // - 500+ Server errors (unless it's a malformed request issue)
    const isAccountError =
        statusCode === 401 ||
        statusCode === 403 ||
        statusCode === 429 ||
        errorMessage.includes('econnrefused') ||
        errorMessage.includes('etimedout') ||
        errorMessage.includes('enotfound') ||
        errorMessage.includes('network error') ||
        errorMessage.includes('socket hang up') ||
        errorMessage.includes('authentication') ||
        errorMessage.includes('unauthorized') ||
        (statusCode >= 500 && !errorType.includes('malformed'));

    // Data-level errors (should NOT penalize account):
    // - 400 Bad Request with invalid_post_id, malformed_request, etc.
    // - 404 Not Found (resource doesn't exist)
    const isDataError =
        statusCode === 400 ||
        statusCode === 404 ||
        errorMessage.includes('invalid post_id') ||
        errorMessage.includes('invalid_post_id') ||
        errorMessage.includes('resource not found') ||
        errorMessage.includes('resource_not_found') ||
        errorType.includes('malformed') ||
        errorType.includes('invalid');

    // If it's clearly a data error, don't penalize
    if (isDataError && !isAccountError) {
        return false;
    }

    // Default to account error if uncertain (conservative approach)
    return isAccountError;
}

/**
 * Get account pool health statistics
 * @returns {Promise<object>} - Pool statistics
 */
export async function getPoolStats() {
    const { data: accounts, error } = await supabase
        .from('linkedin_intent_watcher_accounts')
        .select('*');

    if (error) {
        console.error('[WatcherAccountPool] Error fetching pool stats:', error);
        return null;
    }

    const stats = {
        total: accounts.length,
        active: accounts.filter(a => a.status === CONFIG.WATCHER_STATUS.ACTIVE).length,
        paused: accounts.filter(a => a.status === CONFIG.WATCHER_STATUS.PAUSED).length,
        error: accounts.filter(a => a.status === CONFIG.WATCHER_STATUS.ERROR).length,
        inCooldown: accounts.filter(a => a.cooldown_until && new Date(a.cooldown_until) > new Date()).length,
        avgHealthScore: accounts.reduce((sum, a) => sum + a.health_score, 0) / accounts.length || 0,
        availableForSearch: accounts.filter(a =>
            a.status === CONFIG.WATCHER_STATUS.ACTIVE &&
            hasCapacity(a, 'search') &&
            (!a.cooldown_until || new Date(a.cooldown_until) <= new Date())
        ).length,
        availableForPostFetch: accounts.filter(a =>
            a.status === CONFIG.WATCHER_STATUS.ACTIVE &&
            hasCapacity(a, 'post_fetch') &&
            (!a.cooldown_until || new Date(a.cooldown_until) <= new Date())
        ).length
    };

    return stats;
}

/**
 * Create a new watcher account
 * @param {object} accountData - Account data
 * @returns {Promise<object>} - Created account
 */
export async function createWatcherAccount(accountData) {
    const { data, error } = await supabase
        .from('linkedin_intent_watcher_accounts')
        .insert({
            account_name: accountData.account_name,
            unipile_account_id: accountData.unipile_account_id,
            daily_search_limit: accountData.daily_search_limit || CONFIG.DEFAULT_DAILY_SEARCH_LIMIT,
            daily_profile_view_limit: accountData.daily_profile_view_limit || CONFIG.DEFAULT_DAILY_PROFILE_VIEW_LIMIT,
            daily_post_fetch_limit: accountData.daily_post_fetch_limit || CONFIG.DEFAULT_DAILY_POST_FETCH_LIMIT,
            status: CONFIG.WATCHER_STATUS.ACTIVE,
            health_score: 100,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        })
        .select()
        .single();

    if (error) {
        console.error('[WatcherAccountPool] Error creating account:', error);
        throw error;
    }

    console.log(`[WatcherAccountPool] Created watcher account: ${data.account_name}`);
    return data;
}

/**
 * Update watcher account status
 * @param {string} accountId - Account ID
 * @param {string} status - New status
 * @returns {Promise<void>}
 */
export async function updateAccountStatus(accountId, status) {
    const { error } = await supabase
        .from('linkedin_intent_watcher_accounts')
        .update({
            status,
            updated_at: new Date().toISOString()
        })
        .eq('id', accountId);

    if (error) {
        console.error('[WatcherAccountPool] Error updating account status:', error);
        throw error;
    }

    console.log(`[WatcherAccountPool] Updated account ${accountId} status to ${status}`);
}

/**
 * Reset daily counters for all accounts (called at UTC midnight)
 * @returns {Promise<number>} - Number of accounts reset
 */
export async function resetDailyCounters() {
    const { data, error } = await supabase
        .from('linkedin_intent_watcher_accounts')
        .update({
            search_count_today: 0,
            profile_view_count_today: 0,
            post_fetch_count_today: 0,
            last_counter_reset_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        })
        .neq('id', '00000000-0000-0000-0000-000000000000') // Update all
        .select('id');

    if (error) {
        console.error('[WatcherAccountPool] Error resetting daily counters:', error);
        return 0;
    }

    const count = data?.length || 0;
    console.log(`[WatcherAccountPool] Reset daily counters for ${count} account(s)`);
    return count;
}

/**
 * Clear expired cooldowns
 * @returns {Promise<number>} - Number of accounts cleared
 */
export async function clearExpiredCooldowns() {
    const { data, error } = await supabase
        .from('linkedin_intent_watcher_accounts')
        .update({
            cooldown_until: null,
            next_available_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        })
        .not('cooldown_until', 'is', null)
        .lte('cooldown_until', new Date().toISOString())
        .select('id');

    if (error) {
        console.error('[WatcherAccountPool] Error clearing cooldowns:', error);
        return 0;
    }

    const count = data?.length || 0;
    if (count > 0) {
        console.log(`[WatcherAccountPool] Cleared cooldowns for ${count} account(s)`);
    }
    return count;
}

/**
 * Update health scores for all accounts
 * Gradually recovers health for accounts that haven't had recent errors
 * @returns {Promise<void>}
 */
export async function updateHealthScores() {
    const { data: accounts } = await supabase
        .from('linkedin_intent_watcher_accounts')
        .select('*')
        .lt('health_score', 100);

    if (!accounts || accounts.length === 0) {
        return;
    }

    for (const account of accounts) {
        // If no errors in last 24 hours, gradually recover health
        const lastErrorTime = account.last_error_at ? new Date(account.last_error_at).getTime() : 0;
        const hoursSinceError = (Date.now() - lastErrorTime) / (1000 * 60 * 60);

        if (hoursSinceError > 24) {
            // Recover 5 points per day without errors
            const newHealthScore = Math.min(100, account.health_score + 5);

            await supabase
                .from('linkedin_intent_watcher_accounts')
                .update({
                    health_score: newHealthScore,
                    updated_at: new Date().toISOString()
                })
                .eq('id', account.id);
        }
    }

    console.log(`[WatcherAccountPool] Updated health scores for ${accounts.length} account(s)`);
}

export default {
    selectWatcherAccount,
    releaseWatcherAccount,
    getPoolStats,
    createWatcherAccount,
    updateAccountStatus,
    resetDailyCounters,
    clearExpiredCooldowns,
    updateHealthScores
};
