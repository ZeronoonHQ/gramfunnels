/**
 * Outreach Scheduler Cron Job
 *
 * Runs every 5 minutes to enqueue connection request tasks for qualified leads
 * in campaigns with outreach enabled
 */

import cron from 'node-cron';
import { createClient } from '@supabase/supabase-js';
import { enqueueOutreachTasks, getQueueStats } from '../services/outreachSchedulerService.js';
import { CONFIG } from '../config.js';

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

let cronJob = null;
let resetCountersCronJob = null;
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
 * Start the outreach scheduler cron job
 */
export function startOutreachSchedulerCron() {
    if (cronJob) {
        console.log('[OutreachSchedulerCron] Cron job already running');
        return;
    }

    console.log(`[OutreachSchedulerCron] Starting cron with schedule: ${CONFIG.OUTREACH_SCHEDULER_CRON}`);

    cronJob = cron.schedule(CONFIG.OUTREACH_SCHEDULER_CRON, async () => {
        await runScheduler();
    });

    console.log('[OutreachSchedulerCron] Cron job started successfully');

    // Start daily reset cron job (runs at midnight UTC)
    if (!resetCountersCronJob) {
        console.log('[OutreachSchedulerCron] Starting daily reset cron (midnight UTC)');

        resetCountersCronJob = cron.schedule('0 0 * * *', async () => {
            await resetDailyCounters();
        }, {
            timezone: 'UTC'
        });

        console.log('[OutreachSchedulerCron] Daily reset cron job started');
    }
}

/**
 * Reset per-campaign daily counters at midnight
 */
async function resetDailyCounters() {
    console.log('[OutreachSchedulerCron] Resetting daily counters for campaign accounts');

    try {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setUTCHours(0, 0, 0, 0);

        const { error } = await supabase
            .from('linkedin_intent_campaign_sender_accounts')
            .update({
                sent_today_count: 0,
                usage_reset_at: tomorrow.toISOString()
            })
            .not('id', 'is', null);

        if (error) throw error;

        console.log('[OutreachSchedulerCron] Daily counters reset successfully');
    } catch (error) {
        console.error('[OutreachSchedulerCron] Error resetting daily counters:', error);
    }
}

/**
 * Stop the outreach scheduler cron job
 */
export function stopOutreachSchedulerCron() {
    if (!cronJob) {
        console.log('[OutreachSchedulerCron] Cron job not running');
        return;
    }

    cronJob.stop();
    cronJob = null;

    if (resetCountersCronJob) {
        resetCountersCronJob.stop();
        resetCountersCronJob = null;
        console.log('[OutreachSchedulerCron] Daily reset cron job stopped');
    }

    console.log('[OutreachSchedulerCron] Cron job stopped');
}

/**
 * Run the scheduler (called by cron or manually)
 * @param {object} options - Options object
 * @param {boolean} options.bypassTimeWindow - Skip time window validation (for manual triggers)
 */
async function runScheduler(options = {}) {
    if (isRunning) {
        console.log('[OutreachSchedulerCron] Previous run still in progress, skipping');
        return;
    }

    isRunning = true;
    stats.lastRun = new Date().toISOString();
    stats.totalRuns++;

    const startTime = Date.now();

    try {
        console.log('[OutreachSchedulerCron] ========================================');
        console.log('[OutreachSchedulerCron] Starting outreach scheduler...');

        // Check if it's weekend and weekend mode is enabled
        if (CONFIG.PAUSE_ON_WEEKENDS) {
            const now = new Date();
            const dayOfWeek = now.getDay(); // 0 = Sunday, 6 = Saturday

            if (dayOfWeek === 0 || dayOfWeek === 6) {
                console.log('[OutreachSchedulerCron] Weekend detected, outreach paused');
                stats.successfulRuns++;
                stats.lastSuccess = new Date().toISOString();
                return;
            }
        }

        // Execute scheduler
        const result = await enqueueOutreachTasks(options);

        const duration = Date.now() - startTime;

        console.log('[OutreachSchedulerCron] Scheduler completed successfully');
        console.log(`[OutreachSchedulerCron] Campaigns processed: ${result.campaignsProcessed}`);
        console.log(`[OutreachSchedulerCron] Tasks enqueued: ${result.tasksEnqueued}`);
        console.log(`[OutreachSchedulerCron] Duration: ${duration}ms`);

        // Get queue stats
        const queueStats = await getQueueStats();
        console.log(`[OutreachSchedulerCron] Queue stats: waiting=${queueStats.waiting}, active=${queueStats.active}, completed=${queueStats.completed}, failed=${queueStats.failed}`);

        stats.successfulRuns++;
        stats.lastSuccess = new Date().toISOString();

        console.log('[OutreachSchedulerCron] ========================================');

    } catch (error) {
        const duration = Date.now() - startTime;

        console.error('[OutreachSchedulerCron] Scheduler failed:', error);
        console.error(`[OutreachSchedulerCron] Duration: ${duration}ms`);
        console.log('[OutreachSchedulerCron] ========================================');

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
 * Manually trigger scheduler (for testing)
 * @param {object} options - Options object
 * @param {boolean} options.bypassTimeWindow - Skip time window validation (for manual triggers)
 * @returns {Promise<object>} - Result
 */
export async function triggerSchedulerManually(options = {}) {
    console.log('[OutreachSchedulerCron] Manual trigger requested');
    await runScheduler(options);
    return {
        triggered: true,
        stats: getSchedulerStats()
    };
}

/**
 * Get scheduler statistics
 * @returns {object} - Stats object
 */
export function getSchedulerStats() {
    return {
        ...stats,
        isRunning,
        cronSchedule: CONFIG.OUTREACH_SCHEDULER_CRON,
        cronActive: cronJob !== null
    };
}

/**
 * Check if scheduler is currently running
 * @returns {boolean}
 */
export function isSchedulerRunning() {
    return isRunning;
}

export default {
    startOutreachSchedulerCron,
    stopOutreachSchedulerCron,
    triggerSchedulerManually,
    getSchedulerStats,
    isSchedulerRunning
};
