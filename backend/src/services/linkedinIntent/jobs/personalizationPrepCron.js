/**
 * Personalization Prep Cron
 *
 * Runs every 10 minutes to pre-generate AI connection messages for
 * newly qualified leads — so the outreach scheduler never blocks.
 */

import cron from 'node-cron';
import { CONFIG } from '../config.js';
import { runPersonalizationPrep } from '../services/aiPersonalizationBatchService.js';

let cronJob = null;
let isRunning = false;

export function startPersonalizationPrepCron() {
    if (cronJob) {
        console.log('[PersonalizationPrepCron] Already running');
        return cronJob;
    }

    console.log(`[PersonalizationPrepCron] Starting (schedule: ${CONFIG.PERSONALIZATION_PREP_CRON})`);

    cronJob = cron.schedule(CONFIG.PERSONALIZATION_PREP_CRON, async () => {
        if (isRunning) {
            console.log('[PersonalizationPrepCron] Previous run still in progress, skipping');
            return;
        }

        isRunning = true;
        try {
            await runPersonalizationPrep();
        } catch (err) {
            console.error('[PersonalizationPrepCron] Uncaught error:', err.message);
        } finally {
            isRunning = false;
        }
    }, { scheduled: true, timezone: 'UTC' });

    console.log('[PersonalizationPrepCron] Started');
    return cronJob;
}

export function stopPersonalizationPrepCron() {
    if (!cronJob) return;
    cronJob.stop();
    cronJob = null;
    console.log('[PersonalizationPrepCron] Stopped');
}

export default { startPersonalizationPrepCron, stopPersonalizationPrepCron };
