// src/services/workflows/dmEngine.js - Continuous DM Sending Engine
// Consumer component of the producer-consumer model

import { supabase } from '../../config/supabase.js';
import { JobRouter } from '../multiPlatform/jobRouter.js';
import leadPoolService from './leadPoolService.js';
import deduplicationService from './deduplicationService.js';
import rateLimiter from './rateLimiter.js';
import quotaManager from '../infiniteOutreach/quotaManager.js';
import loopCoordinator from '../infiniteOutreach/loopCoordinator.js';

class DMEngine {
    constructor() {
        this.jobRouter = new JobRouter();
        this.activeEngines = new Map(); // workflowId -> { campaignId, intervalId, stats }
        this.sendingRates = new Map(); // workflowId -> { messagesPerHour, lastSent }
    }

    /**
     * Start continuous DM engine for a workflow
     * @param {Object} workflow - Workflow object
     * @returns {Promise<Object>} DM engine info
     */
    async startDMEngine(workflow) {
        try {
            console.log(`[DMEngine] Starting DM engine for workflow ${workflow.id}`);

            // Check if engine already running
            if (this.activeEngines.has(workflow.id)) {
                console.log(`[DMEngine] DM engine already running for workflow ${workflow.id}`);
                return this.activeEngines.get(workflow.id);
            }

            // Validate DM configuration
            if (!workflow.dm_config || !workflow.dm_config.enabled) {
                throw new Error('DM configuration not enabled for this workflow');
            }

            // Calculate sending rate (messages per hour)
            const sendingRate = this.calculateSendingRate(workflow);

            console.log(`[DMEngine] Calculated sending rate: ${sendingRate} messages/hour for workflow ${workflow.id}`);

            // Update workflow with sending rate
            await supabase
                .from('workflows')
                .update({ dm_sending_rate: sendingRate })
                .eq('id', workflow.id);

            // Check if pool has enough leads to start
            const poolHealth = await leadPoolService.getPoolHealth(workflow.id);
            const minLeadsToStart = workflow.dm_config.start_after_leads || 50;

            if (poolHealth.current_size < minLeadsToStart) {
                console.log(`[DMEngine] Not enough leads in pool (${poolHealth.current_size}/${minLeadsToStart}). Waiting for scraper to fill pool...`);
                return {
                    status: 'waiting_for_leads',
                    current_pool_size: poolHealth.current_size,
                    min_required: minLeadsToStart
                };
            }

            // Start sending loop
            const engineInfo = {
                workflow_id: workflow.id,
                sending_rate: sendingRate,
                messages_per_minute: sendingRate / 60,
                start_time: new Date(),
                total_sent: 0,
                status: 'running'
            };

            // Calculate interval (in milliseconds)
            // If rate is 60/hour, send 1 per minute = 60000ms interval
            const intervalMs = Math.round((60 / sendingRate) * 60 * 1000);

            console.log(`[DMEngine] Starting send interval: ${intervalMs}ms (${sendingRate}/hour)`);

            // Start interval for sending DMs
            const intervalId = setInterval(
                () => this.sendBatch(workflow),
                intervalMs
            );

            engineInfo.intervalId = intervalId;
            this.activeEngines.set(workflow.id, engineInfo);

            console.log(`[DMEngine] DM engine started for workflow ${workflow.id}`);

            return engineInfo;

        } catch (error) {
            console.error(`[DMEngine] Error starting DM engine:`, error);
            throw error;
        }
    }

    /**
     * Calculate sending rate to achieve daily target accounting for delivery rate
     * @param {Object} workflow - Workflow object
     * @returns {number} Messages per hour
     */
    calculateSendingRate(workflow) {
        // Get daily target
        const dailyTarget = workflow.target_period === 'daily'
            ? (workflow.target_leads_min + workflow.target_leads_max) / 2
            : ((workflow.target_leads_min + workflow.target_leads_max) / 2) / 7;

        // Account for 20% delivery rate -> send 5x to get actual target delivered
        const DELIVERY_RATE = 0.20;
        const sendingTarget = dailyTarget / DELIVERY_RATE;

        // Get DM config limits
        const dailyLimit = workflow.dm_config?.daily_limit || sendingTarget;

        // Use the lower of calculated target or daily limit
        const actualDailyTarget = Math.min(sendingTarget, dailyLimit);

        // Get schedule (hours active per day)
        const schedule = workflow.dm_config?.schedule || {
            timeFrom: '09:00',
            timeTo: '17:00',
            activeDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']
        };

        // Calculate active hours per day
        const activeHoursPerDay = this.calculateActiveHours(schedule.timeFrom, schedule.timeTo);

        // Calculate active days per week
        const activeDaysPerWeek = schedule.activeDays?.length || 5;

        // Adjust for active days (e.g., if only 5 days/week, need to send more per day)
        const dailyTargetAdjusted = actualDailyTarget * (7 / activeDaysPerWeek);

        // Messages per hour = daily target / active hours
        const messagesPerHour = dailyTargetAdjusted / activeHoursPerDay;

        return Math.round(messagesPerHour * 10) / 10; // Round to 1 decimal
    }

    /**
     * Calculate active hours from time range
     * @param {string} timeFrom - Start time (HH:MM)
     * @param {string} timeTo - End time (HH:MM)
     * @returns {number} Hours
     */
    calculateActiveHours(timeFrom, timeTo) {
        const [fromHour, fromMin] = timeFrom.split(':').map(Number);
        const [toHour, toMin] = timeTo.split(':').map(Number);

        const fromMinutes = fromHour * 60 + fromMin;
        const toMinutes = toHour * 60 + toMin;

        const diffMinutes = toMinutes - fromMinutes;
        return diffMinutes / 60;
    }

    /**
     * Send a batch of DMs (called by interval)
     * @param {Object} workflow - Workflow object
     */
    async sendBatch(workflow) {
        try {
            const engineInfo = this.activeEngines.get(workflow.id);
            if (!engineInfo) return;

            // Check if we're in active hours
            if (!this.isInActiveHours(workflow.dm_config.schedule)) {
                console.log(`[DMEngine] Outside active hours for workflow ${workflow.id}`);
                return;
            }

            // Check account warmup limits
            const canSend = await this.checkWarmupLimits(workflow.account_id);
            if (!canSend) {
                console.log(`[DMEngine] Account warmup limits reached for workflow ${workflow.id}`);
                return;
            }

            // Pull leads from pool (1 at a time for steady flow)
            const leads = await leadPoolService.consumeLeadsFromPool(workflow.id, 1);

            if (leads.length === 0) {
                console.log(`[DMEngine] No leads available in pool for workflow ${workflow.id}`);
                return;
            }

            const lead = leads[0];

            // Check deduplication (exclude previously messaged)
            if (workflow.dm_config.exclude_previously_messaged) {
                const alreadyMessaged = await deduplicationService.checkIfMessaged(
                    workflow.account_id,
                    lead.lead_username,
                    workflow.dm_config.exclude_scope
                );

                if (alreadyMessaged) {
                    console.log(`[DMEngine] Lead ${lead.lead_username} already messaged, skipping`);
                    await leadPoolService.markLeadAsSkipped(lead.id, 'already_messaged');
                    return;
                }
            }

            // Queue DM job
            await this.queueDMJob(workflow, lead);

            // Update stats
            engineInfo.total_sent++;
            engineInfo.last_sent_at = new Date();

            // Update sending rate tracking
            this.updateSendingRateTracking(workflow.id);

            console.log(`[DMEngine] Sent DM to ${lead.lead_username} for workflow ${workflow.id} (total: ${engineInfo.total_sent})`);

        } catch (error) {
            console.error(`[DMEngine] Error in sendBatch:`, error);
        }
    }

    /**
     * Queue DM job for a lead
     * @param {Object} workflow - Workflow object
     * @param {Object} lead - Lead from pool
     */
    async queueDMJob(workflow, lead) {
        try {
            // Get or create DM campaign for this workflow
            let dmCampaign = await this.getOrCreateDMCampaign(workflow);

            // Select message template (randomize)
            const messageTemplates = workflow.dm_config.message_templates || [];
            const template = messageTemplates[Math.floor(Math.random() * messageTemplates.length)];

            // Personalize message
            const personalizedMessage = this.personalizeMessage(template, lead);

            // Get current hourly and daily counts for rate limiting context
            const hourlyCount = await rateLimiter.getHourlyCount(workflow.account_id);
            const dailyCount = await rateLimiter.getDailyCount(workflow.account_id);

            // Create DM log entry (status='queued')
            const { data: dmLog, error: dmLogError } = await supabase
                .from('dm_logs')
                .insert({
                    campaign_id: dmCampaign.id,
                    workflow_id: workflow.id,
                    account_id: workflow.account_id,
                    target_username: lead.lead_username,
                    target_platform_id: lead.lead_platform_id || 'twitter',
                    lead_pool_id: lead.id,
                    message_sent: personalizedMessage,
                    message_template_id: null, // For A/B testing (Phase 4)
                    status: 'queued',
                    hourly_count: hourlyCount,
                    daily_count: dailyCount
                })
                .select()
                .single();

            if (dmLogError) {
                console.error('[DMEngine] Error creating DM log:', dmLogError);
                // Continue anyway - logging failure shouldn't block DM sending
            }

            // Create DM job payload
            const dmJobPayload = {
                campaign_id: dmCampaign.id,
                workflow_id: workflow.id,
                account_id: workflow.account_id,
                target_username: lead.lead_username,
                message: personalizedMessage,
                lead_pool_id: lead.id,
                dm_log_id: dmLog?.id || null, // Add dm_log_id for tracking
                platform: lead.lead_platform_id || 'twitter',
                userId: workflow.user_id
            };

            // Queue via job router
            await this.jobRouter.queueDMJob(dmJobPayload);

            console.log(`[DMEngine] Queued DM job for ${lead.lead_username} (dm_log: ${dmLog?.id})`);

            // Increment rate limiter cache
            if (dmLog?.id) {
                rateLimiter.incrementCount(workflow.account_id);
            }

            // NEW: Infinite Outreach - Decrement quota if this workflow belongs to an infinite campaign
            if (workflow.infinite_campaign_id) {
                try {
                    const quotaResult = await quotaManager.decrementQuota(workflow.infinite_campaign_id, 1);

                    // Update dm_log with infinite campaign tracking
                    if (dmLog?.id) {
                        await supabase
                            .from('dm_logs')
                            .update({
                                infinite_campaign_id: workflow.infinite_campaign_id
                            })
                            .eq('id', dmLog.id);
                    }

                    console.log(`[DMEngine] Infinite Campaign ${workflow.infinite_campaign_id}: Quota decremented. Remaining: ${quotaResult.remaining}`);

                    // Check if quota met - stop campaign if needed
                    if (quotaResult.met) {
                        console.log(`[DMEngine] Infinite Campaign ${workflow.infinite_campaign_id}: Quota met. Stopping campaign...`);
                        await loopCoordinator.stopCampaign(workflow.infinite_campaign_id, 'quota_met');
                    }
                } catch (quotaError) {
                    console.error(`[DMEngine] Error handling infinite campaign quota:`, quotaError);
                    // Don't throw - quota tracking failure shouldn't block DM sending
                }
            }

        } catch (error) {
            console.error(`[DMEngine] Error queueing DM job:`, error);
            await leadPoolService.markLeadAsFailed(lead.id, error.message);
        }
    }

    /**
     * Get existing or create new DM campaign for workflow
     * @param {Object} workflow - Workflow object
     * @returns {Promise<Object>} Campaign object
     */
    async getOrCreateDMCampaign(workflow) {
        try {
            // Check if there's an active DM campaign for this workflow
            const { data: existingCampaign } = await supabase
                .from('campaigns')
                .select('*')
                .eq('user_id', workflow.user_id)
                .eq('account_id', workflow.account_id)
                .eq('status', 'running')
                .eq('metadata->>workflow_id', workflow.id)
                .single();

            if (existingCampaign) {
                return existingCampaign;
            }

            // Create new DM campaign
            const { data: newCampaign, error } = await supabase
                .from('campaigns')
                .insert({
                    user_id: workflow.user_id,
                    account_id: workflow.account_id,
                    platform_id: workflow.platform_id,
                    name: `Workflow DM: ${workflow.name}`,
                    sequences: {
                        messages: workflow.dm_config.message_templates,
                        followUpEnabled: false
                    },
                    schedule: workflow.dm_config.schedule,
                    status: 'running',
                    run_immediately: 'true',
                    target_count: workflow.dm_config.daily_limit || 100,
                    messages_sent: 0,
                    response_count: 0,
                    metadata: {
                        workflow_id: workflow.id,
                        continuous_mode: true,
                        auto_created: true
                    }
                })
                .select()
                .single();

            if (error) throw error;

            console.log(`[DMEngine] Created new DM campaign ${newCampaign.id} for workflow ${workflow.id}`);

            return newCampaign;

        } catch (error) {
            console.error(`[DMEngine] Error getting/creating DM campaign:`, error);
            throw error;
        }
    }

    /**
     * Personalize message template with lead data
     * @param {string} template - Message template
     * @param {Object} lead - Lead object
     * @returns {string} Personalized message
     */
    personalizeMessage(template, lead) {
        let message = template;

        // Extract first name from display name
        const firstName = this.extractFirstName(lead.lead_display_name || lead.lead_username);

        // Replace placeholders
        message = message.replace(/\{username\}/gi, lead.lead_username);
        message = message.replace(/\{displayname\}/gi, lead.lead_display_name || lead.lead_username);
        message = message.replace(/\{firstname(?::([^}]+))?\}/gi, (match, fallback) => {
            return firstName || fallback || 'there';
        });

        return message;
    }

    /**
     * Extract first name from full name
     * @param {string} fullName - Full name
     * @returns {string} First name
     */
    extractFirstName(fullName) {
        if (!fullName) return '';
        const parts = fullName.trim().split(/\s+/);
        return parts[0] || '';
    }

    /**
     * Check if current time is within active hours
     * @param {Object} schedule - Schedule config
     * @returns {boolean} True if in active hours
     */
    isInActiveHours(schedule) {
        if (!schedule) return true;

        const now = new Date();
        const currentDay = now.toLocaleDateString('en-US', { weekday: 'lowercase' });

        // Check if today is an active day
        const activeDays = schedule.activeDays || [];
        if (!activeDays.includes(currentDay)) {
            return false;
        }

        // Check if current time is within time range
        const currentTime = now.getHours() * 60 + now.getMinutes();
        const [fromHour, fromMin] = (schedule.timeFrom || '00:00').split(':').map(Number);
        const [toHour, toMin] = (schedule.timeTo || '23:59').split(':').map(Number);

        const fromTime = fromHour * 60 + fromMin;
        const toTime = toHour * 60 + toMin;

        return currentTime >= fromTime && currentTime <= toTime;
    }

    /**
     * Check account warmup limits
     * @param {string} accountId - Account UUID
     * @returns {Promise<boolean>} True if can send
     */
    async checkWarmupLimits(accountId) {
        try {
            const { data: account } = await supabase
                .from('social_accounts')
                .select('warmup_settings')
                .eq('id', accountId)
                .single();

            if (!account || !account.warmup_settings) {
                return true; // No warmup settings, allow sending
            }

            const warmup = account.warmup_settings;
            const remainingMessages = warmup.remainingLimits?.messages || 0;
            const canSendMore = warmup.remainingLimits?.canSendMore !== false;

            return canSendMore && remainingMessages > 0;

        } catch (error) {
            console.error(`[DMEngine] Error checking warmup limits:`, error);
            return true; // Allow sending on error
        }
    }

    /**
     * Update sending rate tracking
     * @param {string} workflowId - Workflow UUID
     */
    updateSendingRateTracking(workflowId) {
        const existing = this.sendingRates.get(workflowId) || { count: 0, startTime: new Date() };

        existing.count++;
        existing.lastSent = new Date();

        // Calculate actual messages per hour
        const elapsedHours = (existing.lastSent - existing.startTime) / (1000 * 60 * 60);
        existing.actualRate = elapsedHours > 0 ? existing.count / elapsedHours : 0;

        this.sendingRates.set(workflowId, existing);
    }

    /**
     * Stop DM engine for workflow
     * @param {string} workflowId - Workflow UUID
     */
    async stopDMEngine(workflowId) {
        try {
            const engineInfo = this.activeEngines.get(workflowId);
            if (!engineInfo) {
                console.log(`[DMEngine] No active engine for workflow ${workflowId}`);
                return;
            }

            console.log(`[DMEngine] Stopping DM engine for workflow ${workflowId}`);

            // Clear interval
            if (engineInfo.intervalId) {
                clearInterval(engineInfo.intervalId);
            }

            // Remove from active engines
            this.activeEngines.delete(workflowId);
            this.sendingRates.delete(workflowId);

            console.log(`[DMEngine] Stopped DM engine for workflow ${workflowId}`);

        } catch (error) {
            console.error(`[DMEngine] Error stopping DM engine:`, error);
        }
    }

    /**
     * Get engine status
     * @param {string} workflowId - Workflow UUID
     * @returns {Object|null} Engine info or null
     */
    getEngineStatus(workflowId) {
        const engineInfo = this.activeEngines.get(workflowId);
        if (!engineInfo) return null;

        const rateTracking = this.sendingRates.get(workflowId);

        return {
            ...engineInfo,
            actual_sending_rate: rateTracking?.actualRate || 0,
            uptime_hours: ((new Date() - engineInfo.start_time) / (1000 * 60 * 60)).toFixed(2)
        };
    }

    /**
     * Get all active engines
     * @returns {Array} Array of active engine info
     */
    getAllActiveEngines() {
        const engines = [];
        for (const [workflowId] of this.activeEngines.entries()) {
            engines.push(this.getEngineStatus(workflowId));
        }
        return engines;
    }
}

// Singleton instance
const dmEngine = new DMEngine();

export default dmEngine;
