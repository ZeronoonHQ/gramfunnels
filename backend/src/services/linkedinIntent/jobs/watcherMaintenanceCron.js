/**
 * Watcher Maintenance Cron Job
 *
 * Maintains the watcher account pool health
 * - Resets daily counters at UTC midnight
 * - Clears expired cooldowns
 * - Updates health scores
 * Runs every hour
 */

import cron from 'node-cron';
import {
    resetDailyCounters,
    clearExpiredCooldowns,
    updateHealthScores,
    getPoolStats
} from '../services/watcherAccountPool.js';
import { CONFIG } from '../config.js';

/**
 * Start watcher maintenance cron job
 */
export function startWatcherMaintenanceCron() {
    const cronSchedule = CONFIG.WATCHER_MAINTENANCE_CRON; // Every hour

    const task = cron.schedule(cronSchedule, async () => {
        console.log('[WatcherMaintenanceCron] Starting maintenance...');

        try {
            // Get pool stats before maintenance
            const statsBefore = await getPoolStats();

            if (statsBefore) {
                console.log(
                    `[WatcherMaintenanceCron] Pool status: ` +
                    `${statsBefore.active}/${statsBefore.total} active, ` +
                    `${statsBefore.inCooldown} in cooldown, ` +
                    `avg health: ${statsBefore.avgHealthScore.toFixed(1)}`
                );
            }

            // Check if it's UTC midnight (reset counters)
            const now = new Date();
            const isUtcMidnight = now.getUTCHours() === 0 && now.getUTCMinutes() < 5;

            if (isUtcMidnight) {
                console.log('[WatcherMaintenanceCron] UTC midnight detected - resetting daily counters...');
                const resetCount = await resetDailyCounters();
                console.log(`[WatcherMaintenanceCron] ✓ Reset counters for ${resetCount} account(s)`);
            }

            // Clear expired cooldowns
            const clearedCount = await clearExpiredCooldowns();
            if (clearedCount > 0) {
                console.log(`[WatcherMaintenanceCron] ✓ Cleared cooldowns for ${clearedCount} account(s)`);
            }

            // Update health scores (gradual recovery)
            await updateHealthScores();

            // Get pool stats after maintenance
            const statsAfter = await getPoolStats();

            if (statsAfter) {
                console.log(
                    `[WatcherMaintenanceCron] ✓ Maintenance complete. ` +
                    `Available: ${statsAfter.availableForPostFetch} for fetch, ` +
                    `${statsAfter.availableForSearch} for search`
                );

                // Alert if pool capacity is low
                if (statsAfter.availableForPostFetch < 2) {
                    console.warn(
                        `[WatcherMaintenanceCron] ⚠️  LOW CAPACITY WARNING: ` +
                        `Only ${statsAfter.availableForPostFetch} account(s) available for post fetching. ` +
                        `Consider adding more watcher accounts or increasing limits.`
                    );
                }

                if (statsAfter.error > 0) {
                    console.warn(
                        `[WatcherMaintenanceCron] ⚠️  ${statsAfter.error} account(s) in ERROR status. ` +
                        `Please check account health.`
                    );
                }
            }

        } catch (error) {
            console.error('[WatcherMaintenanceCron] Fatal error:', error);
        }
    }, {
        scheduled: true,
        timezone: "UTC"
    });

    console.log('[WatcherMaintenanceCron] ✓ Started (runs every hour)');

    return task;
}

/**
 * Stop watcher maintenance cron job
 */
export function stopWatcherMaintenanceCron(task) {
    if (task) {
        task.stop();
        console.log('[WatcherMaintenanceCron] Stopped');
    }
}

export default {
    startWatcherMaintenanceCron,
    stopWatcherMaintenanceCron
};
