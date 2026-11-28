/**
 * LinkedIn Intent Tracking System - Main Entry Point
 *
 * Exports all services and starts cron jobs
 */

import { startTaskGeneratorCron, stopTaskGeneratorCron } from './jobs/taskGeneratorCron.js';
import { startIntentScoringCron, stopIntentScoringCron } from './jobs/intentScoringCron.js';
import { startWatcherMaintenanceCron, stopWatcherMaintenanceCron } from './jobs/watcherMaintenanceCron.js';
import { startOutreachSchedulerCron, stopOutreachSchedulerCron } from './jobs/outreachSchedulerCron.js';
import { startSenderMaintenanceCron, stopSenderMaintenanceCron } from './jobs/senderMaintenanceCron.js';
import { startPersonalizationPrepCron, stopPersonalizationPrepCron } from './jobs/personalizationPrepCron.js';
import { intentQueue } from './workers/intentQueueWorker.js';
import { startOutreachQueueWorker, stopOutreachQueueWorker } from './workers/outreachQueueWorker.js';
import { getOutreachQueue } from './services/outreachSchedulerService.js';

// Export services
export { default as watcherAccountPool } from './services/watcherAccountPool.js';
export { default as postDiscoveryService } from './services/postDiscoveryService.js';
export { default as engagementCollectionService } from './services/engagementCollectionService.js';
export { default as intentScoringService } from './services/intentScoringService.js';

// Export utilities
export { default as scoreCalculator } from './utils/scoreCalculator.js';
export { default as deduplication } from './utils/deduplication.js';
export { default as rateLimiter } from './utils/rateLimiter.js';
export { default as unipileHelper } from './utils/unipileHelper.js';

// Export client
export { linkedInIntentClient } from './client.js';

// Export config
export { CONFIG } from './config.js';

// Export queue
export { intentQueue } from './workers/intentQueueWorker.js';

// Cron job instances
let taskGeneratorCronJob = null;
let intentScoringCronJob = null;
let watcherMaintenanceCronJob = null;
let outreachSchedulerCronJob = null;
let senderMaintenanceCronJob = null;
let personalizationPrepCronJob = null;
let outreachQueueWorker = null;

/**
 * Start all LinkedIn Intent services
 */
export function startLinkedInIntentServices() {
    console.log('[LinkedInIntent] Starting LinkedIn Intent Tracking System...');

    try {
        // Start lead collection cron jobs
        taskGeneratorCronJob = startTaskGeneratorCron();
        intentScoringCronJob = startIntentScoringCron();
        watcherMaintenanceCronJob = startWatcherMaintenanceCron();

        // Start outreach cron jobs
        outreachSchedulerCronJob = startOutreachSchedulerCron();
        senderMaintenanceCronJob = startSenderMaintenanceCron();
        personalizationPrepCronJob = startPersonalizationPrepCron();

        // Start outreach queue worker
        outreachQueueWorker = startOutreachQueueWorker();

        console.log('[LinkedInIntent] ✓ All services started successfully');
        console.log('[LinkedInIntent] - Task Generator: Every 5 minutes');
        console.log('[LinkedInIntent] - Intent Scoring: Every 10 minutes');
        console.log('[LinkedInIntent] - Watcher Maintenance: Every hour');
        console.log('[LinkedInIntent] - Queue Worker: Running with concurrency 5');
        console.log('[LinkedInIntent] - Outreach Scheduler: Every 5 minutes');
        console.log('[LinkedInIntent] - Sender Maintenance: Every hour');
        console.log('[LinkedInIntent] - Personalization Prep: Every 10 minutes');
        console.log('[LinkedInIntent] - Outreach Queue Worker: Running with concurrency 1');

        return {
            success: true,
            cronJobs: {
                taskGenerator: taskGeneratorCronJob,
                intentScoring: intentScoringCronJob,
                watcherMaintenance: watcherMaintenanceCronJob,
                outreachScheduler: outreachSchedulerCronJob,
                senderMaintenance: senderMaintenanceCronJob,
                personalizationPrep: personalizationPrepCronJob
            },
            queue: intentQueue,
            outreachQueue: getOutreachQueue(),
            outreachWorker: outreachQueueWorker
        };

    } catch (error) {
        console.error('[LinkedInIntent] Error starting services:', error);
        throw error;
    }
}

/**
 * Stop all LinkedIn Intent services
 */
export async function stopLinkedInIntentServices() {
    console.log('[LinkedInIntent] Stopping LinkedIn Intent Tracking System...');

    try {
        // Stop lead collection cron jobs
        if (taskGeneratorCronJob) {
            stopTaskGeneratorCron(taskGeneratorCronJob);
            taskGeneratorCronJob = null;
        }

        if (intentScoringCronJob) {
            stopIntentScoringCron(intentScoringCronJob);
            intentScoringCronJob = null;
        }

        if (watcherMaintenanceCronJob) {
            stopWatcherMaintenanceCron(watcherMaintenanceCronJob);
            watcherMaintenanceCronJob = null;
        }

        // Stop outreach cron jobs
        if (outreachSchedulerCronJob) {
            stopOutreachSchedulerCron();
            outreachSchedulerCronJob = null;
        }

        if (senderMaintenanceCronJob) {
            stopSenderMaintenanceCron();
            senderMaintenanceCronJob = null;
        }

        if (personalizationPrepCronJob) {
            stopPersonalizationPrepCron();
            personalizationPrepCronJob = null;
        }

        // Stop outreach queue worker
        if (outreachQueueWorker) {
            await stopOutreachQueueWorker();
            outreachQueueWorker = null;
        }

        // Close queues
        await intentQueue.close();
        const outreachQueue = getOutreachQueue();
        await outreachQueue.close();

        console.log('[LinkedInIntent] ✓ All services stopped');

    } catch (error) {
        console.error('[LinkedInIntent] Error stopping services:', error);
        throw error;
    }
}

/**
 * Get service health status
 */
export async function getServiceHealth() {
    try {
        const queueHealth = await intentQueue.getJobCounts();
        const outreachQueue = getOutreachQueue();
        const outreachQueueHealth = await outreachQueue.getJobCounts();
        const { default: watcherAccountPool } = await import('./services/watcherAccountPool.js');
        const poolStats = await watcherAccountPool.getPoolStats();

        return {
            healthy: true,
            queue: {
                waiting: queueHealth.waiting,
                active: queueHealth.active,
                completed: queueHealth.completed,
                failed: queueHealth.failed,
                delayed: queueHealth.delayed
            },
            outreachQueue: {
                waiting: outreachQueueHealth.waiting,
                active: outreachQueueHealth.active,
                completed: outreachQueueHealth.completed,
                failed: outreachQueueHealth.failed,
                delayed: outreachQueueHealth.delayed
            },
            watcherPool: poolStats,
            cronJobs: {
                taskGenerator: taskGeneratorCronJob ? 'running' : 'stopped',
                intentScoring: intentScoringCronJob ? 'running' : 'stopped',
                watcherMaintenance: watcherMaintenanceCronJob ? 'running' : 'stopped',
                outreachScheduler: outreachSchedulerCronJob ? 'running' : 'stopped',
                senderMaintenance: senderMaintenanceCronJob ? 'running' : 'stopped',
                personalizationPrep: personalizationPrepCronJob ? 'running' : 'stopped'
            }
        };

    } catch (error) {
        console.error('[LinkedInIntent] Error getting service health:', error);
        return {
            healthy: false,
            error: error.message
        };
    }
}

// Default export
export default {
    startLinkedInIntentServices,
    stopLinkedInIntentServices,
    getServiceHealth,
    intentQueue
};
