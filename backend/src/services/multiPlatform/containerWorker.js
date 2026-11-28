import dotenv from 'dotenv';
import Bull from 'bull';
import express from 'express';
import os from 'os';
import Redis from 'ioredis';

// Config imports
import { supabase } from '../../config/supabase.js';

// Service imports
import { ContainerSessionManager } from './containerSessionManager.js';
import { PlaywrightTwitterDM } from './playwrightTwitterDM.js';
import { ProxyManager } from './proxyManager.js';
import { HumanBehaviorEngine } from './humanBehaviorEngine.js';
import { checkDMAvailability, decrementTrialDM } from '../../api/middleware/dmLimitCheck.js';
import { AccountLockManager } from '../../utils/accountLockManager.js';
import emailService from '../emailService.js';
import orchestrator from '../workflows/orchestrator.js';
import workerRegistry from '../distributed/workerRegistry.js';
import { JobRouter } from './jobRouter.js';
import dmScheduler from '../messaging/dmScheduler.js';
import loopCoordinator from '../infiniteOutreach/loopCoordinator.js';

dotenv.config();

class ContainerWorker {
    constructor() {
        this.workerId = process.env.WORKER_ID || os.hostname();
        this.sessionManager = new ContainerSessionManager();

        // Playwright only - no conditional logic
        this.twitterDM = new PlaywrightTwitterDM(this.sessionManager);
        console.log(`[Worker-${this.workerId}] 🎭 Using Playwright for Twitter`);

        this.proxyManager = new ProxyManager();
        this.humanBehavior = new HumanBehaviorEngine();
        this.jobRouter = new JobRouter();
        this.redisClient = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
        this.accountLockManager = new AccountLockManager(this.redisClient, {
            workerId: this.workerId,
            lockTimeout: parseInt(process.env.ACCOUNT_LOCK_TIMEOUT || '180', 10)
        });
        
        // Queue configuration
        this.queues = {
            twitterDM: new Bull('twitter-dm-queue', process.env.REDIS_URL),
            twitterScraping: new Bull('twitter-scraping-queue', process.env.REDIS_URL),
            instagramDM: new Bull('instagram-dm-queue', process.env.REDIS_URL),
            instagramScraping: new Bull('instagram-scraping-queue', process.env.REDIS_URL),
            // Legacy support
            message: new Bull('message-scheduling', process.env.REDIS_URL)
        };

        this.concurrency = {
            DM: parseInt(process.env.DM_CONCURRENCY) || 3,  // Increased from 1 to 3 for parallel execution
            MESSAGE: parseInt(process.env.MESSAGE_CONCURRENCY) || 3,  // Increased from 1 to 3 for parallel execution
            SCRAPING: parseInt(process.env.SCRAPING_CONCURRENCY) || 3
        };

        this.app = express();
        this.setupHealthCheck();
        this.setupQueues();
        
        console.log(`Container Worker ${this.workerId} initialized`);
    }

    // Update campaign progress with DM sending stats
    async updateCampaignProgress(campaignId, phase, sent, failed, skipped, total, message) {
        try {
            await supabase
                .from('campaigns')
                .update({
                    progress_data: {
                        phase,
                        sent,
                        failed,
                        skipped,
                        total,
                        message,
                        updated_at: new Date().toISOString()
                    },
                    updated_at: new Date().toISOString()
                })
                .eq('id', campaignId);

            console.log(`[Campaign ${campaignId}] Progress: ${message} (${sent}/${total})`);
        } catch (error) {
            console.error(`Failed to update campaign progress for ${campaignId}:`, error);
        }
    }

    setupHealthCheck() {
        this.app.get('/health', (req, res) => {
            res.json({
                status: 'healthy',
                workerId: this.workerId,
                uptime: process.uptime(),
                memory: process.memoryUsage(),
                timestamp: new Date().toISOString()
            });
        });

        this.app.get('/metrics', async (req, res) => {
            const queueStats = {};
            for (const [name, queue] of Object.entries(this.queues)) {
                queueStats[name] = await queue.getJobCounts();
            }

            res.json({
                workerId: this.workerId,
                queues: queueStats,
                sessions: this.sessionManager.getStats(),
                uptime: process.uptime(),
                memory: process.memoryUsage()
            });
        });
    }

    setupQueues() {
        // Twitter DM Queue Processor
        this.queues.twitterDM.process('send-twitter-dm', this.concurrency.DM, async (job) => {
            return await this.processDMJob(job);
        });

        // Scheduled Twitter DM Processor (from campaigns)
        this.queues.twitterDM.process('scheduled-twitter-dm', this.concurrency.MESSAGE, async (job) => {
            return await this.processScheduledMessage(job);
        });

        // Twitter Scraping Queue Processor
        this.queues.twitterScraping.process('scrape-twitter-leads', this.concurrency.SCRAPING, async (job) => {
            return await this.processScrapingJob(job);
        });

        // Instagram DM Queue Processor
        this.queues.instagramDM.process('send-instagram-dm', this.concurrency.DM, async (job) => {
            return await this.processInstagramDMJob(job);
        });

        // Instagram Scheduled DM Processor
        this.queues.instagramDM.process('scheduled-instagram-dm', this.concurrency.MESSAGE, async (job) => {
            return await this.processInstagramScheduledMessage(job);
        });

        // Instagram Scraping Queue Processor (placeholder)
        this.queues.instagramScraping.process('scrape-instagram-leads', this.concurrency.SCRAPING, async (job) => {
            console.log('Instagram scraping processing not yet implemented');
            throw new Error('Instagram scraping not implemented');
        });

        // Message Scheduling Queue Processor (legacy support)
        this.queues.message.process('process-scheduled-message', this.concurrency.MESSAGE, async (job) => {
            return await this.processScheduledMessage(job);
        });

        // Event handlers
        this.setupQueueEventHandlers();
    }

    setupQueueEventHandlers() {
        Object.entries(this.queues).forEach(([name, queue]) => {
            queue.on('completed', (job, result) => {
                console.log(`[${name.toUpperCase()}] Job ${job.id} completed on worker ${this.workerId}`);

                // Reset failure count on successful job
                if (job.data.accountId) {
                    this.jobRouter.resetAccountFailures(job.data.accountId);
                }
            });

            queue.on('failed', (job, err) => {
                console.error(`[${name.toUpperCase()}] Job ${job.id} failed on worker ${this.workerId}: ${err.message}`);

                // Record failure for circuit breaker
                if (job.data.accountId && err.message) {
                    this.jobRouter.recordAccountFailure(job.data.accountId, err.message);
                }
            });

            queue.on('stalled', (job) => {
                console.warn(`[${name.toUpperCase()}] Job ${job.id} stalled on worker ${this.workerId}`);
            });
        });
    }

    async processDMJob(job) {
        const {
            campaignId,
            accountId,
            targetUsername,
            messageTemplate,
            variables,
            userId
        } = job.data;

        console.log(`[Worker ${this.workerId}] Processing Twitter DM for ${targetUsername}`);

        let accountLock = null;

        try {
            // Check DM availability before processing
            const dmAvailability = await checkDMAvailability(userId);

            if (!dmAvailability.canSend) {
                console.warn(`[Worker ${this.workerId}] DM limit reached for user ${userId}: ${dmAvailability.reason}`);
                throw new Error(`DM limit reached: ${dmAvailability.reason}`);
            }

            console.log(`[Worker ${this.workerId}] DM check passed - User ${userId} has ${dmAvailability.remaining === -1 ? 'unlimited' : dmAvailability.remaining} DMs remaining`);

            await job.progress(10);

            // Acquire account lock to prevent concurrent session launches
            const lockResult = await this.accountLockManager.acquireLock(accountId);
            if (!lockResult.success) {
                throw new Error(`Account ${accountId} is currently locked by another worker (${lockResult.lockedBy || 'unknown'})`);
            }
            accountLock = lockResult;

            // Get account details and session
            const { data: account } = await supabase
                .from('social_accounts')
                .select('*, platforms(*)')
                .eq('id', accountId)
                .single();

            if (!account) {
                throw new Error('Account not found');
            }

            await job.progress(25);

            // Get or create isolated session for this account
            const session = await this.sessionManager.getOrCreateSession(account, userId);
            
            await job.progress(40);

            // Keep the account lock alive while operating with the session
            await this.accountLockManager.extendLock(accountId, accountLock.lockValue);

            // Apply human-like delays before processing
            await this.humanBehavior.preActionDelay();

            // Send DM using containerized browser
            const result = await this.twitterDM.sendDMInContainer(
                session,
                targetUsername,
                messageTemplate,
                variables,
                job.id.toString()
            );

            await job.progress(90);

            // Log result to database
            await this.logDMResult(campaignId, accountId, targetUsername, messageTemplate, result);

            // Decrement trial DM counter if user is on trial and DM was successful
            if (result.success) {
                const decrementResult = await decrementTrialDM(userId);
                if (decrementResult.isTrialUser) {
                    console.log(`[Worker ${this.workerId}] Trial DM decremented for user ${userId}. Remaining: ${decrementResult.remaining}`);
                }
            }

            // WEBSHARE: Release proxy after job completion
            if (session.proxyAssignment?.proxyId) {
                await this.proxyManager.releaseProxy(
                    session.proxyAssignment.proxyId,
                    accountId,
                    result.success
                );
                console.log(`[Worker ${this.workerId}] Released proxy for account ${accountId} (success: ${result.success})`);
            }

            await job.progress(100);
            return result;

        } catch (error) {
            console.error(`[Worker ${this.workerId}] DM job error:`, error);

            const isLockError = error.message?.includes('currently locked by another worker');

            if (!isLockError) {
                // Log failed attempt only for real send failures
                await this.logDMResult(campaignId, accountId, targetUsername, messageTemplate, {
                    success: false,
                    error: error.message
                });

                // WEBSHARE: Release proxy on error (try to get session from error context)
                try {
                    const { data: account } = await supabase
                        .from('social_accounts')
                        .select('id')
                        .eq('id', accountId)
                        .single();

                    if (account) {
                        const sessionId = this.sessionManager.generateSessionId(account.id, userId);
                        const session = this.sessionManager.sessions.get(sessionId);

                        if (session?.proxyAssignment?.proxyId) {
                            await this.proxyManager.releaseProxy(
                                session.proxyAssignment.proxyId,
                                accountId,
                                false // failed
                            );
                            console.log(`[Worker ${this.workerId}] Released proxy after error for account ${accountId}`);
                        }
                    }
                } catch (releaseError) {
                    console.error(`[Worker ${this.workerId}] Error releasing proxy:`, releaseError.message);
                }
            } else {
                console.warn(`[Worker ${this.workerId}] Lock contention detected for account ${accountId}, job will retry.`);
            }

            throw error;
        } finally {
            if (accountLock?.lockValue) {
                try {
                    await this.accountLockManager.releaseLock(accountId, accountLock.lockValue);
                } catch (lockError) {
                    console.error(`[Worker ${this.workerId}] Error releasing lock for account ${accountId}:`, lockError);
                }
            }
        }
    }

    async processScheduledMessage(job) {
        const { scheduleId } = job.data;

        console.log(`[Worker ${this.workerId}] Processing scheduled Twitter message ${scheduleId}`);

        try {
            await job.progress(10);

            // Get schedule details
            const { data: schedule, error } = await supabase
                .from('campaign_schedule')
                .select(`
                    *,
                    campaign_leads(*),
                    campaigns(*, social_accounts(*, platforms(*)), message_templates(*))
                `)
                .eq('id', scheduleId)
                .single();

            if (error || !schedule) {
                throw new Error(`Schedule ${scheduleId} not found`);
            }

            const campaign = schedule.campaigns;
            const userId = campaign.user_id;

            // Check DM availability before processing
            const dmAvailability = await checkDMAvailability(userId);

            if (!dmAvailability.canSend) {
                console.warn(`[Worker ${this.workerId}] DM limit reached for user ${userId}: ${dmAvailability.reason}`);

                // Update schedule with DM limit error
                await supabase
                    .from('campaign_schedule')
                    .update({
                        status: 'failed',
                        error_message: `DM limit reached: ${dmAvailability.reason}`,
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', scheduleId);

                throw new Error(`DM limit reached: ${dmAvailability.reason}`);
            }

            await job.progress(30);

            const lead = schedule.campaign_leads;
            const account = campaign.social_accounts;

            // Get session for this account
            const session = await this.sessionManager.getOrCreateSession(account, campaign.user_id);

            await job.progress(50);

            // Select appropriate message template
            const template = await this.selectMessageTemplate(campaign, schedule, lead);
            
            // Prepare message content
            const messageContent = this.prepareMessageContent(template, lead);

            await job.progress(70);

            // Apply human behavior patterns
            await this.humanBehavior.preActionDelay();

            // Send the message
            const result = await this.twitterDM.sendDMInContainer(
                session,
                lead.username,
                messageContent,
                {
                    username: lead.username,
                    firstname: lead.profile_data?.first_name,
                    displayName: lead.profile_data?.displayName
                },
                scheduleId
            );

            await job.progress(90);

            // Update schedule status
            await this.updateScheduleStatus(scheduleId, campaign, lead, template, messageContent, result, schedule);

            // Decrement trial DM counter if user is on trial and DM was successful
            if (result.success) {
                const decrementResult = await decrementTrialDM(campaign.user_id);
                if (decrementResult.isTrialUser) {
                    console.log(`[Worker ${this.workerId}] Trial DM decremented for user ${campaign.user_id}. Remaining: ${decrementResult.remaining}`);
                }
            }

            // WEBSHARE: Release proxy after scheduled message completion
            if (session.proxyAssignment?.proxyId) {
                await this.proxyManager.releaseProxy(
                    session.proxyAssignment.proxyId,
                    account.id,
                    result.success
                );
                console.log(`[Worker ${this.workerId}] Released proxy for account ${account.id} (success: ${result.success})`);
            }

            await job.progress(100);
            return {
                success: result.success,
                scheduleId,
                error: result.error,
                shouldSkip: result.shouldSkip,
                skipReason: result.skipReason
            };

        } catch (error) {
            console.error(`[Worker ${this.workerId}] Scheduled message error:`, error);

            // Check if error is proxy-related and attempt rotation
            const isProxyError = this.proxyManager.isProxyError(error);

            if (isProxyError) {
                console.log(`[Worker ${this.workerId}] Detected proxy error in DM job, attempting proxy rotation...`);

                try {
                    // Get account and user info for rotation
                    const { data: schedule } = await supabase
                        .from('campaign_schedule')
                        .select('campaigns(social_accounts(id), user_id)')
                        .eq('id', scheduleId)
                        .single();

                    if (schedule?.campaigns?.social_accounts?.id && schedule?.campaigns?.user_id) {
                        const accountId = schedule.campaigns.social_accounts.id;
                        const userId = schedule.campaigns.user_id;

                        const rotationResult = await this.proxyManager.rotateFailedProxy(
                            accountId,
                            userId,
                            { error: error.message }
                        );

                        if (rotationResult.success) {
                            console.log(`[Worker ${this.workerId}] ✅ Proxy rotated successfully for DM job. New proxy from: ${rotationResult.source}`);

                            // Update session with new proxy
                            const sessionId = this.sessionManager.generateSessionId(accountId, userId);
                            const session = this.sessionManager.sessions.get(sessionId);
                            if (session) {
                                session.proxyUrl = rotationResult.proxyUrl;
                                console.log(`[Worker ${this.workerId}] Updated session with new proxy`);
                            }

                            // Close existing browser to force reconnection with new proxy
                            if (this.sessionManager.browsers.has(sessionId)) {
                                const browser = this.sessionManager.browsers.get(sessionId);
                                try {
                                    await browser.close();
                                    this.sessionManager.browsers.delete(sessionId);
                                    console.log(`[Worker ${this.workerId}] Closed browser to reconnect with new proxy`);
                                } catch (browserCloseError) {
                                    console.warn(`[Worker ${this.workerId}] Error closing browser:`, browserCloseError.message);
                                }
                            }

                            console.log(`[Worker ${this.workerId}] Proxy rotation complete for DM job. Job will be retried with new proxy.`);
                        } else {
                            console.error(`[Worker ${this.workerId}] ❌ Proxy rotation failed for DM job: ${rotationResult.error}`);
                        }
                    }
                } catch (rotationError) {
                    console.error(`[Worker ${this.workerId}] Error during proxy rotation for DM job:`, rotationError);
                }
            }

            // Check if this is a Twitter security challenge
            const isSecurityChallenge = error.message && error.message.includes('security challenge');

            if (isSecurityChallenge) {
                console.error(`[Worker ${this.workerId}] ⚠️ SECURITY CHALLENGE DETECTED - Account needs verification`);

                // Try to get account info and pause campaigns
                try {
                    const { data: schedule } = await supabase
                        .from('campaign_schedule')
                        .select('campaigns(social_accounts(id, username), id, user_id)')
                        .eq('id', scheduleId)
                        .single();

                    if (schedule?.campaigns?.social_accounts) {
                        const account = schedule.campaigns.social_accounts;
                        const campaign = schedule.campaigns;
                        console.error(`[Worker ${this.workerId}] Account @${account.username} (${account.id}) requires Twitter verification`);

                        // Pause all campaigns using this account
                        const { error: pauseError } = await supabase
                            .from('campaigns')
                            .update({
                                status: 'paused',
                                updated_at: new Date().toISOString()
                            })
                            .eq('social_account_id', account.id)
                            .in('status', ['running', 'active']);

                        if (pauseError) {
                            console.error(`[Worker ${this.workerId}] Error pausing campaigns:`, pauseError);
                        } else {
                            console.log(`[Worker ${this.workerId}] ✅ Paused all campaigns for account @${account.username}`);
                        }

                        // Send email notification to user
                        try {
                            await emailService.sendEmail({
                                to: campaign.user_id, // Will be resolved to email by emailService
                                subject: 'Twitter Account Verification Required',
                                text: `Your Twitter account @${account.username} requires verification.\n\nTwitter has detected automated activity and is requesting additional verification. Your campaigns using this account have been automatically paused.\n\nTo resolve:\n1. Log into your Twitter account @${account.username}\n2. Complete any verification steps Twitter requests (phone, email, CAPTCHA, etc.)\n3. Resume your campaigns from the dashboard\n\nThis is a security measure by Twitter and happens occasionally with automation tools.`,
                                html: `
                                    <h2>Twitter Account Verification Required</h2>
                                    <p>Your Twitter account <strong>@${account.username}</strong> requires verification.</p>
                                    <p>Twitter has detected automated activity and is requesting additional verification. Your campaigns using this account have been <strong>automatically paused</strong>.</p>
                                    <h3>To resolve:</h3>
                                    <ol>
                                        <li>Log into your Twitter account @${account.username}</li>
                                        <li>Complete any verification steps Twitter requests (phone, email, CAPTCHA, etc.)</li>
                                        <li>Resume your campaigns from the dashboard</li>
                                    </ol>
                                    <p><em>This is a security measure by Twitter and happens occasionally with automation tools.</em></p>
                                `
                            });
                            console.log(`[Worker ${this.workerId}] ✅ Sent verification email to user`);
                        } catch (emailError) {
                            console.error(`[Worker ${this.workerId}] Error sending notification email:`, emailError.message);
                        }

                        console.error(`[Worker ${this.workerId}] 🚨 Campaigns paused - User notified to verify @${account.username}`);
                    }
                } catch (accountError) {
                    console.error(`[Worker ${this.workerId}] Error handling security challenge:`, accountError.message);
                }
            }

            // Update schedule with error
            await supabase
                .from('campaign_schedule')
                .update({
                    status: 'failed',
                    error_message: isSecurityChallenge
                        ? 'Twitter security challenge - account needs verification'
                        : error.message,
                    updated_at: new Date().toISOString()
                })
                .eq('id', scheduleId);

            // WEBSHARE: Release proxy on error
            try {
                const { data: schedule } = await supabase
                    .from('campaign_schedule')
                    .select('campaigns(social_accounts(id), user_id)')
                    .eq('id', scheduleId)
                    .single();

                if (schedule?.campaigns?.social_accounts?.id && schedule?.campaigns?.user_id) {
                    const accountId = schedule.campaigns.social_accounts.id;
                    const userId = schedule.campaigns.user_id;
                    const sessionId = this.sessionManager.generateSessionId(accountId, userId);
                    const session = this.sessionManager.sessions.get(sessionId);

                    if (session?.proxyAssignment?.proxyId) {
                        await this.proxyManager.releaseProxy(
                            session.proxyAssignment.proxyId,
                            accountId,
                            false // failed
                        );
                        console.log(`[Worker ${this.workerId}] Released proxy after error for account ${accountId}`);
                    }
                }
            } catch (releaseError) {
                console.error(`[Worker ${this.workerId}] Error releasing proxy:`, releaseError.message);
            }

            throw error;
        }
    }

    /**
     * Process Instagram DM job via Unipile API
     * Handles both scheduled messages (from dmScheduler) and direct DMs
     * @param {object} job - Bull queue job
     * @returns {Promise<object>} - Job result
     */
    async processInstagramDMJob(job) {
        const { scheduleId } = job.data;

        // If scheduleId is present, this is a scheduled message - delegate to scheduled processor
        if (scheduleId) {
            return await this.processInstagramScheduledMessage(job);
        }

        // Otherwise, process as a direct DM
        const {
            campaignId,
            accountId,
            targetUsername,
            messageTemplate,
            message,
            variables,
            userId,
            infiniteCampaignId,
            leadId,
            profileData
        } = job.data;

        console.log(`[Worker ${this.workerId}] Processing Instagram DM for @${targetUsername}`);

        try {
            // Check DM availability
            const dmAvailability = await checkDMAvailability(userId);

            if (!dmAvailability.canSend) {
                console.warn(`[Worker ${this.workerId}] DM limit reached for user ${userId}: ${dmAvailability.reason}`);
                throw new Error(`DM limit reached: ${dmAvailability.reason}`);
            }

            console.log(`[Worker ${this.workerId}] DM check passed - User ${userId} has ${dmAvailability.remaining === -1 ? 'unlimited' : dmAvailability.remaining} DMs remaining`);

            await job.progress(10);

            // Get account details
            const { data: account } = await supabase
                .from('social_accounts')
                .select('*, platforms(*)')
                .eq('id', accountId)
                .single();

            if (!account) {
                throw new Error('Account not found');
            }

            if (!account.unipile_account_id) {
                throw new Error('Account not connected to Unipile');
            }

            await job.progress(30);

            // Get lead information (needed for messaging_id)
            let lead;
            if (infiniteCampaignId && leadId) {
                // Infinite Outreach: fetch from scraping_campaign_leads
                const { data: scrapedLead } = await supabase
                    .from('scraping_campaign_leads')
                    .select('*')
                    .eq('id', leadId)
                    .single();

                if (!scrapedLead) {
                    throw new Error('Lead not found in scraping_campaign_leads');
                }

                // Map to expected lead structure
                lead = {
                    id: scrapedLead.id,
                    username: scrapedLead.username,
                    profile_data: scrapedLead.profile_data || profileData
                };
            } else {
                // Regular campaign: fetch from campaign_leads
                const { data: campaignLead } = await supabase
                    .from('campaign_leads')
                    .select('*')
                    .eq('campaign_id', campaignId)
                    .eq('username', targetUsername)
                    .single();

                if (!campaignLead) {
                    throw new Error('Lead not found in campaign_leads');
                }

                lead = campaignLead;
            }

            await job.progress(50);

            // Import Instagram messaging service
            const { sendInstagramDM } = await import('../unipile/messagingService.js');

            // Use pre-personalized message for infinite outreach, or messageTemplate for regular campaigns
            const messageContent = message || messageTemplate;
            const messageVars = message ? {} : (variables || {});

            // Send DM
            const result = await sendInstagramDM(
                account.id,
                account.unipile_account_id,
                lead,
                messageContent,
                messageVars
            );

            await job.progress(90);

            // Log result to database
            // For infinite campaigns, pass null as campaignId (no foreign key to campaigns table)
            await this.logDMResult(
                infiniteCampaignId ? null : campaignId,
                accountId,
                targetUsername,
                messageContent,
                result,
                infiniteCampaignId
            );

            // Decrement trial DM counter if successful
            if (result.success) {
                const decrementResult = await decrementTrialDM(userId);
                if (decrementResult.isTrialUser) {
                    console.log(`[Worker ${this.workerId}] Trial DM decremented for user ${userId}. Remaining: ${decrementResult.remaining}`);
                }
            }

            await job.progress(100);
            return result;

        } catch (error) {
            console.error(`[Worker ${this.workerId}] Instagram DM job error:`, error);

            // Log failed attempt
            await this.logDMResult(campaignId, accountId, targetUsername, messageTemplate, {
                success: false,
                error: error.message
            });

            throw error;
        }
    }

    /**
     * Process scheduled Instagram DM message
     * Similar to processScheduledMessage() but for Instagram via Unipile
     */
    async processInstagramScheduledMessage(job) {
        const { scheduleId } = job.data;

        console.log(`[Worker ${this.workerId}] Processing scheduled Instagram message ${scheduleId}`);

        try {
            await job.progress(10);

            // Get schedule details
            const { data: schedule, error } = await supabase
                .from('campaign_schedule')
                .select(`
                    *,
                    campaign_leads(*),
                    campaigns(*, social_accounts(*, platforms(*)), message_templates(*))
                `)
                .eq('id', scheduleId)
                .single();

            if (error || !schedule) {
                throw new Error(`Schedule ${scheduleId} not found`);
            }

            const campaign = schedule.campaigns;
            const userId = campaign.user_id;

            // Check DM availability
            const dmAvailability = await checkDMAvailability(userId);

            if (!dmAvailability.canSend) {
                console.warn(`[Worker ${this.workerId}] DM limit reached for user ${userId}: ${dmAvailability.reason}`);

                await supabase
                    .from('campaign_schedule')
                    .update({
                        status: 'failed',
                        error_message: `DM limit reached: ${dmAvailability.reason}`,
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', scheduleId);

                throw new Error(`DM limit reached: ${dmAvailability.reason}`);
            }

            await job.progress(30);

            const lead = schedule.campaign_leads;
            const account = campaign.social_accounts;

            // Verify Unipile connection
            if (!account.unipile_account_id) {
                throw new Error('Account not connected to Unipile');
            }

            // Select message template
            const template = await this.selectMessageTemplate(campaign, schedule, lead);

            // Prepare message content
            const messageContent = this.prepareMessageContent(template, lead);

            await job.progress(70);

            // Send via Instagram/Unipile
            const { sendInstagramDM } = await import('../unipile/messagingService.js');

            const result = await sendInstagramDM(
                account.id,
                account.unipile_account_id,
                lead,
                messageContent,
                {
                    username: lead.username,
                    firstname: lead.profile_data?.first_name,
                    displayname: lead.profile_data?.displayName
                }
            );

            await job.progress(90);

            // Update schedule status
            await this.updateScheduleStatus(scheduleId, campaign, lead, template, messageContent, result, schedule);

            // Decrement trial DM counter if successful
            if (result.success) {
                const decrementResult = await decrementTrialDM(campaign.user_id);
                if (decrementResult.isTrialUser) {
                    console.log(`[Worker ${this.workerId}] Trial DM decremented for user ${campaign.user_id}. Remaining: ${decrementResult.remaining}`);
                }
            }

            await job.progress(100);
            return {
                success: result.success,
                scheduleId,
                error: result.error,
                shouldSkip: result.shouldSkip,
                skipReason: result.skipReason
            };

        } catch (error) {
            console.error(`[Worker ${this.workerId}] Scheduled Instagram message error:`, error);

            await supabase
                .from('campaign_schedule')
                .update({
                    status: 'failed',
                    error_message: error.message,
                    updated_at: new Date().toISOString()
                })
                .eq('id', scheduleId);

            throw error;
        }
    }

    async processScrapingJob(job) {
        const { 
            userId,
            accountId,
            scrapingParams,
            scrapingCampaignId
        } = job.data;

        console.log(`[Worker ${this.workerId}] Processing Twitter scraping for campaign ${scrapingCampaignId}`);

        try {
            await job.progress(10);

            // Get account details
            const { data: account } = await supabase
                .from('social_accounts')
                .select('*, platforms(*)')
                .eq('id', accountId)
                .single();

            if (!account) {
                throw new Error('Account not found');
            }

            await job.progress(20);

            // Get or create isolated session for this account
            const session = await this.sessionManager.getOrCreateSession(account, userId);
            
            await job.progress(30);

            // Import the containerized Twitter scraper
            // TwitterContainerScraper will automatically route to Playwright or Puppeteer
            // based on USE_PLAYWRIGHT environment flag
            const { TwitterContainerScraper } = await import('./twitterContainerScraper.js');
            const scraper = new TwitterContainerScraper(this.sessionManager);

            await job.progress(40);

            // Apply human-like delays before processing
            await this.humanBehavior.preActionDelay();

            // Perform scraping using containerized browser with persistent sessions
            const result = await scraper.scrapeLeadsInContainer(
                session,
                scrapingParams,
                scrapingCampaignId,
                (progress) => job.progress(40 + (progress * 0.5)) // Map 0-100% to 40-90%
            );

            await job.progress(95);

            // Get campaign details for email notification
            const { data: campaignDetails } = await supabase
                .from('scraping_campaigns')
                .select('id, name, target_count, user_id, completion_email_sent, users!scraping_campaigns_user_id_fkey(email)')
                .eq('id', scrapingCampaignId)
                .single();

            // Update scraping campaign status and lead list count in database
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

            // If successful, also update the lead_lists table with the actual count
            if (result.success && result.leadsCollected > 0) {
                // Get the lead list ID for this campaign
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

            // Send completion email notification if successful and not already sent
            console.log(`[Worker ${this.workerId}] Email notification check - success: ${result.success}, campaignDetails: ${!!campaignDetails}, completion_email_sent: ${campaignDetails?.completion_email_sent}`);

            if (result.success && campaignDetails && !campaignDetails.completion_email_sent) {
                try {
                    const stats = {
                        collected: result.leadsCollected || 0,
                        qualified: result.qualifiedLeads || result.leadsCollected || 0,
                        target: campaignDetails.target_count || 0,
                        duration: 'just now'
                    };

                    const userEmail = campaignDetails.users?.email;
                    console.log(`[Worker ${this.workerId}] Attempting to send email to: ${userEmail}`);

                    if (userEmail) {
                        await emailService.sendScrapingCampaignCompletedNotification(
                            campaignDetails,
                            stats,
                            userEmail
                        );
                        console.log(`[Worker ${this.workerId}] Sent scraping completion email for campaign ${scrapingCampaignId} to ${userEmail}`);
                    } else {
                        console.warn(`[Worker ${this.workerId}] No user email found for scraping campaign ${scrapingCampaignId}`);
                        // Mark email as not sent if no email address found
                        await supabase
                            .from('scraping_campaigns')
                            .update({ completion_email_sent: false })
                            .eq('id', scrapingCampaignId);
                    }
                } catch (emailError) {
                    console.error(`[Worker ${this.workerId}] Failed to send scraping completion email for campaign ${scrapingCampaignId}:`, emailError);
                    // Mark email as not sent so we can retry
                    await supabase
                        .from('scraping_campaigns')
                        .update({ completion_email_sent: false })
                        .eq('id', scrapingCampaignId);
                }
            }

            // Check if this is a continuous workflow or legacy workflow
            try {
                console.log(`[Worker ${this.workerId}] Checking workflow type for scraping campaign ${scrapingCampaignId}...`);

                // Get campaign details to check if it's continuous mode
                const { data: campaign } = await supabase
                    .from('scraping_campaigns')
                    .select('progress_data')
                    .eq('id', scrapingCampaignId)
                    .single();

                const isContinuousMode = campaign?.progress_data?.continuous_mode === true;
                const workflowId = campaign?.progress_data?.workflow_id;
                const keywordId = campaign?.progress_data?.keyword_id;
                const keyword = campaign?.progress_data?.keyword;

                console.log(`[Worker ${this.workerId}] Campaign routing decision:`, {
                    continuous_mode: isContinuousMode,
                    workflow_id: workflowId,
                    keyword: keyword,
                    has_leads: result.leads && result.leads.length > 0,
                    progress_data_keys: Object.keys(campaign?.progress_data || {})
                });

                if (isContinuousMode && workflowId) {
                    console.log(`[Worker ${this.workerId}] Continuous mode detected - adding ${result.leadsCollected} leads to workflow pool`);

                    // Get workflow to obtain platform_id
                    const { data: workflow, error: workflowError } = await supabase
                        .from('workflows')
                        .select('platform_id')
                        .eq('id', workflowId)
                        .single();

                    if (workflowError || !workflow) {
                        console.error(`[Worker ${this.workerId}] Failed to fetch workflow ${workflowId}:`, workflowError);
                    } else {
                        // Get scraped leads from scraping_campaign_leads
                        const { data: scrapedLeads } = await supabase
                            .from('scraping_campaign_leads')
                            .select('*')
                            .eq('scraping_campaign_id', scrapingCampaignId);

                        if (scrapedLeads && scrapedLeads.length > 0) {
                            // Enrich leads with platform_id from workflow
                            const enrichedLeads = scrapedLeads.map(lead => ({
                                ...lead,
                                platform_id: workflow.platform_id
                            }));

                            // Import lead pool service
                            const leadPoolService = await import('../workflows/leadPoolService.js')
                                .then(mod => mod.default);

                            // Add leads to workflow pool
                            const poolResult = await leadPoolService.addLeadsToPool(
                                workflowId,
                                enrichedLeads,
                                keyword,
                                keywordId,
                                scrapingCampaignId
                            );

                            console.log(`[Worker ${this.workerId}] Added ${poolResult.added} leads to workflow pool (${poolResult.duplicates} duplicates skipped)`);
                        } else {
                            console.log(`[Worker ${this.workerId}] No leads to add to pool`);
                        }
                    }
                } else {
                    // Legacy workflow - use old orchestrator flow
                    console.log(`[Worker ${this.workerId}] Legacy mode detected - using orchestrator`);
                    await orchestrator.handleScrapingCompletion(scrapingCampaignId);
                }

                console.log(`[Worker ${this.workerId}] Workflow processing completed for campaign ${scrapingCampaignId}`);
            } catch (workflowError) {
                console.error(`[Worker ${this.workerId}] Error processing workflow for campaign ${scrapingCampaignId}:`, workflowError);
                // Don't fail the job - this is a secondary action
            }

            // WEBSHARE: Release proxy after scraping job completion
            if (session.proxyAssignment?.proxyId) {
                await this.proxyManager.releaseProxy(
                    session.proxyAssignment.proxyId,
                    accountId,
                    result.success
                );
                console.log(`[Worker ${this.workerId}] Released proxy for account ${accountId} (success: ${result.success})`);
            }

            await job.progress(100);
            return result;

        } catch (error) {
            console.error(`[Worker ${this.workerId}] Scraping job error:`, error);

            // Check if error is proxy-related and attempt rotation
            const isProxyError = this.proxyManager.isProxyError(error);

            if (isProxyError) {
                console.log(`[Worker ${this.workerId}] Detected proxy error, attempting proxy rotation...`);

                try {
                    const rotationResult = await this.proxyManager.rotateFailedProxy(
                        accountId,
                        userId,
                        { error: error.message }
                    );

                    if (rotationResult.success) {
                        console.log(`[Worker ${this.workerId}] ✅ Proxy rotated successfully. New proxy from: ${rotationResult.source}`);

                        // Update session with new proxy
                        const sessionId = this.sessionManager.generateSessionId(accountId, userId);
                        const session = this.sessionManager.sessions.get(sessionId);
                        if (session) {
                            session.proxyUrl = rotationResult.proxyUrl;
                            console.log(`[Worker ${this.workerId}] Updated session with new proxy`);
                        }

                        // Close existing browser to force reconnection with new proxy
                        if (this.sessionManager.browsers.has(sessionId)) {
                            const browser = this.sessionManager.browsers.get(sessionId);
                            try {
                                await browser.close();
                                this.sessionManager.browsers.delete(sessionId);
                                console.log(`[Worker ${this.workerId}] Closed browser to reconnect with new proxy`);
                            } catch (browserCloseError) {
                                console.warn(`[Worker ${this.workerId}] Error closing browser:`, browserCloseError.message);
                            }
                        }

                        // Don't throw error - job will be retried by Bull
                        console.log(`[Worker ${this.workerId}] Proxy rotation complete. Job will be retried with new proxy.`);
                    } else {
                        console.error(`[Worker ${this.workerId}] ❌ Proxy rotation failed: ${rotationResult.error}`);
                    }
                } catch (rotationError) {
                    console.error(`[Worker ${this.workerId}] Error during proxy rotation:`, rotationError);
                }
            }

            // Update scraping campaign with error status
            await supabase
                .from('scraping_campaigns')
                .update({
                    status: 'error',
                    error_message: error.message,
                    completed_at: new Date().toISOString()
                })
                .eq('id', scrapingCampaignId);

            // WEBSHARE: Release proxy on error
            try {
                const { data: account } = await supabase
                    .from('social_accounts')
                    .select('id')
                    .eq('id', accountId)
                    .single();

                if (account) {
                    const sessionId = this.sessionManager.generateSessionId(account.id, userId);
                    const session = this.sessionManager.sessions.get(sessionId);

                    if (session?.proxyAssignment?.proxyId) {
                        await this.proxyManager.releaseProxy(
                            session.proxyAssignment.proxyId,
                            accountId,
                            false // failed
                        );
                        console.log(`[Worker ${this.workerId}] Released proxy after error for account ${accountId}`);
                    }
                }
            } catch (releaseError) {
                console.error(`[Worker ${this.workerId}] Error releasing proxy:`, releaseError.message);
            }

            throw error;
        }
    }

    async selectMessageTemplate(campaign, schedule, lead) {
        const templates = campaign.message_templates.filter(t =>
            t.template_type === schedule.message_type
        );

        if (schedule.message_type === 'initial') {
            const hasFirstName = lead.profile_data?.first_name;
            
            if (!hasFirstName) {
                const fallbackTemplate = campaign.message_templates.find(t =>
                    t.template_type === 'fallback' || t.template_type === 'no_firstname'
                );
                if (fallbackTemplate) return fallbackTemplate;
            }
            
            const initialTemplates = templates.filter(t => t.content.trim().length > 0);
            return initialTemplates[Math.floor(Math.random() * initialTemplates.length)];
        }

        return templates[Math.floor(Math.random() * templates.length)];
    }

    prepareMessageContent(template, lead) {
        if (!template) {
            throw new Error('No suitable template found');
        }

        const variables = {
            firstname: lead.profile_data?.first_name || '',
            displayName: lead.profile_data?.displayName || '',
            username: lead.username
        };

        // Note: The actual variable replacement with fallback syntax (e.g., {displayname:buddy})
        // is handled in twitterContainerDM.typeAndSendMessage
        // This just does basic replacement for backwards compatibility
        let content = template.content
            .replace(/{firstname}/gi, variables.firstname || variables.username)
            .replace(/{username}/gi, variables.username);

        // Basic displayName replacement (fallback syntax handled in twitterContainerDM)
        if (variables.displayName) {
            content = content.replace(/\{displayname\}/gi, variables.displayName);
        }

        return content;
    }

    async updateScheduleStatus(scheduleId, campaign, lead, template, messageContent, result, schedule) {
        if (result.success) {
            await supabase
                .from('campaign_schedule')
                .update({
                    status: 'sent',
                    sent_at: new Date().toISOString()
                })
                .eq('id', scheduleId);

            // Update campaign lead status to 'messaged'
            await supabase
                .from('campaign_leads')
                .update({
                    status: 'messaged',
                    messaged_at: new Date().toISOString()
                })
                .eq('id', lead.id);

            // Update campaign stats
            await supabase.rpc('increment', {
                table_name: 'campaigns',
                column_name: 'messages_sent',
                row_id: campaign.id
            });

            // Update infinite campaign cycle stats if this is an infinite outreach DM
            if (campaign.infinite_campaign_id) {
                await loopCoordinator.updateCycleDMStats(campaign.infinite_campaign_id, 'sent');
            }

            // Schedule follow-up if enabled
            if (schedule.message_type === 'initial' &&
                campaign.sequences?.followUpEnabled &&
                campaign.sequences?.followUpDays) {

                await this.scheduleFollowUp(campaign.id, lead.id, campaign.sequences.followUpDays);
            }
        } else if (result.shouldSkip) {
            // Handle skip condition - mark as skipped instead of failed
            await supabase
                .from('campaign_schedule')
                .update({
                    status: 'skipped',
                    error_message: result.error,
                    skip_reason: result.skipReason || 'CANNOT_MESSAGE_ACCOUNT'
                })
                .eq('id', scheduleId);

            // Update campaign lead status to 'skipped'
            await supabase
                .from('campaign_leads')
                .update({
                    status: 'skipped'
                })
                .eq('id', lead.id);

            console.log(`[Worker ${this.workerId}] Skipped message to ${lead.username}: ${result.error}`);

            // Track skipped DMs as failures for infinite campaigns
            if (campaign.infinite_campaign_id) {
                await loopCoordinator.updateCycleDMStats(campaign.infinite_campaign_id, 'failed');
            }
        } else {
            await supabase
                .from('campaign_schedule')
                .update({
                    status: 'failed',
                    error_message: result.error
                })
                .eq('id', scheduleId);

            // Update campaign lead status to 'failed'
            await supabase
                .from('campaign_leads')
                .update({
                    status: 'failed'
                })
                .eq('id', lead.id);

            // Update infinite campaign cycle stats if this is an infinite outreach DM
            if (campaign.infinite_campaign_id) {
                await loopCoordinator.updateCycleDMStats(campaign.infinite_campaign_id, 'failed');
            }
        }

        // Log the attempt
        await this.logDMResult(campaign.id, campaign.social_accounts.id, lead.username, messageContent, result);
    }

    async scheduleFollowUp(campaignId, leadId, daysDelay) {
        const scheduledFor = new Date();
        scheduledFor.setDate(scheduledFor.getDate() + daysDelay);

        const { data } = await supabase
            .from('campaign_schedule')
            .insert({
                campaign_id: campaignId,
                lead_id: leadId,
                message_type: 'followup',
                scheduled_for: scheduledFor.toISOString(),
                status: 'pending'
            })
            .select()
            .single();

        if (data) {
            const delay = scheduledFor.getTime() - Date.now();
            await this.queues.message.add(
                'process-scheduled-message',
                { scheduleId: data.id },
                { delay }
            );
        }
    }

    async logDMResult(campaignId, accountId, targetUsername, message, result, infiniteCampaignId = null) {
        let status = 'failed';
        if (result.success) {
            status = 'sent';
        } else if (result.shouldSkip) {
            status = 'skipped';
        }

        const logEntry = {
            campaign_id: campaignId,
            account_id: accountId,
            target_username: targetUsername,
            message_sent: message,
            status: status,
            error_message: result.success ? null : result.error,
            skip_reason: result.shouldSkip ? result.skipReason : null,
            sent_at: new Date().toISOString()
        };

        // Add infinite campaign ID if present
        if (infiniteCampaignId) {
            logEntry.infinite_campaign_id = infiniteCampaignId;
        }

        const { error } = await supabase
            .from('dm_logs')
            .insert(logEntry);

        if (error) {
            console.error(`[Worker ${this.workerId}] Error logging DM result:`, error);
        }

        // Update campaign progress (throttled to every 10 messages)
        // Only for regular campaigns, not infinite campaigns
        if (campaignId && !infiniteCampaignId) {
            await this.updateCampaignProgressFromLogs(campaignId);
        }
    }

    // Update campaign progress by querying dm_logs (throttled)
    async updateCampaignProgressFromLogs(campaignId) {
        try {
            // Get campaign total_leads and user info
            const { data: campaign } = await supabase
                .from('campaigns')
                .select('total_leads, status, user_id, users!campaigns_user_id_fkey(email), name, completion_email_sent')
                .eq('id', campaignId)
                .single();

            if (!campaign || !campaign.total_leads) {
                return; // Skip if campaign not found or no leads
            }

            // Get stats from dm_logs
            const { data: logs } = await supabase
                .from('dm_logs')
                .select('status')
                .eq('campaign_id', campaignId);

            if (!logs) return;

            const sent = logs.filter(log => log.status === 'sent').length;
            const failed = logs.filter(log => log.status === 'failed').length;
            const skipped = logs.filter(log => log.status === 'skipped').length;
            const total = campaign.total_leads;
            const processed = sent + failed + skipped;

            // Log campaign progress
            console.log(`[CampaignProgress] ${campaign.name} (${campaignId})`);
            console.log(`  → Sent: ${sent}, Failed: ${failed}, Skipped: ${skipped}`);
            console.log(`  → Processed: ${processed}/${total}`);

            // Check if campaign is complete
            const isComplete = processed >= total;

            if (isComplete) {
                console.log(`  → ✓ Campaign complete! Updating status to 'completed'`);
            } else {
                console.log(`  → Campaign still in progress (${processed}/${total})`);
            }

            // Only update every 10 messages or when complete
            if (sent % 10 === 0 || isComplete) {
                await this.updateCampaignProgress(
                    campaignId,
                    'sending_messages',
                    sent,
                    failed,
                    skipped,
                    total,
                    isComplete ? `Campaign completed: ${sent}/${total} sent` : `Sending DMs... ${sent}/${total} sent`
                );
            }

            // If campaign just completed, update status and send notification
            // Check both 'running' status AND if we haven't sent the completion email yet
            const shouldSendCompletionEmail = isComplete &&
                                             !campaign.completion_email_sent &&
                                             ['running', 'queued'].includes(campaign.status);

            if (shouldSendCompletionEmail) {
                console.log(`[Worker ${this.workerId}] Campaign ${campaignId} completed - updating status and sending notification`);

                // Update campaign status to completed and mark email as sent
                await supabase
                    .from('campaigns')
                    .update({
                        status: 'completed',
                        completed_at: new Date().toISOString(),
                        completion_email_sent: true
                    })
                    .eq('id', campaignId);

                // Send completion email notification
                try {
                    const stats = { sent, failed, skipped, total };
                    const userEmail = campaign.users?.email;

                    if (userEmail) {
                        await emailService.sendDMCampaignCompletedNotification(
                            { id: campaignId, name: campaign.name },
                            stats,
                            userEmail
                        );
                        console.log(`[Worker ${this.workerId}] Sent completion email for campaign ${campaignId} to ${userEmail}`);
                    } else {
                        console.warn(`[Worker ${this.workerId}] No user email found for campaign ${campaignId}`);
                    }
                } catch (emailError) {
                    console.error(`[Worker ${this.workerId}] Failed to send completion email for campaign ${campaignId}:`, emailError);
                    // Mark email as not sent so we can retry
                    await supabase
                        .from('campaigns')
                        .update({ completion_email_sent: false })
                        .eq('id', campaignId);
                }
            }
        } catch (error) {
            console.error(`Failed to update campaign progress from logs:`, error);
        }
    }

    async start() {
        const PORT = process.env.WORKER_PORT || 3001;

        this.app.listen(PORT, () => {
            console.log(`Container Worker ${this.workerId} listening on port ${PORT}`);
        });

        // Initialize session manager
        await this.sessionManager.initialize();
        this.twitterDM.setSessionManager(this.sessionManager, true);

        console.log(`Container Worker ${this.workerId} started with concurrency:`, this.concurrency);

        // Register worker in distributed mode
        if (process.env.DISTRIBUTED_MODE === 'true' && process.env.NODE_TYPE === 'worker') {
            try {
                const capabilities = process.env.WORKER_CAPABILITIES
                    ? JSON.parse(process.env.WORKER_CAPABILITIES)
                    : { scraping: true, dm: true, platforms: ['twitter', 'instagram'] };

                await workerRegistry.registerWorker({
                    workerId: this.workerId,
                    nodeType: 'worker',
                    capabilities: capabilities,
                    maxConcurrentJobs: parseInt(process.env.MAX_CONCURRENT_JOBS || '3', 10)
                });

                console.log(`[Worker-${this.workerId}] Registered in distributed cluster`);
            } catch (error) {
                console.error(`[Worker-${this.workerId}] Failed to register:`, error.message);
                // Don't crash - worker can still process jobs even if registration fails
            }
        } else {
            console.log(`[Worker-${this.workerId}] Running in standalone mode (DISTRIBUTED_MODE not enabled)`);
        }
    }

    async shutdown() {
        console.log(`Container Worker ${this.workerId} shutting down...`);

        // Stop DM Scheduler
        dmScheduler.stop();

        // Stop heartbeat if in distributed mode
        if (process.env.DISTRIBUTED_MODE === 'true') {
            try {
                // Update worker status to offline before shutting down
                await supabase
                    .from('worker_nodes')
                    .update({ status: 'offline' })
                    .eq('worker_id', this.workerId);

                console.log(`[Worker-${this.workerId}] Marked as offline in registry`);
            } catch (error) {
                console.error(`[Worker-${this.workerId}] Failed to update status:`, error.message);
            }
        }

        // Close queues
        await Promise.all(Object.values(this.queues).map(queue => queue.close()));

        // Cleanup sessions
        await this.sessionManager.cleanup();

        // Close redis connections for locking
        await this.accountLockManager.disconnect();
        if (this.redisClient.status !== 'end') {
            await this.redisClient.quit().catch(() => {});
        }

        process.exit(0);
    }
}

// Initialize and start worker
const worker = new ContainerWorker();

// Graceful shutdown
process.on('SIGTERM', () => worker.shutdown());
process.on('SIGINT', () => worker.shutdown());

// Handle uncaught exceptions - ignore known Playwright shared_worker errors
process.on('uncaughtException', async (error) => {
    // Ignore Playwright shared_worker errors - these are expected and handled by fallback
    const errorMessage = error.message || error.toString();
    const isSharedWorkerError = errorMessage.includes('shared_worker') || errorMessage.includes('targetInfo');

    if (isSharedWorkerError) {
        console.log('[Worker] Ignoring known Playwright shared_worker error (handled by fallback)');
        return; // Don't kill the process for this known error
    }

    // For other uncaught exceptions, log and exit
    console.error('[Worker] Uncaught Exception:', error);
    await worker.shutdown();
});

// Start the worker
worker.start().then(() => {
    // DISABLED: Legacy Instagram DM Scheduler (focusing on LinkedIn Intent now)
    // if (process.env.EXECUTION_MODE === 'fargate') {
    //     console.log('[ContainerWorker] Starting DM Scheduler in Fargate mode...');
    //     dmScheduler.start();
    // } else {
    //     console.log('[ContainerWorker] DM Scheduler disabled - not in Fargate mode');
    // }
    console.log('[ContainerWorker] DM Scheduler disabled - focusing on LinkedIn Intent');
}).catch(error => {
    console.error('Failed to start container worker:', error);
    process.exit(1);
});

export { ContainerWorker };
