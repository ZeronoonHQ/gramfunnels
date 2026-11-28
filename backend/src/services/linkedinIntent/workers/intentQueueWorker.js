/**
 * LinkedIn Intent Queue Worker
 *
 * Bull queue worker that processes tasks:
 * - Post discovery tasks
 * - Engagement collection tasks
 *
 * Selects watcher accounts at runtime for each task execution
 */

import Bull from 'bull';
import { supabase } from '../../../config/supabase.js';
import { CONFIG } from '../config.js';
import { executePostDiscovery } from '../services/postDiscoveryService.js';
import { executeEngagementCollection } from '../services/engagementCollectionService.js';

// Initialize the LinkedIn Intent queue
export const intentQueue = new Bull(
    CONFIG.QUEUE_NAME,
    process.env.REDIS_URL || 'redis://localhost:6379',
    {
        defaultJobOptions: {
            attempts: CONFIG.MAX_JOB_RETRIES,
            backoff: {
                type: 'exponential',
                delay: CONFIG.JOB_RETRY_DELAY_MS
            },
            timeout: CONFIG.JOB_TIMEOUT_MS,
            removeOnComplete: 100,
            removeOnFail: 200
        }
    }
);

/**
 * Process post discovery tasks
 */
intentQueue.process('post_discovery', CONFIG.QUEUE_CONCURRENCY, async (job) => {
    const { campaign_id, source_id, source_type, source_value } = job.data;

    console.log(
        `[IntentQueueWorker] Processing post_discovery job ${job.id} ` +
        `for campaign ${campaign_id}, source ${source_type}: ${source_value}`
    );

    // Create job execution record
    const executionId = await createJobExecution({
        task_type: CONFIG.TASK_TYPES.POST_DISCOVERY,
        campaign_id,
        source_id,
        task_payload: job.data,
        status: CONFIG.JOB_STATUS.PROCESSING
    });

    // If execution record failed (campaign deleted), skip expensive work
    if (!executionId) {
        console.warn(
            `[IntentQueueWorker] Skipping post_discovery job ${job.id} - ` +
            `campaign ${campaign_id} no longer exists, removing orphaned job`
        );
        return { skipped: true, reason: 'campaign_deleted' };
    }

    const startTime = Date.now();

    try {
        // Execute the task
        const result = await executePostDiscovery(job.data);

        const processingTime = Date.now() - startTime;

        // Update job execution record (success)
        await updateJobExecution(executionId, {
            status: CONFIG.JOB_STATUS.COMPLETED,
            completed_at: new Date().toISOString(),
            processing_time_ms: processingTime,
            items_processed: result.postsDiscovered,
            items_created: result.postsInserted
        });

        console.log(
            `[IntentQueueWorker] ✓ post_discovery job ${job.id} completed in ${processingTime}ms ` +
            `(${result.postsInserted} posts inserted)`
        );

        return result;

    } catch (error) {
        const processingTime = Date.now() - startTime;

        console.error(`[IntentQueueWorker] ✗ post_discovery job ${job.id} failed:`, error);

        // Update job execution record (failed)
        await updateJobExecution(executionId, {
            status: CONFIG.JOB_STATUS.FAILED,
            completed_at: new Date().toISOString(),
            processing_time_ms: processingTime,
            error_message: error.message,
            error_stack: error.stack,
            retry_count: job.attemptsMade
        });

        throw error; // Re-throw to trigger Bull retry
    }
});

/**
 * Process engagement collection tasks
 */
intentQueue.process('engagement_collection', CONFIG.QUEUE_CONCURRENCY, async (job) => {
    const { campaign_id, tracked_post_id, post_id } = job.data;

    console.log(
        `[IntentQueueWorker] Processing engagement_collection job ${job.id} ` +
        `for campaign ${campaign_id}, post ${post_id}`
    );

    // Create job execution record
    const executionId = await createJobExecution({
        task_type: CONFIG.TASK_TYPES.ENGAGEMENT_COLLECTION,
        campaign_id,
        tracked_post_id,
        task_payload: job.data,
        status: CONFIG.JOB_STATUS.PROCESSING
    });

    // If execution record failed (campaign deleted), skip expensive work
    if (!executionId) {
        console.warn(
            `[IntentQueueWorker] Skipping engagement_collection job ${job.id} - ` +
            `campaign ${campaign_id} no longer exists, removing orphaned job`
        );
        return { skipped: true, reason: 'campaign_deleted' };
    }

    const startTime = Date.now();

    try {
        // Execute the task
        const result = await executeEngagementCollection(job.data);

        const processingTime = Date.now() - startTime;

        // Update job execution record (success)
        await updateJobExecution(executionId, {
            status: CONFIG.JOB_STATUS.COMPLETED,
            completed_at: new Date().toISOString(),
            processing_time_ms: processingTime,
            items_processed: result.eventsTotal,
            items_created: result.eventsInserted
        });

        console.log(
            `[IntentQueueWorker] ✓ engagement_collection job ${job.id} completed in ${processingTime}ms ` +
            `(${result.eventsInserted} events inserted)`
        );

        return result;

    } catch (error) {
        const processingTime = Date.now() - startTime;

        const isCapacityError = error.message?.includes('daily limits reached') ||
            error.message?.includes('No watcher accounts with capacity');

        await updateJobExecution(executionId, {
            status: CONFIG.JOB_STATUS.FAILED,
            completed_at: new Date().toISOString(),
            processing_time_ms: processingTime,
            error_message: error.message,
            error_stack: isCapacityError ? undefined : error.stack,
            retry_count: job.attemptsMade
        });

        if (isCapacityError) {
            // Bull v4 has no per-error backoff — handle capacity errors manually.
            // Don't re-throw (so Bull marks this attempt done), and re-queue with
            // a 15-min delay so new/freed watcher accounts get a chance to pick it up.
            const capacityRetries = (job.data._capacityRetries || 0) + 1;
            const maxCapacityRetries = 3;

            if (capacityRetries <= maxCapacityRetries) {
                console.warn(`[IntentQueueWorker] Watcher capacity exhausted for job ${job.id} — rescheduling in 15 min (capacity retry ${capacityRetries}/${maxCapacityRetries})`);
                await intentQueue.add('engagement_collection',
                    { ...job.data, _capacityRetries: capacityRetries },
                    { delay: 15 * 60 * 1000, attempts: 1 }
                );
            } else {
                console.warn(`[IntentQueueWorker] Watcher capacity exhausted for job ${job.id} — max capacity retries reached, abandoning`);
            }
            return { skipped: true, reason: 'capacity_exhausted' };
        }

        console.error(`[IntentQueueWorker] ✗ engagement_collection job ${job.id} failed:`, error);
        throw error; // Re-throw to trigger Bull's exponential retry
    }
});

/**
 * Create job execution record in database
 * @private
 */
async function createJobExecution(executionData) {
    const { data, error } = await supabase
        .from('linkedin_intent_job_executions')
        .insert({
            ...executionData,
            started_at: new Date().toISOString(),
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        })
        .select('id')
        .single();

    if (error) {
        console.error('[IntentQueueWorker] Error creating job execution:', error);
        return null;
    }

    return data?.id;
}

/**
 * Update job execution record
 * @private
 */
async function updateJobExecution(executionId, updates) {
    if (!executionId) return;

    const { error } = await supabase
        .from('linkedin_intent_job_executions')
        .update({
            ...updates,
            updated_at: new Date().toISOString()
        })
        .eq('id', executionId);

    if (error) {
        console.error('[IntentQueueWorker] Error updating job execution:', error);
    }
}

/**
 * Event listeners for monitoring
 */
intentQueue.on('completed', (job, result) => {
    console.log(`[IntentQueueWorker] Job ${job.id} (${job.name}) completed`);
});

intentQueue.on('failed', (job, err) => {
    console.error(`[IntentQueueWorker] Job ${job.id} (${job.name}) failed after ${job.attemptsMade} attempts:`, err.message);
});

intentQueue.on('stalled', (job) => {
    console.warn(`[IntentQueueWorker] Job ${job.id} (${job.name}) stalled`);
});

intentQueue.on('error', (error) => {
    console.error('[IntentQueueWorker] Queue error:', error);
});

/**
 * Graceful shutdown
 */
process.on('SIGTERM', async () => {
    console.log('[IntentQueueWorker] Received SIGTERM, closing queue...');
    await intentQueue.close();
    process.exit(0);
});

process.on('SIGINT', async () => {
    console.log('[IntentQueueWorker] Received SIGINT, closing queue...');
    await intentQueue.close();
    process.exit(0);
});

console.log(`[IntentQueueWorker] ✓ LinkedIn Intent Queue Worker started (concurrency: ${CONFIG.QUEUE_CONCURRENCY})`);

export default intentQueue;
