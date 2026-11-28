/**
 * Outreach Queue Worker
 *
 * Bull queue worker that processes connection request tasks
 * Concurrency: 1 (sequential execution for safety)
 * Retry: 3 attempts with exponential backoff
 */

import { getOutreachQueue } from '../services/outreachSchedulerService.js';
import { sendConnectionRequest } from '../services/outreachExecutionService.js';
import { CONFIG } from '../config.js';

let workerRunning = false;

/**
 * Start the outreach queue worker
 */
export function startOutreachQueueWorker() {
    if (workerRunning) {
        console.log('[OutreachQueueWorker] Worker already running');
        return;
    }

    const queue = getOutreachQueue();

    console.log('[OutreachQueueWorker] Starting worker with concurrency: 1');

    // Process jobs with concurrency of 1 (sequential for safety)
    queue.process(CONFIG.OUTREACH_QUEUE_CONCURRENCY, async (job) => {
        return await processOutreachTask(job);
    });

    // Event handlers for monitoring
    queue.on('completed', (job, result) => {
        console.log(`[OutreachQueueWorker] Job ${job.id} completed:`, result);
    });

    queue.on('failed', (job, err) => {
        console.error(`[OutreachQueueWorker] Job ${job.id} failed:`, err.message);
    });

    queue.on('error', (error) => {
        console.error('[OutreachQueueWorker] Queue error:', error);
    });

    queue.on('stalled', (job) => {
        console.warn(`[OutreachQueueWorker] Job ${job.id} stalled`);
    });

    workerRunning = true;
    console.log('[OutreachQueueWorker] Worker started successfully');
}

/**
 * Stop the outreach queue worker
 */
export async function stopOutreachQueueWorker() {
    if (!workerRunning) {
        console.log('[OutreachQueueWorker] Worker not running');
        return;
    }

    const queue = getOutreachQueue();
    await queue.close();

    workerRunning = false;
    console.log('[OutreachQueueWorker] Worker stopped');
}

/**
 * Process a single outreach task
 * @param {object} job - Bull job object
 * @returns {Promise<object>} - Job result
 */
async function processOutreachTask(job) {
    const { campaignId, leadId, senderAccountId, userId, bypassTimeWindow } = job.data;

    console.log(`[OutreachQueueWorker] Processing job ${job.id}: campaign=${campaignId}, lead=${leadId}, attempt=${job.attemptsMade + 1}/${job.opts.attempts}${bypassTimeWindow ? ' (bypassing time window)' : ''}`);

    try {
        // Execute connection request
        const result = await sendConnectionRequest(campaignId, leadId, senderAccountId, { bypassTimeWindow });

        // Handle result
        if (result.success) {
            console.log(`[OutreachQueueWorker] Job ${job.id} succeeded: activityId=${result.activityId}, invitationId=${result.invitation_id}`);
            return {
                success: true,
                activityId: result.activityId,
                invitation_id: result.invitation_id,
                completedAt: new Date().toISOString()
            };
        }

        // Handle non-success results
        if (result.skipped) {
            console.log(`[OutreachQueueWorker] Job ${job.id} skipped: ${result.reason}`);
            return {
                success: false,
                skipped: true,
                reason: result.reason
            };
        }

        if (result.bounced) {
            console.log(`[OutreachQueueWorker] Job ${job.id} bounced: ${result.error}`);
            return {
                success: false,
                bounced: true,
                error: result.error
            };
        }

        // Handle errors
        if (result.error) {
            console.error(`[OutreachQueueWorker] Job ${job.id} error: ${result.error} (category: ${result.category})`);

            // Determine if we should retry
            if (result.retryable && job.attemptsMade < job.opts.attempts - 1) {
                // Throw error to trigger Bull retry logic
                const error = new Error(result.error);
                error.category = result.category;
                throw error;
            } else {
                // Max retries reached or not retryable
                return {
                    success: false,
                    error: result.error,
                    category: result.category,
                    maxRetriesReached: job.attemptsMade >= job.opts.attempts - 1
                };
            }
        }

        // Unknown result
        return {
            success: false,
            error: 'Unknown error',
            result
        };

    } catch (error) {
        console.error(`[OutreachQueueWorker] Job ${job.id} exception:`, error);

        // Log attempt info
        console.log(`[OutreachQueueWorker] Attempt ${job.attemptsMade + 1}/${job.opts.attempts}`);

        // Check if this is a retryable error
        const isRetryable = error.retryable !== false; // Default to retryable unless explicitly set

        if (isRetryable && job.attemptsMade < job.opts.attempts - 1) {
            // Will retry
            console.log(`[OutreachQueueWorker] Job ${job.id} will retry in ${CONFIG.RETRY_DELAY_MINUTES} minutes`);
            throw error; // Re-throw to trigger Bull retry
        } else {
            // Max retries reached or not retryable
            console.error(`[OutreachQueueWorker] Job ${job.id} failed permanently: ${error.message}`);
            return {
                success: false,
                error: error.message,
                category: error.category || CONFIG.ERROR_CATEGORIES.UNKNOWN,
                maxRetriesReached: true
            };
        }
    }
}

/**
 * Get worker status
 * @returns {boolean} - True if worker is running
 */
export function isWorkerRunning() {
    return workerRunning;
}

/**
 * Manually trigger a test job (for testing/debugging)
 * @param {string} campaignId - Campaign ID
 * @param {string} leadId - Lead ID
 * @param {string} senderAccountId - Sender account ID
 * @returns {Promise<object>} - Job info
 */
export async function triggerTestJob(campaignId, leadId, senderAccountId, userId) {
    const queue = getOutreachQueue();

    const job = await queue.add({
        campaignId,
        leadId,
        senderAccountId,
        userId
    }, {
        attempts: 1,
        removeOnComplete: false,
        removeOnFail: false
    });

    console.log(`[OutreachQueueWorker] Test job enqueued: ${job.id}`);

    return {
        jobId: job.id,
        status: 'enqueued'
    };
}

export default {
    startOutreachQueueWorker,
    stopOutreachQueueWorker,
    isWorkerRunning,
    triggerTestJob
};
