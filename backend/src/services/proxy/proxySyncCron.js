// src/services/proxy/proxySyncCron.js - Automatic Proxy Sync Cron
// Syncs Webshare proxies daily to keep pool fresh

import cron from 'node-cron';
import { supabase } from '../../config/supabase.js';
import { webshareService } from './webshare.js';

/**
 * Start automatic proxy sync cron job
 * Runs daily at 3 AM to sync proxies from Webshare
 */
export function startProxySyncCron() {
    // Run daily at 3 AM
    const cronSchedule = '0 3 * * *';

    const task = cron.schedule(cronSchedule, async () => {
        console.log('[Proxy Sync Cron] Starting daily proxy sync...');

        try {
            // Get all users with Webshare proxies
            const { data: users, error } = await supabase
                .from('proxies')
                .select('user_id')
                .eq('type', 'webshare_residential')
                .not('user_id', 'is', null);

            if (error) {
                console.error('[Proxy Sync Cron] Error fetching users:', error);
                return;
            }

            // Get unique user IDs
            const uniqueUserIds = [...new Set(users.map(u => u.user_id))];

            console.log(`[Proxy Sync Cron] Syncing proxies for ${uniqueUserIds.length} user(s)...`);

            let totalAdded = 0;
            let totalUpdated = 0;
            let totalRemoved = 0;

            // Sync proxies for each user
            for (const userId of uniqueUserIds) {
                try {
                    const result = await webshareService.syncToDatabase(userId, {
                        markInactive: true,
                        removeOld: false
                    });

                    if (result.success) {
                        totalAdded += result.added;
                        totalUpdated += result.updated;
                        totalRemoved += result.removed;

                        console.log(`[Proxy Sync Cron] ✓ User ${userId}: ${result.message}`);
                    }

                } catch (userError) {
                    console.error(`[Proxy Sync Cron] Error syncing for user ${userId}:`, userError.message);
                }
            }

            console.log(`[Proxy Sync Cron] ✓ Daily sync complete: +${totalAdded} added, ~${totalUpdated} updated, -${totalRemoved} removed/inactive`);

        } catch (error) {
            console.error('[Proxy Sync Cron] Error in daily sync:', error);
        }
    });

    console.log('[Proxy Sync Cron] ✓ Started - runs daily at 3 AM');
    console.log('[Proxy Sync Cron] Schedule:', cronSchedule);

    return task;
}

/**
 * Run proxy sync immediately (for testing)
 */
export async function runProxySyncNow() {
    console.log('[Proxy Sync] Running immediate proxy sync...');

    try {
        // Get all users with Webshare proxies
        const { data: users, error } = await supabase
            .from('proxies')
            .select('user_id')
            .eq('type', 'webshare_residential')
            .not('user_id', 'is', null);

        if (error) {
            console.error('[Proxy Sync] Error fetching users:', error);
            return { success: false, error: error.message };
        }

        const uniqueUserIds = [...new Set(users.map(u => u.user_id))];

        console.log(`[Proxy Sync] Syncing proxies for ${uniqueUserIds.length} user(s)...`);

        const results = [];

        for (const userId of uniqueUserIds) {
            try {
                const result = await webshareService.syncToDatabase(userId, {
                    markInactive: true,
                    removeOld: false
                });

                results.push({
                    userId,
                    success: result.success,
                    added: result.added,
                    updated: result.updated,
                    removed: result.removed
                });

                console.log(`[Proxy Sync] ✓ User ${userId}: ${result.message}`);

            } catch (userError) {
                console.error(`[Proxy Sync] Error syncing for user ${userId}:`, userError.message);
                results.push({
                    userId,
                    success: false,
                    error: userError.message
                });
            }
        }

        const summary = results.reduce((acc, r) => ({
            added: acc.added + (r.added || 0),
            updated: acc.updated + (r.updated || 0),
            removed: acc.removed + (r.removed || 0),
            errors: acc.errors + (r.success ? 0 : 1)
        }), { added: 0, updated: 0, removed: 0, errors: 0 });

        console.log(`[Proxy Sync] ✓ Sync complete: +${summary.added} added, ~${summary.updated} updated, -${summary.removed} removed/inactive, ${summary.errors} errors`);

        return {
            success: true,
            results,
            summary
        };

    } catch (error) {
        console.error('[Proxy Sync] Error in immediate sync:', error);
        return { success: false, error: error.message };
    }
}
