/**
 * Retry Orchestrator
 *
 * Background process to monitor and retry failed jobs automatically.
 * Designed to run as AWS Lambda triggered by EventBridge (every 1 minute).
 *
 * Features:
 * - Queries failed_retryable jobs ready for retry
 * - Respects retry count limits (max 5 retries)
 * - Prevents infinite retries (24-hour window)
 * - Launches new Fargate tasks via ECSTaskLauncher
 * - Updates execution records with retry metadata
 */

import { supabase } from '../../config/supabase.js';
import ECSTaskLauncher from './ecsTaskLauncher.js';
import ErrorClassifier from './errorClassifier.js';
import crypto from 'crypto';

class RetryOrchestrator {
  constructor(options = {}) {
    this.ecsLauncher = new ECSTaskLauncher();
    this.errorClassifier = new ErrorClassifier();
    this.pollInterval = options.pollInterval || 30000; // 30 seconds
    this.maxJobsPerRun = options.maxJobsPerRun || 10; // Process max 10 jobs per invocation
    this.maxRetryAgeHours = options.maxRetryAgeHours || 24; // Don't retry jobs older than 24 hours
    this.isRunning = false;
  }

  /**
   * Start continuous retry processing (for daemon mode)
   */
  async start() {
    this.isRunning = true;
    console.log('[RetryOrchestrator] Starting continuous mode...');

    while (this.isRunning) {
      try {
        await this.processRetries();
      } catch (error) {
        console.error('[RetryOrchestrator] Error processing retries:', error);
      }

      await this.sleep(this.pollInterval);
    }
  }

  /**
   * Stop continuous processing
   */
  stop() {
    console.log('[RetryOrchestrator] Stopping...');
    this.isRunning = false;
  }

  /**
   * Process retries once (for Lambda invocation)
   */
  async processRetries() {
    const startTime = Date.now();
    console.log('[RetryOrchestrator] Starting retry processing...');

    try {
      // Find jobs ready for retry
      const retryableJobs = await this.findRetryableJobs();

      if (!retryableJobs || retryableJobs.length === 0) {
        console.log('[RetryOrchestrator] No jobs ready for retry');
        return { processed: 0, succeeded: 0, failed: 0 };
      }

      console.log(`[RetryOrchestrator] Found ${retryableJobs.length} jobs ready for retry`);

      // Process each job
      let succeeded = 0;
      let failed = 0;

      for (const job of retryableJobs) {
        try {
          await this.retryJob(job);
          succeeded++;
        } catch (error) {
          console.error(`[RetryOrchestrator] Failed to retry job ${job.job_id}:`, error);
          failed++;
        }
      }

      const duration = Date.now() - startTime;
      console.log(`[RetryOrchestrator] Completed in ${duration}ms: ${succeeded} succeeded, ${failed} failed`);

      return {
        processed: retryableJobs.length,
        succeeded,
        failed,
        duration
      };
    } catch (error) {
      console.error('[RetryOrchestrator] Fatal error in processRetries:', error);
      throw error;
    }
  }

  /**
   * Find jobs that are ready to be retried
   */
  async findRetryableJobs() {
    const now = new Date().toISOString();
    const maxAgeDate = new Date(Date.now() - this.maxRetryAgeHours * 60 * 60 * 1000).toISOString();

    try {
      const { data, error } = await supabase
        .from('fargate_job_executions')
        .select('*')
        .eq('status', 'failed_retryable')
        .lte('next_retry_at', now)
        .lt('retry_count', 5) // Max 5 retries (0, 1, 2, 3, 4)
        .gte('created_at', maxAgeDate) // Only retry jobs less than 24 hours old
        .order('next_retry_at', { ascending: true })
        .limit(this.maxJobsPerRun);

      if (error) {
        console.error('[RetryOrchestrator] Failed to query retryable jobs:', error);
        throw error;
      }

      return data || [];
    } catch (error) {
      console.error('[RetryOrchestrator] Database error:', error);
      throw error;
    }
  }

  /**
   * Retry a single job
   */
  async retryJob(execution) {
    const { job_id, job_type, job_payload, retry_count, error_type, user_id, account_id } = execution;

    console.log(`[RetryOrchestrator] Retrying job ${job_id} (type: ${job_type}, attempt: ${retry_count + 2}, error: ${error_type})`);

    try {
      // Check if job is too old to retry
      if (this.errorClassifier.isJobTooOldToRetry(execution.created_at, this.maxRetryAgeHours)) {
        console.log(`[RetryOrchestrator] Job ${job_id} is too old (created ${execution.created_at}), marking as failed_permanent`);
        await this.markJobExpired(execution);
        return;
      }

      // Check if max retries exceeded
      if (!this.errorClassifier.shouldRetry(retry_count, 5)) {
        console.log(`[RetryOrchestrator] Job ${job_id} exceeded max retries (${retry_count}), marking as failed_permanent`);
        await this.markJobMaxRetriesExceeded(execution);
        return;
      }

      // Prepare environment variables for retry
      const envOverrides = {
        JOB_ID: job_id,
        JOB_TYPE: job_type,
        JOB_PAYLOAD: JSON.stringify(job_payload),
        EXECUTION_ID: crypto.randomUUID(),
        ATTEMPT_NUMBER: (retry_count + 2).toString(),
        RETRY_COUNT: (retry_count + 1).toString()
      };

      // Launch new Fargate task
      const taskResult = await this.ecsLauncher.launchTask(
        job_type,
        job_payload,
        envOverrides
      );

      if (!taskResult || !taskResult.taskArn) {
        throw new Error('Failed to launch Fargate task - no task ARN returned');
      }

      console.log(`[RetryOrchestrator] Successfully launched retry task: ${taskResult.taskArn}`);

      // Create new execution record for retry attempt
      const newExecution = {
        id: envOverrides.EXECUTION_ID,
        job_id: job_id,
        job_type: job_type,
        user_id: user_id,
        account_id: account_id,
        task_arn: taskResult.taskArn,
        task_id: taskResult.taskId || `retry-${Date.now()}`,
        status: 'pending',
        attempt_number: retry_count + 2,
        retry_count: retry_count + 1,
        job_payload: job_payload,
        scraping_campaign_id: execution.scraping_campaign_id || null,
        dm_campaign_id: execution.dm_campaign_id || null,
        scheduled_at: new Date().toISOString()
      };

      const { error: insertError } = await supabase
        .from('fargate_job_executions')
        .insert(newExecution);

      if (insertError) {
        console.error(`[RetryOrchestrator] Failed to create new execution record:`, insertError);
        // Don't throw - task is already launched
      }

      console.log(`[RetryOrchestrator] Successfully queued retry for job ${job_id}`);
    } catch (error) {
      console.error(`[RetryOrchestrator] Failed to retry job ${job_id}:`, error);

      // If max retries reached, mark as permanently failed
      if (retry_count >= 4) {
        console.log(`[RetryOrchestrator] Job ${job_id} failed retry and exceeded max retries, marking as failed_permanent`);
        await this.markJobMaxRetriesExceeded(execution, error.message);
      }

      throw error;
    }
  }

  /**
   * Mark job as expired (too old to retry)
   */
  async markJobExpired(execution) {
    try {
      await supabase
        .from('fargate_job_executions')
        .update({
          status: 'failed_permanent',
          error_message: `Job expired: Created more than ${this.maxRetryAgeHours} hours ago`,
          updated_at: new Date().toISOString()
        })
        .eq('id', execution.id);

      console.log(`[RetryOrchestrator] Marked job ${execution.job_id} as expired`);
    } catch (error) {
      console.error(`[RetryOrchestrator] Failed to mark job ${execution.job_id} as expired:`, error);
    }
  }

  /**
   * Mark job as permanently failed due to max retries exceeded
   */
  async markJobMaxRetriesExceeded(execution, additionalError = null) {
    try {
      const errorMessage = additionalError
        ? `Max retries (5) exceeded. Last error: ${additionalError}`
        : `Max retries (5) exceeded. Last error type: ${execution.error_type}`;

      await supabase
        .from('fargate_job_executions')
        .update({
          status: 'failed_permanent',
          error_message: errorMessage,
          updated_at: new Date().toISOString()
        })
        .eq('id', execution.id);

      // Also update the campaign if this was a scraping job
      if (execution.scraping_campaign_id) {
        await supabase
          .from('scraping_campaigns')
          .update({
            execution_status: 'failed',
            last_error_type: execution.error_type,
            last_error_message: errorMessage,
            updated_at: new Date().toISOString()
          })
          .eq('id', execution.scraping_campaign_id);
      }

      console.log(`[RetryOrchestrator] Marked job ${execution.job_id} as failed_permanent (max retries)`);
    } catch (error) {
      console.error(`[RetryOrchestrator] Failed to mark job ${execution.job_id} as failed_permanent:`, error);
    }
  }

  /**
   * Sleep helper
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Lambda handler for AWS Lambda invocation
export const handler = async (event, context) => {
  console.log('[RetryOrchestrator Lambda] Invoked');

  const orchestrator = new RetryOrchestrator({
    maxJobsPerRun: parseInt(process.env.MAX_JOBS_PER_RUN) || 10,
    maxRetryAgeHours: parseInt(process.env.MAX_RETRY_AGE_HOURS) || 24
  });

  try {
    const result = await orchestrator.processRetries();

    console.log('[RetryOrchestrator Lambda] Completed:', result);

    return {
      statusCode: 200,
      body: JSON.stringify(result)
    };
  } catch (error) {
    console.error('[RetryOrchestrator Lambda] Failed:', error);

    return {
      statusCode: 500,
      body: JSON.stringify({
        error: error.message,
        stack: error.stack
      })
    };
  }
};

// Daemon mode for local testing or ECS service
if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('[RetryOrchestrator] Starting in daemon mode...');

  const orchestrator = new RetryOrchestrator({
    pollInterval: parseInt(process.env.POLL_INTERVAL) || 30000,
    maxJobsPerRun: parseInt(process.env.MAX_JOBS_PER_RUN) || 10
  });

  // Graceful shutdown
  process.on('SIGTERM', () => {
    console.log('[RetryOrchestrator] Received SIGTERM, shutting down...');
    orchestrator.stop();
    process.exit(0);
  });

  process.on('SIGINT', () => {
    console.log('[RetryOrchestrator] Received SIGINT, shutting down...');
    orchestrator.stop();
    process.exit(0);
  });

  orchestrator.start().catch(error => {
    console.error('[RetryOrchestrator] Fatal error:', error);
    process.exit(1);
  });
}

export default RetryOrchestrator;
