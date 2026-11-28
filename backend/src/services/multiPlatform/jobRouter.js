import Bull from 'bull';
import { supabase } from '../../config/supabase.js';
import crypto from 'crypto';
import workerRegistry from '../distributed/workerRegistry.js';
import sessionManager from '../distributed/sessionManager.js';

export class JobRouter {
    constructor() {
        // Execution mode: 'queue' (default) or 'fargate'
        this.executionMode = process.env.EXECUTION_MODE || 'queue';

        // ECS task launcher will be initialized lazily if needed
        this.ecsLauncher = null;
        this.ecsLauncherInitialized = false;

        this.queues = {
            twitterDM: new Bull('twitter-dm-queue', process.env.REDIS_URL),
            twitterScraping: new Bull('twitter-scraping-queue', process.env.REDIS_URL),
            instagramDM: new Bull('instagram-dm-queue', process.env.REDIS_URL),
            instagramScraping: new Bull('instagram-scraping-queue', process.env.REDIS_URL)
        };

        this.userAccountMappings = new Map(); // Cache for user -> accounts mappings
        this.sessionMappings = new Map(); // Cache for account -> session mappings

        // Circuit breaker for auth failures
        this.accountFailures = new Map(); // accountId -> { count, lastFailed, locked }
        this.FAILURE_THRESHOLD = 3; // Lock account after 3 consecutive failures
        this.LOCK_DURATION = 10 * 60 * 1000; // 10 minutes

        // Per-user job limits
        this.userJobCounts = new Map(); // userId -> { scraping, dm }
        this.MAX_JOBS_PER_USER = {
            scraping: parseInt(process.env.MAX_SCRAPING_JOBS_PER_USER || '3', 10),
            dm: parseInt(process.env.MAX_DM_JOBS_PER_USER || '5', 10)
        };

        this.routingRules = {
            // Default routing based on platform and action
            twitter: {
                dm: 'twitterDM',
                scraping: 'twitterScraping'
            },
            instagram: {
                dm: 'instagramDM',
                scraping: 'instagramScraping'
            }
        };

        // Distributed mode flag
        this.distributedMode = process.env.DISTRIBUTED_MODE === 'true';
        console.log(`[JobRouter] Execution mode: ${this.executionMode}`);
        console.log(`[JobRouter] Distributed mode: ${this.distributedMode ? 'ENABLED' : 'DISABLED'}`);
        console.log(`[JobRouter] Per-user job limits: DISABLED (queue handles all jobs)`);

        // Job count monitoring disabled - no per-user limits
        // this.startJobCountMonitoring();
    }

    /**
     * Start monitoring job counts periodically
     */
    startJobCountMonitoring() {
        setInterval(async () => {
            try {
                await this.updateUserJobCounts();
            } catch (error) {
                console.error('[JobRouter] Error updating job counts:', error);
            }
        }, 10000); // Update every 10 seconds
    }

    /**
     * Update job counts for all users
     */
    async updateUserJobCounts() {
        this.userJobCounts.clear();

        for (const [name, queue] of Object.entries(this.queues)) {
            const jobs = await queue.getJobs(['waiting', 'active', 'delayed']);

            for (const job of jobs) {
                const userId = job.data.userId;
                if (!userId) continue;

                if (!this.userJobCounts.has(userId)) {
                    this.userJobCounts.set(userId, { scraping: 0, dm: 0 });
                }

                const jobType = name.includes('Scraping') ? 'scraping' : 'dm';
                this.userJobCounts.get(userId)[jobType]++;
            }
        }
    }

    /**
     * Check if user has hit job limit
     */
    async checkUserJobLimit(userId, action) {
        await this.updateUserJobCounts();

        const userCounts = this.userJobCounts.get(userId) || { scraping: 0, dm: 0 };
        const jobType = action === 'scraping' ? 'scraping' : 'dm';
        const currentCount = userCounts[jobType];
        const limit = this.MAX_JOBS_PER_USER[jobType];

        if (currentCount >= limit) {
            console.log(`[JobRouter] User ${userId} has hit ${jobType} job limit: ${currentCount}/${limit}`);
            return {
                limited: true,
                current: currentCount,
                limit: limit,
                message: `Maximum ${jobType} jobs (${limit}) reached. Please wait for existing jobs to complete.`
            };
        }

        return { limited: false, current: currentCount, limit: limit };
    }

    /**
     * Check if account is locked due to failures
     */
    isAccountLocked(accountId) {
        const failure = this.accountFailures.get(accountId);
        if (!failure) return false;

        // Check if lock has expired
        if (failure.locked && Date.now() - failure.lastFailed < this.LOCK_DURATION) {
            return true;
        }

        // Lock expired, clear it
        if (failure.locked && Date.now() - failure.lastFailed >= this.LOCK_DURATION) {
            console.log(`[JobRouter] Lock expired for account ${accountId}, resetting failure count`);
            this.accountFailures.delete(accountId);
            return false;
        }

        return false;
    }

    /**
     * Record account failure
     */
    recordAccountFailure(accountId, error) {
        const isAuthError = error.includes('Authentication failed') ||
                           error.includes('Cookie login failed') ||
                           error.includes('Target page, context or browser has been closed');

        if (!isAuthError) return; // Only track auth failures

        const failure = this.accountFailures.get(accountId) || { count: 0, lastFailed: 0, locked: false };
        failure.count++;
        failure.lastFailed = Date.now();

        if (failure.count >= this.FAILURE_THRESHOLD) {
            failure.locked = true;
            console.log(`[JobRouter] 🔒 Account ${accountId} locked after ${failure.count} consecutive auth failures`);
        }

        this.accountFailures.set(accountId, failure);
    }

    /**
     * Reset account failure count (call on successful job)
     */
    resetAccountFailures(accountId) {
        if (this.accountFailures.has(accountId)) {
            console.log(`[JobRouter] ✅ Resetting failure count for account ${accountId}`);
            this.accountFailures.delete(accountId);
        }
    }

    /**
     * Route a job to the appropriate queue based on user, account, and platform
     */
    async routeJob(jobData) {
        const { userId, accountId, platform, action, priority = 'normal' } = jobData;

        console.log(`[JobRouter] Routing job for user ${userId}, platform ${platform}, action ${action}`);

        try {
            // Per-user job limits removed - let queue handle job processing naturally
            // const limitCheck = await this.checkUserJobLimit(userId, action);
            // if (limitCheck.limited) {
            //     return {
            //         success: false,
            //         error: limitCheck.message,
            //         code: 'JOB_LIMIT_EXCEEDED',
            //         current: limitCheck.current,
            //         limit: limitCheck.limit
            //     };
            // }

            // Validate job data
            this.validateJobData(jobData);

            // Get account details and verify ownership
            const account = await this.getAndValidateAccount(accountId, userId);

            // Check if account is locked
            if (this.isAccountLocked(accountId)) {
                const failure = this.accountFailures.get(accountId);
                const lockTimeRemaining = Math.ceil((this.LOCK_DURATION - (Date.now() - failure.lastFailed)) / 1000 / 60);
                return {
                    success: false,
                    error: `Account temporarily locked due to repeated authentication failures. Try again in ${lockTimeRemaining} minutes.`,
                    code: 'ACCOUNT_LOCKED',
                    lockTimeRemaining: lockTimeRemaining
                };
            }

            // Route based on execution mode - platform-specific
            // Instagram uses local queue (Unipile is lightweight), Twitter uses Fargate (Playwright is heavy)
            const shouldUseFargate = this.executionMode === 'fargate' && platform === 'twitter';

            console.log(`[JobRouter] Routing ${platform} ${action} → ${shouldUseFargate ? 'Fargate' : 'Local Queue'}`);

            if (shouldUseFargate) {
                // Fargate mode: Launch ECS task (Twitter only)
                return await this.launchFargateTask(jobData, account, platform, action);
            } else {
                // Queue mode: Add to Bull queue (Instagram always, Twitter if not in Fargate mode)
                return await this.routeToQueue(jobData, account, platform, action, priority);
            }

        } catch (error) {
            console.error(`[JobRouter] Error routing job:`, error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Initialize ECS task launcher (lazy loading)
     */
    async initializeECSLauncher() {
        if (!this.ecsLauncherInitialized && this.executionMode === 'fargate') {
            const module = await import('../fargate/ecsTaskLauncher.js');
            const ECSTaskLauncher = module.default;
            this.ecsLauncher = new ECSTaskLauncher();
            this.ecsLauncherInitialized = true;
            console.log(`[JobRouter] Fargate mode: ENABLED`);
        }
    }

    /**
     * Route job to Fargate task
     */
    async launchFargateTask(jobData, account, platform, action) {
        try {
            // Initialize ECS launcher if needed
            await this.initializeECSLauncher();

            // Normalize job type
            const jobType = action === 'scraping' ? 'scraping' : 'dm';

            // Build job payload for Fargate
            const fargatePayload = {
                userId: jobData.userId,
                accountId: account.id,
                jobType: jobType,
                ...jobData
            };

            console.log(`[JobRouter] Launching Fargate task for ${jobType} job`);

            // Launch ECS task
            const result = await this.ecsLauncher.launchTask(jobType, fargatePayload);

            console.log(`[JobRouter] Fargate task launched: ${result.taskId}`);

            return {
                success: true,
                taskArn: result.taskArn,
                taskId: result.taskId,
                mode: 'fargate',
                routedAt: new Date().toISOString()
            };
        } catch (error) {
            console.error(`[JobRouter] Failed to launch Fargate task:`, error);
            throw error;
        }
    }

    /**
     * Route job to Bull queue (original logic)
     */
    async routeToQueue(jobData, account, platform, action, priority) {
        // Determine target queue
        const targetQueue = this.getTargetQueue(platform, action);

        // Generate session mapping for the account
        const sessionInfo = await this.getSessionInfo(account);

        // Enrich job data with routing information
        const enrichedJobData = {
            ...jobData,
            account: account,
            sessionInfo: sessionInfo,
            routedAt: new Date().toISOString(),
            routingId: this.generateRoutingId(jobData.userId, account.id, platform)
        };

        // Add job to appropriate queue with retry and delay policies
        const job = await this.addJobToQueue(targetQueue, enrichedJobData, priority);

        console.log(`[JobRouter] Job ${job.id} routed to ${targetQueue} queue`);

        return {
            success: true,
            jobId: job.id,
            queue: targetQueue,
            mode: 'queue',
            routingId: enrichedJobData.routingId,
            estimatedDelay: job.opts.delay || 0
        };
    }

    validateJobData(jobData) {
        const required = ['userId', 'accountId', 'platform', 'action'];
        const missing = required.filter(field => !jobData[field]);
        
        if (missing.length > 0) {
            throw new Error(`Missing required fields: ${missing.join(', ')}`);
        }

        const supportedPlatforms = ['twitter', 'instagram'];
        if (!supportedPlatforms.includes(jobData.platform)) {
            throw new Error(`Unsupported platform: ${jobData.platform}`);
        }

        const supportedActions = ['dm', 'scraping', 'warmup', 'follow', 'like'];
        if (!supportedActions.includes(jobData.action)) {
            throw new Error(`Unsupported action: ${jobData.action}`);
        }
    }

    async getAndValidateAccount(accountId, userId) {
        // Check cache first
        const cacheKey = `${userId}-${accountId}`;
        if (this.userAccountMappings.has(cacheKey)) {
            return this.userAccountMappings.get(cacheKey);
        }

        // Fetch from database
        const { data: account, error } = await supabase
            .from('social_accounts')
            .select('*, platforms(*)')
            .eq('id', accountId)
            .eq('user_id', userId) // Ensure user owns this account
            .single();

        if (error || !account) {
            throw new Error(`Account ${accountId} not found or not accessible by user ${userId}`);
        }

        if (account.status !== 'active') {
            throw new Error(`Account ${accountId} is not active (status: ${account.status})`);
        }

        // Cache the result
        this.userAccountMappings.set(cacheKey, account);
        
        // Set cache expiration
        setTimeout(() => {
            this.userAccountMappings.delete(cacheKey);
        }, 5 * 60 * 1000); // 5 minutes

        return account;
    }

    getTargetQueue(platform, action) {
        const platformRoutes = this.routingRules[platform];
        if (!platformRoutes) {
            throw new Error(`No routing rules defined for platform: ${platform}`);
        }

        const targetQueue = platformRoutes[action];
        if (!targetQueue) {
            throw new Error(`No queue defined for platform ${platform}, action ${action}`);
        }

        if (!this.queues[targetQueue]) {
            throw new Error(`Queue ${targetQueue} not initialized`);
        }

        return targetQueue;
    }

    async getSessionInfo(account) {
        const sessionKey = account.id;
        
        // Check cache
        if (this.sessionMappings.has(sessionKey)) {
            return this.sessionMappings.get(sessionKey);
        }

        // Generate session info
        const sessionInfo = {
            sessionId: this.generateSessionId(account.id, account.user_id),
            accountId: account.id,
            userId: account.user_id,
            platform: account.platforms?.name || 'unknown',
            proxyUrl: account.proxy_url,
            authData: account.auth_data,
            sessionPath: account.session_path,
            lastUsed: new Date().toISOString()
        };

        // Cache session info
        this.sessionMappings.set(sessionKey, sessionInfo);
        
        // Set cache expiration
        setTimeout(() => {
            this.sessionMappings.delete(sessionKey);
        }, 10 * 60 * 1000); // 10 minutes

        return sessionInfo;
    }

    generateSessionId(accountId, userId) {
        const hash = crypto.createHash('sha256');
        hash.update(`${userId}-${accountId}-${process.env.ENCRYPTION_KEY || 'default'}`);
        return hash.digest('hex').substring(0, 32);
    }

    generateRoutingId(userId, accountId, platform) {
        const timestamp = Date.now();
        const hash = crypto.createHash('md5');
        hash.update(`${userId}-${accountId}-${platform}-${timestamp}`);
        return hash.digest('hex');
    }

    async addJobToQueue(queueName, jobData, priority = 'normal') {
        const queue = this.queues[queueName];
        const jobType = this.getJobType(queueName, jobData.action);
        
        // Define job options based on priority and platform
        const jobOptions = this.getJobOptions(jobData.platform, priority, jobData.account);

        // Add rate limiting delay for account
        const delay = await this.calculateDelay(jobData.account, jobData.action);
        if (delay > 0) {
            jobOptions.delay = delay;
        }

        return await queue.add(jobType, jobData, jobOptions);
    }

    getJobType(queueName, action) {
        const jobTypes = {
            twitterDM: 'send-twitter-dm',
            twitterScraping: 'scrape-twitter-leads',
            instagramDM: 'send-instagram-dm',
            instagramScraping: 'scrape-instagram-leads'
        };

        return jobTypes[queueName] || `${queueName}-${action}`;
    }

    getJobOptions(platform, priority, account) {
        const baseOptions = {
            attempts: 1, // Reduced from 3 to 1 - let circuit breaker handle retries
            backoff: {
                type: 'exponential',
                delay: 5000
            },
            removeOnComplete: 100, // Keep more completed jobs for debugging
            removeOnFail: 50 // Keep more failed jobs for analysis
        };

        // Platform-specific options
        if (platform === 'twitter') {
            baseOptions.delay = Math.random() * 30000; // 0-30s random delay
            baseOptions.jobId = `twitter-${account.id}-${Date.now()}`; // Prevent duplicates
        } else if (platform === 'instagram') {
            baseOptions.delay = Math.random() * 60000; // 0-60s random delay
            baseOptions.jobId = `instagram-${account.id}-${Date.now()}`;
        }

        // Priority-based options
        if (priority === 'high') {
            baseOptions.priority = 10;
            baseOptions.delay = Math.min(baseOptions.delay || 0, 10000); // Max 10s delay for high priority
        } else if (priority === 'low') {
            baseOptions.priority = -10;
            baseOptions.delay = (baseOptions.delay || 0) + 60000; // Add 1 minute delay for low priority
        }

        return baseOptions;
    }

    async calculateDelay(account, action) {
        try {
            // Check recent activity for this account to apply rate limiting
            const { data: recentLogs, error } = await supabase
                .from('dm_logs')
                .select('sent_at')
                .eq('account_id', account.id)
                .eq('status', 'sent')
                .gte('sent_at', new Date(Date.now() - 60 * 60 * 1000).toISOString()) // Last hour
                .order('sent_at', { ascending: false })
                .limit(5);

            if (error || !recentLogs?.length) {
                return 0;
            }

            // If recent activity exists, add progressive delay
            const recentCount = recentLogs.length;
            const lastActivity = new Date(recentLogs[0].sent_at);
            const timeSinceLastActivity = Date.now() - lastActivity.getTime();

            // Minimum 30 seconds between actions
            const minDelay = 30000;
            if (timeSinceLastActivity < minDelay) {
                return minDelay - timeSinceLastActivity;
            }

            // Progressive delay based on recent activity
            if (recentCount >= 3) {
                return Math.random() * 300000; // 0-5 minutes if very active
            } else if (recentCount >= 2) {
                return Math.random() * 120000; // 0-2 minutes if moderately active
            }

            return 0;

        } catch (error) {
            console.error('Error calculating delay:', error);
            return 30000; // Default 30s delay on error
        }
    }

    /**
     * Route DM job specifically
     */
    async routeDMJob(userId, accountId, targetUsername, messageTemplate, variables = {}, campaignId = null, scheduleId = null) {
        const jobData = {
            userId,
            accountId,
            platform: await this.getPlatformForAccount(accountId),
            action: 'dm',
            targetUsername,
            messageTemplate,
            variables,
            campaignId,
            scheduleId,
            priority: 'normal'
        };

        return await this.routeJob(jobData);
    }

    /**
     * Route scraping job specifically
     */
    async routeScrapingJob(userId, accountId, scrapingParams, scrapingCampaignId = null) {
        const jobData = {
            userId,
            accountId,
            platform: await this.getPlatformForAccount(accountId),
            action: 'scraping',
            scrapingParams,
            scrapingCampaignId,
            priority: 'normal'
        };

        return await this.routeJob(jobData);
    }

    async getPlatformForAccount(accountId) {
        const { data: account } = await supabase
            .from('social_accounts')
            .select('platforms(name)')
            .eq('id', accountId)
            .single();

        return account?.platforms?.name || 'unknown';
    }

    /**
     * Get queue statistics
     */
    async getQueueStats() {
        const stats = {};
        
        for (const [name, queue] of Object.entries(this.queues)) {
            try {
                stats[name] = await queue.getJobCounts();
            } catch (error) {
                stats[name] = { error: error.message };
            }
        }

        return {
            ...stats,
            cacheStats: {
                userAccountMappings: this.userAccountMappings.size,
                sessionMappings: this.sessionMappings.size
            }
        };
    }

    /**
     * Clear cache
     */
    clearCache() {
        this.userAccountMappings.clear();
        this.sessionMappings.clear();
        console.log('[JobRouter] Cache cleared');
    }

    /**
     * Stop a specific job by jobId and queue name
     */
    async stopJob(jobId, queueName) {
        try {
            const queue = this.queues[queueName];
            if (!queue) {
                throw new Error(`Queue ${queueName} not found`);
            }

            const job = await queue.getJob(jobId);
            if (!job) {
                return {
                    success: false,
                    error: `Job ${jobId} not found in queue ${queueName}`
                };
            }

            // Remove job from queue (works for waiting, delayed, and active jobs)
            await job.remove();

            console.log(`[JobRouter] Job ${jobId} stopped and removed from ${queueName}`);

            return {
                success: true,
                jobId,
                queue: queueName,
                message: 'Job stopped successfully'
            };
        } catch (error) {
            console.error(`[JobRouter] Error stopping job ${jobId}:`, error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Pause a specific job by jobId and queue name
     */
    async pauseJob(jobId, queueName) {
        try {
            const queue = this.queues[queueName];
            if (!queue) {
                throw new Error(`Queue ${queueName} not found`);
            }

            const job = await queue.getJob(jobId);
            if (!job) {
                return {
                    success: false,
                    error: `Job ${jobId} not found in queue ${queueName}`
                };
            }

            // For active jobs, we can't truly pause them, so we remove them
            const state = await job.getState();
            if (state === 'active') {
                console.log(`[JobRouter] Job ${jobId} is active, removing it`);
                await job.remove();
            } else {
                // For waiting/delayed jobs, just remove them
                await job.remove();
            }

            console.log(`[JobRouter] Job ${jobId} paused/removed from ${queueName}`);

            return {
                success: true,
                jobId,
                queue: queueName,
                state,
                message: 'Job paused successfully'
            };
        } catch (error) {
            console.error(`[JobRouter] Error pausing job ${jobId}:`, error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Get status of a specific job
     */
    async getJobStatus(jobId, queueName) {
        try {
            const queue = this.queues[queueName];
            if (!queue) {
                throw new Error(`Queue ${queueName} not found`);
            }

            const job = await queue.getJob(jobId);
            if (!job) {
                return {
                    success: false,
                    error: `Job ${jobId} not found in queue ${queueName}`
                };
            }

            const state = await job.getState();
            const progress = job.progress();
            const failedReason = job.failedReason;

            return {
                success: true,
                jobId,
                queue: queueName,
                state,
                progress,
                failedReason,
                data: job.data
            };
        } catch (error) {
            console.error(`[JobRouter] Error getting job status:`, error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * DISTRIBUTED MODE: Assign worker to job based on session affinity
     * @param {Object} jobData - Job data including accountId and platform
     * @returns {Promise<Object>} Worker and session info
     */
    async assignWorkerToJob(jobData) {
        if (!this.distributedMode) {
            return { worker: null, session: null };
        }

        try {
            const { accountId, platform } = jobData;
            const platformId = platform || await this.getPlatformForAccount(accountId);

            console.log(`[JobRouter] Finding worker for account ${accountId} (${platformId})`);

            // Get account's existing session worker (session affinity)
            let sessionAssignment = await sessionManager.getSessionWorker(accountId, platformId);

            // If no session or worker offline, assign to available worker
            if (!sessionAssignment) {
                console.log(`[JobRouter] No existing session, assigning to available worker`);

                // Find available worker
                const worker = await workerRegistry.getAvailableWorker({
                    platforms: [platformId]
                });

                if (!worker) {
                    throw new Error('No available workers found');
                }

                // Assign session to worker
                const sessionDir = jobData.sessionInfo?.sessionPath || `/sessions/${accountId}`;
                sessionAssignment = await sessionManager.assignSessionToWorker(
                    accountId,
                    platformId,
                    sessionDir
                );
            }

            console.log(`[JobRouter] Assigned to worker ${sessionAssignment.worker_id}`);

            return {
                worker: sessionAssignment.worker_nodes || sessionAssignment.worker_id,
                session: sessionAssignment
            };

        } catch (error) {
            console.error('[JobRouter] Failed to assign worker:', error);
            throw error;
        }
    }

    /**
     * DISTRIBUTED MODE: Enhanced routeScrapingJob with worker assignment
     * @param {string} userId - User UUID
     * @param {string} accountId - Account UUID
     * @param {Object} scrapingParams - Scraping parameters
     * @param {string} campaignId - Campaign ID (optional)
     * @param {string} workflowId - Workflow ID (optional)
     * @returns {Promise<Object>} Routing result
     */
    async routeScrapingJobDistributed(userId, accountId, scrapingParams, campaignId = null, workflowId = null) {
        try {
            const platform = await this.getPlatformForAccount(accountId);

            const jobData = {
                userId,
                accountId,
                platform,
                action: 'scraping',
                scrapingParams,
                scrapingCampaignId: campaignId,
                campaignId,
                workflowId,
                priority: 'normal'
            };

            // Assign worker if in distributed mode
            if (this.distributedMode) {
                const { worker, session } = await this.assignWorkerToJob(jobData);
                jobData.workerId = typeof worker === 'string' ? worker : worker?.worker_id;
                jobData.sessionInfo = session;
            }

            // Route job
            return await this.routeJob(jobData);

        } catch (error) {
            console.error('[JobRouter] Error routing distributed scraping job:', error);

            // Handle failure - move to DLQ if needed
            await this.handleJobFailure({
                userId,
                accountId,
                scrapingParams,
                campaignId,
                workflowId
            }, error, 'scraping');

            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * DISTRIBUTED MODE: Enhanced queueDMJob with worker assignment
     * @param {Object} dmJobData - DM job data
     * @returns {Promise<Object>} Routing result
     */
    async queueDMJob(dmJobData) {
        try {
            const { userId, accountId, platform } = dmJobData;

            // Assign worker if in distributed mode
            if (this.distributedMode) {
                const { worker, session } = await this.assignWorkerToJob(dmJobData);
                dmJobData.workerId = typeof worker === 'string' ? worker : worker?.worker_id;
                dmJobData.sessionInfo = session;
            }

            // Route job
            const targetQueue = this.getTargetQueue(platform || 'twitter', 'dm');
            const job = await this.addJobToQueue(targetQueue, dmJobData, dmJobData.priority || 'normal');

            console.log(`[JobRouter] DM job ${job.id} queued to ${targetQueue}`);

            return {
                success: true,
                jobId: job.id,
                queue: targetQueue,
                workerId: dmJobData.workerId
            };

        } catch (error) {
            console.error('[JobRouter] Error queueing DM job:', error);

            // Handle failure
            await this.handleJobFailure(dmJobData, error, 'dm');

            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Handle job failure and move to dead letter queue after max retries
     * @param {Object} jobData - Original job data
     * @param {Error} error - Error that caused failure
     * @param {string} jobType - Type of job ('scraping', 'dm', etc)
     * @param {number} attemptNumber - Current attempt number
     * @returns {Promise<void>}
     */
    async handleJobFailure(jobData, error, jobType, attemptNumber = 3) {
        try {
            console.log(`[JobRouter] Handling job failure (attempt ${attemptNumber}):`, error.message);

            // Only move to DLQ if max retries exceeded
            if (attemptNumber < 3) {
                console.log(`[JobRouter] Job will be retried (attempt ${attemptNumber}/3)`);
                return;
            }

            console.log(`[JobRouter] Max retries exceeded, moving to dead letter queue`);

            // Determine queue name
            const platform = jobData.platform || await this.getPlatformForAccount(jobData.accountId);
            const queueName = this.getTargetQueue(platform, jobType === 'scraping' ? 'scraping' : 'dm');

            // Get existing DLQ entry if it exists
            const { data: existingDLQ } = await supabase
                .from('job_dead_letter_queue')
                .select('*')
                .eq('job_data->>accountId', jobData.accountId)
                .eq('job_type', jobType)
                .eq('status', 'pending')
                .maybeSingle();

            if (existingDLQ) {
                // Update existing DLQ entry
                const errorMessages = existingDLQ.error_messages || [];
                errorMessages.push({
                    timestamp: new Date().toISOString(),
                    message: error.message,
                    stack: error.stack
                });

                await supabase
                    .from('job_dead_letter_queue')
                    .update({
                        failure_count: existingDLQ.failure_count + 1,
                        last_failed_at: new Date().toISOString(),
                        error_messages: errorMessages
                    })
                    .eq('id', existingDLQ.id);

                console.log(`[JobRouter] Updated existing DLQ entry ${existingDLQ.id}`);
            } else {
                // Create new DLQ entry
                await supabase
                    .from('job_dead_letter_queue')
                    .insert({
                        original_job_id: jobData.jobId || `${jobType}-${Date.now()}`,
                        queue_name: queueName,
                        job_type: jobType,
                        job_data: jobData,
                        workflow_id: jobData.workflowId || null,
                        campaign_id: jobData.campaignId || jobData.scrapingCampaignId || null,
                        account_id: jobData.accountId,
                        failure_count: 1,
                        error_messages: [{
                            timestamp: new Date().toISOString(),
                            message: error.message,
                            stack: error.stack
                        }],
                        retry_strategy: 'manual',
                        status: 'pending'
                    });

                console.log(`[JobRouter] Created new DLQ entry for ${jobType} job`);
            }

        } catch (dlqError) {
            console.error('[JobRouter] Failed to move job to DLQ:', dlqError);
        }
    }

    /**
     * Requeue job from dead letter queue (manual retry)
     * @param {Object} dlqJob - DLQ job entry
     * @returns {Promise<Object>} Requeue result
     */
    async requeueFromDLQ(dlqJob) {
        try {
            console.log(`[JobRouter] Requeuing job from DLQ: ${dlqJob.id}`);

            const jobData = dlqJob.job_data;
            const jobType = dlqJob.job_type;

            // Update DLQ status
            await supabase
                .from('job_dead_letter_queue')
                .update({ status: 'retrying' })
                .eq('id', dlqJob.id);

            let result;

            // Route based on job type
            if (jobType === 'scraping') {
                result = await this.routeScrapingJobDistributed(
                    jobData.userId,
                    jobData.accountId,
                    jobData.scrapingParams,
                    jobData.campaignId,
                    jobData.workflowId
                );
            } else if (jobType === 'dm') {
                result = await this.queueDMJob(jobData);
            } else {
                result = await this.routeJob(jobData);
            }

            if (result.success) {
                // Mark as resolved
                await supabase
                    .from('job_dead_letter_queue')
                    .update({ status: 'resolved' })
                    .eq('id', dlqJob.id);

                console.log(`[JobRouter] DLQ job ${dlqJob.id} successfully requeued`);
            } else {
                // Mark back as pending
                await supabase
                    .from('job_dead_letter_queue')
                    .update({ status: 'pending' })
                    .eq('id', dlqJob.id);
            }

            return result;

        } catch (error) {
            console.error('[JobRouter] Failed to requeue from DLQ:', error);

            // Mark back as pending
            await supabase
                .from('job_dead_letter_queue')
                .update({ status: 'pending' })
                .eq('id', dlqJob.id);

            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Gracefully shutdown router
     */
    async shutdown() {
        console.log('[JobRouter] Shutting down...');

        const closePromises = Object.values(this.queues).map(queue =>
            queue.close().catch(err => console.error('Error closing queue:', err))
        );

        await Promise.all(closePromises);
        this.clearCache();

        console.log('[JobRouter] Shutdown complete');
    }
}

// Export singleton instance
export default new JobRouter();