import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { supabase } from '../../config/supabase.js';
import S3SessionManager from './s3SessionManager.js';
import DynamoDBLockCoordinator from './dynamoDBLockCoordinator.js';
import { PlaywrightTwitterDM } from '../multiPlatform/playwrightTwitterDM.js';
import { ProxyManager } from '../multiPlatform/proxyManager.js';
import { HumanBehaviorEngine } from '../multiPlatform/humanBehaviorEngine.js';
import { checkDMAvailability, decrementTrialDM } from '../../api/middleware/dmLimitCheck.js';
import emailService from '../emailService.js';
import crypto from 'crypto';
import ErrorClassifier from './errorClassifier.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

class RetriableError extends Error {
  constructor(message) {
    super(message);
    this.name = 'RetriableError';
    this.retriable = true;
  }
}

class FatalError extends Error {
  constructor(message) {
    super(message);
    this.name = 'FatalError';
    this.retriable = false;
  }
}

class FargateTaskRunner {
  constructor() {
    this.taskId = process.env.ECS_TASK_ID || `local-${Date.now()}`;
    this.s3SessionManager = new S3SessionManager();
    this.lockCoordinator = new DynamoDBLockCoordinator();
    this.proxyManager = new ProxyManager();
    this.humanBehavior = new HumanBehaviorEngine();
    this.errorClassifier = new ErrorClassifier();

    // Track execution state
    this.startTime = null;
    this.jobId = null;
    this.jobType = null;
    this.userId = null;
    this.accountId = null;
    this.jobPayload = null;
    this.executionId = null;

    console.log(`[FargateTask ${this.taskId}] Initializing...`);

    // Setup graceful shutdown handler
    this.setupShutdownHandler();
  }

  /**
   * Setup graceful shutdown on SIGTERM
   */
  setupShutdownHandler() {
    process.on('SIGTERM', async () => {
      console.log(`[FargateTask ${this.taskId}] Received SIGTERM, shutting down gracefully...`);

      try {
        // Record cancellation
        await this.recordJobExecution('cancelled', null, 'Task terminated by SIGTERM');

        // Give a moment for cleanup
        await new Promise(resolve => setTimeout(resolve, 1000));

        process.exit(0);
      } catch (error) {
        console.error(`[FargateTask ${this.taskId}] Error during graceful shutdown:`, error);
        process.exit(1);
      }
    });
  }

  /**
   * Main entry point
   */
  async run() {
    let lock = null;
    let session = null;

    try {
      // Track execution start
      this.startTime = new Date().toISOString();
      this.executionId = process.env.EXECUTION_ID || crypto.randomUUID();

      // Parse job details from environment
      this.jobType = process.env.JOB_TYPE;
      if (!this.jobType) {
        throw new FatalError('JOB_TYPE environment variable is required');
      }

      const jobPayloadStr = process.env.JOB_PAYLOAD;
      if (!jobPayloadStr) {
        throw new FatalError('JOB_PAYLOAD environment variable is required');
      }

      this.jobPayload = JSON.parse(jobPayloadStr);
      this.accountId = this.jobPayload.accountId;
      this.userId = this.jobPayload.userId;

      if (!this.accountId || !this.userId) {
        throw new FatalError('accountId and userId are required in job payload');
      }

      // Generate job ID (consistent across retries)
      this.jobId = process.env.JOB_ID || `${this.jobType}-${this.accountId}-${Date.now()}`;

      console.log(`[FargateTask ${this.taskId}] Job type: ${this.jobType}, Account: ${this.accountId}, User: ${this.userId}`);

      // Record job execution start
      await this.recordJobExecution('running');

      // NO LOCK ACQUISITION FOR ANY JOB TYPE
      // Parallel execution enabled for all jobs (scraping AND DM)
      console.log(`[FargateTask ${this.taskId}] Job type: ${this.jobType} - parallel execution enabled (no lock required)`);
      lock = null; // Explicitly set to null to skip all lock release logic

      // Get account details
      const { data: account, error: accountError } = await supabase
        .from('social_accounts')
        .select('*, platforms(*)')
        .eq('id', this.accountId)
        .single();

      if (accountError || !account) {
        throw new FatalError(`Account not found: ${this.accountId}`);
      }

      // Download session from S3
      console.log(`[FargateTask ${this.taskId}] Downloading session from S3...`);
      const sessionPath = await this.s3SessionManager.downloadSession(
        this.accountId,
        this.userId,
        account.platform_id
      );

      // Create session object
      session = {
        sessionId: this.generateSessionId(this.userId, this.accountId),
        accountId: this.accountId,
        userId: this.userId,
        username: account.username,
        platform: account.platform_id,
        sessionPath: sessionPath,
        userDataDir: path.join(sessionPath, 'chrome-profile'),
        authData: account.auth_data,
        proxyUrl: account.proxy_url,
        createdAt: Date.now(),
        lastAccessed: Date.now(),
        workerId: this.taskId,
        isActive: true
      };

      console.log(`[FargateTask ${this.taskId}] Session prepared: ${sessionPath}`);

      // Execute job based on type
      let result;
      if (this.jobType === 'dm' || this.jobType === 'send-twitter-dm') {
        result = await this.executeDMJob(this.jobPayload, session, account);
      } else if (this.jobType === 'scraping' || this.jobType === 'scrape-twitter-leads') {
        result = await this.executeScrapingJob(this.jobPayload, session, account);
      } else {
        throw new FatalError(`Unknown job type: ${this.jobType}`);
      }

      console.log(`[FargateTask ${this.taskId}] Job completed successfully`);

      // Upload session back to S3 (parallel execution enabled, no locks used)
      console.log(`[FargateTask ${this.taskId}] Uploading session to S3...`);
      await this.s3SessionManager.uploadSession(
        this.accountId,
        this.userId,
        sessionPath,
        account.platform_id
      );

      // Record successful execution
      await this.recordJobExecution('succeeded');

      console.log(`[FargateTask ${this.taskId}] Task completed successfully`);
      process.exit(0);

    } catch (error) {
      console.error(`[FargateTask ${this.taskId}] Task failed:`, error);

      // Classify error
      const { errorType, isRetryable } = this.errorClassifier.classify(error);
      console.log(`[FargateTask ${this.taskId}] Error classified as: ${errorType} (retryable: ${isRetryable})`);

      // Record execution failure
      const status = isRetryable ? 'failed_retryable' : 'failed_permanent';
      await this.recordJobExecution(status, errorType, error.message, error.stack);

      // Attempt to upload session even on failure
      if (session && this.accountId && this.userId) {
        try {
          console.log(`[FargateTask ${this.taskId}] Attempting to upload session after error...`);
          await this.s3SessionManager.uploadSession(
            this.accountId,
            this.userId,
            session.sessionPath,
            session.platform
          );
        } catch (uploadError) {
          console.error(`[FargateTask ${this.taskId}] Failed to upload session after error:`, uploadError);
        }
      }

      // No lock release needed (parallel execution enabled, no locks used)

      // Exit with appropriate code
      if (isRetryable) {
        console.log(`[FargateTask ${this.taskId}] Exiting with retriable error (code 2)`);
        process.exit(2);
      } else {
        console.log(`[FargateTask ${this.taskId}] Exiting with fatal error (code 1)`);
        process.exit(1);
      }
    }
  }

  /**
   * Record job execution to database
   */
  async recordJobExecution(status, errorType = null, errorMessage = null, errorStack = null) {
    try {
      // Skip recording if critical fields are missing (e.g., JSON parse failed)
      if (!this.accountId || !this.userId) {
        console.log(`[FargateTask ${this.taskId}] Skipping execution record - missing required fields (accountId: ${this.accountId}, userId: ${this.userId})`);
        return;
      }

      const execution = {
        id: this.executionId,
        job_id: this.jobId,
        job_type: this.jobType,
        user_id: this.userId,
        account_id: this.accountId,
        task_arn: process.env.ECS_TASK_ARN || null,
        task_id: this.taskId,
        status: status,
        error_type: errorType,
        error_message: errorMessage,
        error_stack: errorStack,
        attempt_number: parseInt(process.env.ATTEMPT_NUMBER) || 1,
        retry_count: parseInt(process.env.RETRY_COUNT) || 0,
        job_payload: this.jobPayload || {},
        started_at: this.startTime,
        completed_at: (status.includes('failed') || status === 'succeeded' || status === 'cancelled')
          ? new Date().toISOString()
          : null
      };

      // Link to campaign if available
      if (this.jobPayload?.scrapingCampaignId) {
        execution.scraping_campaign_id = this.jobPayload.scrapingCampaignId;
      }
      if (this.jobPayload?.campaignId) {
        execution.dm_campaign_id = this.jobPayload.campaignId;
      }

      // Calculate next retry time if retryable
      if (status === 'failed_retryable' && errorType) {
        const nextRetry = this.errorClassifier.calculateNextRetry(errorType, execution.retry_count + 1);
        execution.next_retry_at = nextRetry.toISOString();
        console.log(`[FargateTask ${this.taskId}] Next retry scheduled for: ${nextRetry.toISOString()}`);
      }

      // Upsert execution record (update if exists, insert if new)
      const { error } = await supabase
        .from('fargate_job_executions')
        .upsert(execution, { onConflict: 'id' });

      if (error) {
        console.error(`[FargateTask ${this.taskId}] Failed to record execution:`, error);
      } else {
        console.log(`[FargateTask ${this.taskId}] Recorded execution: ${status}`);
      }
    } catch (error) {
      console.error(`[FargateTask ${this.taskId}] Failed to record execution:`, error);
      // Don't throw - we don't want recording failures to crash the job
    }
  }

  /**
   * Execute DM job
   */
  async executeDMJob(jobPayload, session, account) {
    const {
      campaignId,
      targetUsername,
      messageTemplate,
      variables,
      userId,
      scheduleId
    } = jobPayload;

    console.log(`[FargateTask ${this.taskId}] Executing DM job for ${targetUsername}`);

    try {
      // Check DM availability
      const dmAvailability = await checkDMAvailability(userId);

      if (!dmAvailability.canSend) {
        throw new FatalError(`DM limit reached: ${dmAvailability.reason}`);
      }

      console.log(`[FargateTask ${this.taskId}] DM check passed - ${dmAvailability.remaining === -1 ? 'unlimited' : dmAvailability.remaining} DMs remaining`);

      // Apply human-like delays
      await this.humanBehavior.preActionDelay();

      // Import and initialize session manager with the session
      const { ContainerSessionManager } = await import('../multiPlatform/containerSessionManager.js');
      const sessionManager = new ContainerSessionManager();
      await sessionManager.initialize();

      // Store the session in the session manager
      sessionManager.sessions.set(session.sessionId, session);
      if (session.browser) {
        sessionManager.browsers.set(session.sessionId, session.browser);
      }

      // Send DM using Playwright
      const twitterDM = new PlaywrightTwitterDM(sessionManager);

      const result = await twitterDM.sendDMInContainer(
        session,
        targetUsername,
        messageTemplate,
        variables,
        this.taskId
      );

      // Log result to database
      await this.logDMResult(campaignId, account.id, targetUsername, messageTemplate, result);

      // Update schedule status if this came from DM Scheduler
      if (scheduleId) {
        await this.updateScheduleStatus(scheduleId, result);
      }

      // Decrement trial DM counter if successful
      if (result.success) {
        const decrementResult = await decrementTrialDM(userId);
        if (decrementResult.isTrialUser) {
          console.log(`[FargateTask ${this.taskId}] Trial DM decremented. Remaining: ${decrementResult.remaining}`);
        }
      }

      // Release proxy if assigned
      if (session.proxyAssignment?.proxyId) {
        await this.proxyManager.releaseProxy(
          session.proxyAssignment.proxyId,
          account.id,
          result.success
        );
        console.log(`[FargateTask ${this.taskId}] Released proxy (success: ${result.success})`);
      }

      return result;

    } catch (error) {
      console.error(`[FargateTask ${this.taskId}] DM job error:`, error);

      // Log failed attempt
      await this.logDMResult(campaignId, account.id, targetUsername, messageTemplate, {
        success: false,
        error: error.message
      });

      // Release proxy on error
      if (session.proxyAssignment?.proxyId) {
        try {
          await this.proxyManager.releaseProxy(
            session.proxyAssignment.proxyId,
            account.id,
            false
          );
        } catch (releaseError) {
          console.error(`[FargateTask ${this.taskId}] Error releasing proxy:`, releaseError);
        }
      }

      // Determine if error is retriable
      if (this.isRetriableBrowserError(error)) {
        throw new RetriableError(error.message);
      }

      throw error;
    }
  }

  /**
   * Execute scraping job
   */
  async executeScrapingJob(jobPayload, session, account) {
    const {
      scrapingParams,
      scrapingCampaignId,
      userId
    } = jobPayload;

    console.log(`[FargateTask ${this.taskId}] Executing scraping job for campaign ${scrapingCampaignId}`);

    try {
      // Apply human-like delays
      await this.humanBehavior.preActionDelay();

      // Import and initialize session manager with the session
      const { ContainerSessionManager } = await import('../multiPlatform/containerSessionManager.js');
      const sessionManager = new ContainerSessionManager();
      await sessionManager.initialize();

      // Store the session in the session manager
      sessionManager.sessions.set(session.sessionId, session);
      if (session.browser) {
        sessionManager.browsers.set(session.sessionId, session.browser);
      }

      // Import and use the Twitter scraper
      const { TwitterContainerScraper } = await import('../multiPlatform/twitterContainerScraper.js');
      const scraper = new TwitterContainerScraper(sessionManager);

      // Perform scraping
      const result = await scraper.scrapeLeadsInContainer(
        session,
        scrapingParams,
        scrapingCampaignId,
        (progress) => {
          console.log(`[FargateTask ${this.taskId}] Scraping progress: ${progress}%`);
        }
      );

      // Update scraping campaign status
      const updates = [
        supabase
          .from('scraping_campaigns')
          .update({
            status: result.success ? 'completed' : 'error',
            leads_collected: result.leadsCollected || 0,
            completed_at: new Date().toISOString(),
            error_message: result.success ? null : result.error,
            completion_email_sent: result.success ? true : false
          })
          .eq('id', scrapingCampaignId)
      ];

      // Update lead list count if successful
      if (result.success && result.leadsCollected > 0) {
        const { data: campaign } = await supabase
          .from('scraping_campaigns')
          .select('lead_list_id')
          .eq('id', scrapingCampaignId)
          .single();

        if (campaign?.lead_list_id) {
          updates.push(
            supabase
              .from('lead_lists')
              .update({
                lead_count: result.leadsCollected,
                updated_at: new Date().toISOString()
              })
              .eq('id', campaign.lead_list_id)
          );
        }
      }

      await Promise.all(updates);

      // Send completion email
      if (result.success) {
        await this.sendScrapingCompletionEmail(scrapingCampaignId, result);
      }

      console.log(`[FargateTask ${this.taskId}] Scraping completed: ${result.leadsCollected} leads collected`);

      return result;

    } catch (error) {
      console.error(`[FargateTask ${this.taskId}] Scraping job error:`, error);

      // Update campaign status to error
      await supabase
        .from('scraping_campaigns')
        .update({
          status: 'error',
          error_message: error.message,
          completed_at: new Date().toISOString()
        })
        .eq('id', scrapingCampaignId);

      // Determine if error is retriable
      if (this.isRetriableBrowserError(error)) {
        throw new RetriableError(error.message);
      }

      throw error;
    }
  }

  /**
   * Check if browser error is retriable
   */
  isRetriableBrowserError(error) {
    const retriablePatterns = [
      'Target closed',
      'Browser has been closed',
      'Navigation timeout',
      'net::ERR_',
      'Protocol error',
      'Session closed',
      'Execution context was destroyed'
    ];

    const errorMessage = error.message || '';
    return retriablePatterns.some(pattern => errorMessage.includes(pattern));
  }

  /**
   * Log DM result to database
   */
  async logDMResult(campaignId, accountId, targetUsername, messageTemplate, result) {
    try {
      await supabase
        .from('dm_logs')
        .insert({
          campaign_id: campaignId,
          account_id: accountId,
          recipient_username: targetUsername,
          message_template: messageTemplate,
          success: result.success,
          error_message: result.error || null,
          sent_at: new Date().toISOString()
        });
    } catch (error) {
      console.error(`[FargateTask ${this.taskId}] Failed to log DM result:`, error);
    }
  }

  /**
   * Update campaign schedule status after DM is sent
   */
  async updateScheduleStatus(scheduleId, result) {
    try {
      const status = result.success ? 'sent' :
                    result.shouldSkip ? 'skipped' : 'failed';

      const updates = {
        status,
        updated_at: new Date().toISOString()
      };

      if (result.success) {
        updates.sent_at = new Date().toISOString();
      }

      if (result.error) {
        updates.error_message = result.error;
      }

      if (result.skipReason) {
        updates.skip_reason = result.skipReason;
      }

      await supabase
        .from('campaign_schedule')
        .update(updates)
        .eq('id', scheduleId);

      console.log(`[FargateTask ${this.taskId}] Updated schedule ${scheduleId} status to: ${status}`);

    } catch (error) {
      console.error(`[FargateTask ${this.taskId}] Failed to update schedule status:`, error);
    }
  }

  /**
   * Send scraping completion email
   */
  async sendScrapingCompletionEmail(campaignId, result) {
    try {
      const { data: campaign } = await supabase
        .from('scraping_campaigns')
        .select('id, name, target_count, user_id, completion_email_sent, users!scraping_campaigns_user_id_fkey(email)')
        .eq('id', campaignId)
        .single();

      if (!campaign || campaign.completion_email_sent) {
        return;
      }

      const stats = {
        collected: result.leadsCollected || 0,
        qualified: result.qualifiedLeads || result.leadsCollected || 0,
        target: campaign.target_count || 0,
        duration: 'just now'
      };

      const userEmail = campaign.users?.email;
      if (userEmail) {
        await emailService.sendScrapingCampaignCompletedNotification(
          campaign,
          stats,
          userEmail
        );
        console.log(`[FargateTask ${this.taskId}] Sent completion email to ${userEmail}`);
      }
    } catch (error) {
      console.error(`[FargateTask ${this.taskId}] Failed to send completion email:`, error);
    }
  }

  /**
   * Generate deterministic session ID
   */
  generateSessionId(userId, accountId) {
    return crypto.createHash('sha256')
      .update(`${userId}-${accountId}`)
      .digest('hex');
  }
}

// Main execution
if (import.meta.url === `file://${process.argv[1]}`) {
  const runner = new FargateTaskRunner();
  runner.run().catch(error => {
    console.error('Fatal error in main:', error);
    process.exit(1);
  });
}

export default FargateTaskRunner;
