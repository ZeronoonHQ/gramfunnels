/**
 * Sender Account Pool Service
 *
 * Manages selection, validation, and health tracking of LinkedIn sender accounts
 * used for outreach activities (connection requests, messages)
 */

import { createClient } from '@supabase/supabase-js';
import moment from 'moment-timezone';
import { CONFIG } from '../config.js';

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

/**
 * Select and validate sender account for a campaign
 * @param {string} campaignId - Campaign ID
 * @param {object} options - Options object
 * @param {boolean} options.bypassTimeWindow - Skip time window validation (for manual triggers)
 * @returns {Promise<object>} - Validated sender account
 * @throws {Error} - If account is invalid or unavailable
 */
export async function selectSenderAccountForCampaign(campaignId, options = {}) {
    console.log(`[SenderAccountPool] Selecting sender account for campaign ${campaignId}`);

    // Get campaign's designated sender account
    const { data: campaign, error: campaignError } = await supabase
        .from('linkedin_intent_campaigns')
        .select('sender_account_id')
        .eq('id', campaignId)
        .single();

    if (campaignError) {
        throw new Error(`Failed to fetch campaign: ${campaignError.message}`);
    }

    let resolvedAccountId = campaign.sender_account_id;

    // Fallback: check junction table when top-level sender_account_id is null
    if (!resolvedAccountId) {
        const { data: junctionAccount } = await supabase
            .from('linkedin_intent_campaign_sender_accounts')
            .select('sender_account_id')
            .eq('campaign_id', campaignId)
            .eq('is_active', true)
            .limit(1)
            .single();
        resolvedAccountId = junctionAccount?.sender_account_id;
    }

    if (!resolvedAccountId) {
        throw new Error('No sender account configured for campaign');
    }

    // Fetch sender account from social_accounts
    const { data: account, error: accountError } = await supabase
        .from('social_accounts')
        .select('*')
        .eq('id', resolvedAccountId)
        .eq('auth_method', 'unipile')
        .single();

    if (accountError || !account) {
        throw new Error(`Sender account not found: ${accountError?.message || 'Not found'}`);
    }

    // Validate account
    validateSenderAccount(account, options);

    console.log(`[SenderAccountPool] Selected sender account: ${account.username} (health: ${account.outreach_health_score})`);

    return account;
}

/**
 * Validate sender account is ready for outreach
 * @param {object} account - Sender account object
 * @param {object} options - Options object
 * @param {boolean} options.bypassTimeWindow - Skip time window validation (for manual triggers)
 * @throws {Error} - If account is invalid
 */
export function validateSenderAccount(account, options = {}) {
    // Check status (social_accounts status values: 'pending', 'active', 'error', etc.)
    if (account.status !== 'active') {
        throw new Error(`Sender account status: ${account.status}`);
    }

    // Check health score (using outreach_health_score from social_accounts)
    const healthScore = account.outreach_health_score || 100;
    if (healthScore < CONFIG.MIN_SENDER_HEALTH_SCORE) {
        throw new Error(`Sender account health too low: ${healthScore}/${CONFIG.MIN_SENDER_HEALTH_SCORE}`);
    }

    // Check cooldown
    if (account.cooldown_until && new Date(account.cooldown_until) > new Date()) {
        const cooldownEnds = moment(account.cooldown_until).fromNow();
        const error = new Error(`Sender account in cooldown until ${cooldownEnds}`);
        error.isCooldownViolation = true; // Mark as non-error condition
        throw error;
    }

    // Check time window (unless bypassed for manual triggers)
    if (!options.bypassTimeWindow && !isWithinTimeWindow(account)) {
        const timezone = account.outreach_timezone || 'UTC';
        const error = new Error(`Outside of configured time window (${account.send_window_start} - ${account.send_window_end} ${timezone})`);
        error.isTimeWindowViolation = true; // Mark as non-error condition
        throw error;
    }

    if (options.bypassTimeWindow) {
        console.log('[SenderAccountPool] Time window check bypassed (manual trigger)');
    }

    // Check daily capacity
    if (account.connection_count_today >= account.daily_connection_limit) {
        const error = new Error(`Daily connection limit reached (${account.connection_count_today}/${account.daily_connection_limit})`);
        error.isCapacityLimit = true; // Mark as non-error condition
        throw error;
    }
}

/**
 * Check if current time is within account's send window
 * @param {object} account - Sender account object
 * @returns {boolean} - True if within time window
 */
export function isWithinTimeWindow(account) {
    const timezone = account.outreach_timezone || CONFIG.DEFAULT_TIMEZONE || 'UTC';
    const now = moment().tz(timezone);
    const currentTime = now.format('HH:mm:ss');

    const startTime = account.send_window_start || CONFIG.DEFAULT_SEND_WINDOW_START;
    const endTime = account.send_window_end || CONFIG.DEFAULT_SEND_WINDOW_END;

    // Check if it's a weekend and weekend mode is enabled
    if (CONFIG.PAUSE_ON_WEEKENDS) {
        const dayOfWeek = now.day(); // 0 = Sunday, 6 = Saturday
        if (dayOfWeek === 0 || dayOfWeek === 6) {
            console.log('[SenderAccountPool] Weekend detected, outreach paused');
            return false;
        }
    }

    return currentTime >= startTime && currentTime <= endTime;
}

/**
 * Set cooldown for sender account
 * @param {string} accountId - Sender account ID
 * @param {number} minutes - Cooldown duration in minutes
 */
export async function setSenderAccountCooldown(accountId, minutes) {
    const cooldownUntil = new Date(Date.now() + minutes * 60 * 1000);

    // Fetch current consecutive_errors to increment in JS (supabase-js has no .sql method)
    const { data: account, error: fetchError } = await supabase
        .from('social_accounts')
        .select('consecutive_errors')
        .eq('id', accountId)
        .eq('auth_method', 'unipile')
        .single();

    if (fetchError) {
        console.error(`[SenderAccountPool] Error fetching account for cooldown: ${fetchError.message}`);
        throw fetchError;
    }

    const { error } = await supabase
        .from('social_accounts')
        .update({
            cooldown_until: cooldownUntil.toISOString(),
            consecutive_errors: (account.consecutive_errors || 0) + 1,
            last_error_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        })
        .eq('id', accountId)
        .eq('auth_method', 'unipile');

    if (error) {
        console.error(`[SenderAccountPool] Error setting cooldown: ${error.message}`);
        throw error;
    }

    console.log(`[SenderAccountPool] Account ${accountId} in cooldown until ${cooldownUntil.toISOString()}`);
}

/**
 * Increment sender account usage counters
 * @param {string} accountId - Sender account ID
 * @param {string} type - Usage type ('connections' or 'messages')
 */
export async function incrementSenderAccountUsage(accountId, type = 'connections') {
    const field = type === 'connections' ? 'connection_count_today' : 'message_count_today';

    // Fetch current value to increment in JS (supabase-js has no .sql method)
    const { data: account, error: fetchError } = await supabase
        .from('social_accounts')
        .select(field)
        .eq('id', accountId)
        .eq('auth_method', 'unipile')
        .single();

    if (fetchError) {
        console.error(`[SenderAccountPool] Error fetching account for usage increment: ${fetchError.message}`);
        throw fetchError;
    }

    const { error } = await supabase
        .from('social_accounts')
        .update({
            [field]: (account[field] || 0) + 1,
            last_used_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        })
        .eq('id', accountId)
        .eq('auth_method', 'unipile');

    if (error) {
        console.error(`[SenderAccountPool] Error incrementing usage: ${error.message}`);
        throw error;
    }

    console.log(`[SenderAccountPool] Incremented ${type} usage for account ${accountId}`);
}

/**
 * Reset error counter for sender account (called after successful action)
 * @param {string} accountId - Sender account ID
 */
export async function resetSenderAccountErrors(accountId) {
    const { error } = await supabase
        .from('social_accounts')
        .update({
            consecutive_errors: 0,
            updated_at: new Date().toISOString()
        })
        .eq('id', accountId)
        .eq('auth_method', 'unipile');

    if (error) {
        console.error(`[SenderAccountPool] Error resetting errors: ${error.message}`);
        throw error;
    }

    console.log(`[SenderAccountPool] Reset error counter for account ${accountId}`);
}

/**
 * Apply health score penalty to sender account
 * @param {string} accountId - Sender account ID
 * @param {number} points - Points to adjust (negative for penalty, positive for recovery)
 * @param {string} errorMessage - Optional error message to log
 */
export async function penalizeSenderAccountHealth(accountId, points, errorMessage = null) {
    // Fetch current health score
    const { data: account, error: fetchError } = await supabase
        .from('social_accounts')
        .select('outreach_health_score, consecutive_errors')
        .eq('id', accountId)
        .eq('auth_method', 'unipile')
        .single();

    if (fetchError) {
        console.error(`[SenderAccountPool] Error fetching account: ${fetchError.message}`);
        throw fetchError;
    }

    const currentHealthScore = account.outreach_health_score || 100;
    const newHealthScore = Math.max(0, Math.min(100, currentHealthScore + points));
    const newConsecutiveErrors = points < 0 ? account.consecutive_errors + 1 : account.consecutive_errors;

    const updateData = {
        outreach_health_score: newHealthScore,
        consecutive_errors: newConsecutiveErrors,
        updated_at: new Date().toISOString()
    };

    if (errorMessage) {
        updateData.error_message = errorMessage;
        updateData.last_error_at = new Date().toISOString();
    }

    // Auto-suspend if health is critical or too many errors
    if (newHealthScore < 30 || newConsecutiveErrors >= 5) {
        updateData.status = 'suspended';
        console.warn(`[SenderAccountPool] Account ${accountId} SUSPENDED (health: ${newHealthScore}, errors: ${newConsecutiveErrors})`);
    }

    const { error } = await supabase
        .from('social_accounts')
        .update(updateData)
        .eq('id', accountId)
        .eq('auth_method', 'unipile');

    if (error) {
        console.error(`[SenderAccountPool] Error updating health: ${error.message}`);
        throw error;
    }

    console.log(`[SenderAccountPool] Health score updated for ${accountId}: ${currentHealthScore} → ${newHealthScore} (${points > 0 ? '+' : ''}${points} points)`);
}

/**
 * Suspend sender account (manual or automatic)
 * @param {string} accountId - Sender account ID
 * @param {string} reason - Suspension reason
 */
export async function suspendSenderAccount(accountId, reason = 'Account restricted by LinkedIn') {
    const { error } = await supabase
        .from('social_accounts')
        .update({
            status: 'suspended',
            error_message: reason,
            last_error_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        })
        .eq('id', accountId)
        .eq('auth_method', 'unipile');

    if (error) {
        console.error(`[SenderAccountPool] Error suspending account: ${error.message}`);
        throw error;
    }

    console.warn(`[SenderAccountPool] Account ${accountId} suspended: ${reason}`);
}

/**
 * Get random delay for human-like behavior
 * @returns {number} - Random delay in milliseconds
 */
export function getRandomDelay() {
    const min = CONFIG.MIN_DELAY_BETWEEN_ACTIONS_MS;
    const max = CONFIG.MAX_DELAY_BETWEEN_ACTIONS_MS;
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Sleep for specified milliseconds
 * @param {number} ms - Milliseconds to sleep
 */
export function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
