/**
 * Outreach Scheduler Service
 *
 * Finds campaigns with outreach enabled and enqueues connection request tasks
 * for qualified leads that haven't been contacted yet.
 *
 * Called by OutreachSchedulerCron every 5 minutes
 */

import { createClient } from '@supabase/supabase-js';
import Queue from 'bull';
import { CONFIG } from '../config.js';
import { selectSenderAccountForCampaign, validateSenderAccount, isWithinTimeWindow } from '../pools/senderAccountPool.js';
import { checkSuccessLimit } from './dailyLimitsService.js';

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

// Initialize Bull queue for outreach tasks
const outreachQueue = new Queue(CONFIG.OUTREACH_QUEUE_NAME, process.env.REDIS_URL || 'redis://127.0.0.1:6379');

/**
 * Main scheduler function: enqueue outreach tasks for all active campaigns
 * @param {object} options - Options object
 * @param {boolean} options.bypassTimeWindow - Skip time window validation (for manual triggers)
 * @returns {Promise<{campaignsProcessed: number, tasksEnqueued: number}>}
 */
export async function enqueueOutreachTasks(options = {}) {
    console.log('[OutreachScheduler] Starting outreach task scheduling...');

    const startTime = Date.now();
    let campaignsProcessed = 0;
    let tasksEnqueued = 0;

    try {
        // 1. Find campaigns with outreach enabled
        const { data: campaigns, error: campaignsError } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id, user_id, sender_account_id, outreach_config, qualification_mode, ai_personalization_enabled, dedup_config')
            .eq('enable_outreach', true)
            .eq('status', CONFIG.CAMPAIGN_STATUS.ACTIVE);

        if (campaignsError) {
            console.error(`[OutreachScheduler] Error fetching campaigns: ${campaignsError.message}`);
            return { campaignsProcessed: 0, tasksEnqueued: 0 };
        }

        if (!campaigns || campaigns.length === 0) {
            console.log('[OutreachScheduler] No active campaigns with outreach enabled');
            return { campaignsProcessed: 0, tasksEnqueued: 0 };
        }

        console.log(`[OutreachScheduler] Found ${campaigns.length} campaigns with outreach enabled`);

        // 2. Process each campaign
        for (const campaign of campaigns) {
            try {
                const campaignTasks = await enqueueCampaignOutreach(campaign, options);
                tasksEnqueued += campaignTasks;
                campaignsProcessed++;
            } catch (error) {
                console.error(`[OutreachScheduler] Error processing campaign ${campaign.id}: ${error.message}`);
                // Continue with next campaign
            }
        }

        const duration = Date.now() - startTime;
        console.log(`[OutreachScheduler] Completed in ${duration}ms: ${campaignsProcessed} campaigns, ${tasksEnqueued} tasks enqueued`);

        return { campaignsProcessed, tasksEnqueued };

    } catch (error) {
        console.error(`[OutreachScheduler] Fatal error: ${error.message}`, error);
        throw error;
    }
}

/**
 * Enqueue outreach tasks for a single campaign
 * @param {object} campaign - Campaign object
 * @param {object} options - Options object
 * @param {boolean} options.bypassTimeWindow - Skip time window validation (for manual triggers)
 * @returns {Promise<number>} - Number of tasks enqueued
 */
async function enqueueCampaignOutreach(campaign, options = {}) {
    console.log(`[OutreachScheduler] Processing campaign ${campaign.id}`);

    try {
        // 1. Get all active sender accounts for this campaign
        const { data: campaignAccounts, error: accountsError } = await supabase
            .from('linkedin_intent_campaign_sender_accounts')
            .select(`
                *,
                social_accounts (
                    id,
                    username,
                    status,
                    outreach_health_score,
                    daily_connection_limit,
                    connection_count_today,
                    cooldown_until,
                    send_window_start,
                    send_window_end,
                    outreach_timezone
                )
            `)
            .eq('campaign_id', campaign.id)
            .eq('is_active', true)
            .order('round_robin_position', { ascending: true });

        if (accountsError) throw accountsError;

        if (!campaignAccounts || campaignAccounts.length === 0) {
            console.log(`[OutreachScheduler] Campaign ${campaign.id} has no active sender accounts`);
            return 0;
        }

        // 2. Filter out unhealthy/unavailable accounts
        const availableAccounts = campaignAccounts.filter(ca => {
            const account = ca.social_accounts;
            if (!account || account.status !== 'active') return false;
            if (account.outreach_health_score < CONFIG.MIN_SENDER_HEALTH_SCORE) return false;
            if (account.cooldown_until && new Date(account.cooldown_until) > new Date()) return false;

            // Check time window (unless bypassed for manual triggers)
            if (!options.bypassTimeWindow && !isWithinTimeWindow(account)) {
                console.log(`[OutreachScheduler] Account ${account.username} outside time window, skipping`);
                return false;
            }

            // Check account global limit
            if (account.connection_count_today >= account.daily_connection_limit) return false;

            // Check per-campaign limit
            if (ca.sent_today_count >= ca.daily_connection_limit) return false;

            return true;
        });

        if (availableAccounts.length === 0) {
            console.log(`[OutreachScheduler] Campaign ${campaign.id} has no available sender accounts (limits/health)`);
            return 0;
        }

        console.log(`[OutreachScheduler] Campaign ${campaign.id}: ${availableAccounts.length} accounts available`);

        // 3. Calculate total capacity across all accounts
        const totalCapacity = availableAccounts.reduce((sum, ca) => {
            const accountRemaining = ca.social_accounts.daily_connection_limit - ca.social_accounts.connection_count_today;
            const campaignRemaining = ca.daily_connection_limit - ca.sent_today_count;
            return sum + Math.min(accountRemaining, campaignRemaining);
        }, 0);

        if (totalCapacity <= 0) {
            console.log(`[OutreachScheduler] Campaign ${campaign.id} has no remaining capacity`);
            return 0;
        }

        console.log(`[OutreachScheduler] Campaign ${campaign.id}: Total capacity = ${totalCapacity} connections`);

        // 4. Check pending invites limit
        const { count: pendingInvitesCount } = await supabase
            .from('linkedin_intent_outreach_activities')
            .select('id', { count: 'exact', head: true })
            .eq('campaign_id', campaign.id)
            .eq('activity_type', CONFIG.ACTIVITY_TYPES.CONNECTION_REQUEST_SENT)
            .eq('status', CONFIG.ACTIVITY_STATUS.PENDING);

        const maxPendingInvites = campaign.outreach_config?.max_pending_invites || CONFIG.MAX_PENDING_INVITES_PER_CAMPAIGN;

        if (pendingInvitesCount >= maxPendingInvites) {
            console.log(`[OutreachScheduler] Campaign ${campaign.id} has too many pending invites (${pendingInvitesCount}/${maxPendingInvites})`);
            return 0;
        }

        // 5. Find qualified leads that haven't been contacted
        // Apply batch size limiting (max 5 per batch for safety)
        const batchSize = Math.min(totalCapacity, CONFIG.MAX_CONNECTIONS_PER_BATCH);
        const qualificationMode = campaign.qualification_mode || 'volume';
        const aiPersonalizationEnabled = campaign.ai_personalization_enabled || false;

        let leadsQuery = supabase
            .from('linkedin_intent_leads')
            .select('id, intent_score, name, linkedin_profile_id, headline, company, title, context, ai_message')
            .eq('campaign_id', campaign.id)
            .eq('outreach_status', CONFIG.OUTREACH_STATUS.NOT_CONTACTED)
            .eq('is_archived', false)
            .order('intent_score', { ascending: false })
            .limit(batchSize);

        if (qualificationMode === 'quality') {
            // Quality mode: only pick AI-approved leads
            leadsQuery = leadsQuery.eq('ai_qualification_status', 'approved');
        } else {
            // Volume mode: use the is_qualified flag (score threshold)
            leadsQuery = leadsQuery.eq('is_qualified', true);
        }

        // When AI personalization is on, only pick leads whose messages are already prepared.
        // 'ready' = message generated; 'skipped' = prep failed/disabled for this lead (send without message).
        // This ensures the scheduler never blocks on Claude or Unipile calls.
        if (aiPersonalizationEnabled) {
            leadsQuery = leadsQuery.in('ai_message_status', ['ready', 'skipped']);
        }

        let { data: leads, error: leadsError } = await leadsQuery;

        if (leadsError) {
            throw new Error(`Failed to fetch leads: ${leadsError.message}`);
        }

        // Cross-campaign deduplication
        const dedupConfig = campaign.dedup_config || { mode: 'none' };

        if (dedupConfig.mode !== 'none' && leads?.length) {
            let excludeCampaignIds = [];

            if (dedupConfig.mode === 'all_contacted') {
                const { data: userCampaigns } = await supabase
                    .from('linkedin_intent_campaigns')
                    .select('id')
                    .eq('user_id', campaign.user_id)
                    .neq('id', campaign.id);
                excludeCampaignIds = userCampaigns?.map(c => c.id) || [];
            } else if (dedupConfig.mode === 'specific_campaigns') {
                excludeCampaignIds = dedupConfig.exclude_campaign_ids || [];
            }

            if (excludeCampaignIds.length > 0) {
                const { data: contactedRows } = await supabase
                    .from('linkedin_intent_leads')
                    .select('linkedin_profile_id')
                    .in('campaign_id', excludeCampaignIds)
                    .neq('outreach_status', 'not_contacted');

                const excludedSet = new Set(contactedRows?.map(r => r.linkedin_profile_id) || []);
                if (excludedSet.size > 0) {
                    leads = leads.filter(l => !excludedSet.has(l.linkedin_profile_id));
                }
            }
        }

        // Filter out CSV-excluded profiles (independent of dedup_config.mode)
        const { data: csvExcluded } = await supabase
            .from('linkedin_intent_campaign_excluded_profiles')
            .select('linkedin_profile_id')
            .eq('campaign_id', campaign.id);

        if (csvExcluded?.length > 0) {
            const csvExcludedSet = new Set(csvExcluded.map(r => r.linkedin_profile_id));
            leads = leads.filter(l => !csvExcludedSet.has(l.linkedin_profile_id));
        }

        if (!leads || leads.length === 0) {
            console.log(`[OutreachScheduler] Campaign ${campaign.id} has no leads ready for outreach`);
            return 0;
        }

        console.log(`[OutreachScheduler] Found ${leads.length} leads ready for outreach in campaign ${campaign.id}`);

        // 6. Round-robin distribution across available accounts
        let tasksEnqueued = 0;
        let accountIndex = 0;

        // Track capacity per account during distribution
        const accountCapacityTracker = availableAccounts.map(ca => ({
            id: ca.id,
            sender_account_id: ca.sender_account_id,
            remaining: Math.min(
                ca.social_accounts.daily_connection_limit - ca.social_accounts.connection_count_today,
                ca.daily_connection_limit - ca.sent_today_count
            )
        }));

        for (const lead of leads) {
            try {
                // Check for existing activity (idempotency)
                const { data: existingActivity } = await supabase
                    .from('linkedin_intent_outreach_activities')
                    .select('id')
                    .eq('campaign_id', campaign.id)
                    .eq('lead_id', lead.id)
                    .eq('activity_type', CONFIG.ACTIVITY_TYPES.CONNECTION_REQUEST_SENT)
                    .single();

                if (existingActivity) {
                    console.log(`[OutreachScheduler] Lead ${lead.id} already has activity, skipping`);
                    continue;
                }

                // Find next available account with capacity (round-robin)
                let attempts = 0;
                let selectedAccount = null;

                while (attempts < accountCapacityTracker.length) {
                    const tracker = accountCapacityTracker[accountIndex % accountCapacityTracker.length];

                    if (tracker.remaining > 0) {
                        selectedAccount = tracker;
                        break;
                    }

                    accountIndex++;
                    attempts++;
                }

                if (!selectedAccount) {
                    console.log(`[OutreachScheduler] No account available for lead ${lead.id} (all exhausted)`);
                    break; // All accounts exhausted
                }

                // Enqueue task with selected account
                await outreachQueue.add({
                    campaignId: campaign.id,
                    leadId: lead.id,
                    senderAccountId: selectedAccount.sender_account_id,
                    userId: campaign.user_id,
                    bypassTimeWindow: options.bypassTimeWindow || false
                }, {
                    attempts: CONFIG.MAX_OUTREACH_RETRIES,
                    backoff: {
                        type: CONFIG.RETRY_BACKOFF_TYPE,
                        delay: CONFIG.RETRY_DELAY_MINUTES * 60 * 1000 // Convert to ms
                    },
                    removeOnComplete: 100,
                    removeOnFail: 200,
                    timeout: CONFIG.JOB_TIMEOUT_MS
                });

                // Update round-robin position (don't increment count yet - only after successful send)
                await supabase
                    .from('linkedin_intent_campaign_sender_accounts')
                    .update({
                        round_robin_position: accountIndex,
                        last_used_at: new Date().toISOString()
                    })
                    .eq('id', selectedAccount.id);

                // Decrement capacity tracker
                selectedAccount.remaining--;

                tasksEnqueued++;
                accountIndex++; // Move to next account for next lead

                console.log(`[OutreachScheduler] Enqueued task for lead ${lead.id} (${lead.name}) using account ${selectedAccount.sender_account_id}`);

            } catch (error) {
                console.error(`[OutreachScheduler] Error enqueuing task for lead ${lead.id}: ${error.message}`);
                // Continue with next lead
            }
        }

        console.log(`[OutreachScheduler] Campaign ${campaign.id}: enqueued ${tasksEnqueued} tasks across ${availableAccounts.length} accounts`);

        return tasksEnqueued;

    } catch (error) {
        console.error(`[OutreachScheduler] Error processing campaign ${campaign.id}:`, error.message);
        throw error;
    }
}

/**
 * Get queue instance (for external access)
 * @returns {Queue} - Bull queue instance
 */
export function getOutreachQueue() {
    return outreachQueue;
}

/**
 * Get queue stats
 * @returns {Promise<object>} - Queue statistics
 */
export async function getQueueStats() {
    const [waiting, active, completed, failed, delayed] = await Promise.all([
        outreachQueue.getWaitingCount(),
        outreachQueue.getActiveCount(),
        outreachQueue.getCompletedCount(),
        outreachQueue.getFailedCount(),
        outreachQueue.getDelayedCount()
    ]);

    return {
        waiting,
        active,
        completed,
        failed,
        delayed,
        total: waiting + active + delayed
    };
}

/**
 * Clear completed and failed jobs (maintenance)
 * @param {number} gracePeriodHours - Keep jobs from last X hours
 */
export async function cleanQueue(gracePeriodHours = 24) {
    const gracePeriodMs = gracePeriodHours * 60 * 60 * 1000;
    await outreachQueue.clean(gracePeriodMs, 'completed');
    await outreachQueue.clean(gracePeriodMs, 'failed');
    console.log(`[OutreachScheduler] Queue cleaned: removed jobs older than ${gracePeriodHours}h`);
}

export default {
    enqueueOutreachTasks,
    getOutreachQueue,
    getQueueStats,
    cleanQueue
};
