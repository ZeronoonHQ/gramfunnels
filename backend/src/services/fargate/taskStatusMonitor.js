import AWS from 'aws-sdk';
import { supabase } from '../../config/supabase.js';
import ECSTaskLauncher from './ecsTaskLauncher.js';

class TaskStatusMonitor {
  constructor(options = {}) {
    this.ecs = new AWS.ECS({
      region: process.env.AWS_REGION || 'us-east-1',
      httpOptions: {
        timeout: 30000,
        connectTimeout: 10000
      },
      maxRetries: 3
    });

    this.cluster = options.cluster || process.env.ECS_CLUSTER || 'gramfunnels-cluster';
    this.pollInterval = options.pollInterval || 30000; // 30 seconds
    this.maxRetries = options.maxRetries || 3;
    this.ecsLauncher = new ECSTaskLauncher(options);
    this.isRunning = false;
    this.intervalId = null;

    console.log(`[TaskStatusMonitor] Initialized with cluster: ${this.cluster}, poll interval: ${this.pollInterval}ms`);
  }

  /**
   * Start monitoring
   */
  async startMonitoring() {
    if (this.isRunning) {
      console.log(`[TaskStatusMonitor] Already running`);
      return;
    }

    console.log(`[TaskStatusMonitor] Starting task status monitoring...`);
    this.isRunning = true;

    // Run immediately
    await this.checkTaskStatuses();

    // Then run on interval
    this.intervalId = setInterval(async () => {
      try {
        await this.checkTaskStatuses();
      } catch (error) {
        console.error(`[TaskStatusMonitor] Error in monitoring loop:`, error);
      }
    }, this.pollInterval);

    console.log(`[TaskStatusMonitor] Monitoring started`);
  }

  /**
   * Stop monitoring
   */
  stopMonitoring() {
    if (!this.isRunning) {
      return;
    }

    console.log(`[TaskStatusMonitor] Stopping task status monitoring...`);
    this.isRunning = false;

    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    console.log(`[TaskStatusMonitor] Monitoring stopped`);
  }

  /**
   * Check all pending/running task statuses
   */
  async checkTaskStatuses() {
    try {
      // Get all tasks that are PENDING or RUNNING from database
      const { data: tasks, error } = await supabase
        .from('fargate_tasks')
        .select('*')
        .in('status', ['PENDING', 'RUNNING'])
        .order('started_at', { ascending: true });

      if (error) {
        console.error(`[TaskStatusMonitor] Failed to fetch tasks from database:`, error);
        return;
      }

      if (!tasks || tasks.length === 0) {
        console.log(`[TaskStatusMonitor] No pending/running tasks to check`);
        return;
      }

      console.log(`[TaskStatusMonitor] Checking ${tasks.length} tasks...`);

      // Batch describe tasks (max 100 per call)
      const taskArns = tasks.map(t => t.task_arn);
      const chunks = this.chunkArray(taskArns, 100);

      for (const chunk of chunks) {
        try {
          const response = await this.ecs.describeTasks({
            cluster: this.cluster,
            tasks: chunk,
            include: ['TAGS']
          }).promise();

          if (response.tasks && response.tasks.length > 0) {
            for (const ecsTask of response.tasks) {
              await this.updateTaskStatus(ecsTask);
            }
          }

          // Handle tasks that no longer exist in ECS
          if (response.failures && response.failures.length > 0) {
            for (const failure of response.failures) {
              await this.handleMissingTask(failure);
            }
          }
        } catch (error) {
          console.error(`[TaskStatusMonitor] Failed to describe task batch:`, error);
        }
      }
    } catch (error) {
      console.error(`[TaskStatusMonitor] Error checking task statuses:`, error);
    }
  }

  /**
   * Update task status in database
   */
  async updateTaskStatus(ecsTask) {
    const taskArn = ecsTask.taskArn;
    const taskId = this.extractTaskId(taskArn);
    const status = ecsTask.lastStatus;

    try {
      // Get current task record from database
      const { data: taskRecord, error: fetchError } = await supabase
        .from('fargate_tasks')
        .select('*')
        .eq('task_arn', taskArn)
        .single();

      if (fetchError || !taskRecord) {
        console.warn(`[TaskStatusMonitor] Task not found in database: ${taskId}`);
        return;
      }

      // Check if status changed
      if (taskRecord.status === status) {
        // No change, skip update
        return;
      }

      console.log(`[TaskStatusMonitor] Task ${taskId} status changed: ${taskRecord.status} → ${status}`);

      const updates = {
        status: status,
        updated_at: new Date().toISOString()
      };

      // Handle stopped tasks
      if (status === 'STOPPED') {
        const container = ecsTask.containers?.[0];
        const exitCode = container?.exitCode;
        const stopReason = ecsTask.stoppedReason || ecsTask.stopCode || 'Unknown';

        updates.stopped_at = new Date().toISOString();
        updates.exit_code = exitCode;
        updates.stop_reason = stopReason;

        console.log(`[TaskStatusMonitor] Task ${taskId} stopped with exit code: ${exitCode}, reason: ${stopReason}`);

        // Handle based on exit code
        if (exitCode === 0) {
          // Success
          await this.handleTaskSuccess(taskRecord);
        } else if (exitCode === 2) {
          // Retriable error
          await this.handleTaskRetry(taskRecord);
        } else {
          // Fatal error
          await this.handleTaskFailure(taskRecord, stopReason);
        }
      }

      // Update database
      const { error: updateError } = await supabase
        .from('fargate_tasks')
        .update(updates)
        .eq('task_arn', taskArn);

      if (updateError) {
        console.error(`[TaskStatusMonitor] Failed to update task ${taskId}:`, updateError);
      }
    } catch (error) {
      console.error(`[TaskStatusMonitor] Error updating task ${taskId}:`, error);
    }
  }

  /**
   * Handle successful task completion
   */
  async handleTaskSuccess(taskRecord) {
    console.log(`[TaskStatusMonitor] Task ${taskRecord.task_id} completed successfully`);
    // Success handling is done by the task itself (updating campaign status, etc.)
  }

  /**
   * Handle task retry (exit code 2)
   */
  async handleTaskRetry(taskRecord) {
    const currentRetries = taskRecord.retry_count || 0;
    const maxRetries = taskRecord.max_retries || this.maxRetries;

    console.log(`[TaskStatusMonitor] Task ${taskRecord.task_id} failed with retriable error (retries: ${currentRetries}/${maxRetries})`);

    if (currentRetries < maxRetries) {
      // Relaunch task
      try {
        console.log(`[TaskStatusMonitor] Relaunching task ${taskRecord.task_id}...`);

        const result = await this.ecsLauncher.launchTask(
          taskRecord.job_type,
          taskRecord.job_payload
        );

        console.log(`[TaskStatusMonitor] Task relaunched: ${result.taskId}`);

        // Update retry count on old task
        await supabase
          .from('fargate_tasks')
          .update({
            retry_count: currentRetries + 1,
            status: 'FAILED'
          })
          .eq('id', taskRecord.id);

      } catch (error) {
        console.error(`[TaskStatusMonitor] Failed to relaunch task:`, error);
        await this.handleTaskFailure(taskRecord, `Relaunch failed: ${error.message}`);
      }
    } else {
      // Exhausted retries
      console.log(`[TaskStatusMonitor] Task ${taskRecord.task_id} exhausted retries`);
      await this.handleTaskFailure(taskRecord, 'Max retries exceeded');
    }
  }

  /**
   * Handle task failure (fatal error or max retries)
   */
  async handleTaskFailure(taskRecord, reason) {
    console.error(`[TaskStatusMonitor] Task ${taskRecord.task_id} failed permanently: ${reason}`);

    // Update task status
    await supabase
      .from('fargate_tasks')
      .update({
        status: 'FAILED',
        stop_reason: reason
      })
      .eq('id', taskRecord.id);

    // Update campaign status if applicable
    if (taskRecord.campaign_id) {
      if (taskRecord.job_type === 'scraping') {
        await supabase
          .from('scraping_campaigns')
          .update({
            status: 'error',
            error_message: `Task failed: ${reason}`
          })
          .eq('id', taskRecord.campaign_id);
      }
      // DM campaigns don't have a single status - individual DMs are tracked in dm_logs
    }

    // TODO: Send alert notification to admin or user
  }

  /**
   * Handle task that no longer exists in ECS
   */
  async handleMissingTask(failure) {
    const taskArn = failure.arn;
    const reason = failure.reason || 'Task not found in ECS';

    console.warn(`[TaskStatusMonitor] Task not found in ECS: ${taskArn}, reason: ${reason}`);

    try {
      // Mark as failed in database
      await supabase
        .from('fargate_tasks')
        .update({
          status: 'FAILED',
          stopped_at: new Date().toISOString(),
          stop_reason: reason
        })
        .eq('task_arn', taskArn);
    } catch (error) {
      console.error(`[TaskStatusMonitor] Failed to update missing task:`, error);
    }
  }

  /**
   * Get monitoring statistics
   */
  async getStats() {
    try {
      // Get task counts by status
      const { data: tasks } = await supabase
        .from('fargate_tasks')
        .select('status, job_type')
        .gte('started_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()); // Last 24 hours

      if (!tasks) {
        return {};
      }

      const stats = {
        total: tasks.length,
        byStatus: {},
        byJobType: {},
        successRate: 0
      };

      tasks.forEach(task => {
        // Count by status
        stats.byStatus[task.status] = (stats.byStatus[task.status] || 0) + 1;

        // Count by job type
        stats.byJobType[task.job_type] = (stats.byJobType[task.job_type] || 0) + 1;
      });

      // Calculate success rate
      const completed = stats.byStatus['STOPPED'] || 0;
      const failed = stats.byStatus['FAILED'] || 0;
      const total = completed + failed;

      if (total > 0) {
        stats.successRate = Math.round((completed / total) * 100);
      }

      return stats;
    } catch (error) {
      console.error(`[TaskStatusMonitor] Failed to get stats:`, error);
      return {};
    }
  }

  /**
   * Clean up old task records
   */
  async cleanupOldTasks(daysOld = 30) {
    try {
      const cutoffDate = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000).toISOString();

      console.log(`[TaskStatusMonitor] Cleaning up tasks older than ${daysOld} days (before ${cutoffDate})...`);

      const { data, error } = await supabase
        .from('fargate_tasks')
        .delete()
        .lt('started_at', cutoffDate)
        .in('status', ['STOPPED', 'FAILED']);

      if (error) {
        console.error(`[TaskStatusMonitor] Failed to cleanup old tasks:`, error);
        return 0;
      }

      const count = data?.length || 0;
      console.log(`[TaskStatusMonitor] Cleaned up ${count} old tasks`);
      return count;
    } catch (error) {
      console.error(`[TaskStatusMonitor] Error cleaning up old tasks:`, error);
      return 0;
    }
  }

  /**
   * Extract task ID from ARN
   */
  extractTaskId(taskArn) {
    const parts = taskArn.split('/');
    return parts[parts.length - 1];
  }

  /**
   * Chunk array into smaller arrays
   */
  chunkArray(array, chunkSize) {
    const chunks = [];
    for (let i = 0; i < array.length; i += chunkSize) {
      chunks.push(array.slice(i, i + chunkSize));
    }
    return chunks;
  }
}

export default TaskStatusMonitor;
