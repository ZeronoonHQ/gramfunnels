import AWS from 'aws-sdk';
import { supabase } from '../../config/supabase.js';

class DynamoDBLockCoordinator {
  constructor(options = {}) {
    this.dynamodb = new AWS.DynamoDB.DocumentClient({
      region: process.env.AWS_REGION || 'us-east-1',
      httpOptions: {
        timeout: 10000,
        connectTimeout: 5000
      },
      maxRetries: 3
    });

    this.table = options.table || process.env.LOCK_TABLE || 'session-locks';
    this.lockTimeout = options.lockTimeout || 600; // 10 minutes in seconds
    this.maxRetries = options.maxRetries || 3;
    this.retryBaseDelay = options.retryBaseDelay || 5000; // 5 seconds
    this.enableAuditLog = options.enableAuditLog !== false; // Default true
  }

  /**
   * Log lock operation to audit table
   */
  async logLockOperation(accountId, taskId, operation, metadata = {}) {
    if (!this.enableAuditLog) return;

    try {
      await supabase.from('lock_audit_log').insert({
        account_id: accountId,
        task_id: taskId,
        operation: operation,
        lock_age_seconds: metadata.lockAge || null,
        previous_owner_task_id: metadata.previousOwner || null,
        error_message: metadata.errorMessage || null
      });
    } catch (error) {
      // Don't throw - audit logging is best-effort
      console.error('[DynamoDBLock] Failed to log audit entry:', error);
    }
  }

  /**
   * Acquire distributed lock for account
   * @param {string} accountId - Account UUID
   * @param {string} taskId - ECS Task ID or worker ID
   * @param {number} maxRetries - Max retry attempts
   * @returns {Promise<Object>} - Lock data
   */
  async acquireLock(accountId, taskId, maxRetries = null) {
    const retries = maxRetries !== null ? maxRetries : this.maxRetries;
    const now = Date.now();

    const lockData = {
      accountId: accountId,
      taskId: taskId,
      acquiredAt: now,
      ttl: Math.floor(now / 1000) + this.lockTimeout,
      expiresAt: now + (this.lockTimeout * 1000)
    };

    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        console.log(`[DynamoDBLock] Attempting to acquire lock for account ${accountId} (attempt ${attempt}/${retries})`);

        // Log acquire attempt
        await this.logLockOperation(accountId, taskId, 'acquire_attempt');

        // Conditional put - only succeeds if accountId doesn't exist
        await this.dynamodb.put({
          TableName: this.table,
          Item: lockData,
          ConditionExpression: 'attribute_not_exists(accountId)'
        }).promise();

        console.log(`[DynamoDBLock] Lock acquired successfully for account ${accountId}`);

        // Log successful acquisition
        await this.logLockOperation(accountId, taskId, 'acquire_success');

        return { success: true, lockData };

      } catch (error) {
        if (error.code === 'ConditionalCheckFailedException') {
          // Lock is held by another task
          console.log(`[DynamoDBLock] Lock already held for account ${accountId}, checking if stale...`);

          const existingLock = await this.getLock(accountId);

          if (existingLock) {
            // Check if lock is stale
            if (this.isLockStale(existingLock)) {
              const lockAge = Math.round((Date.now() - existingLock.acquiredAt) / 1000);
              console.log(`[DynamoDBLock] Lock is stale (held by ${existingLock.taskId}), forcing release...`);

              // Log stale detection
              await this.logLockOperation(accountId, taskId, 'stale_detected', {
                lockAge,
                previousOwner: existingLock.taskId
              });

              await this.forceReleaseLock(accountId);
              continue; // Retry immediately
            }

            // Lock is still valid
            const lockAge = Math.round((Date.now() - existingLock.acquiredAt) / 1000);
            console.log(`[DynamoDBLock] Lock held by ${existingLock.taskId} (age: ${lockAge}s)`);

            // Log acquisition failure (contention)
            await this.logLockOperation(accountId, taskId, 'acquire_failure', {
              lockAge,
              previousOwner: existingLock.taskId,
              errorMessage: `Lock held by ${existingLock.taskId} for ${lockAge}s`
            });

            if (attempt < retries) {
              // Wait with exponential backoff
              const delay = this.retryBaseDelay * attempt;
              console.log(`[DynamoDBLock] Retrying in ${delay}ms...`);
              await this.sleep(delay);
              continue;
            }

            // Exhausted retries
            throw new Error(
              `Account ${accountId} is locked by task ${existingLock.taskId} ` +
              `(acquired ${lockAge}s ago). Please try again later.`
            );
          } else {
            // Lock disappeared, retry immediately
            continue;
          }
        }

        // Other DynamoDB errors
        console.error(`[DynamoDBLock] Failed to acquire lock:`, error);
        throw new Error(`Failed to acquire lock for account ${accountId}: ${error.message}`);
      }
    }

    throw new Error(`Failed to acquire lock for account ${accountId} after ${retries} attempts`);
  }

  /**
   * Release lock for account
   * @param {string} accountId - Account UUID
   * @param {Object} lockData - Original lock data from acquireLock
   */
  async releaseLock(accountId, lockData) {
    try {
      console.log(`[DynamoDBLock] Releasing lock for account ${accountId}`);

      // Conditional delete - only release if we own the lock
      await this.dynamodb.delete({
        TableName: this.table,
        Key: { accountId },
        ConditionExpression: 'taskId = :taskId',
        ExpressionAttributeValues: {
          ':taskId': lockData.taskId
        }
      }).promise();

      console.log(`[DynamoDBLock] Lock released successfully for account ${accountId}`);

      // Log release
      await this.logLockOperation(accountId, lockData.taskId, 'release');

      return { success: true };

    } catch (error) {
      if (error.code === 'ConditionalCheckFailedException') {
        console.warn(`[DynamoDBLock] Lock for account ${accountId} is no longer held by ${lockData.taskId}`);
        return { success: false, reason: 'not_owner' };
      }

      console.error(`[DynamoDBLock] Failed to release lock:`, error);
      throw new Error(`Failed to release lock for account ${accountId}: ${error.message}`);
    }
  }

  /**
   * Get current lock for account
   * @param {string} accountId - Account UUID
   * @returns {Promise<Object|null>} - Lock data or null
   */
  async getLock(accountId) {
    try {
      const result = await this.dynamodb.get({
        TableName: this.table,
        Key: { accountId }
      }).promise();

      return result.Item || null;
    } catch (error) {
      console.error(`[DynamoDBLock] Failed to get lock:`, error);
      return null;
    }
  }

  /**
   * Check if lock is stale
   * @param {Object} lock - Lock data
   * @returns {boolean}
   */
  isLockStale(lock) {
    const age = Date.now() - lock.acquiredAt;
    const maxAge = this.lockTimeout * 1000;
    return age > maxAge;
  }

  /**
   * Force release lock (admin operation)
   * @param {string} accountId - Account UUID
   */
  async forceReleaseLock(accountId) {
    try {
      console.log(`[DynamoDBLock] Force releasing lock for account ${accountId}`);

      await this.dynamodb.delete({
        TableName: this.table,
        Key: { accountId }
      }).promise();

      console.log(`[DynamoDBLock] Lock force released for account ${accountId}`);

      // Log force release
      await this.logLockOperation(accountId, 'system', 'force_release');

      return { success: true };

    } catch (error) {
      console.error(`[DynamoDBLock] Failed to force release lock:`, error);
      throw error;
    }
  }

  /**
   * Extend lock expiration (for long-running tasks)
   * @param {string} accountId - Account UUID
   * @param {string} taskId - Task ID that owns the lock
   * @param {number} additionalSeconds - Additional seconds to extend
   */
  async extendLock(accountId, taskId, additionalSeconds = null) {
    const extension = additionalSeconds || this.lockTimeout;
    const now = Date.now();

    try {
      console.log(`[DynamoDBLock] Extending lock for account ${accountId} by ${extension}s`);

      await this.dynamodb.update({
        TableName: this.table,
        Key: { accountId },
        UpdateExpression: 'SET #ttl = :ttl, #expiresAt = :expiresAt',
        ConditionExpression: 'taskId = :taskId',
        ExpressionAttributeNames: {
          '#ttl': 'ttl',
          '#expiresAt': 'expiresAt'
        },
        ExpressionAttributeValues: {
          ':taskId': taskId,
          ':ttl': Math.floor(now / 1000) + extension,
          ':expiresAt': now + (extension * 1000)
        }
      }).promise();

      console.log(`[DynamoDBLock] Lock extended successfully for account ${accountId}`);
      return { success: true };

    } catch (error) {
      if (error.code === 'ConditionalCheckFailedException') {
        console.warn(`[DynamoDBLock] Cannot extend lock - not owned by ${taskId}`);
        return { success: false, reason: 'not_owner' };
      }

      console.error(`[DynamoDBLock] Failed to extend lock:`, error);
      throw error;
    }
  }

  /**
   * List all active locks
   * @returns {Promise<Array>} - Array of lock data
   */
  async listActiveLocks() {
    try {
      const result = await this.dynamodb.scan({
        TableName: this.table
      }).promise();

      return result.Items || [];
    } catch (error) {
      console.error(`[DynamoDBLock] Failed to list locks:`, error);
      return [];
    }
  }

  /**
   * Clean up stale locks (maintenance operation)
   * @returns {Promise<number>} - Number of locks cleaned up
   */
  async cleanupStaleLocks() {
    try {
      console.log(`[DynamoDBLock] Starting stale lock cleanup...`);

      const locks = await this.listActiveLocks();
      let cleaned = 0;

      for (const lock of locks) {
        if (this.isLockStale(lock)) {
          await this.forceReleaseLock(lock.accountId);
          cleaned++;
        }
      }

      console.log(`[DynamoDBLock] Cleaned up ${cleaned} stale locks`);
      return cleaned;

    } catch (error) {
      console.error(`[DynamoDBLock] Failed to cleanup stale locks:`, error);
      return 0;
    }
  }

  /**
   * Check if account is locked
   * @param {string} accountId - Account UUID
   * @returns {Promise<boolean>}
   */
  async isLocked(accountId) {
    const lock = await this.getLock(accountId);
    if (!lock) {
      return false;
    }
    return !this.isLockStale(lock);
  }

  /**
   * Get lock status with details
   * @param {string} accountId - Account UUID
   * @returns {Promise<Object>}
   */
  async getLockStatus(accountId) {
    const lock = await this.getLock(accountId);

    if (!lock) {
      return {
        locked: false,
        accountId: accountId
      };
    }

    const age = Date.now() - lock.acquiredAt;
    const remaining = lock.expiresAt - Date.now();
    const stale = this.isLockStale(lock);

    return {
      locked: !stale,
      accountId: accountId,
      taskId: lock.taskId,
      acquiredAt: new Date(lock.acquiredAt).toISOString(),
      expiresAt: new Date(lock.expiresAt).toISOString(),
      ageSeconds: Math.round(age / 1000),
      remainingSeconds: Math.round(remaining / 1000),
      isStale: stale
    };
  }

  /**
   * Sleep helper
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export default DynamoDBLockCoordinator;
