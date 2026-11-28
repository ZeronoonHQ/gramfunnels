/**
 * Lock Cleanup Job
 *
 * Scheduled job to clean up stale DynamoDB locks.
 * Designed to run as AWS Lambda triggered by EventBridge (every 5 minutes).
 *
 * Features:
 * - Identifies and removes stale locks (older than timeout)
 * - Logs all cleanup operations to audit table
 * - Prevents lock leaks from crashed tasks
 * - Sends CloudWatch metrics
 */

import DynamoDBLockCoordinator from './dynamoDBLockCoordinator.js';
import { supabase } from '../../config/supabase.js';

class LockCleanupJob {
  constructor(options = {}) {
    this.lockCoordinator = new DynamoDBLockCoordinator(options);
    this.dryRun = options.dryRun || false; // For testing
  }

  /**
   * Run cleanup job
   */
  async run() {
    const startTime = Date.now();
    console.log('[LockCleanup] Starting stale lock cleanup...');

    try {
      // Get all active locks
      const locks = await this.lockCoordinator.listActiveLocks();

      if (!locks || locks.length === 0) {
        console.log('[LockCleanup] No active locks found');
        return {
          total: 0,
          stale: 0,
          cleaned: 0,
          duration: Date.now() - startTime
        };
      }

      console.log(`[LockCleanup] Found ${locks.length} active locks`);

      // Check each lock for staleness
      let staleCount = 0;
      let cleanedCount = 0;
      const staleLocks = [];

      for (const lock of locks) {
        if (this.lockCoordinator.isLockStale(lock)) {
          staleCount++;
          staleLocks.push(lock);

          console.log(`[LockCleanup] Found stale lock: account=${lock.accountId}, taskId=${lock.taskId}, age=${this.getLockAge(lock)}s`);

          // Clean up stale lock
          if (!this.dryRun) {
            try {
              await this.cleanupStaleLock(lock);
              cleanedCount++;
            } catch (error) {
              console.error(`[LockCleanup] Failed to clean lock for account ${lock.accountId}:`, error);
            }
          }
        }
      }

      const duration = Date.now() - startTime;

      console.log(`[LockCleanup] Completed in ${duration}ms: ${staleCount} stale locks, ${cleanedCount} cleaned`);

      // Log to audit table
      if (staleCount > 0) {
        await this.logCleanupRun(staleCount, cleanedCount);
      }

      return {
        total: locks.length,
        stale: staleCount,
        cleaned: cleanedCount,
        duration,
        staleLocks: this.dryRun ? staleLocks : undefined
      };
    } catch (error) {
      console.error('[LockCleanup] Error during cleanup:', error);
      throw error;
    }
  }

  /**
   * Clean up a single stale lock
   */
  async cleanupStaleLock(lock) {
    const lockAge = this.getLockAge(lock);

    console.log(`[LockCleanup] Cleaning stale lock for account ${lock.accountId} (taskId: ${lock.taskId}, age: ${lockAge}s)`);

    try {
      // Force release the lock
      await this.lockCoordinator.forceReleaseLock(lock.accountId);

      // Log to audit table (with more context)
      await supabase.from('lock_audit_log').insert({
        account_id: lock.accountId,
        task_id: 'lock-cleanup-job',
        operation: 'stale_detected',
        lock_age_seconds: lockAge,
        previous_owner_task_id: lock.taskId,
        error_message: `Stale lock cleaned up (age: ${lockAge}s, timeout: ${this.lockCoordinator.lockTimeout}s)`
      });

      console.log(`[LockCleanup] Successfully cleaned stale lock for account ${lock.accountId}`);
    } catch (error) {
      console.error(`[LockCleanup] Failed to clean lock for account ${lock.accountId}:`, error);
      throw error;
    }
  }

  /**
   * Get lock age in seconds
   */
  getLockAge(lock) {
    return Math.round((Date.now() - lock.acquiredAt) / 1000);
  }

  /**
   * Log cleanup run summary to audit table
   */
  async logCleanupRun(staleCount, cleanedCount) {
    try {
      await supabase.from('lock_audit_log').insert({
        account_id: 'system',
        task_id: 'lock-cleanup-job',
        operation: 'stale_detected',
        lock_age_seconds: null,
        previous_owner_task_id: null,
        error_message: `Cleanup run completed: ${staleCount} stale locks found, ${cleanedCount} cleaned`
      });
    } catch (error) {
      console.error('[LockCleanup] Failed to log cleanup run:', error);
    }
  }
}

// Lambda handler for AWS Lambda invocation
export const handler = async (event, context) => {
  console.log('[LockCleanup Lambda] Invoked');

  const cleanupJob = new LockCleanupJob({
    lockTimeout: parseInt(process.env.LOCK_TIMEOUT) || 600,
    dryRun: process.env.DRY_RUN === 'true'
  });

  try {
    const result = await cleanupJob.run();

    console.log('[LockCleanup Lambda] Completed:', result);

    // Send CloudWatch metric (optional)
    if (result.cleaned > 0 && process.env.CLOUDWATCH_NAMESPACE) {
      try {
        const AWS = await import('aws-sdk');
        const cloudwatch = new AWS.CloudWatch();

        await cloudwatch.putMetricData({
          Namespace: process.env.CLOUDWATCH_NAMESPACE || 'GramFunnels/Locks',
          MetricData: [{
            MetricName: 'StaleLocksCleaned',
            Value: result.cleaned,
            Unit: 'Count',
            Timestamp: new Date()
          }]
        }).promise();

        console.log('[LockCleanup Lambda] CloudWatch metric sent');
      } catch (metricError) {
        console.error('[LockCleanup Lambda] Failed to send CloudWatch metric:', metricError);
      }
    }

    return {
      statusCode: 200,
      body: JSON.stringify(result)
    };
  } catch (error) {
    console.error('[LockCleanup Lambda] Failed:', error);

    return {
      statusCode: 500,
      body: JSON.stringify({
        error: error.message,
        stack: error.stack
      })
    };
  }
};

// Standalone script mode for cron job or manual execution
if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('[LockCleanup] Running as standalone script...');

  const cleanupJob = new LockCleanupJob({
    dryRun: process.argv.includes('--dry-run')
  });

  cleanupJob.run()
    .then(result => {
      console.log('[LockCleanup] Results:', result);
      process.exit(0);
    })
    .catch(error => {
      console.error('[LockCleanup] Fatal error:', error);
      process.exit(1);
    });
}

export default LockCleanupJob;
