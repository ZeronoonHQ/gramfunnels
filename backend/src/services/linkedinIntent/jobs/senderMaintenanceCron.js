/**
 * Sender Account Maintenance Cron Job
 *
 * Runs every hour to perform maintenance on sender accounts:
 * - Reset daily usage counters at UTC midnight
 * - Clear expired cooldowns
 * - Update health scores for error-free accounts
 * - Check and update pending invite statuses (if supported by Unipile)
 */

import cron from 'node-cron';
import { createClient } from '@supabase/supabase-js';
import { differenceInHours } from 'date-fns';
import { CONFIG } from '../config.js';

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

let cronJob = null;
let isRunning = false;
let stats = {
    lastRun: null,
    lastSuccess: null,
    lastError: null,
    totalRuns: 0,
    successfulRuns: 0,
    failedRuns: 0
};

/**
 * Start the sender maintenance cron job
 */
export function startSenderMaintenanceCron() {
    if (cronJob) {
        console.log('[SenderMaintenanceCron] Cron job already running');
        return;
    }

    console.log(`[SenderMaintenanceCron] Starting cron with schedule: ${CONFIG.SENDER_MAINTENANCE_CRON}`);

    cronJob = cron.schedule(CONFIG.SENDER_MAINTENANCE_CRON, async () => {
        await runMaintenance();
    });

    console.log('[SenderMaintenanceCron] Cron job started successfully');
}

/**
 * Stop the sender maintenance cron job
 */
export function stopSenderMaintenanceCron() {
    if (!cronJob) {
        console.log('[SenderMaintenanceCron] Cron job not running');
        return;
    }

    cronJob.stop();
    cronJob = null;

    console.log('[SenderMaintenanceCron] Cron job stopped');
}

/**
 * Run maintenance tasks
 */
async function runMaintenance() {
    if (isRunning) {
        console.log('[SenderMaintenanceCron] Previous run still in progress, skipping');
        return;
    }

    isRunning = true;
    stats.lastRun = new Date().toISOString();
    stats.totalRuns++;

    const startTime = Date.now();

    try {
        console.log('[SenderMaintenanceCron] ========================================');
        console.log('[SenderMaintenanceCron] Starting sender account maintenance...');

        // 1. Reset daily usage counters
        const resetCount = await resetDailyUsageCounters();
        console.log(`[SenderMaintenanceCron] Reset daily counters for ${resetCount} accounts`);

        // 2. Clear expired cooldowns
        const cooldownsCleared = await clearExpiredCooldowns();
        console.log(`[SenderMaintenanceCron] Cleared cooldowns for ${cooldownsCleared} accounts`);

        // 3. Update health scores for error-free accounts
        const healthUpdates = await updateHealthScores();
        console.log(`[SenderMaintenanceCron] Updated health scores for ${healthUpdates} accounts`);

        // 4. Auto-reactivate suspended accounts with recovered health
        const reactivated = await reactivateSuspendedAccounts();
        console.log(`[SenderMaintenanceCron] Reactivated ${reactivated} suspended accounts`);

        // 5. Purge daily campaign limit rows older than 7 days
        try {
            const { data: purgedCount, error: purgeError } = await supabase.rpc('reset_daily_campaign_limits');
            if (purgeError) {
                console.error(`[SenderMaintenanceCron] Error purging daily limits: ${purgeError.message}`);
            } else {
                console.log(`[SenderMaintenanceCron] Purged ${purgedCount ?? 0} stale daily limit rows`);
            }
        } catch (purgeError) {
            console.error(`[SenderMaintenanceCron] reset_daily_campaign_limits failed: ${purgeError.message}`);
        }

        const duration = Date.now() - startTime;
        console.log(`[SenderMaintenanceCron] Maintenance completed in ${duration}ms`);
        console.log('[SenderMaintenanceCron] ========================================');

        stats.successfulRuns++;
        stats.lastSuccess = new Date().toISOString();

    } catch (error) {
        const duration = Date.now() - startTime;

        console.error('[SenderMaintenanceCron] Maintenance failed:', error);
        console.error(`[SenderMaintenanceCron] Duration: ${duration}ms`);
        console.log('[SenderMaintenanceCron] ========================================');

        stats.failedRuns++;
        stats.lastError = {
            message: error.message,
            timestamp: new Date().toISOString()
        };

    } finally {
        isRunning = false;
    }
}

/**
 * Reset daily usage counters for accounts that passed midnight
 * @returns {Promise<number>} - Number of accounts reset
 */
async function resetDailyUsageCounters() {
    const { data, error } = await supabase.rpc('reset_sender_account_daily_usage');

    if (error) {
        console.error(`[SenderMaintenanceCron] Error resetting daily usage: ${error.message}`);
        return 0;
    }

    return data || 0;
}

/**
 * Clear expired cooldowns
 * @returns {Promise<number>} - Number of cooldowns cleared
 */
async function clearExpiredCooldowns() {
    const { data, error } = await supabase.rpc('clear_expired_cooldowns');

    if (error) {
        console.error(`[SenderMaintenanceCron] Error clearing cooldowns: ${error.message}`);
        return 0;
    }

    return data || 0;
}

/**
 * Update health scores for accounts that have been error-free for 24+ hours
 * @returns {Promise<number>} - Number of accounts updated
 */
async function updateHealthScores() {
    try {
        // Fetch accounts with outreach_health_score < 100
        const { data: accounts, error: fetchError } = await supabase
            .from('social_accounts')
            .select('id, outreach_health_score, last_error_at, consecutive_errors, username')
            .eq('auth_method', 'unipile')
            .lt('outreach_health_score', CONFIG.MAX_SENDER_HEALTH_SCORE);

        if (fetchError) {
            throw fetchError;
        }

        if (!accounts || accounts.length === 0) {
            return 0;
        }

        let updatedCount = 0;

        for (const account of accounts) {
            // Skip if no last_error_at (should not happen, but be safe)
            if (!account.last_error_at) {
                continue;
            }

            const hoursSinceLastError = differenceInHours(new Date(), new Date(account.last_error_at));
            const currentHealthScore = account.outreach_health_score || 100;

            // 24 hours error-free: +5 health points
            if (hoursSinceLastError >= 24) {
                const newHealthScore = Math.min(CONFIG.MAX_SENDER_HEALTH_SCORE, currentHealthScore + CONFIG.HEALTH_RECOVERY_ERROR_FREE_DAY);

                const { error: updateError } = await supabase
                    .from('social_accounts')
                    .update({
                        outreach_health_score: newHealthScore,
                        consecutive_errors: 0
                    })
                    .eq('id', account.id)
                    .eq('auth_method', 'unipile');

                if (updateError) {
                    console.error(`[SenderMaintenanceCron] Error updating health for ${account.id}: ${updateError.message}`);
                } else {
                    console.log(`[SenderMaintenanceCron] Health recovered for ${account.username} (${account.id}): ${currentHealthScore} → ${newHealthScore}`);
                    updatedCount++;
                }
            }
        }

        return updatedCount;

    } catch (error) {
        console.error(`[SenderMaintenanceCron] Error in updateHealthScores: ${error.message}`);
        return 0;
    }
}

/**
 * Reactivate suspended accounts that have recovered health
 * @returns {Promise<number>} - Number of accounts reactivated
 */
async function reactivateSuspendedAccounts() {
    try {
        // Find suspended accounts with outreach_health_score >= 70 and no errors in 48+ hours
        const { data: accounts, error: fetchError } = await supabase
            .from('social_accounts')
            .select('id, outreach_health_score, last_error_at, username')
            .eq('auth_method', 'unipile')
            .eq('status', 'suspended')
            .gte('outreach_health_score', CONFIG.MIN_SENDER_HEALTH_SCORE);

        if (fetchError) {
            throw fetchError;
        }

        if (!accounts || accounts.length === 0) {
            return 0;
        }

        let reactivatedCount = 0;

        for (const account of accounts) {
            // Check if 48+ hours error-free
            if (!account.last_error_at) {
                continue;
            }

            const hoursSinceLastError = differenceInHours(new Date(), new Date(account.last_error_at));
            const healthScore = account.outreach_health_score || 100;

            if (hoursSinceLastError >= 48) {
                const { error: updateError } = await supabase
                    .from('social_accounts')
                    .update({
                        status: 'active'
                    })
                    .eq('id', account.id)
                    .eq('auth_method', 'unipile');

                if (updateError) {
                    console.error(`[SenderMaintenanceCron] Error reactivating ${account.id}: ${updateError.message}`);
                } else {
                    console.log(`[SenderMaintenanceCron] Reactivated account: ${account.username} (health: ${healthScore})`);
                    reactivatedCount++;
                }
            }
        }

        return reactivatedCount;

    } catch (error) {
        console.error(`[SenderMaintenanceCron] Error in reactivateSuspendedAccounts: ${error.message}`);
        return 0;
    }
}

/**
 * Manually trigger maintenance (for testing)
 * @returns {Promise<object>} - Result
 */
export async function triggerMaintenanceManually() {
    console.log('[SenderMaintenanceCron] Manual trigger requested');
    await runMaintenance();
    return {
        triggered: true,
        stats: getMaintenanceStats()
    };
}

/**
 * Get maintenance statistics
 * @returns {object} - Stats object
 */
export function getMaintenanceStats() {
    return {
        ...stats,
        isRunning,
        cronSchedule: CONFIG.SENDER_MAINTENANCE_CRON,
        cronActive: cronJob !== null
    };
}

/**
 * Check if maintenance is currently running
 * @returns {boolean}
 */
export function isMaintenanceRunning() {
    return isRunning;
}

export default {
    startSenderMaintenanceCron,
    stopSenderMaintenanceCron,
    triggerMaintenanceManually,
    getMaintenanceStats,
    isMaintenanceRunning
};
