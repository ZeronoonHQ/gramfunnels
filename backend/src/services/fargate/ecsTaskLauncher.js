import AWS from 'aws-sdk';
import { supabase } from '../../config/supabase.js';

class ECSTaskLauncher {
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
    this.taskDefinitionDM = options.taskDefinitionDM || process.env.TASK_DEFINITION_DM || 'gramfunnels-dm-worker';
    this.taskDefinitionScraping = options.taskDefinitionScraping || process.env.TASK_DEFINITION_SCRAPING || 'gramfunnels-scraping-worker';

    // Network configuration
    this.subnets = (options.subnets || process.env.ECS_SUBNETS || '').split(',').filter(Boolean);
    this.securityGroups = (options.securityGroups || process.env.ECS_SECURITY_GROUPS || '').split(',').filter(Boolean);
    this.assignPublicIp = options.assignPublicIp !== undefined ? options.assignPublicIp : (process.env.ECS_ASSIGN_PUBLIC_IP !== 'false');

    // Capacity provider
    this.useSpot = options.useSpot !== undefined ? options.useSpot : (process.env.USE_FARGATE_SPOT === 'true');

    this.maxRetries = options.maxRetries || 3;

    console.log(`[ECSTaskLauncher] Initialized with cluster: ${this.cluster}`);
  }

  /**
   * Launch Fargate task
   * @param {string} jobType - Job type ('dm' or 'scraping')
   * @param {Object} jobPayload - Job data
   * @returns {Promise<Object>} - Task launch result
   */
  async launchTask(jobType, jobPayload) {
    const taskDefinition = this.getTaskDefinition(jobType);
    const capacityProvider = this.getCapacityProvider(jobType);

    console.log(`[ECSTaskLauncher] Launching ${jobType} task with definition: ${taskDefinition}`);

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        const taskParams = this.buildTaskParams(taskDefinition, capacityProvider, jobType, jobPayload);

        const response = await this.ecs.runTask(taskParams).promise();

        // Check for failures
        if (response.failures && response.failures.length > 0) {
          const failure = response.failures[0];
          console.error(`[ECSTaskLauncher] Task launch failed:`, failure);

          // Handle specific failure reasons
          if (this.isRetriableFailure(failure.reason) && attempt < this.maxRetries) {
            const delay = this.calculateBackoff(attempt);
            console.log(`[ECSTaskLauncher] Retrying in ${delay}ms... (attempt ${attempt + 1}/${this.maxRetries})`);
            await this.sleep(delay);
            continue;
          }

          throw new Error(`Task launch failed: ${failure.reason} - ${failure.detail || 'No details'}`);
        }

        // Task launched successfully
        const task = response.tasks[0];
        const taskArn = task.taskArn;
        const taskId = this.extractTaskId(taskArn);

        console.log(`[ECSTaskLauncher] Task launched successfully: ${taskId}`);

        // Track task in database
        await this.trackTask(task, jobType, jobPayload);

        return {
          success: true,
          taskArn: taskArn,
          taskId: taskId,
          task: task
        };

      } catch (error) {
        console.error(`[ECSTaskLauncher] Error launching task (attempt ${attempt}/${this.maxRetries}):`, error);

        if (this.isRetriableError(error) && attempt < this.maxRetries) {
          const delay = this.calculateBackoff(attempt);
          console.log(`[ECSTaskLauncher] Retrying in ${delay}ms...`);
          await this.sleep(delay);
          continue;
        }

        // Exhausted retries or non-retriable error
        throw error;
      }
    }

    throw new Error(`Failed to launch task after ${this.maxRetries} attempts`);
  }

  /**
   * Build ECS RunTask parameters
   */
  buildTaskParams(taskDefinition, capacityProvider, jobType, jobPayload) {
    const params = {
      cluster: this.cluster,
      taskDefinition: taskDefinition,
      launchType: capacityProvider === 'FARGATE_SPOT' ? undefined : 'FARGATE',
      platformVersion: 'LATEST',
      tags: [
        { key: 'JobType', value: jobType },
        { key: 'AccountId', value: jobPayload.accountId || 'unknown' },
        { key: 'UserId', value: jobPayload.userId || 'unknown' },
        { key: 'CampaignId', value: jobPayload.campaignId || jobPayload.scrapingCampaignId || 'unknown' }
      ],
      overrides: {
        containerOverrides: [{
          name: 'browser-worker',
          environment: [
            { name: 'JOB_TYPE', value: jobType },
            { name: 'JOB_PAYLOAD', value: JSON.stringify(jobPayload) },
            { name: 'ACCOUNT_ID', value: jobPayload.accountId || '' },
            { name: 'USER_ID', value: jobPayload.userId || '' }
          ]
        }]
      }
    };

    // Add capacity provider strategy if using Spot
    if (capacityProvider === 'FARGATE_SPOT') {
      params.capacityProviderStrategy = [
        {
          capacityProvider: 'FARGATE_SPOT',
          weight: 1,
          base: 0
        }
      ];
    }

    // Add network configuration
    if (this.subnets.length > 0) {
      params.networkConfiguration = {
        awsvpcConfiguration: {
          subnets: this.subnets,
          securityGroups: this.securityGroups,
          assignPublicIp: this.assignPublicIp ? 'ENABLED' : 'DISABLED'
        }
      };
    }

    return params;
  }

  /**
   * Get task definition for job type
   */
  getTaskDefinition(jobType) {
    if (jobType === 'scraping' || jobType === 'scrape-twitter-leads') {
      return this.taskDefinitionScraping;
    }
    return this.taskDefinitionDM;
  }

  /**
   * Get capacity provider for job type
   */
  getCapacityProvider(jobType) {
    // Use Spot for scraping jobs if enabled
    if (this.useSpot && (jobType === 'scraping' || jobType === 'scrape-twitter-leads')) {
      return 'FARGATE_SPOT';
    }
    return 'FARGATE';
  }

  /**
   * Track task in database
   */
  async trackTask(task, jobType, jobPayload) {
    try {
      const taskArn = task.taskArn;
      const taskId = this.extractTaskId(taskArn);

      await supabase.from('fargate_tasks').insert({
        task_arn: taskArn,
        task_id: taskId,
        job_type: this.normalizeJobType(jobType),
        account_id: jobPayload.accountId,
        user_id: jobPayload.userId,
        campaign_id: jobPayload.campaignId || jobPayload.scrapingCampaignId || null,
        workflow_id: jobPayload.workflowId || null,
        job_payload: jobPayload,
        status: 'PENDING',
        started_at: new Date().toISOString(),
        retry_count: 0,
        max_retries: 3
      });

      console.log(`[ECSTaskLauncher] Task tracked in database: ${taskId}`);
    } catch (error) {
      console.error(`[ECSTaskLauncher] Failed to track task in database:`, error);
      // Don't fail task launch if tracking fails
    }
  }

  /**
   * Normalize job type for database
   */
  normalizeJobType(jobType) {
    if (jobType === 'send-twitter-dm' || jobType === 'dm') {
      return 'dm';
    }
    if (jobType === 'scrape-twitter-leads' || jobType === 'scraping') {
      return 'scraping';
    }
    return jobType;
  }

  /**
   * Extract task ID from ARN
   * Example: arn:aws:ecs:us-east-1:123456789:task/cluster-name/abc123def456
   */
  extractTaskId(taskArn) {
    const parts = taskArn.split('/');
    return parts[parts.length - 1];
  }

  /**
   * Check if failure reason is retriable
   */
  isRetriableFailure(reason) {
    const retriableReasons = [
      'RESOURCE:CPU',
      'RESOURCE:MEMORY',
      'RESOURCE:PORTS',
      'RESOURCE:ENI',
      'THROTTLING'
    ];

    return retriableReasons.some(r => reason?.includes(r));
  }

  /**
   * Check if error is retriable
   */
  isRetriableError(error) {
    const retriableCodes = [
      'ThrottlingException',
      'ServiceUnavailable',
      'RequestTimeout',
      'InternalFailure'
    ];

    return retriableCodes.includes(error.code);
  }

  /**
   * Calculate exponential backoff delay
   */
  calculateBackoff(attempt) {
    const baseDelay = 5000; // 5 seconds
    const maxDelay = 60000; // 60 seconds
    const delay = Math.min(baseDelay * Math.pow(2, attempt - 1), maxDelay);
    return delay + Math.random() * 1000; // Add jitter
  }

  /**
   * Describe tasks
   */
  async describeTasks(taskArns) {
    if (!taskArns || taskArns.length === 0) {
      return [];
    }

    try {
      const response = await this.ecs.describeTasks({
        cluster: this.cluster,
        tasks: taskArns,
        include: ['TAGS']
      }).promise();

      return response.tasks || [];
    } catch (error) {
      console.error(`[ECSTaskLauncher] Failed to describe tasks:`, error);
      return [];
    }
  }

  /**
   * Stop task
   */
  async stopTask(taskArn, reason = 'User requested') {
    try {
      console.log(`[ECSTaskLauncher] Stopping task: ${taskArn}`);

      const response = await this.ecs.stopTask({
        cluster: this.cluster,
        task: taskArn,
        reason: reason
      }).promise();

      console.log(`[ECSTaskLauncher] Task stopped: ${taskArn}`);
      return response.task;
    } catch (error) {
      console.error(`[ECSTaskLauncher] Failed to stop task:`, error);
      throw error;
    }
  }

  /**
   * List running tasks
   */
  async listTasks(options = {}) {
    try {
      const params = {
        cluster: this.cluster,
        desiredStatus: options.desiredStatus || 'RUNNING',
        maxResults: options.maxResults || 100
      };

      if (options.family) {
        params.family = options.family;
      }

      const response = await this.ecs.listTasks(params).promise();
      return response.taskArns || [];
    } catch (error) {
      console.error(`[ECSTaskLauncher] Failed to list tasks:`, error);
      return [];
    }
  }

  /**
   * Get task count by status
   */
  async getTaskCount(status = 'RUNNING') {
    const taskArns = await this.listTasks({ desiredStatus: status });
    return taskArns.length;
  }

  /**
   * Sleep helper
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export default ECSTaskLauncher;
