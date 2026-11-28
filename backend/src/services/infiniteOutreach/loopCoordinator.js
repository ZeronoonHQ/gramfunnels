/**
 * InfiniteLoopCoordinator Service
 *
 * Main orchestration engine for Infinite Outreach campaigns.
 * Manages the continuous loop: Scrape → Send → Expand → Repeat
 *
 * Responsibilities:
 * 1. Run cycles every 4 hours
 * 2. Coordinate scraping phase (Apify)
 * 3. Monitor DM phase (dmEngine sends automatically)
 * 4. Trigger AI expansion every 3 cycles
 * 5. Stop when quota reached
 * 6. Handle daily quota reset at midnight UTC
 */

import { supabase } from '../../config/supabase.js';
import quotaManager from './quotaManager.js';
import creditGuard from './creditGuard.js';
import aiKeywordExpander from './aiKeywordExpander.js';
import intervalCalculator from './intervalCalculator.js';
import aiQualificationService from './aiQualificationService.js';
import multiAccountManager from './multiAccountManager.js';
import * as apifyScrapingService from '../apify/scrapingService.js';
import * as followerScrapingService from './followerScrapingService.js';
import * as contactListScrapingService from './contactListScrapingService.js';
import leadPoolService from '../workflows/leadPoolService.js';
import { JobRouter } from '../multiPlatform/jobRouter.js';
import emailService from '../emailService.js';
import Bull from 'bull';
import cron from 'node-cron';

class InfiniteLoopCoordinator {
    constructor() {
        // Map of active campaigns: campaignId -> { intervalId, state }
        this.activeCampaigns = new Map();

        // Cron job for daily quota reset (midnight UTC)
        this.quotaResetScheduler = null;

        // Initialize cron on startup
        this._initializeCronJobs();
    }

    /**
     * Initialize cron jobs for daily quota reset
     * @private
     */
    _initializeCronJobs() {
        // Run at midnight UTC every day: 0 0 * * *
        this.quotaResetScheduler = cron.schedule('0 0 * * *', async () => {
            console.log('[LoopCoordinator] Running daily quota reset...');
            try {
                await quotaManager.resetAllQuotas();
                await this._resumeQuotaReachedCampaigns();
            } catch (error) {
                console.error('[LoopCoordinator] Error in daily quota reset:', error);
            }
        }, {
            timezone: 'UTC'
        });

        console.log('[LoopCoordinator] Cron jobs initialized: Daily quota reset at midnight UTC');
    }

    /**
     * Start an infinite outreach campaign
     * @param {string} campaignId - Infinite campaign ID
     * @returns {Promise<Object>} Start result
     */
    async startCampaign(campaignId) {
        try {
            console.log(`[LoopCoordinator] Starting campaign ${campaignId}`);

            // Check if already running
            if (this.activeCampaigns.has(campaignId)) {
                console.log(`[LoopCoordinator] Campaign ${campaignId} is already running`);
                return {
                    success: false,
                    reason: 'already_running'
                };
            }

            // Get campaign details
            const { data: campaign, error } = await supabase
                .from('infinite_outreach_campaigns')
                .select('*, workflows(*)')
                .eq('id', campaignId)
                .single();

            if (error || !campaign) {
                throw new Error(`Campaign ${campaignId} not found`);
            }

            // Validate campaign can start
            if (campaign.status === 'stopped') {
                throw new Error('Campaign is stopped. Cannot restart.');
            }

            // Check if quota available
            if (campaign.daily_quota_remaining <= 0) {
                console.log(`[LoopCoordinator] Campaign ${campaignId} has no quota remaining. Waiting for reset.`);

                await supabase
                    .from('infinite_outreach_campaigns')
                    .update({
                        status: 'quota_reached',
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', campaignId);

                return {
                    success: false,
                    reason: 'quota_reached',
                    quota_reset_at: campaign.quota_reset_at
                };
            }

            // Update campaign status to running
            await supabase
                .from('infinite_outreach_campaigns')
                .update({
                    status: 'running',
                    started_at: new Date().toISOString(),
                    stopped_at: null,
                    updated_at: new Date().toISOString()
                })
                .eq('id', campaignId);

            // Run first cycle immediately
            console.log(`[LoopCoordinator] Running initial cycle for campaign ${campaignId}`);
            await this.runCycle(campaignId);

            // Schedule next cycles every loop_interval_hours
            const intervalMs = campaign.loop_interval_hours * 60 * 60 * 1000;

            const intervalId = setInterval(async () => {
                try {
                    await this.runCycle(campaignId);
                } catch (error) {
                    console.error(`[LoopCoordinator] Error in scheduled cycle for ${campaignId}:`, error);
                }
            }, intervalMs);

            // Store in active campaigns
            this.activeCampaigns.set(campaignId, {
                intervalId,
                startedAt: new Date(),
                intervalMs,
                lastCycleAt: new Date()
            });

            // Calculate next cycle time
            const nextCycleAt = new Date(Date.now() + intervalMs);
            await supabase
                .from('infinite_outreach_campaigns')
                .update({
                    next_cycle_at: nextCycleAt.toISOString(),
                    updated_at: new Date().toISOString()
                })
                .eq('id', campaignId);

            console.log(`[LoopCoordinator] Campaign ${campaignId} started. Next cycle in ${campaign.loop_interval_hours} hours.`);

            return {
                success: true,
                campaignId,
                intervalHours: campaign.loop_interval_hours,
                nextCycleAt
            };

        } catch (error) {
            console.error(`[LoopCoordinator] Error starting campaign:`, error);
            throw error;
        }
    }

    /**
     * Run a single cycle: Scrape → Send → Check Quota → AI Expansion (if needed)
     * @param {string} campaignId - Infinite campaign ID
     * @returns {Promise<Object>} Cycle result
     */
    async runCycle(campaignId) {
        const cycleStartTime = Date.now();
        let cycle = null;

        try {
            console.log(`\n[LoopCoordinator] ========== STARTING CYCLE for ${campaignId} ==========`);

            // 1. Get campaign details
            const { data: campaign, error: campaignError } = await supabase
                .from('infinite_outreach_campaigns')
                .select('*, workflows(*)')
                .eq('id', campaignId)
                .single();

            if (campaignError || !campaign) {
                throw new Error(`Campaign ${campaignId} not found`);
            }

            // 2. Check if campaign should stop
            if (campaign.status !== 'running') {
                console.log(`[LoopCoordinator] Campaign ${campaignId} is ${campaign.status}. Skipping cycle.`);
                return { status: 'skipped', reason: `campaign_${campaign.status}` };
            }

            // 3. Check quota remaining
            if (campaign.daily_quota_remaining <= 0) {
                console.log(`[LoopCoordinator] Campaign ${campaignId} quota met. Stopping.`);
                await this.stopCampaign(campaignId, 'quota_met');
                return { status: 'stopped', reason: 'quota_reached' };
            }

            // 3.5. Re-activate credit-limited hashtag sources if user now has credits
            const { data: creditLimitedSources } = await supabase
                .from('workflow_audience_sources')
                .select('*')
                .eq('workflow_id', campaign.workflow_id)
                .eq('status', 'credit_limited');

            if (creditLimitedSources && creditLimitedSources.length > 0) {
                console.log(`[LoopCoordinator] Found ${creditLimitedSources.length} credit-limited source(s). Checking if credits available...`);

                // Import creditsService to check balance
                const creditsService = (await import('../creditsService.js')).default;
                const balance = await creditsService.getCreditBalance(campaign.user_id);

                // If user now has credits, reactivate sources
                if (balance.available >= 100) { // Minimum threshold
                    console.log(`[LoopCoordinator] User has ${balance.available} credits. Re-activating credit-limited sources.`);

                    await supabase
                        .from('workflow_audience_sources')
                        .update({ status: 'active' })
                        .eq('workflow_id', campaign.workflow_id)
                        .eq('status', 'credit_limited');

                    console.log(`[LoopCoordinator] Re-activated ${creditLimitedSources.length} source(s)`);
                } else {
                    console.log(`[LoopCoordinator] User still has insufficient credits (${balance.available}). Keeping sources credit_limited.`);
                }
            }

            // 4. Check if there's already a running cycle and handle it
            const { data: existingCycles } = await supabase
                .from('infinite_campaign_cycles')
                .select('*')
                .eq('campaign_id', campaignId)
                .order('cycle_number', { ascending: false });

            // Mark any running cycles as failed
            const runningCycles = existingCycles?.filter(c => c.status === 'running') || [];
            if (runningCycles.length > 0) {
                console.log(`[LoopCoordinator] Found ${runningCycles.length} incomplete cycle(s). Marking as failed.`);

                for (const runningCycle of runningCycles) {
                    await supabase
                        .from('infinite_campaign_cycles')
                        .update({
                            status: 'failed',
                            completed_at: new Date().toISOString(),
                            error_message: 'Cycle incomplete - system restart'
                        })
                        .eq('id', runningCycle.id);

                    // Update local copy to reflect the change
                    runningCycle.status = 'failed';
                }
            }

            // 5. Get the highest cycle number (now including the ones we just marked as failed)
            const lastCycleNumber = existingCycles && existingCycles.length > 0
                ? Math.max(...existingCycles.map(c => c.cycle_number))
                : 0;

            const cycleNumber = lastCycleNumber + 1;
            console.log(`[LoopCoordinator] Creating cycle #${cycleNumber} (last: ${lastCycleNumber})`);


            // 6. Create cycle record
            const { data: createdCycle, error: cycleError } = await supabase
                .from('infinite_campaign_cycles')
                .insert({
                    campaign_id: campaignId,
                    cycle_number: cycleNumber,
                    started_at: new Date().toISOString(),
                    status: 'running',
                    quota_before: campaign.daily_quota_remaining,
                    quota_after: campaign.daily_quota_remaining, // Will update later
                    keyword_used: 'pending'
                })
                .select()
                .single();

            if (cycleError) {
                throw new Error(`Failed to create cycle record: ${cycleError.message}`);
            }

            cycle = createdCycle;

            console.log(`[LoopCoordinator] Cycle ${cycleNumber} started. Quota: ${campaign.daily_quota_remaining}`);

            // 6. SCRAPING PHASE
            console.log(`[LoopCoordinator] --- SCRAPING PHASE ---`);

            const scrapingResult = await this._runScrapingPhase(campaign, cycle, cycleNumber);

            if (!scrapingResult.success) {
                throw new Error(`Scraping failed: ${scrapingResult.reason}`);
            }

            // Update cycle with scraping results
            console.log(`[LoopCoordinator] Updating cycle with scraping results:`, {
                scrapingCampaignId: scrapingResult.scrapingCampaignId,
                leadsScraped: scrapingResult.leadsScraped,
                sourceType: scrapingResult.sourceType
            });

            // Prepare update object - only include keyword_id for hashtag sources
            const cycleUpdate = {
                keyword_used: scrapingResult.keyword,
                source_id: scrapingResult.sourceId,
                source_type: scrapingResult.sourceType,
                source_value: scrapingResult.sourceValue,
                target_account_username: scrapingResult.sourceType !== 'hashtag' ? scrapingResult.sourceValue : null,
                scraping_campaign_id: scrapingResult.scrapingCampaignId,
                leads_scraped: scrapingResult.leadsScraped
            };

            // Only set keyword_id for hashtag sources (to avoid FK constraint violation)
            if (scrapingResult.sourceType === 'hashtag') {
                cycleUpdate.keyword_id = scrapingResult.keywordId;
            }

            const { error: updateError } = await supabase
                .from('infinite_campaign_cycles')
                .update(cycleUpdate)
                .eq('id', cycle.id);

            if (updateError) {
                console.error('[LoopCoordinator] Error updating cycle with scraping results:', updateError);
            }

            console.log(`[LoopCoordinator] Scraping complete: ${scrapingResult.leadsScraped} leads added to pool`);

            // 7. DM PHASE - Queue DM jobs for scraped leads
            console.log(`[LoopCoordinator] --- DM PHASE ---`);

            if (scrapingResult.leadsScraped > 0) {
                try {
                    // Get the scraped leads from the current scraping campaign for qualification
                    const { data: scrapedLeads, error: leadsError } = await supabase
                        .from('scraping_campaign_leads')
                        .select('*')
                        .eq('scraping_campaign_id', scrapingResult.scrapingCampaignId)
                        .eq('status', 'new')
                        .limit(scrapingResult.leadsScraped);

                    if (leadsError) throw leadsError;

                    if (scrapedLeads && scrapedLeads.length > 0) {
                        // PHASE 2A: AI QUALIFICATION (if enabled)
                        let qualificationStats = { qualified: 0, rejected: 0, avgScore: 0 };

                        if (campaign.enable_ai_qualification) {
                            console.log(`[LoopCoordinator] Running AI qualification for ${scrapedLeads.length} leads...`);
                            qualificationStats = await aiQualificationService.qualifyPendingLeads(campaignId, scrapedLeads.length);
                            console.log(`[LoopCoordinator] AI Qualification: ✅ ${qualificationStats.qualified} qualified, ❌ ${qualificationStats.rejected} rejected (avg score: ${qualificationStats.avgScore.toFixed(1)})`);

                            // Update cycle with qualification stats
                            await supabase
                                .from('infinite_campaign_cycles')
                                .update({
                                    leads_qualified: qualificationStats.qualified,
                                    leads_rejected: qualificationStats.rejected,
                                    avg_qualification_score: qualificationStats.avgScore
                                })
                                .eq('id', cycle.id);
                        }
                    } else {
                        console.log(`[LoopCoordinator] No leads to qualify`);
                    }

                    // PHASE 2B: PRIORITY QUEUE DMS - Query top leads across ALL campaigns
                    console.log(`[LoopCoordinator] Querying priority queue across all campaigns...`);

                    // Get ALL scraping campaigns for this infinite campaign (query through cycles)
                    // Note: scraping_campaigns table doesn't have workflow_id column
                    const { data: allCycles, error: scError } = await supabase
                        .from('infinite_campaign_cycles')
                        .select('scraping_campaign_id')
                        .eq('campaign_id', campaignId)
                        .not('scraping_campaign_id', 'is', null);

                    if (scError) {
                        throw new Error(`Failed to fetch scraping campaigns: ${scError.message}`);
                    }

                    const allScrapingCampaignIds = allCycles?.map(c => c.scraping_campaign_id).filter(Boolean) || [];

                    // Calculate how many DMs we can send
                    const dmsToSend = campaign.daily_quota_remaining;

                    // Build priority queue query across ALL scraping campaigns
                    let leadsQuery = supabase
                        .from('scraping_campaign_leads')
                        .select('*')
                        .in('scraping_campaign_id', allScrapingCampaignIds)
                        .eq('status', 'new');

                    // Apply soft floor if AI qualification is enabled
                    if (campaign.enable_ai_qualification) {
                        leadsQuery = leadsQuery
                            .eq('is_filtered', false)  // Only leads that meet soft floor (score >= 30)
                            .not('ai_qualification_score', 'is', null);  // Only qualified leads
                    }

                    // Order by priority DESC (highest scores first), newest first as tiebreaker
                    leadsQuery = leadsQuery
                        .order('priority', { ascending: false })
                        .order('created_at', { ascending: true })
                        .limit(dmsToSend);

                    const { data: topLeads, error: topLeadsError } = await leadsQuery;

                    if (topLeadsError) {
                        throw new Error(`Failed to fetch priority queue leads: ${topLeadsError.message}`);
                    }

                    if (!topLeads || topLeads.length === 0) {
                        console.warn(`[LoopCoordinator] No qualified leads in priority queue`);

                        // Update cycle with zero DMs queued
                        await supabase
                            .from('infinite_campaign_cycles')
                            .update({
                                dms_queued: 0,
                                error_message: campaign.enable_ai_qualification
                                    ? 'No leads meet minimum qualification score (soft floor: 30)'
                                    : 'No leads available in pool'
                            })
                            .eq('id', cycle.id);
                    } else {
                        console.log(`[LoopCoordinator] Found ${topLeads.length} leads in priority queue (quota: ${dmsToSend})`);

                        // PHASE 2C: QUEUE DMS (top leads by priority)
                        console.log(`[LoopCoordinator] Queuing DM jobs...`);

                        // Initialize job router
                        const jobRouter = new JobRouter();

                        // MULTI-ACCOUNT SUPPORT: Get all campaign accounts
                        const accounts = await multiAccountManager.getCampaignAccounts(campaignId);

                        if (!accounts || accounts.length === 0) {
                            throw new Error(`No accounts found for campaign ${campaignId}`);
                        }

                        console.log(`[LoopCoordinator] Campaign has ${accounts.length} account(s): ${accounts.map(a => a.username).join(', ')}`);

                        // Queue DM job for each lead in priority order
                        let queuedCount = 0;
                        let accountRotationIndex = 0; // Local rotation index for this batch

                        for (const lead of topLeads) {
                            try {
                                // MULTI-ACCOUNT: Round-robin account selection
                                // Try each account in sequence until we find one that can send
                                let selectedAccount = null;
                                let attempts = 0;

                                while (attempts < accounts.length) {
                                    const candidateAccount = accounts[accountRotationIndex % accounts.length];
                                    accountRotationIndex++;

                                    // Check if this account can send (warmup limits)
                                    const canSend = await multiAccountManager.checkAccountWarmupLimits(candidateAccount.id);

                                    if (canSend) {
                                        selectedAccount = candidateAccount;
                                        break;
                                    } else {
                                        console.log(`[LoopCoordinator] Account @${candidateAccount.username} at warmup limit, trying next account...`);
                                    }

                                    attempts++;
                                }

                                // If no account can send, skip this batch
                                if (!selectedAccount) {
                                    console.log(`[LoopCoordinator] All ${accounts.length} accounts at warmup limit, stopping batch`);
                                    break;
                                }

                                // Log lead priority for visibility
                                const scoreInfo = lead.ai_qualification_score
                                    ? ` (score: ${lead.ai_qualification_score})`
                                    : '';
                                console.log(`[LoopCoordinator] Queueing @${lead.username}${scoreInfo} via @${selectedAccount.username}`);

                                // FEATURE 1: Random template selection
                                const templates = campaign.dm_templates || [campaign.dm_template];
                                const randomTemplate = templates[Math.floor(Math.random() * templates.length)];
                                let message = randomTemplate;

                                const profileData = lead.profile_data || {};

                                // Extract data from available sources
                                const displayName = lead.display_name || profileData.displayName || profileData.full_name || '';
                                const firstName = displayName ? displayName.split(' ')[0] : '';
                                const username = lead.username || '';

                                // FEATURE 2: Variable replacement with fallback support
                                // {firstname:fallback} - with optional fallback
                                message = message.replace(/\{firstname(?::([^}]+))?\}/gi, (match, fallback) => {
                                    return firstName || fallback || 'there';
                                });

                                // {displayname:fallback} - with optional fallback
                                message = message.replace(/\{displayname(?::([^}]+))?\}/gi, (match, fallback) => {
                                    return displayName || fallback || 'there';
                                });

                                // {username:fallback} - with optional fallback
                                message = message.replace(/\{username(?::([^}]+))?\}/gi, (match, fallback) => {
                                    return username || fallback || 'friend';
                                });

                                // Queue Instagram DM job with selected account (round-robin)
                                await jobRouter.queueDMJob({
                                    userId: campaign.user_id,
                                    accountId: selectedAccount.id,       // CHANGED: Round-robin account
                                    account: selectedAccount,             // CHANGED: Round-robin account
                                    platform: 'instagram',
                                    targetUsername: lead.username,
                                    message: message,
                                    leadId: lead.id,
                                    workflowId: campaign.workflow_id,
                                    infiniteCampaignId: campaignId,
                                    profileData: lead.profile_data
                                });

                                queuedCount++;

                                // MULTI-ACCOUNT: Record DM sent in junction table
                                await multiAccountManager.recordDMSent(campaignId, selectedAccount.id);

                                // Mark lead as queued
                                await supabase
                                    .from('scraping_campaign_leads')
                                    .update({ status: 'queued_for_dm' })
                                    .eq('id', lead.id);

                                console.log(`[LoopCoordinator] Queued DM for @${lead.username} via @${selectedAccount.username}`);

                            } catch (dmError) {
                                console.error(`[LoopCoordinator] Failed to queue DM for ${lead.username}:`, dmError);
                            }
                        }

                        console.log(`[LoopCoordinator] Successfully queued ${queuedCount} DM jobs from priority queue`);

                        // Update cycle with DM stats
                        await supabase
                            .from('infinite_campaign_cycles')
                            .update({
                                dms_queued: queuedCount
                            })
                            .eq('id', cycle.id);
                    }
                } catch (dmPhaseError) {
                    console.error('[LoopCoordinator] DM phase error (non-fatal):', dmPhaseError);
                }
            } else {
                console.log(`[LoopCoordinator] No leads scraped, skipping DM phase`);
            }

            // Note: Quota is decremented in real-time by quotaManager hook in dmEngine

            // 8. AI EXPANSION (if cycle number is multiple of 3)
            console.log(`[LoopCoordinator] --- AI EXPANSION PHASE ---`);

            const shouldExpand = cycleNumber % 3 === 0;
            let expansionResult = null;

            if (shouldExpand) {
                console.log(`[LoopCoordinator] Cycle ${cycleNumber} is a multiple of 3. Triggering AI expansion...`);

                try {
                    expansionResult = await aiKeywordExpander.expandKeywords(campaignId);

                    await supabase
                        .from('infinite_campaign_cycles')
                        .update({
                            ai_expansion_triggered: true,
                            new_keywords_generated: expansionResult.generated
                        })
                        .eq('id', cycle.id);

                    console.log(`[LoopCoordinator] AI Expansion: ${expansionResult.generated.length} new keywords added`);
                } catch (expansionError) {
                    console.error('[LoopCoordinator] AI expansion failed (non-fatal):', expansionError);
                }
            } else {
                console.log(`[LoopCoordinator] Cycle ${cycleNumber} - no AI expansion (next at cycle ${Math.ceil(cycleNumber / 3) * 3})`);
            }

            // 9. Get updated quota
            const { data: updatedCampaign } = await supabase
                .from('infinite_outreach_campaigns')
                .select('daily_quota_remaining')
                .eq('id', campaignId)
                .single();

            const quotaAfter = updatedCampaign?.daily_quota_remaining || 0;
            const quotaMet = quotaAfter <= 0;

            // 10. Complete cycle
            await supabase
                .from('infinite_campaign_cycles')
                .update({
                    completed_at: new Date().toISOString(),
                    status: 'completed',
                    quota_after: quotaAfter,
                    quota_met: quotaMet
                })
                .eq('id', cycle.id);

            // 11. Auto-adjust interval based on performance (adaptive scheduling)
            const intervalAdjusted = await intervalCalculator.adjustInterval(campaignId);

            // If interval was adjusted, campaign will be restarted with new interval
            // This happens asynchronously, so we don't need to wait for it

            // 12. Update campaign last_cycle_at and next_cycle_at
            const nextCycleAt = new Date(Date.now() + (campaign.loop_interval_hours * 60 * 60 * 1000));

            await supabase
                .from('infinite_outreach_campaigns')
                .update({
                    last_cycle_at: new Date().toISOString(),
                    next_cycle_at: quotaMet ? null : nextCycleAt.toISOString(),
                    updated_at: new Date().toISOString()
                })
                .eq('id', campaignId);

            // 13. Check if should stop
            if (quotaMet) {
                console.log(`[LoopCoordinator] Quota met after cycle ${cycleNumber}. Stopping campaign.`);
                await this.stopCampaign(campaignId, 'quota_met');
            }

            const cycleDuration = Date.now() - cycleStartTime;
            console.log(`[LoopCoordinator] ========== CYCLE ${cycleNumber} COMPLETE (${Math.round(cycleDuration / 1000)}s) ==========\n`);

            return {
                status: 'completed',
                cycleNumber,
                leadsScraped: scrapingResult.leadsScraped,
                quotaRemaining: quotaAfter,
                quotaMet,
                aiExpansionTriggered: shouldExpand,
                newKeywords: expansionResult?.generated || [],
                duration: cycleDuration
            };

        } catch (error) {
            console.error(`[LoopCoordinator] Error in cycle:`, error);

            // Mark cycle as failed
            if (cycle) {
                await supabase
                    .from('infinite_campaign_cycles')
                    .update({
                        completed_at: new Date().toISOString(),
                        status: 'failed',
                        error_message: error.message
                    })
                    .eq('id', cycle.id);
            }

            throw error;
        }
    }

    /**
     * Run scraping phase of cycle
     * @private
     */
    async _runScrapingPhase(campaign, cycle, cycleNumber) {
        try {
            // 1. Select next source (round-robin from workflow_audience_sources)
            const { data: sources } = await supabase
                .from('workflow_audience_sources')
                .select('*')
                .eq('workflow_id', campaign.workflow_id)
                .eq('status', 'active')
                .order('last_used_at', { ascending: true, nullsFirst: true });

            if (!sources || sources.length === 0) {
                throw new Error('No active audience sources available for scraping');
            }

            const selectedSource = sources[0];

            console.log(`[LoopCoordinator] Selected source: ${selectedSource.source_type} - "${selectedSource.source_value}"`);

            // 2. Calculate leads needed
            const leadsNeeded = Math.min(
                campaign.daily_quota_remaining,
                100 // Don't scrape more than 100 at once
            );

            console.log(`[LoopCoordinator] Leads needed: ${leadsNeeded} (quota remaining: ${campaign.daily_quota_remaining})`);

            // 3. Check user credits (only for hashtag scraping via Apify - Unipile and contact lists are free)
            if (selectedSource.source_type === 'hashtag') {
                const creditCheck = await creditGuard.validateCreditsForCycle(campaign.id, leadsNeeded);

                if (!creditCheck.canProceed) {
                    console.log(`[LoopCoordinator] Insufficient credits for hashtag source: ${selectedSource.source_value}`);
                    console.log(`[LoopCoordinator] Available: ${creditCheck.available}, Required: ${leadsNeeded}`);

                    // Check if there are other non-hashtag sources available
                    const otherSources = sources.filter(s =>
                        s.id !== selectedSource.id &&
                        s.source_type !== 'hashtag' &&
                        s.status === 'active'
                    );

                    if (otherSources.length > 0) {
                        // Skip this hashtag source and use next available source
                        console.log(`[LoopCoordinator] Skipping hashtag source, using next available: ${otherSources[0].source_type} - "${otherSources[0].source_value}"`);

                        // Mark hashtag source as 'credit_limited' temporarily
                        await supabase
                            .from('workflow_audience_sources')
                            .update({
                                status: 'credit_limited',
                                last_credit_check_failed_at: new Date().toISOString()
                            })
                            .eq('id', selectedSource.id);

                        console.log(`[LoopCoordinator] Marked source ${selectedSource.id} as credit_limited`);

                        // Send alert to user
                        await this._sendCreditLimitAlert(campaign, selectedSource, otherSources[0], creditCheck);

                        // Recursively retry with next source
                        console.log(`[LoopCoordinator] Retrying scraping phase with next source...`);
                        return await this._runScrapingPhase(campaign, cycle, cycleNumber);
                    } else {
                        // No other sources - pause campaign entirely
                        console.log(`[LoopCoordinator] No alternative sources available. Pausing campaign.`);
                        await creditGuard.pauseCampaignDueToCredits(
                            campaign.id,
                            `Insufficient credits for hashtag scraping. Available: ${creditCheck.available}, Required: ${leadsNeeded}`
                        );

                        return {
                            success: false,
                            reason: 'insufficient_credits_no_alternatives',
                            details: creditCheck
                        };
                    }
                }

                console.log(`[LoopCoordinator] Credit check passed. Available: ${creditCheck.available}`);
            } else {
                console.log(`[LoopCoordinator] Skipping credit check for ${selectedSource.source_type} (free source)`);
            }

            // 4. Create scraping campaign for this cycle
            const { data: scrapingCampaign, error: scError } = await supabase
                .from('scraping_campaigns')
                .insert({
                    user_id: campaign.user_id,
                    account_id: campaign.account_id,
                    workflow_id: campaign.workflow_id, // CRITICAL: Link to workflow so AI qualification can find leads
                    name: `Infinite Cycle ${cycleNumber}: ${selectedSource.source_type} ${selectedSource.source_value}`,
                    target_count: leadsNeeded,
                    status: 'queued',
                    sources: {
                        type: selectedSource.source_type,
                        value: selectedSource.source_value,
                        targetAccount: selectedSource.target_account_username
                    }
                })
                .select()
                .single();

            if (scError) {
                throw new Error(`Failed to create scraping campaign: ${scError.message}`);
            }

            console.log(`[LoopCoordinator] Created scraping campaign ${scrapingCampaign.id}`);

            // 5. Route to appropriate scraping service based on source type
            let scrapingResult;

            if (selectedSource.source_type === 'hashtag') {
                // EXISTING: Apify hashtag scraping
                console.log(`[LoopCoordinator] Starting Apify scraper for hashtag "${selectedSource.source_value}"...`);

                scrapingResult = await apifyScrapingService.scrapeHashtagLeads({
                    campaignId: scrapingCampaign.id,
                    hashtag: selectedSource.source_value,
                    targetCount: leadsNeeded,
                    leadListId: campaign.workflows.lead_list_id,
                    userId: campaign.user_id
                });

                console.log(`[LoopCoordinator] Apify scraping complete. Leads collected: ${scrapingResult.collected}`);

            } else if (selectedSource.source_type === 'followers' || selectedSource.source_type === 'following') {
                // NEW: Unipile follower/following scraping
                console.log(`[LoopCoordinator] Starting Unipile scraper for ${selectedSource.source_type} of "${selectedSource.target_account_username}"...`);

                // Get Unipile account ID
                const { data: account, error: accountError } = await supabase
                    .from('social_accounts')
                    .select('unipile_account_id')
                    .eq('id', campaign.account_id)
                    .single();

                if (accountError || !account?.unipile_account_id) {
                    throw new Error('Account not connected to Unipile');
                }

                scrapingResult = await followerScrapingService.scrapeFollowersWithDedup({
                    workflowId: campaign.workflow_id,
                    sourceId: selectedSource.id,
                    targetAccountUsername: selectedSource.target_account_username,
                    sourceType: selectedSource.source_type,
                    targetCount: leadsNeeded,
                    scrapingCampaignId: scrapingCampaign.id,
                    unipileAccountId: account.unipile_account_id,
                    accountId: campaign.account_id,
                    userId: campaign.user_id,
                    leadListId: campaign.workflows.lead_list_id
                });

                console.log(`[LoopCoordinator] Unipile scraping complete. New followers: ${scrapingResult.newFollowers}, Duplicates skipped: ${scrapingResult.duplicatesSkipped}`);

            } else if (selectedSource.source_type === 'contact_list') {
                // NEW: Contact list scraping
                console.log(`[LoopCoordinator] Starting contact list scraper for "${selectedSource.source_value}"...`);

                if (!selectedSource.contact_list_id) {
                    throw new Error('Contact list source missing contact_list_id');
                }

                // Get Unipile account ID for profile enrichment
                const { data: account, error: accountError } = await supabase
                    .from('social_accounts')
                    .select('unipile_account_id')
                    .eq('id', campaign.account_id)
                    .single();

                if (accountError || !account?.unipile_account_id) {
                    throw new Error('Account not connected to Unipile');
                }

                scrapingResult = await contactListScrapingService.scrapeContactListLeads({
                    workflowId: campaign.workflow_id,
                    sourceId: selectedSource.id,
                    contactListId: selectedSource.contact_list_id,
                    contactListName: selectedSource.source_value,
                    targetCount: leadsNeeded,
                    scrapingCampaignId: scrapingCampaign.id,
                    unipileAccountId: account.unipile_account_id,
                    accountId: campaign.account_id,
                    userId: campaign.user_id,
                    leadListId: campaign.workflows.lead_list_id
                });

                console.log(`[LoopCoordinator] Contact list scraping complete. Collected: ${scrapingResult.collected}, Available: ${scrapingResult.totalAvailable}`);
            }

            // 6. Update source last_used_at and metrics
            await supabase
                .from('workflow_audience_sources')
                .update({
                    last_used_at: new Date().toISOString(),
                    total_campaigns_run: (selectedSource.total_campaigns_run || 0) + 1
                })
                .eq('id', selectedSource.id);

            return {
                success: true,
                keyword: selectedSource.source_value,  // For backward compatibility
                keywordId: selectedSource.id,
                sourceType: selectedSource.source_type,
                sourceValue: selectedSource.source_value,
                sourceId: selectedSource.id,
                scrapingCampaignId: scrapingCampaign.id,
                leadsScraped: scrapingResult.collected || scrapingResult.newFollowers || 0
            };

        } catch (error) {
            console.error('[LoopCoordinator] Scraping phase error:', error);
            return {
                success: false,
                reason: error.message
            };
        }
    }

    /**
     * Stop campaign
     * @param {string} campaignId - Infinite campaign ID
     * @param {string} reason - Stop reason ('quota_met' | 'manual_stop' | 'error' | 'paused')
     * @returns {Promise<Object>}
     */
    async stopCampaign(campaignId, reason = 'manual_stop') {
        try {
            console.log(`[LoopCoordinator] Stopping campaign ${campaignId}. Reason: ${reason}`);

            // Clear interval if exists
            if (this.activeCampaigns.has(campaignId)) {
                const { intervalId } = this.activeCampaigns.get(campaignId);
                clearInterval(intervalId);
                this.activeCampaigns.delete(campaignId);
                console.log(`[LoopCoordinator] Cleared interval for campaign ${campaignId}`);
            }

            // Update campaign status
            const statusMap = {
                'quota_met': 'quota_reached',
                'manual_stop': 'stopped',
                'error': 'paused',
                'paused': 'paused'
            };

            const newStatus = statusMap[reason] || 'stopped';

            const { data: updatedCampaign, error } = await supabase
                .from('infinite_outreach_campaigns')
                .update({
                    status: newStatus,
                    stopped_at: new Date().toISOString(),
                    next_cycle_at: null,
                    updated_at: new Date().toISOString()
                })
                .eq('id', campaignId)
                .select()
                .single();

            if (error) {
                throw new Error(`Failed to stop campaign: ${error.message}`);
            }

            console.log(`[LoopCoordinator] Campaign ${campaignId} stopped with status: ${newStatus}`);

            return {
                success: true,
                campaignId,
                status: newStatus,
                reason
            };

        } catch (error) {
            console.error(`[LoopCoordinator] Error stopping campaign:`, error);
            throw error;
        }
    }

    /**
     * Resume quota-reached campaigns after daily reset
     * @private
     */
    async _resumeQuotaReachedCampaigns() {
        try {
            console.log('[LoopCoordinator] Resuming quota-reached campaigns...');

            const { data: campaigns, error } = await supabase
                .from('infinite_outreach_campaigns')
                .select('*')
                .eq('status', 'quota_reached');

            if (error) {
                throw new Error(`Failed to fetch quota-reached campaigns: ${error.message}`);
            }

            if (!campaigns || campaigns.length === 0) {
                console.log('[LoopCoordinator] No quota-reached campaigns to resume');
                return;
            }

            console.log(`[LoopCoordinator] Found ${campaigns.length} quota-reached campaigns to resume`);

            for (const campaign of campaigns) {
                try {
                    // Update status to running
                    await supabase
                        .from('infinite_outreach_campaigns')
                        .update({
                            status: 'running',
                            updated_at: new Date().toISOString()
                        })
                        .eq('id', campaign.id);

                    // Restart campaign
                    await this.startCampaign(campaign.id);

                    console.log(`[LoopCoordinator] Resumed campaign ${campaign.id}`);
                } catch (error) {
                    console.error(`[LoopCoordinator] Failed to resume campaign ${campaign.id}:`, error);
                }
            }

        } catch (error) {
            console.error('[LoopCoordinator] Error resuming campaigns:', error);
        }
    }

    /**
     * Get active campaigns status
     * @returns {Array} Active campaigns with status
     */
    getActiveCampaignsStatus() {
        const status = [];

        for (const [campaignId, state] of this.activeCampaigns.entries()) {
            status.push({
                campaignId,
                startedAt: state.startedAt,
                lastCycleAt: state.lastCycleAt,
                intervalMs: state.intervalMs,
                intervalHours: state.intervalMs / (60 * 60 * 1000)
            });
        }

        return status;
    }

    /**
     * Update cycle DM stats (called by dmEngine when DMs are sent/failed)
     * @param {string} campaignId - Infinite campaign ID
     * @param {string} status - 'sent' or 'failed'
     * @returns {Promise<void>}
     */
    async updateCycleDMStats(campaignId, status) {
        try {
            // Get the most recent cycle for this campaign
            const { data: cycle, error } = await supabase
                .from('infinite_campaign_cycles')
                .select('*')
                .eq('campaign_id', campaignId)
                .order('started_at', { ascending: false })
                .limit(1)
                .single();

            if (error || !cycle) {
                console.error(`[LoopCoordinator] Could not find cycle for campaign ${campaignId}:`, error);
                return;
            }

            // Increment the appropriate counter
            const updates = status === 'sent'
                ? { dms_sent: (cycle.dms_sent || 0) + 1 }
                : { dms_failed: (cycle.dms_failed || 0) + 1 };

            await supabase
                .from('infinite_campaign_cycles')
                .update(updates)
                .eq('id', cycle.id);

            console.log(`[LoopCoordinator] Updated cycle ${cycle.cycle_number} for campaign ${campaignId}: ${status}`);
        } catch (error) {
            console.error(`[LoopCoordinator] Error updating cycle DM stats:`, error);
            // Non-fatal - don't throw
        }
    }

    /**
     * Load and resume all running campaigns on startup
     * Call this when server starts
     * @returns {Promise<Object>} { resumedCount, errors }
     */
    async resumeAllRunningCampaigns() {
        try {
            console.log('[LoopCoordinator] Resuming all running campaigns on startup...');

            const { data: campaigns, error } = await supabase
                .from('infinite_outreach_campaigns')
                .select('*')
                .eq('status', 'running');

            if (error) {
                throw new Error(`Failed to fetch running campaigns: ${error.message}`);
            }

            if (!campaigns || campaigns.length === 0) {
                console.log('[LoopCoordinator] No running campaigns to resume');
                return { resumedCount: 0, errors: [] };
            }

            console.log(`[LoopCoordinator] Found ${campaigns.length} running campaigns. Resuming...`);

            const errors = [];
            let resumedCount = 0;

            for (const campaign of campaigns) {
                try {
                    await this.startCampaign(campaign.id);
                    resumedCount++;
                } catch (error) {
                    console.error(`[LoopCoordinator] Failed to resume campaign ${campaign.id}:`, error);
                    errors.push({
                        campaignId: campaign.id,
                        error: error.message
                    });
                }
            }

            console.log(`[LoopCoordinator] Resumed ${resumedCount} campaigns, ${errors.length} errors`);

            return { resumedCount, errors };

        } catch (error) {
            console.error('[LoopCoordinator] Error resuming campaigns:', error);
            throw error;
        }
    }

    /**
     * Send alert to user when hashtag source is skipped due to insufficient credits
     */
    async _sendCreditLimitAlert(campaign, skippedSource, fallbackSource, creditCheck) {
        try {
            console.log(`[LoopCoordinator] Sending credit limit alert for campaign ${campaign.id}`);

            // 1. Create in-app notification
            await supabase.from('notifications').insert({
                user_id: campaign.user_id,
                type: 'infinite_outreach_credit_limit',
                title: 'Hashtag Source Skipped - Low Credits',
                message: `Campaign "${campaign.name}" skipped hashtag source "${skippedSource.source_value}" due to insufficient credits. Using "${fallbackSource.source_type}" source instead.`,
                metadata: {
                    campaign_id: campaign.id,
                    skipped_source_id: skippedSource.id,
                    skipped_source_value: skippedSource.source_value,
                    fallback_source_id: fallbackSource.id,
                    fallback_source_type: fallbackSource.source_type,
                    credits_available: creditCheck.available,
                    credits_required: creditCheck.required
                },
                read: false
            });

            console.log(`[LoopCoordinator] In-app notification created`);

            // 2. Send email notification
            const { data: user } = await supabase
                .from('users')
                .select('email, email_preferences')
                .eq('id', campaign.user_id)
                .single();

            if (user && user.email_preferences?.campaign_alerts !== false) {
                await emailService.sendCreditLimitAlert({
                    to: user.email,
                    campaignName: campaign.name,
                    skippedSource: skippedSource.source_value,
                    fallbackSource: `${fallbackSource.source_type}: ${fallbackSource.source_value || 'N/A'}`,
                    creditsAvailable: creditCheck.available,
                    creditsNeeded: creditCheck.required
                });

                console.log(`[LoopCoordinator] Email alert sent to ${user.email}`);
            } else {
                console.log(`[LoopCoordinator] Email alerts disabled for user ${campaign.user_id}`);
            }

            console.log(`[LoopCoordinator] Credit limit alert sent for campaign ${campaign.id}`);
        } catch (error) {
            console.error('[LoopCoordinator] Failed to send credit limit alert:', error);
            // Don't throw - alerting failure shouldn't stop the campaign
        }
    }
}

// Export singleton instance
export default new InfiniteLoopCoordinator();
