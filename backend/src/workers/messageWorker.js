// src/workers/messageWorker.js - Queue worker for processing scheduled DM messages

import Bull from 'bull';
import { supabase } from '../config/supabase.js';
import Redis from 'ioredis';
import { AccountLockManager } from '../utils/accountLockManager.js';

// Initialize the message queue
const messageQueue = new Bull('message-scheduling', process.env.REDIS_URL || 'redis://localhost:6379');

// Initialize Redis client for account locking
const redisClient = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

const lockManager = new AccountLockManager(redisClient, {
    workerId: process.env.WORKER_ID || `worker-${process.pid}`,
    lockTimeout: parseInt(process.env.ACCOUNT_LOCK_TIMEOUT || '180', 10)
});

// Process scheduled messages
messageQueue.process('process-scheduled-message', async (job) => {
    const { scheduleId } = job.data;
    let accountLock = null;

    try {
        console.log(`Processing scheduled message with schedule ID: ${scheduleId}`);

        // Get schedule details with campaign and account info
        const { data: schedule, error: scheduleError } = await supabase
            .from('campaign_schedule')
            .select(`
                *,
                campaigns!campaign_schedule_campaign_id_fkey (
                    *,
                    social_accounts!campaigns_account_id_fkey (
                        id,
                        username,
                        auth_data,
                        proxy_url,
                        status
                    ),
                    message_templates (
                        template_type,
                        template_index,
                        content
                    )
                ),
                campaign_leads!campaign_schedule_lead_id_fkey (
                    id,
                    username,
                    profile_data
                )
            `)
            .eq('id', scheduleId)
            .single();

        if (scheduleError || !schedule) {
            throw new Error(`Schedule not found: ${scheduleError?.message || 'Unknown error'}`);
        }

        // Check if already processed
        if (schedule.status !== 'pending') {
            console.log(`Schedule ${scheduleId} already processed with status: ${schedule.status}`);
            return { success: true, message: 'Already processed' };
        }

        // Check if campaign is still running
        if (schedule.campaigns.status !== 'running') {
            console.log(`Campaign ${schedule.campaign_id} is not running (${schedule.campaigns.status}), skipping message`);

            // Update schedule status
            await supabase
                .from('campaign_schedule')
                .update({
                    status: 'cancelled',
                    processed_at: new Date().toISOString(),
                    error_message: `Campaign not running (${schedule.campaigns.status})`
                })
                .eq('id', scheduleId);

            return { success: true, message: 'Campaign not running' };
        }

        // Check if account is active
        if (schedule.campaigns.social_accounts.status !== 'active') {
            throw new Error(`Account ${schedule.campaigns.account_id} is not active`);
        }

        // Acquire lock for this account to prevent concurrent access
        const accountId = schedule.campaigns.account_id;
        const lockResult = await lockManager.acquireLock(accountId);

        if (!lockResult.success) {
            // Another worker is using this account, requeue the job
            console.log(`Account ${accountId} is locked by ${lockResult.lockedBy}, requeueing job`);

            // Throw error to requeue (Bull will automatically retry based on settings)
            throw new Error(`Account ${accountId} is currently locked by another worker. Will retry.`);
        }

        accountLock = lockResult;
        
        // Get message template
        const templates = schedule.campaigns.message_templates || [];
        const initialTemplates = templates.filter(t => t.template_type === 'initial');

        if (!initialTemplates.length) {
            throw new Error('No message templates found for campaign');
        }

        // Select message template (randomly from initial templates)
        const template = initialTemplates[Math.floor(Math.random() * initialTemplates.length)];
        let message = template.content;

        // Personalize message
        const lead = schedule.campaign_leads;
        const profileData = lead.profile_data || {};

        // Handle {firstname:fallback} syntax (e.g., {firstname:buddy}, {firstname:legend}, {firstname:there})
        // This allows users to specify a fallback value inline
        const firstnameWithFallbackRegex = /\{firstname:([^}]+)\}/gi;
        if (profileData.firstName) {
            // Replace {firstname:fallback} with actual firstName, ignoring the fallback
            message = message.replace(firstnameWithFallbackRegex, profileData.firstName);
            // Also replace simple {firstName} tags
            message = message.replace(/\{firstName\}/gi, profileData.firstName);
        } else {
            // Replace {firstname:fallback} with the fallback value
            message = message.replace(firstnameWithFallbackRegex, (match, fallback) => fallback);
            // Remove simple {firstName} tags if no firstName available
            message = message.replace(/\{firstName\}/gi, '');
        }

        // Handle {displayname:fallback} syntax
        const displaynameWithFallbackRegex = /\{displayname:([^}]+)\}/gi;
        if (profileData.displayName) {
            // Replace {displayname:fallback} with actual displayName, ignoring the fallback
            message = message.replace(displaynameWithFallbackRegex, profileData.displayName);
            // Also replace simple {displayname} tags
            message = message.replace(/\{displayname\}/gi, profileData.displayName);
        } else {
            // Replace {displayname:fallback} with the fallback value
            message = message.replace(displaynameWithFallbackRegex, (match, fallback) => fallback);
            // Replace simple {displayname} tags with username as fallback
            message = message.replace(/\{displayname\}/gi, lead.username);
        }

        // Handle {username:fallback} syntax (though username should always be available)
        const usernameWithFallbackRegex = /\{username:([^}]+)\}/gi;
        if (lead.username) {
            // Replace {username:fallback} with actual username, ignoring the fallback
            message = message.replace(usernameWithFallbackRegex, lead.username);
            // Also replace simple {username} tags
            message = message.replace(/\{username\}/g, lead.username);
        } else {
            // Replace {username:fallback} with the fallback value (edge case)
            message = message.replace(usernameWithFallbackRegex, (match, fallback) => fallback);
            // Remove simple {username} tags if no username available (should never happen)
            message = message.replace(/\{username\}/g, '');
        }

        // Clean up message
        message = message.replace(/\s+/g, ' ').trim();
        
        // Update schedule status to processing
        await supabase
            .from('campaign_schedule')
            .update({ 
                status: 'processing',
                processed_at: new Date().toISOString()
            })
            .eq('id', scheduleId);
        
        // Send the DM
        console.log(`Sending DM to @${lead.username}: ${message.substring(0, 50)}...`);

        // NOTE: This worker should not handle Twitter DMs directly
        // Twitter DMs are handled by containerWorker (twitter-dm-queue) with Playwright
        // This is here for legacy compatibility only
        throw new Error('Twitter DMs must be processed through containerWorker (twitter-dm-queue). This queue (message-scheduling) should not receive Twitter DM jobs.');
        
        // Update schedule with result
        const scheduleUpdate = {
            status: 'failed',
            error_message: dmResult.success ? null : dmResult.error,
            sent_at: null,
            skip_reason: null
        };

        if (dmResult.success) {
            scheduleUpdate.status = 'sent';
            scheduleUpdate.sent_at = new Date().toISOString();
        } else if (dmResult.shouldSkip) {
            scheduleUpdate.status = 'skipped';
            scheduleUpdate.skip_reason = dmResult.skipReason || 'CANNOT_MESSAGE_ACCOUNT';
        }
        
        await supabase
            .from('campaign_schedule')
            .update(scheduleUpdate)
            .eq('id', scheduleId);
        
        // Update campaign lead status
        const leadUpdate = {
            status: dmResult.success ? 'messaged' : dmResult.shouldSkip ? 'skipped' : 'failed',
            messaged_at: dmResult.success ? new Date().toISOString() : null
        };

        await supabase
            .from('campaign_leads')
            .update(leadUpdate)
            .eq('id', lead.id);
        
        // Log the DM attempt
        const logEntry = {
            campaign_id: schedule.campaign_id,
            account_id: schedule.campaigns.account_id,
            target_username: lead.username,
            message_sent: message,
            status: dmResult.success ? 'sent' : dmResult.shouldSkip ? 'skipped' : 'failed',
            error_message: dmResult.success ? null : dmResult.error,
            skip_reason: dmResult.shouldSkip ? (dmResult.skipReason || 'CANNOT_MESSAGE_ACCOUNT') : null,
            sent_at: new Date().toISOString(),
            lead_id: lead.id,
            message_type: schedule.message_type,
            template_used: template.content
        };
        
        await supabase.from('dm_logs').insert(logEntry);

        console.log(`DM ${dmResult.success ? 'sent successfully' : 'failed'} to @${lead.username}`);

        // Update campaign progress_data for real-time UI feedback
        try {
            // Get current progress stats for this campaign
            const { data: stats } = await supabase
                .from('dm_logs')
                .select('status')
                .eq('campaign_id', schedule.campaign_id);

            const sent = stats?.filter(s => s.status === 'sent').length || 0;
            const failed = stats?.filter(s => s.status === 'failed').length || 0;
            const skipped = stats?.filter(s => s.status === 'skipped').length || 0;

            // Get total leads for this campaign
            const { count: totalLeads } = await supabase
                .from('campaign_leads')
                .select('*', { count: 'exact', head: true })
                .eq('campaign_id', schedule.campaign_id);

            const progressData = {
                sent,
                failed,
                skipped,
                message: dmResult.success ? `Sent DM to @${lead.username}` :
                         dmResult.shouldSkip ? `Skipped @${lead.username}` :
                         `Failed to send to @${lead.username}`,
                current: sent + failed + skipped,
                total: totalLeads || 0,
                updated_at: new Date().toISOString()
            };

            await supabase
                .from('campaigns')
                .update({ progress_data: progressData })
                .eq('id', schedule.campaign_id);

            console.log(`Updated campaign progress: ${sent}/${totalLeads} sent`);
        } catch (progressError) {
            console.error('Error updating campaign progress_data:', progressError);
            // Don't fail the whole operation if progress update fails
        }

        // Release the account lock
        if (accountLock && accountLock.lockValue) {
            await lockManager.releaseLock(accountId, accountLock.lockValue);
        }

        return {
            success: dmResult.success,
            message: dmResult.success ? 'DM sent successfully' : dmResult.error,
            scheduleId: scheduleId,
            username: lead.username
        };

    } catch (error) {
        console.error(`Error processing scheduled message ${scheduleId}:`, error);

        // Release the account lock if we acquired it
        if (accountLock && accountLock.lockValue) {
            try {
                // Extract accountId from schedule if available
                const accountIdFromError = scheduleId ? await (async () => {
                    try {
                        const { data } = await supabase
                            .from('campaign_schedule')
                            .select('campaigns!campaign_schedule_campaign_id_fkey(account_id)')
                            .eq('id', scheduleId)
                            .single();
                        return data?.campaigns?.account_id;
                    } catch (e) {
                        return null;
                    }
                })() : null;

                if (accountIdFromError) {
                    await lockManager.releaseLock(accountIdFromError, accountLock.lockValue);
                }
            } catch (lockError) {
                console.error('Error releasing lock in error handler:', lockError);
            }
        }

        // Only update schedule status if this is not a lock contention error (which should retry)
        if (!error.message.includes('is currently locked by another worker')) {
            await supabase
                .from('campaign_schedule')
                .update({
                    status: 'failed',
                    error_message: error.message,
                    processed_at: new Date().toISOString()
                })
                .eq('id', scheduleId);
        }

        throw error;
    }
});

// Handle job completion
messageQueue.on('completed', (job, result) => {
    console.log(`Job ${job.id} completed:`, result);
});

// Handle job failure
messageQueue.on('failed', (job, err) => {
    console.error(`Job ${job.id} failed:`, err);
});

// Handle queue stalled jobs
messageQueue.on('stalled', (job) => {
    console.log(`Job ${job.id} stalled`);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
    console.log('SIGTERM received, closing message queue and Redis client...');
    await messageQueue.close();
    await redisClient.quit();
    process.exit(0);
});

process.on('SIGINT', async () => {
    console.log('SIGINT received, closing message queue and Redis client...');
    await messageQueue.close();
    await redisClient.quit();
    process.exit(0);
});

console.log('Message worker started and listening for jobs...');
console.log(`Worker ID: ${lockManager.workerId}`);
export { messageQueue };
