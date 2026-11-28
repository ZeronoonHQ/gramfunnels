// src/services/messaging/dmScheduler.js - DM Scheduler Service
// Polls campaign_schedule table and routes pending DMs through JobRouter to Fargate

import cron from 'node-cron';
import { supabase } from '../../config/supabase.js';
import jobRouter from '../multiPlatform/jobRouter.js';
import { LockAwareRetryStrategy } from './lockAwareScheduler.js';
import AWS from 'aws-sdk';

class DMScheduler {
    constructor() {
        this.isRunning = false;
        this.cronJob = null;
        this.processingInterval = '* * * * *'; // Every minute
        this.batchSize = 50; // Process up to 50 schedules per run

        // DynamoDB client for lock status checking
        this.dynamodb = new AWS.DynamoDB.DocumentClient({
            region: process.env.AWS_REGION || 'us-east-1'
        });
        this.lockTable = process.env.LOCK_TABLE || 'session-locks';
    }

    /**
     * Start the DM scheduler
     * Runs every minute to check for pending scheduled DMs
     */
    start() {
        if (this.isRunning) {
            console.log('[DM Scheduler] Already running');
            return;
        }

        // Run every minute
        this.cronJob = cron.schedule(this.processingInterval, async () => {
            await this.processScheduledDMs();
        });

        this.isRunning = true;
        console.log('[DM Scheduler] ✓ Started - polling every minute');

        // Run immediately on startup
        console.log('[DM Scheduler] Running initial check...');
        this.processScheduledDMs();
    }

    /**
     * Stop the scheduler
     */
    stop() {
        if (this.cronJob) {
            this.cronJob.stop();
            this.isRunning = false;
            console.log('[DM Scheduler] Stopped');
        }
    }

    /**
     * Process all pending scheduled DMs that are due
     */
    async processScheduledDMs() {
        const startTime = Date.now();
        const now = new Date().toISOString();

        // Show polling info
        console.log(`[DM Scheduler] 🔍 Polling for scheduled DMs (${new Date().toLocaleTimeString()})`);
        console.log(`[DM Scheduler] Query: status='pending' AND scheduled_for <= '${now}'`);

        try {
            // Query pending schedules that are due
            const { data: schedules, error } = await supabase
                .from('campaign_schedule')
                .select(`
                    *,
                    campaign_leads(*),
                    campaigns(
                        *,
                        social_accounts(*, platforms(*)),
                        message_templates(*)
                    )
                `)
                .eq('status', 'pending')
                .lte('scheduled_for', now)
                .order('scheduled_for', { ascending: true })
                .limit(this.batchSize);

            if (error) {
                console.error('[DM Scheduler] Error fetching schedules:', error);
                return;
            }

            if (!schedules || schedules.length === 0) {
                // Show why nothing was found
                console.log(`[DM Scheduler] No schedules due at ${new Date().toLocaleTimeString()}`);

                // Query to see if there ARE pending schedules, just not due yet
                const { data: futureSchedules } = await supabase
                    .from('campaign_schedule')
                    .select('scheduled_for, campaign_leads(username)')
                    .eq('status', 'pending')
                    .gt('scheduled_for', now)
                    .order('scheduled_for', { ascending: true })
                    .limit(5);

                if (futureSchedules && futureSchedules.length > 0) {
                    console.log(`[DM Scheduler] Found ${futureSchedules.length} pending schedule(s) not yet due:`);
                    futureSchedules.forEach((s, i) => {
                        const scheduledFor = new Date(s.scheduled_for);
                        const minutesUntil = Math.round((scheduledFor - new Date()) / 60000);
                        console.log(`  ${i + 1}. @${s.campaign_leads?.username || 'unknown'} - due in ${minutesUntil} minute(s)`);
                    });
                }

                return; // No schedules due
            }

            console.log('[DM Scheduler] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            console.log(`[DM Scheduler] Found ${schedules.length} scheduled DM(s) to process`);
            console.log('[DM Scheduler] ───────────────────────────────────────');

            // Show details of each schedule found
            schedules.forEach((schedule, idx) => {
                const scheduledFor = new Date(schedule.scheduled_for);
                const now = new Date();
                const minutesOverdue = Math.round((now - scheduledFor) / 60000);

                console.log(`  [${idx + 1}] @${schedule.campaign_leads?.username || 'unknown'}`);
                console.log(`      Campaign: ${schedule.campaigns?.name || 'unknown'} (${schedule.campaigns?.status})`);
                console.log(`      Scheduled: ${schedule.scheduled_for}`);
                console.log(`      Overdue by: ${minutesOverdue} minute(s)`);
            });

            const results = {
                routed: 0,
                cancelled: 0,
                failed: 0,
                locked: 0,
                capacity: 0
            };

            // Process each schedule
            for (const schedule of schedules) {
                const result = await this.processSingleSchedule(schedule);

                if (result === 'routed') {
                    results.routed++;
                } else if (result === 'cancelled') {
                    results.cancelled++;
                } else if (result === 'locked') {
                    results.locked++;
                } else if (result === 'capacity_error') {
                    results.capacity++;
                } else {
                    results.failed++;
                }
            }

            // Summary
            const duration = Date.now() - startTime;
            console.log('[DM Scheduler] ───────────────────────────────────────');
            console.log('[DM Scheduler] Summary:');
            console.log(`[DM Scheduler]   Routed:    ${results.routed}`);
            console.log(`[DM Scheduler]   Locked:    ${results.locked} (will retry)`);
            console.log(`[DM Scheduler]   Capacity:  ${results.capacity} (will retry)`);
            console.log(`[DM Scheduler]   Cancelled: ${results.cancelled}`);
            console.log(`[DM Scheduler]   Failed:    ${results.failed}`);
            console.log(`[DM Scheduler]   Duration:  ${duration}ms`);
            console.log('[DM Scheduler] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

        } catch (error) {
            console.error('[DM Scheduler] Fatal error:', error);
        }
    }

    /**
     * Process a single scheduled DM
     * @param {Object} schedule - Schedule record with related data
     * @returns {string} - Result status: 'routed', 'cancelled', or 'failed'
     */
    async processSingleSchedule(schedule) {
        try {
            // Extract data from schedule
            const campaign = schedule.campaigns;
            const account = campaign?.social_accounts;
            const lead = schedule.campaign_leads;

            // Validate required data
            if (!campaign) {
                console.error(`[DM Scheduler] Schedule ${schedule.id}: No campaign found`);
                await this.updateScheduleStatus(schedule.id, 'failed', 'Campaign not found');
                return 'failed';
            }

            if (!account) {
                console.error(`[DM Scheduler] Schedule ${schedule.id}: No account found`);
                await this.updateScheduleStatus(schedule.id, 'failed', 'Social account not found');
                return 'failed';
            }

            if (!lead) {
                console.error(`[DM Scheduler] Schedule ${schedule.id}: No lead found`);
                await this.updateScheduleStatus(schedule.id, 'failed', 'Campaign lead not found');
                return 'failed';
            }

            // Validate campaign is running
            if (campaign.status !== 'running') {
                // Add more detail about why schedule is being cancelled
                console.log(`[DM Scheduler] ❌ Schedule ${schedule.id}: Campaign "${campaign.name}" is not running`);
                console.log(`  → Campaign status: ${campaign.status}`);
                console.log(`  → Lead: @${lead.username}`);
                console.log(`  → Scheduled for: ${schedule.scheduled_for}`);
                console.log(`  → Action: Cancelling schedule`);

                await this.updateScheduleStatus(schedule.id, 'cancelled', `Campaign status is ${campaign.status}`);
                return 'cancelled';
            }

            // Select message template
            const template = this.selectMessageTemplate(
                campaign.message_templates,
                schedule.message_type
            );

            if (!template) {
                console.error(`[DM Scheduler] Schedule ${schedule.id}: No ${schedule.message_type} template found`);
                await this.updateScheduleStatus(schedule.id, 'failed', `No ${schedule.message_type} message template found`);
                return 'failed';
            }

            // Prepare variables for personalization
            const variables = {
                firstname: lead.profile_data?.first_name || '',
                displayName: lead.profile_data?.displayName || '',
                username: lead.username
            };

            // Route through JobRouter
            console.log(`[DM Scheduler] Routing DM to @${lead.username} (Campaign: ${campaign.name})`);

            const result = await jobRouter.routeDMJob(
                campaign.user_id,
                account.id,
                lead.username,
                template.content,
                variables,
                campaign.id,
                schedule.id  // Pass scheduleId for tracking
            );

            // Update schedule status based on routing result
            if (result.success) {
                await this.updateScheduleStatus(schedule.id, 'queued', null, {
                    mode: result.mode,
                    taskArn: result.taskArn || null,
                    taskId: result.taskId || null,
                    jobId: result.jobId || null,
                    routedAt: new Date().toISOString()
                });

                console.log(`[DM Scheduler] ✓ Routed via ${result.mode} (${result.taskArn || result.jobId})`);
                return 'routed';
            } else {
                const errorMessage = result.error || 'Unknown error';
                console.error(`[DM Scheduler] ✗ Routing failed: ${errorMessage}`);

                // Check if it's a lock conflict - keep as pending to retry with smart timing
                if (errorMessage.includes('Account') && errorMessage.includes('is locked')) {
                    const currentAttempts = schedule.attempts || 0;

                    // Get lock information from DynamoDB for smart retry
                    const lockInfo = await this.getLockInfo(account.id);

                    if (lockInfo) {
                        const lockAge = Math.floor((Date.now() - lockInfo.acquiredAt) / 1000);
                        const scheduleAge = Math.floor((Date.now() - new Date(schedule.scheduled_for).getTime()) / (1000 * 60));

                        // Check if should continue retrying
                        if (!LockAwareRetryStrategy.shouldRetry(lockAge, currentAttempts, scheduleAge)) {
                            const statusMsg = LockAwareRetryStrategy.getStatusMessage(lockAge, lockInfo.taskId);
                            console.error(`[DM Scheduler] Schedule ${schedule.id} timed out after ${scheduleAge}m - ${statusMsg}`);
                            await this.updateScheduleStatus(schedule.id, 'failed', `Account locked for too long (${scheduleAge} minutes)`);
                            return 'failed';
                        }

                        // Get smart retry delay (but scheduler polls every minute anyway)
                        const retryDelay = LockAwareRetryStrategy.getRetryDelay(lockAge, lockInfo.lockType, currentAttempts);
                        const statusMsg = LockAwareRetryStrategy.getStatusMessage(lockAge, lockInfo.taskId);

                        console.log(`[DM Scheduler] ${statusMsg}`);
                        console.log(`[DM Scheduler] Schedule ${schedule.id} will retry (attempt ${currentAttempts + 1}, next check in ${Math.floor(retryDelay / 1000)}s)`);

                        await this.updateScheduleRetry(schedule.id, currentAttempts + 1, statusMsg);
                        return 'locked';
                    }

                    // Fallback if can't get lock info
                    console.log(`[DM Scheduler] Account locked - schedule ${schedule.id} will retry (attempt ${currentAttempts + 1})`);
                    await this.updateScheduleRetry(schedule.id, currentAttempts + 1);
                    return 'locked';
                }

                // Check if it's a vCPU capacity error - keep as pending to retry later
                if (errorMessage.includes('vCPUs you can run concurrently') || errorMessage.includes('capacity')) {
                    console.log(`[DM Scheduler] Capacity limit - schedule ${schedule.id} will retry on next poll`);
                    return 'capacity_error';
                }

                // Permanent failure
                await this.updateScheduleStatus(schedule.id, 'failed', errorMessage);
                return 'failed';
            }

        } catch (error) {
            console.error('[DM Scheduler] Error processing schedule:', error);
            await this.updateScheduleStatus(schedule.id, 'failed', error.message);
            return 'failed';
        }
    }

    /**
     * Select message template by type
     * @param {Array} templates - Array of message templates
     * @param {string} messageType - Type of message (e.g., 'initial', 'followup')
     * @returns {Object|null} - Selected template or null
     */
    selectMessageTemplate(templates, messageType) {
        if (!templates || templates.length === 0) {
            return null;
        }

        // Find template matching the message type
        return templates.find(t => t.template_type === messageType);
    }

    /**
     * Update schedule status in database
     * @param {string} scheduleId - Schedule UUID
     * @param {string} status - New status
     * @param {string|null} errorMessage - Error message if failed
     * @param {Object|null} metadata - Routing metadata (mode, taskArn, jobId, etc.)
     */
    async updateScheduleStatus(scheduleId, status, errorMessage = null, metadata = null) {
        const updates = {
            status,
            updated_at: new Date().toISOString()
        };

        if (errorMessage) {
            updates.error_message = errorMessage;
        }

        if (metadata) {
            updates.routing_metadata = metadata;
        }

        const { error } = await supabase
            .from('campaign_schedule')
            .update(updates)
            .eq('id', scheduleId);

        if (error) {
            console.error(`[DM Scheduler] Error updating schedule ${scheduleId}:`, error);
        }
    }

    /**
     * Update schedule retry counter (keeps as pending for retry)
     * @param {string} scheduleId - Schedule UUID
     * @param {number} attempts - Number of attempts
     * @param {string} statusMessage - User-friendly status message
     */
    async updateScheduleRetry(scheduleId, attempts, statusMessage = null) {
        const updates = {
            attempts,
            updated_at: new Date().toISOString(),
            error_message: statusMessage || `Account locked, retry attempt ${attempts}`
        };

        const { error } = await supabase
            .from('campaign_schedule')
            .update(updates)
            .eq('id', scheduleId);

        if (error) {
            console.error(`[DM Scheduler] Error updating schedule retry ${scheduleId}:`, error);
        }
    }

    /**
     * Get current lock information from DynamoDB
     * @param {string} accountId - Account UUID
     * @returns {Promise<Object|null>} - Lock data or null
     */
    async getLockInfo(accountId) {
        try {
            const result = await this.dynamodb.get({
                TableName: this.lockTable,
                Key: { accountId }
            }).promise();

            return result.Item || null;
        } catch (error) {
            console.error(`[DM Scheduler] Error getting lock info for ${accountId}:`, error);
            return null;
        }
    }

    /**
     * Get scheduler status
     * @returns {Object} Status information
     */
    getStatus() {
        return {
            running: this.isRunning,
            interval: this.processingInterval,
            batchSize: this.batchSize,
            nextRun: this.cronJob?.nextDate?.()?.toISOString() || null
        };
    }

    /**
     * Get statistics about scheduled DMs
     * @returns {Promise<Object>} Statistics
     */
    async getStatistics() {
        try {
            const { data: stats } = await supabase
                .from('campaign_schedule')
                .select('status');

            if (!stats) {
                return null;
            }

            // Count by status
            const byStatus = stats.reduce((acc, s) => {
                acc[s.status] = (acc[s.status] || 0) + 1;
                return acc;
            }, {});

            // Get overdue schedules
            const now = new Date().toISOString();
            const { data: overdue } = await supabase
                .from('campaign_schedule')
                .select('id')
                .eq('status', 'pending')
                .lt('scheduled_for', now);

            return {
                total: stats.length,
                byStatus,
                overdue: overdue?.length || 0,
                scheduler: this.getStatus()
            };

        } catch (error) {
            console.error('[DM Scheduler] Error getting statistics:', error);
            return null;
        }
    }
}

// Export singleton instance
export default new DMScheduler();
