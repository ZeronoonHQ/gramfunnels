/**
 * LinkedIn Intent Tracking API Routes
 *
 * Endpoints for managing campaigns, sources, leads, and analytics
 */

import express from 'express';
import { supabase } from '../../config/supabase.js';
import { authMiddleware } from '../middleware/auth.js';
import { CONFIG } from '../../services/linkedinIntent/config.js';
import {
    watcherAccountPool,
    intentScoringService,
    postDiscoveryService,
    engagementCollectionService,
    intentQueue
} from '../../services/linkedinIntent/index.js';
import { runPersonalizationPrepForCampaign } from '../../services/linkedinIntent/services/aiPersonalizationBatchService.js';
import { sendConnectionRequest } from '../../services/linkedinIntent/services/outreachExecutionService.js';

const router = express.Router();

// ====================================
// CAMPAIGN MANAGEMENT
// ====================================

/**
 * POST /api/linkedin-intent/campaigns
 * Create a new intent tracking campaign
 */
router.post('/campaigns', authMiddleware, async (req, res) => {
    try {
        const {
            name,
            description,
            check_frequency_minutes = CONFIG.DEFAULT_CHECK_FREQUENCY_MINUTES,
            max_post_age_days = CONFIG.DEFAULT_MAX_POST_AGE_DAYS,
            scoring_threshold = CONFIG.DEFAULT_SCORING_THRESHOLD,
            scoring_weights,
            auto_add_to_lead_list = false,
            target_lead_list_id,
            max_posts_per_source_per_run = CONFIG.DEFAULT_MAX_POSTS_PER_SOURCE_PER_RUN,
            max_comments_per_post = CONFIG.DEFAULT_MAX_COMMENTS_PER_POST,
            max_reactions_per_post = CONFIG.DEFAULT_MAX_REACTIONS_PER_POST,
            // Outreach fields
            enable_outreach = false,
            sender_account_id,
            outreach_config,
            // AI Personalization fields
            ai_personalization_enabled = false,
            ai_personalization_prompt,
            ai_personalization_config,
            // Qualification fields
            qualification_mode = 'volume',
            daily_max_posts_checked = CONFIG.DAILY_LIMITS.DEFAULT_DAILY_MAX_POSTS_CHECKED,
            daily_max_events_checked = CONFIG.DAILY_LIMITS.DEFAULT_DAILY_MAX_EVENTS_CHECKED,
            daily_ai_qualification_limit = CONFIG.DAILY_LIMITS.DEFAULT_DAILY_AI_QUALIFICATION_LIMIT,
            ai_qualification_batch_size = CONFIG.DAILY_LIMITS.DEFAULT_AI_QUALIFICATION_BATCH_SIZE,
            ai_qualification_prompt,
            qualification_context,
            qualification_context_source = 'account'
        } = req.body;

        // Validate dedup_config if provided
        let dedupConfig = { mode: 'none' };
        if (req.body.dedup_config) {
            const { mode, exclude_campaign_ids } = req.body.dedup_config;
            const validModes = ['none', 'all_contacted', 'specific_campaigns'];
            if (!validModes.includes(mode)) {
                return res.status(400).json({ error: 'Invalid dedup_config.mode' });
            }
            dedupConfig = {
                mode,
                exclude_campaign_ids: mode === 'specific_campaigns' ? (exclude_campaign_ids || []) : []
            };
        }

        // Validate
        if (!name) {
            return res.status(400).json({ error: 'Campaign name is required' });
        }

        // Check LinkedIn Intent campaign limit
        const { data: subscription } = await supabase
            .from('subscriptions')
            .select('linkedin_intent_campaign_limit')
            .eq('user_id', req.user.id)
            .eq('status', 'active')
            .order('created_at', { ascending: false })
            .limit(1)
            .single();

        const campaignLimit = subscription?.linkedin_intent_campaign_limit ?? 1;

        const { count: activeCampaignCount } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', req.user.id)
            .in('status', ['active', 'draft']);

        if ((activeCampaignCount || 0) >= campaignLimit) {
            return res.status(403).json({
                error: `You have reached your limit of ${campaignLimit} active LinkedIn Intent campaign(s). Please pause or delete an existing campaign, or upgrade your plan.`,
                limit: campaignLimit,
                current: activeCampaignCount,
                upgradeRequired: true
            });
        }

        if (check_frequency_minutes < CONFIG.MIN_CHECK_FREQUENCY_MINUTES ||
            check_frequency_minutes > CONFIG.MAX_CHECK_FREQUENCY_MINUTES) {
            return res.status(400).json({
                error: `check_frequency_minutes must be between ${CONFIG.MIN_CHECK_FREQUENCY_MINUTES} and ${CONFIG.MAX_CHECK_FREQUENCY_MINUTES}`
            });
        }

        if (auto_add_to_lead_list && !target_lead_list_id) {
            return res.status(400).json({
                error: 'target_lead_list_id is required when auto_add_to_lead_list is enabled'
            });
        }

        // Validate limit fields
        if (max_posts_per_source_per_run < 10 || max_posts_per_source_per_run > 200) {
            return res.status(400).json({
                error: 'max_posts_per_source_per_run must be between 10 and 200'
            });
        }

        if (max_comments_per_post < 10 || max_comments_per_post > 500) {
            return res.status(400).json({
                error: 'max_comments_per_post must be between 10 and 500'
            });
        }

        if (max_reactions_per_post < 10 || max_reactions_per_post > 500) {
            return res.status(400).json({
                error: 'max_reactions_per_post must be between 10 and 500'
            });
        }

        // Validate qualification fields
        if (!['volume', 'quality'].includes(qualification_mode)) {
            return res.status(400).json({ error: "qualification_mode must be 'volume' or 'quality'" });
        }
        if (!['account', 'custom'].includes(qualification_context_source)) {
            return res.status(400).json({ error: "qualification_context_source must be 'account' or 'custom'" });
        }

        // Validate outreach fields
        if (enable_outreach && !sender_account_id) {
            return res.status(400).json({
                error: 'sender_account_id is required when enable_outreach is true'
            });
        }

        if (sender_account_id) {
            // Verify sender account belongs to user
            const { data: senderAccount } = await supabase
                .from('social_accounts')
                .select('id')
                .eq('id', sender_account_id)
                .eq('user_id', req.user.id)
                .eq('auth_method', 'unipile')
                .single();

            if (!senderAccount) {
                return res.status(400).json({
                    error: 'Invalid sender_account_id or account does not belong to you'
                });
            }
        }

        // Create campaign
        const { data: campaign, error } = await supabase
            .from('linkedin_intent_campaigns')
            .insert({
                user_id: req.user.id,
                name,
                description,
                status: CONFIG.CAMPAIGN_STATUS.DRAFT,
                check_frequency_minutes,
                max_post_age_days,
                scoring_threshold,
                scoring_weights: scoring_weights || CONFIG.DEFAULT_SCORING_WEIGHTS,
                auto_add_to_lead_list,
                target_lead_list_id,
                max_posts_per_source_per_run,
                max_comments_per_post,
                max_reactions_per_post,
                // Outreach fields
                enable_outreach,
                sender_account_id,
                outreach_config: outreach_config || {
                    auto_send_followup: false,
                    followup_delay_days: 3,
                    max_pending_invites: 100
                },
                // AI Personalization fields
                ai_personalization_enabled,
                ai_personalization_prompt: ai_personalization_prompt || null,
                ai_personalization_config: ai_personalization_config || null,
                // Qualification fields
                qualification_mode,
                daily_max_posts_checked,
                daily_max_events_checked,
                daily_ai_qualification_limit,
                ai_qualification_batch_size,
                ai_qualification_prompt: ai_qualification_prompt || null,
                qualification_context: qualification_context_source === 'custom' ? (qualification_context || null) : null,
                qualification_context_source,
                dedup_config: dedupConfig,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            })
            .select()
            .single();

        if (error) {
            throw error;
        }

        res.json({
            success: true,
            campaign
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error creating campaign:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/linkedin-intent/campaigns
 * List all campaigns for the user
 */
router.get('/campaigns', authMiddleware, async (req, res) => {
    try {
        // Query campaigns table directly with basic info
        const { data: campaigns, error } = await supabase
            .from('linkedin_intent_campaigns')
            .select('*')
            .eq('user_id', req.user.id)
            .order('created_at', { ascending: false });

        if (error) {
            throw error;
        }

        // Enrich each campaign with real-time qualified lead count
        const enrichedCampaigns = await Promise.all((campaigns || []).map(async (campaign) => {
            const { count } = await supabase
                .from('linkedin_intent_leads')
                .select('id', { count: 'exact', head: true })
                .eq('campaign_id', campaign.id)
                .gte('intent_score', campaign.scoring_threshold || CONFIG.DEFAULT_SCORING_THRESHOLD)
                .is('archived_at', null); // exclude archived leads

            return {
                ...campaign,
                qualified_leads: count || 0
            };
        }));

        console.log('[LinkedInIntentAPI] Fetched campaigns for user:', req.user.id, 'Count:', enrichedCampaigns.length);

        res.json(enrichedCampaigns);

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error fetching campaigns:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/linkedin-intent/campaigns/:id
 * Get campaign details
 */
router.get('/campaigns/:id', authMiddleware, async (req, res) => {
    try {
        const { data: campaign, error } = await supabase
            .from('linkedin_intent_campaigns')
            .select('*')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (error || !campaign) {
            console.error('[LinkedInIntentAPI] Campaign not found:', error);
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Enrich with real-time qualified lead count
        const { count: qualifiedCount } = await supabase
            .from('linkedin_intent_leads')
            .select('id', { count: 'exact', head: true })
            .eq('campaign_id', campaign.id)
            .gte('intent_score', campaign.scoring_threshold || CONFIG.DEFAULT_SCORING_THRESHOLD)
            .is('archived_at', null);

        res.json({
            ...campaign,
            qualified_leads: qualifiedCount || 0
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error fetching campaign:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * PATCH /api/linkedin-intent/campaigns/:id
 * Update campaign settings
 */
router.patch('/campaigns/:id', authMiddleware, async (req, res) => {
    try {
        // Verify ownership
        const { data: existing } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (!existing) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        const updates = {};
        const allowedFields = [
            'name', 'description', 'check_frequency_minutes', 'max_post_age_days',
            'scoring_threshold', 'scoring_weights', 'auto_add_to_lead_list', 'target_lead_list_id',
            'max_posts_per_source_per_run', 'max_comments_per_post', 'max_reactions_per_post',
            // Outreach fields
            'enable_outreach', 'sender_account_id', 'outreach_config',
            // AI Personalization fields
            'ai_personalization_enabled', 'ai_personalization_prompt', 'ai_personalization_config',
            // Qualification fields (success_limit target is never accepted from client)
            'qualification_mode', 'daily_max_posts_checked', 'daily_max_events_checked',
            'daily_ai_qualification_limit', 'ai_qualification_batch_size', 'ai_qualification_prompt',
            'qualification_context', 'qualification_context_source'
        ];

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        }

        // Validate and apply dedup_config if provided
        if (req.body.dedup_config) {
            const { mode, exclude_campaign_ids } = req.body.dedup_config;
            const validModes = ['none', 'all_contacted', 'specific_campaigns'];
            if (!validModes.includes(mode)) {
                return res.status(400).json({ error: 'Invalid dedup_config.mode' });
            }
            updates.dedup_config = {
                mode,
                exclude_campaign_ids: mode === 'specific_campaigns' ? (exclude_campaign_ids || []) : []
            };
        }

        // Validate outreach fields
        if (updates.enable_outreach && !updates.sender_account_id) {
            // Check if campaign already has a sender_account_id
            const { data: existingCampaign } = await supabase
                .from('linkedin_intent_campaigns')
                .select('sender_account_id')
                .eq('id', req.params.id)
                .single();

            if (!existingCampaign.sender_account_id) {
                return res.status(400).json({
                    error: 'sender_account_id is required when enabling outreach'
                });
            }
        }

        if (updates.sender_account_id) {
            // Verify sender account belongs to user
            const { data: senderAccount } = await supabase
                .from('linkedin_intent_sender_accounts')
                .select('id')
                .eq('id', updates.sender_account_id)
                .eq('user_id', req.user.id)
                .single();

            if (!senderAccount) {
                return res.status(400).json({
                    error: 'Invalid sender_account_id or account does not belong to you'
                });
            }
        }

        // Validate limit fields if they're being updated
        if (updates.max_posts_per_source_per_run !== undefined) {
            if (updates.max_posts_per_source_per_run < 10 || updates.max_posts_per_source_per_run > 200) {
                return res.status(400).json({
                    error: 'max_posts_per_source_per_run must be between 10 and 200'
                });
            }
        }

        if (updates.max_comments_per_post !== undefined) {
            if (updates.max_comments_per_post < 10 || updates.max_comments_per_post > 500) {
                return res.status(400).json({
                    error: 'max_comments_per_post must be between 10 and 500'
                });
            }
        }

        if (updates.max_reactions_per_post !== undefined) {
            if (updates.max_reactions_per_post < 10 || updates.max_reactions_per_post > 500) {
                return res.status(400).json({
                    error: 'max_reactions_per_post must be between 10 and 500'
                });
            }
        }

        // Validate qualification fields
        if (updates.qualification_mode !== undefined && !['volume', 'quality'].includes(updates.qualification_mode)) {
            return res.status(400).json({ error: "qualification_mode must be 'volume' or 'quality'" });
        }
        if (updates.qualification_context_source !== undefined && !['account', 'custom'].includes(updates.qualification_context_source)) {
            return res.status(400).json({ error: "qualification_context_source must be 'account' or 'custom'" });
        }

        // If switching from quality → volume, apply score threshold to pending leads
        if (updates.qualification_mode === 'volume') {
            const { data: currentCampaign } = await supabase
                .from('linkedin_intent_campaigns')
                .select('qualification_mode, scoring_threshold')
                .eq('id', req.params.id)
                .single();

            if (currentCampaign?.qualification_mode === 'quality') {
                const threshold = currentCampaign.scoring_threshold ?? CONFIG.DEFAULT_SCORING_THRESHOLD;
                // Qualify pending leads that meet the score threshold
                await supabase
                    .from('linkedin_intent_leads')
                    .update({
                        ai_qualification_status: 'skipped',
                        is_qualified: true,
                        qualified_at: new Date().toISOString(),
                        updated_at: new Date().toISOString()
                    })
                    .eq('campaign_id', req.params.id)
                    .eq('ai_qualification_status', 'pending')
                    .gte('intent_score', threshold);

                // Reject pending leads that don't meet threshold
                await supabase
                    .from('linkedin_intent_leads')
                    .update({
                        ai_qualification_status: 'skipped',
                        is_qualified: false,
                        updated_at: new Date().toISOString()
                    })
                    .eq('campaign_id', req.params.id)
                    .eq('ai_qualification_status', 'pending')
                    .lt('intent_score', threshold);

                console.log(`[LinkedInIntentAPI] Applied score threshold to pending leads for campaign ${req.params.id} (quality → volume)`);
            }
        }

        // Ensure qualification_context is only stored for custom source
        if (updates.qualification_context_source === 'account') {
            updates.qualification_context = null;
        }

        updates.updated_at = new Date().toISOString();

        if (updates.ai_personalization_prompt !== undefined) {
            console.log(`[LinkedInIntentAPI] Saving ai_personalization_prompt for campaign ${req.params.id}:`, updates.ai_personalization_prompt ? `CUSTOM (${updates.ai_personalization_prompt.length} chars)` : 'NULL');
        }

        const { data: campaign, error } = await supabase
            .from('linkedin_intent_campaigns')
            .update(updates)
            .eq('id', req.params.id)
            .select()
            .single();

        if (error) {
            throw error;
        }

        // If prompt changed and caller wants existing unsent leads regenerated,
        // reset their ai_message so the personalization cron picks them up again.
        // Only admins are allowed to trigger bulk regeneration.
        let regeneratedCount = 0;
        if (req.body.regenerate_pending_messages && updates.ai_personalization_prompt !== undefined) {
            const { data: callerProfile } = await supabase
                .from('user_profiles')
                .select('role')
                .eq('id', req.user.id)
                .single();

            if (!callerProfile || callerProfile.role !== 'admin') {
                return res.status(403).json({ error: 'Only admins can regenerate existing queue messages' });
            }

            const { count } = await supabase
                .from('linkedin_intent_leads')
                .update({
                    ai_message: null,
                    ai_message_status: 'pending',
                    updated_at: new Date().toISOString()
                }, { count: 'exact' })
                .eq('campaign_id', req.params.id)
                .eq('outreach_status', 'not_contacted')
                .eq('is_archived', false)
                .eq('ai_message_status', 'ready');

            regeneratedCount = count || 0;
            console.log(`[LinkedInIntentAPI] Reset ${regeneratedCount} unsent leads for message regeneration on campaign ${req.params.id}`);
        }

        res.json({
            success: true,
            campaign,
            ...(req.body.regenerate_pending_messages ? { regenerated_leads_count: regeneratedCount } : {})
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error updating campaign:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * DELETE /api/linkedin-intent/campaigns/:id
 * Delete campaign (and all related data via CASCADE)
 */
router.delete('/campaigns/:id', authMiddleware, async (req, res) => {
    try {
        const campaignId = req.params.id;

        // Clean up queued jobs in Redis before deleting from DB
        try {
            const jobs = await intentQueue.getJobs(['waiting', 'delayed', 'active']);
            const campaignJobs = jobs.filter(job => job.data?.campaign_id === campaignId);

            let removedCount = 0;
            for (const job of campaignJobs) {
                try {
                    await job.remove();
                    removedCount++;
                } catch (removeErr) {
                    // Job may already be processing/completed, skip
                }
            }

            if (removedCount > 0) {
                console.log(`[LinkedInIntentAPI] Cleaned up ${removedCount} queued jobs for campaign ${campaignId}`);
            }
        } catch (queueErr) {
            console.error('[LinkedInIntentAPI] Error cleaning up queue jobs (proceeding with delete):', queueErr);
        }

        const { error } = await supabase
            .from('linkedin_intent_campaigns')
            .delete()
            .eq('id', campaignId)
            .eq('user_id', req.user.id);

        if (error) {
            throw error;
        }

        res.json({
            success: true,
            message: 'Campaign deleted'
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error deleting campaign:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/linkedin-intent/campaigns/:id/start
 * Start campaign monitoring and trigger immediate run
 */
router.post('/campaigns/:id/start', authMiddleware, async (req, res) => {
    try {
        // Verify ownership
        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('*')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (!campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Check if campaign has sources (optional - campaigns can now run with manual leads only)
        const { data: sources } = await supabase
            .from('linkedin_intent_campaign_sources')
            .select('*')
            .eq('campaign_id', req.params.id)
            .eq('is_active', true);

        const hasSources = sources && sources.length > 0;

        // Update campaign status and set next check time
        const nextCheckAt = new Date();
        nextCheckAt.setMinutes(nextCheckAt.getMinutes() + campaign.check_frequency_minutes);

        const { data: updated, error } = await supabase
            .from('linkedin_intent_campaigns')
            .update({
                status: CONFIG.CAMPAIGN_STATUS.ACTIVE,
                next_check_at: hasSources ? nextCheckAt.toISOString() : null, // Only schedule if sources exist
                last_run_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            })
            .eq('id', req.params.id)
            .select()
            .single();

        if (error) {
            throw error;
        }

        // Trigger immediate run by enqueuing post discovery tasks (only if sources exist)
        const enqueuedTasks = [];
        if (hasSources) {
            for (const source of sources) {
                const job = await intentQueue.add('post_discovery', {
                    task_type: 'post_discovery',
                    campaign_id: campaign.id,
                    source_id: source.id,
                    source_type: source.source_type,
                    source_value: source.source_value,
                    initial_run: true  // Flag to indicate campaign start
                }, {
                    attempts: 3,
                    backoff: {
                        type: 'exponential',
                        delay: 2000
                    }
                });

                enqueuedTasks.push({
                    source_id: source.id,
                    source_type: source.source_type,
                    job_id: job.id
                });
            }

            // Create job execution record
            await supabase
                .from('linkedin_intent_job_executions')
                .insert({
                    task_type: 'campaign_start',
                    campaign_id: campaign.id,
                    status: 'pending',
                    task_payload: {
                        initial_run: true,
                        sources_count: sources.length,
                        enqueued_tasks: enqueuedTasks
                    },
                    created_at: new Date().toISOString()
                });
        }

        res.json({
            success: true,
            campaign: updated,
            message: hasSources
                ? 'Campaign started and running immediately'
                : 'Campaign started (manual leads mode - no automatic engagement tracking)',
            tasks_enqueued: enqueuedTasks.length,
            mode: hasSources ? 'automatic' : 'manual'
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error starting campaign:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/linkedin-intent/campaigns/:id/pause
 * Pause campaign monitoring
 */
router.post('/campaigns/:id/pause', authMiddleware, async (req, res) => {
    try {
        const { data: updated, error } = await supabase
            .from('linkedin_intent_campaigns')
            .update({
                status: CONFIG.CAMPAIGN_STATUS.PAUSED,
                updated_at: new Date().toISOString()
            })
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .select()
            .single();

        if (error) {
            throw error;
        }

        res.json({
            success: true,
            campaign: updated,
            message: 'Campaign paused'
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error pausing campaign:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/linkedin-intent/campaigns/:id/resume
 * Resume paused campaign and trigger immediate run
 */
router.post('/campaigns/:id/resume', authMiddleware, async (req, res) => {
    try {
        // Get campaign details
        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('*')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (!campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Get active sources (optional - campaigns can run with manual leads only)
        const { data: sources } = await supabase
            .from('linkedin_intent_campaign_sources')
            .select('*')
            .eq('campaign_id', req.params.id)
            .eq('is_active', true);

        const hasSources = sources && sources.length > 0;
        const nextCheckAt = new Date();
        nextCheckAt.setMinutes(nextCheckAt.getMinutes() + campaign.check_frequency_minutes);

        const { data: updated, error } = await supabase
            .from('linkedin_intent_campaigns')
            .update({
                status: CONFIG.CAMPAIGN_STATUS.ACTIVE,
                next_check_at: hasSources ? nextCheckAt.toISOString() : null, // Only schedule if sources exist
                last_run_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            })
            .eq('id', req.params.id)
            .select()
            .single();

        if (error) {
            throw error;
        }

        // Trigger immediate run if there are active sources
        const enqueuedTasks = [];
        if (sources && sources.length > 0) {
            for (const source of sources) {
                const job = await intentQueue.add('post_discovery', {
                    task_type: 'post_discovery',
                    campaign_id: campaign.id,
                    source_id: source.id,
                    source_type: source.source_type,
                    source_value: source.source_value,
                    resume_run: true  // Flag to indicate resume
                }, {
                    attempts: 3,
                    backoff: {
                        type: 'exponential',
                        delay: 2000
                    }
                });

                enqueuedTasks.push({
                    source_id: source.id,
                    source_type: source.source_type,
                    job_id: job.id
                });
            }

            // Create job execution record
            await supabase
                .from('linkedin_intent_job_executions')
                .insert({
                    task_type: 'campaign_resume',
                    campaign_id: campaign.id,
                    status: 'pending',
                    task_payload: {
                        resume_run: true,
                        sources_count: sources.length,
                        enqueued_tasks: enqueuedTasks
                    },
                    created_at: new Date().toISOString()
                });
        }

        res.json({
            success: true,
            campaign: updated,
            message: hasSources
                ? 'Campaign resumed and running immediately'
                : 'Campaign resumed (manual leads mode - no automatic engagement tracking)',
            tasks_enqueued: enqueuedTasks.length,
            mode: hasSources ? 'automatic' : 'manual'
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error resuming campaign:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/linkedin-intent/campaigns/:id/run-now
 * Manually trigger immediate campaign execution
 */
router.post('/campaigns/:id/run-now', authMiddleware, async (req, res) => {
    try {
        // 1. Verify campaign ownership and status
        const { data: campaign, error: campaignError } = await supabase
            .from('linkedin_intent_campaigns')
            .select('*, linkedin_intent_campaign_sources!inner(id, source_type, source_value, is_active)')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (campaignError || !campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // 2. Validate campaign can run
        if (campaign.status === CONFIG.CAMPAIGN_STATUS.DRAFT) {
            return res.status(400).json({
                error: 'Cannot run draft campaign. Start the campaign first.'
            });
        }

        const activeSources = campaign.linkedin_intent_campaign_sources.filter(s => s.is_active);
        if (activeSources.length === 0) {
            return res.status(400).json({
                error: 'Campaign has no active sources to monitor'
            });
        }

        // 3. Enqueue post discovery tasks for all active sources
        const enqueuedTasks = [];
        for (const source of activeSources) {
            const job = await intentQueue.add('post_discovery', {
                task_type: 'post_discovery',
                campaign_id: campaign.id,
                source_id: source.id,
                source_type: source.source_type,
                source_value: source.source_value,
                manual_trigger: true  // Flag to indicate manual run
            }, {
                attempts: 3,
                backoff: {
                    type: 'exponential',
                    delay: 2000
                }
            });

            enqueuedTasks.push({
                source_id: source.id,
                source_type: source.source_type,
                job_id: job.id
            });
        }

        // 4. Update last_run_at (but preserve next_check_at to maintain schedule)
        await supabase
            .from('linkedin_intent_campaigns')
            .update({
                last_run_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            })
            .eq('id', campaign.id);

        // 5. Create job execution record
        await supabase
            .from('linkedin_intent_job_executions')
            .insert({
                task_type: 'manual_run',
                campaign_id: campaign.id,
                status: 'pending',
                task_payload: {
                    manual_trigger: true,
                    sources_count: activeSources.length,
                    enqueued_tasks: enqueuedTasks
                },
                created_at: new Date().toISOString()
            });

        res.json({
            success: true,
            message: `Enqueued ${enqueuedTasks.length} post discovery tasks`,
            tasks: enqueuedTasks,
            estimated_completion: '2-5 minutes'
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error running campaign manually:', error);
        res.status(500).json({ error: error.message });
    }
});

// ====================================
// SOURCE MANAGEMENT
// ====================================

/**
 * POST /api/linkedin-intent/campaigns/:id/sources
 * Add a source to campaign
 */
router.post('/campaigns/:id/sources', authMiddleware, async (req, res) => {
    try {
        const { source_type, source_value } = req.body;

        // Verify campaign ownership
        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (!campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Validate source type
        if (!Object.values(CONFIG.SOURCE_TYPES).includes(source_type)) {
            return res.status(400).json({
                error: `Invalid source_type. Must be one of: ${Object.values(CONFIG.SOURCE_TYPES).join(', ')}`
            });
        }

        if (!source_value) {
            return res.status(400).json({ error: 'source_value is required' });
        }

        // Create source
        const { data: source, error } = await supabase
            .from('linkedin_intent_campaign_sources')
            .insert({
                campaign_id: req.params.id,
                source_type,
                source_value,
                is_active: true,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            })
            .select()
            .single();

        if (error) {
            if (error.code === '23505') { // Unique constraint violation
                return res.status(400).json({
                    error: 'This source already exists in the campaign'
                });
            }
            throw error;
        }

        res.json({
            success: true,
            source
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error adding source:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/linkedin-intent/campaigns/:id/sources
 * List campaign sources
 */
router.get('/campaigns/:id/sources', authMiddleware, async (req, res) => {
    try {
        // Verify ownership
        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (!campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        const { data: sources, error } = await supabase
            .from('linkedin_intent_campaign_sources')
            .select('*')
            .eq('campaign_id', req.params.id)
            .order('created_at', { ascending: false });

        if (error) {
            throw error;
        }

        res.json(sources || []);

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error fetching sources:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * PATCH /api/linkedin-intent/campaigns/:campaignId/sources/:sourceId
 * Update source (toggle active status)
 */
router.patch('/campaigns/:campaignId/sources/:sourceId', authMiddleware, async (req, res) => {
    try {
        // Verify campaign ownership
        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', req.params.campaignId)
            .eq('user_id', req.user.id)
            .single();

        if (!campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        const updates = { updated_at: new Date().toISOString() };

        if (req.body.is_active !== undefined) {
            updates.is_active = req.body.is_active;
        }

        const { data: source, error } = await supabase
            .from('linkedin_intent_campaign_sources')
            .update(updates)
            .eq('id', req.params.sourceId)
            .eq('campaign_id', req.params.campaignId)
            .select()
            .single();

        if (error) {
            throw error;
        }

        res.json({
            success: true,
            source
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error updating source:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * DELETE /api/linkedin-intent/campaigns/:campaignId/sources/:sourceId
 * Delete source
 */
router.delete('/campaigns/:campaignId/sources/:sourceId', authMiddleware, async (req, res) => {
    try {
        // Verify campaign ownership
        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', req.params.campaignId)
            .eq('user_id', req.user.id)
            .single();

        if (!campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        const { error } = await supabase
            .from('linkedin_intent_campaign_sources')
            .delete()
            .eq('id', req.params.sourceId)
            .eq('campaign_id', req.params.campaignId);

        if (error) {
            throw error;
        }

        res.json({
            success: true,
            message: 'Source deleted'
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error deleting source:', error);
        res.status(500).json({ error: error.message });
    }
});

// ====================================
// LEADS
// ====================================

/**
 * GET /api/linkedin-intent/campaigns/:id/leads
 * List leads for campaign
 */
router.get('/campaigns/:id/leads', authMiddleware, async (req, res) => {
    try {
        // Verify ownership
        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (!campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        const { qualified_only, status, min_score } = req.query;

        // Fetch from linkedin_intent_leads to get score_breakdown
        let query = supabase
            .from('linkedin_intent_leads')
            .select('*')
            .eq('campaign_id', req.params.id);

        if (qualified_only === 'true') {
            query = query.eq('is_qualified', true);
        }

        if (status) {
            query = query.eq('status', status);
        }

        if (min_score) {
            query = query.gte('intent_score', parseInt(min_score));
        }

        // Filter out archived leads by default (unless explicitly requested)
        const { include_archived } = req.query;
        if (include_archived !== 'true') {
            query = query.eq('is_archived', false);
        }

        query = query.order('intent_score', { ascending: false });

        const { data: leads, error } = await query;

        if (error) {
            throw error;
        }

        res.json({
            success: true,
            leads: leads || []
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error fetching leads:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/linkedin-intent/leads/:id
 * Get lead details
 */
router.get('/leads/:id', authMiddleware, async (req, res) => {
    try {
        const { data: lead, error } = await supabase
            .from('v_linkedin_intent_lead_engagement')
            .select('*')
            .eq('lead_id', req.params.id)
            .single();

        if (error || !lead) {
            return res.status(404).json({ error: 'Lead not found' });
        }

        // Verify ownership via campaign
        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', lead.campaign_id)
            .eq('user_id', req.user.id)
            .single();

        if (!campaign) {
            return res.status(404).json({ error: 'Lead not found' });
        }

        // Get recent events
        const { data: events } = await supabase
            .from('linkedin_intent_events')
            .select('*')
            .eq('campaign_id', lead.campaign_id)
            .eq('engager_linkedin_id', lead.linkedin_profile_id)
            .order('event_timestamp', { ascending: false })
            .limit(20);

        res.json({
            success: true,
            lead,
            recent_events: events || []
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error fetching lead:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * PATCH /api/linkedin-intent/leads/:id
 * Update lead status
 */
router.patch('/leads/:id', authMiddleware, async (req, res) => {
    try {
        const { status } = req.body;

        // Verify ownership
        const { data: lead } = await supabase
            .from('linkedin_intent_leads')
            .select('campaign_id')
            .eq('id', req.params.id)
            .single();

        if (!lead) {
            return res.status(404).json({ error: 'Lead not found' });
        }

        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', lead.campaign_id)
            .eq('user_id', req.user.id)
            .single();

        if (!campaign) {
            return res.status(404).json({ error: 'Lead not found' });
        }

        // Validate status
        if (status && !Object.values(CONFIG.LEAD_STATUS).includes(status)) {
            return res.status(400).json({
                error: `Invalid status. Must be one of: ${Object.values(CONFIG.LEAD_STATUS).join(', ')}`
            });
        }

        const { data: updated, error } = await supabase
            .from('linkedin_intent_leads')
            .update({
                status,
                updated_at: new Date().toISOString()
            })
            .eq('id', req.params.id)
            .select()
            .single();

        if (error) {
            throw error;
        }

        res.json({
            success: true,
            lead: updated
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error updating lead:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * PATCH /api/linkedin-intent/leads/:id/ai-message
 * Update the prepared AI connection message for a lead (user edits before send)
 */
router.patch('/leads/:id/ai-message', authMiddleware, async (req, res) => {
    try {
        const { message } = req.body;

        if (typeof message !== 'string') {
            return res.status(400).json({ error: 'message must be a string' });
        }

        const trimmed = message.trim();
        if (trimmed.length > 300) {
            return res.status(400).json({ error: 'Message exceeds 300 character LinkedIn limit' });
        }

        // Verify ownership via campaign
        const { data: lead } = await supabase
            .from('linkedin_intent_leads')
            .select('campaign_id')
            .eq('id', req.params.id)
            .single();

        if (!lead) return res.status(404).json({ error: 'Lead not found' });

        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', lead.campaign_id)
            .eq('user_id', req.user.id)
            .single();

        if (!campaign) return res.status(404).json({ error: 'Lead not found' });

        const { data: updated, error } = await supabase
            .from('linkedin_intent_leads')
            .update({
                ai_message: trimmed || null,
                // If the user cleared the message, mark skipped; otherwise ready
                ai_message_status: trimmed ? 'ready' : 'skipped',
                ai_message_generated_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            })
            .eq('id', req.params.id)
            .select('id, ai_message, ai_message_status')
            .single();

        if (error) throw error;

        res.json({ success: true, lead: updated });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error updating ai_message:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/linkedin-intent/campaigns/:id/outreach-queue
 * Leads awaiting outreach with their prepared messages — for the pre-send review UI
 */
router.get('/campaigns/:id/outreach-queue', authMiddleware, async (req, res) => {
    try {
        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id, qualification_mode, ai_personalization_enabled, enable_outreach')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (!campaign) return res.status(404).json({ error: 'Campaign not found' });

        let query = supabase
            .from('linkedin_intent_leads')
            .select('id, name, headline, profile_url, profile_picture_url, company, title, intent_score, ai_message, ai_message_status, outreach_status, is_qualified, ai_qualification_status, updated_at')
            .eq('campaign_id', req.params.id)
            .eq('outreach_status', 'not_contacted')
            .eq('is_archived', false)
            .order('intent_score', { ascending: false });

        if (campaign.qualification_mode === 'quality') {
            query = query.eq('ai_qualification_status', 'approved');
        } else {
            query = query.eq('is_qualified', true);
        }

        const { data: leads, error } = await query;
        if (error) throw error;

        res.json({
            success: true,
            leads: leads || [],
            meta: {
                aiPersonalizationEnabled: campaign.ai_personalization_enabled || false,
                outreachEnabled: campaign.enable_outreach || false,
                qualificationMode: campaign.qualification_mode || 'volume'
            }
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error fetching outreach queue:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/linkedin-intent/campaigns/:id/leads
 * Manually add a lead to a campaign
 */
router.post('/campaigns/:id/leads', authMiddleware, async (req, res) => {
    try {
        const {
            linkedin_profile_url,
            full_name,
            name,
            headline,
            company,
            title,
            location,
            profile_picture_url,
            intent_score = 0,
            is_qualified = false,
            context
        } = req.body;

        // Verify campaign ownership
        const { data: campaign, error: campaignError } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id, user_id')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (campaignError || !campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Extract linkedin_profile_id from URL (e.g., https://www.linkedin.com/in/username/)
        let linkedin_profile_id;
        if (linkedin_profile_url) {
            const match = linkedin_profile_url.match(/linkedin\.com\/in\/([^\/\?]+)/);
            if (match) {
                linkedin_profile_id = match[1];
            } else {
                return res.status(400).json({ error: 'Invalid LinkedIn profile URL. Expected format: https://www.linkedin.com/in/username/' });
            }
        } else {
            return res.status(400).json({ error: 'linkedin_profile_url is required' });
        }

        // Check if lead already exists in this campaign
        const { data: existingLead } = await supabase
            .from('linkedin_intent_leads')
            .select('id, name, outreach_status')
            .eq('campaign_id', req.params.id)
            .eq('linkedin_profile_id', linkedin_profile_id)
            .single();

        if (existingLead) {
            return res.status(409).json({
                error: 'Lead already exists in this campaign',
                lead: existingLead
            });
        }

        // Create the lead
        const now = new Date().toISOString();
        const { data: newLead, error: insertError } = await supabase
            .from('linkedin_intent_leads')
            .insert({
                campaign_id: req.params.id,
                linkedin_profile_id,
                profile_url: linkedin_profile_url,
                name: full_name || name || 'Unknown', // Use full_name if provided, otherwise name
                headline,
                company,
                title,
                location,
                profile_picture_url,
                intent_score,
                is_qualified,
                qualified_at: is_qualified ? now : null, // Set qualified timestamp if marked as qualified
                context,
                outreach_status: 'not_contacted',
                status: is_qualified ? 'qualified' : 'new',
                is_archived: false // Ensure lead is not archived
            })
            .select()
            .single();

        if (insertError) {
            console.error('[LinkedInIntentAPI] Error creating lead:', insertError);
            throw insertError;
        }

        // Increment campaign's total_leads_generated counter if lead is qualified
        if (is_qualified) {
            const { data: leadCount } = await supabase
                .from('linkedin_intent_leads')
                .select('id', { count: 'exact', head: true })
                .eq('campaign_id', req.params.id)
                .eq('is_qualified', true);

            await supabase
                .from('linkedin_intent_campaigns')
                .update({
                    total_leads_generated: leadCount?.count || 1,
                    updated_at: now
                })
                .eq('id', req.params.id);
        }

        console.log(`[LinkedInIntentAPI] Manually added lead ${newLead.id} to campaign ${req.params.id}`);

        res.json({
            success: true,
            lead: newLead,
            message: 'Lead added successfully'
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error adding lead:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/linkedin-intent/leads/:id/archive
 * Archive a lead (soft delete - can be restored)
 */
router.post('/leads/:id/archive', authMiddleware, async (req, res) => {
    try {
        const { reason } = req.body;

        // Verify ownership
        const { data: lead } = await supabase
            .from('linkedin_intent_leads')
            .select('campaign_id, name, linkedin_profile_id')
            .eq('id', req.params.id)
            .single();

        if (!lead) {
            return res.status(404).json({ error: 'Lead not found' });
        }

        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', lead.campaign_id)
            .eq('user_id', req.user.id)
            .single();

        if (!campaign) {
            return res.status(404).json({ error: 'Lead not found' });
        }

        // Archive the lead
        const { data: archived, error } = await supabase
            .from('linkedin_intent_leads')
            .update({
                is_archived: true,
                archived_at: new Date().toISOString(),
                archived_reason: reason || null,
                updated_at: new Date().toISOString()
            })
            .eq('id', req.params.id)
            .select()
            .single();

        if (error) {
            throw error;
        }

        console.log(`[LinkedInIntentAPI] Lead archived: ${lead.name} (${req.params.id})`);

        res.json({
            success: true,
            message: 'Lead archived successfully',
            lead: archived
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error archiving lead:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/linkedin-intent/leads/:id/restore
 * Restore an archived lead
 */
router.post('/leads/:id/restore', authMiddleware, async (req, res) => {
    try {
        // Verify ownership
        const { data: lead } = await supabase
            .from('linkedin_intent_leads')
            .select('campaign_id, name')
            .eq('id', req.params.id)
            .single();

        if (!lead) {
            return res.status(404).json({ error: 'Lead not found' });
        }

        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', lead.campaign_id)
            .eq('user_id', req.user.id)
            .single();

        if (!campaign) {
            return res.status(404).json({ error: 'Lead not found' });
        }

        // Restore the lead
        const { data: restored, error } = await supabase
            .from('linkedin_intent_leads')
            .update({
                is_archived: false,
                archived_at: null,
                archived_reason: null,
                updated_at: new Date().toISOString()
            })
            .eq('id', req.params.id)
            .select()
            .single();

        if (error) {
            throw error;
        }

        console.log(`[LinkedInIntentAPI] Lead restored: ${lead.name} (${req.params.id})`);

        res.json({
            success: true,
            message: 'Lead restored successfully',
            lead: restored
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error restoring lead:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/linkedin-intent/leads/:id/block
 * Block a LinkedIn profile permanently (adds to blocklist)
 */
router.post('/leads/:id/block', authMiddleware, async (req, res) => {
    try {
        const { reason } = req.body;

        // Verify ownership and get lead details
        const { data: lead } = await supabase
            .from('linkedin_intent_leads')
            .select('campaign_id, name, linkedin_profile_id, profile_url')
            .eq('id', req.params.id)
            .single();

        if (!lead) {
            return res.status(404).json({ error: 'Lead not found' });
        }

        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', lead.campaign_id)
            .eq('user_id', req.user.id)
            .single();

        if (!campaign) {
            return res.status(404).json({ error: 'Lead not found' });
        }

        // Add to blocklist
        const { data: blocked, error: blockError } = await supabase
            .from('linkedin_intent_blocked_profiles')
            .insert({
                user_id: req.user.id,
                linkedin_profile_id: lead.linkedin_profile_id,
                profile_url: lead.profile_url,
                name: lead.name,
                blocked_reason: reason || null,
                blocked_at: new Date().toISOString(),
                created_at: new Date().toISOString()
            })
            .select()
            .single();

        if (blockError) {
            // If already blocked, that's okay
            if (blockError.code === '23505') {
                console.log(`[LinkedInIntentAPI] Profile already blocked: ${lead.linkedin_profile_id}`);
            } else {
                throw blockError;
            }
        }

        // Delete the lead (hard delete since they're now blocked)
        const { error: deleteError } = await supabase
            .from('linkedin_intent_leads')
            .delete()
            .eq('id', req.params.id);

        if (deleteError) {
            throw deleteError;
        }

        console.log(`[LinkedInIntentAPI] Profile blocked: ${lead.name} (${lead.linkedin_profile_id})`);

        res.json({
            success: true,
            message: 'Profile blocked successfully',
            blocked_profile: blocked
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error blocking profile:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/linkedin-intent/blocked-profiles
 * List blocked profiles for the user
 */
router.get('/blocked-profiles', authMiddleware, async (req, res) => {
    try {
        const { data: blockedProfiles, error } = await supabase
            .from('linkedin_intent_blocked_profiles')
            .select('*')
            .eq('user_id', req.user.id)
            .order('blocked_at', { ascending: false });

        if (error) {
            throw error;
        }

        res.json({
            success: true,
            blocked_profiles: blockedProfiles || []
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error fetching blocked profiles:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * DELETE /api/linkedin-intent/blocked-profiles/:profileId
 * Unblock a LinkedIn profile
 */
router.delete('/blocked-profiles/:profileId', authMiddleware, async (req, res) => {
    try {
        const { error } = await supabase
            .from('linkedin_intent_blocked_profiles')
            .delete()
            .eq('linkedin_profile_id', req.params.profileId)
            .eq('user_id', req.user.id);

        if (error) {
            throw error;
        }

        console.log(`[LinkedInIntentAPI] Profile unblocked: ${req.params.profileId}`);

        res.json({
            success: true,
            message: 'Profile unblocked successfully'
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error unblocking profile:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * DELETE /api/linkedin-intent/leads/:id
 * Delete/remove a lead (deprecated - use archive or block instead)
 */
router.delete('/leads/:id', authMiddleware, async (req, res) => {
    try {
        // Verify ownership
        const { data: lead } = await supabase
            .from('linkedin_intent_leads')
            .select('campaign_id, name')
            .eq('id', req.params.id)
            .single();

        if (!lead) {
            return res.status(404).json({ error: 'Lead not found' });
        }

        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', lead.campaign_id)
            .eq('user_id', req.user.id)
            .single();

        if (!campaign) {
            return res.status(404).json({ error: 'Lead not found' });
        }

        // Delete the lead
        const { error } = await supabase
            .from('linkedin_intent_leads')
            .delete()
            .eq('id', req.params.id);

        if (error) {
            throw error;
        }

        console.log(`[LinkedInIntentAPI] Lead deleted: ${lead.name} (${req.params.id})`);

        res.json({
            success: true,
            message: 'Lead removed successfully'
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error deleting lead:', error);
        res.status(500).json({ error: error.message });
    }
});

// ====================================
// ANALYTICS
// ====================================

/**
 * GET /api/linkedin-intent/campaigns/:id/analytics
 * Get campaign analytics
 */
router.get('/campaigns/:id/analytics', authMiddleware, async (req, res) => {
    try {
        // Verify ownership
        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (!campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Get various stats
        const [discoveryStats, collectionStats, scoringStats] = await Promise.all([
            postDiscoveryService.getDiscoveryStats(req.params.id),
            engagementCollectionService.getCollectionStats(req.params.id),
            intentScoringService.getScoringStats(req.params.id)
        ]);

        res.json({
            success: true,
            analytics: {
                discovery: discoveryStats,
                collection: collectionStats,
                scoring: scoringStats
            }
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error fetching analytics:', error);
        res.status(500).json({ error: error.message });
    }
});

// ====================================
// ADMIN ENDPOINTS (Watcher Accounts)
// ====================================

/**
 * GET /api/linkedin-intent/admin/watcher-accounts
 * List all watcher accounts (admin only)
 */
router.get('/admin/watcher-accounts', authMiddleware, async (req, res) => {
    try {
        // TODO: Add admin check middleware

        const { data: accounts, error } = await supabase
            .from('linkedin_intent_watcher_accounts')
            .select('*')
            .order('health_score', { ascending: false });

        if (error) {
            throw error;
        }

        // Get pool stats
        const poolStats = await watcherAccountPool.getPoolStats();

        res.json({
            success: true,
            accounts: accounts || [],
            pool_stats: poolStats
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error fetching watcher accounts:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/linkedin-intent/admin/watcher-accounts
 * Create watcher account (admin only)
 */
router.post('/admin/watcher-accounts', authMiddleware, async (req, res) => {
    try {
        // TODO: Add admin check middleware

        const account = await watcherAccountPool.createWatcherAccount(req.body);

        res.json({
            success: true,
            account
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error creating watcher account:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * PATCH /api/linkedin-intent/admin/watcher-accounts/:id
 * Update watcher account status (admin only)
 */
router.patch('/admin/watcher-accounts/:id', authMiddleware, async (req, res) => {
    try {
        // TODO: Add admin check middleware

        const { status } = req.body;

        if (!Object.values(CONFIG.WATCHER_STATUS).includes(status)) {
            return res.status(400).json({
                error: `Invalid status. Must be one of: ${Object.values(CONFIG.WATCHER_STATUS).join(', ')}`
            });
        }

        await watcherAccountPool.updateAccountStatus(req.params.id, status);

        const { data: account } = await supabase
            .from('linkedin_intent_watcher_accounts')
            .select('*')
            .eq('id', req.params.id)
            .single();

        res.json({
            success: true,
            account
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error updating watcher account:', error);
        res.status(500).json({ error: error.message });
    }
});

// ====================================
// SENDER ACCOUNTS (Outreach)
// ====================================

/**
 * POST /api/linkedin-intent/sender-accounts
 * Initialize outreach settings for an existing social account
 * Note: Social accounts are created through Unipile connection flow,
 * this endpoint just sets up outreach-specific fields
 */
router.post('/sender-accounts', authMiddleware, async (req, res) => {
    try {
        const {
            account_id, // ID of existing social_account
            daily_connection_limit = CONFIG.DEFAULT_DAILY_CONNECTION_LIMIT,
            daily_message_limit = CONFIG.DEFAULT_DAILY_MESSAGE_LIMIT,
            send_window_start = CONFIG.DEFAULT_SEND_WINDOW_START,
            send_window_end = CONFIG.DEFAULT_SEND_WINDOW_END,
            outreach_timezone = CONFIG.DEFAULT_TIMEZONE || 'UTC'
        } = req.body;

        // Validate
        if (!account_id) {
            return res.status(400).json({ error: 'account_id is required' });
        }

        if (daily_connection_limit < 5 || daily_connection_limit > 100) {
            return res.status(400).json({ error: 'daily_connection_limit must be between 5 and 100' });
        }

        if (daily_message_limit < 10 || daily_message_limit > 200) {
            return res.status(400).json({ error: 'daily_message_limit must be between 10 and 200' });
        }

        // Verify account exists and belongs to user
        const { data: existingAccount } = await supabase
            .from('social_accounts')
            .select('id')
            .eq('id', account_id)
            .eq('user_id', req.user.id)
            .eq('auth_method', 'unipile')
            .single();

        if (!existingAccount) {
            return res.status(404).json({ error: 'Social account not found or invalid' });
        }

        // Initialize outreach fields
        const { data: account, error } = await supabase
            .from('social_accounts')
            .update({
                daily_connection_limit,
                daily_message_limit,
                send_window_start,
                send_window_end,
                outreach_timezone,
                outreach_health_score: 100
            })
            .eq('id', account_id)
            .eq('auth_method', 'unipile')
            .select()
            .single();

        if (error) {
            throw error;
        }

        console.log(`[LinkedInIntentAPI] Outreach initialized for account: ${account.username}`);

        res.json({
            success: true,
            account
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error initializing outreach for account:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/linkedin-intent/sender-accounts
 * List user's sender accounts (from social_accounts with unipile)
 */
router.get('/sender-accounts', authMiddleware, async (req, res) => {
    try {
        const { data: accounts, error } = await supabase
            .from('social_accounts')
            .select('*')
            .eq('user_id', req.user.id)
            .eq('auth_method', 'unipile')
            .order('created_at', { ascending: false });

        if (error) {
            throw error;
        }

        res.json({
            success: true,
            accounts: accounts || []
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error fetching sender accounts:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/linkedin-intent/sender-accounts/:id
 * Get single sender account details
 */
router.get('/sender-accounts/:id', authMiddleware, async (req, res) => {
    try {
        const { data: account, error } = await supabase
            .from('social_accounts')
            .select('*')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .eq('auth_method', 'unipile')
            .single();

        if (error || !account) {
            return res.status(404).json({ error: 'Sender account not found' });
        }

        res.json({
            success: true,
            account
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error fetching sender account:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * PATCH /api/linkedin-intent/sender-accounts/:id
 * Update sender account settings
 */
router.patch('/sender-accounts/:id', authMiddleware, async (req, res) => {
    try {
        // Verify ownership
        const { data: existingAccount } = await supabase
            .from('social_accounts')
            .select('id')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .eq('auth_method', 'unipile')
            .single();

        if (!existingAccount) {
            return res.status(404).json({ error: 'Sender account not found' });
        }

        const {
            status,
            daily_connection_limit,
            daily_message_limit,
            send_window_start,
            send_window_end,
            outreach_timezone
        } = req.body;

        const updates = {};

        if (status && ['active', 'paused', 'suspended', 'error'].includes(status)) {
            updates.status = status;
        }
        if (daily_connection_limit) {
            if (daily_connection_limit < 5 || daily_connection_limit > 100) {
                return res.status(400).json({ error: 'daily_connection_limit must be between 5 and 100' });
            }
            updates.daily_connection_limit = daily_connection_limit;
        }
        if (daily_message_limit) {
            if (daily_message_limit < 10 || daily_message_limit > 200) {
                return res.status(400).json({ error: 'daily_message_limit must be between 10 and 200' });
            }
            updates.daily_message_limit = daily_message_limit;
        }
        if (send_window_start) updates.send_window_start = send_window_start;
        if (send_window_end) updates.send_window_end = send_window_end;
        if (outreach_timezone) updates.outreach_timezone = outreach_timezone;

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ error: 'No valid fields to update' });
        }

        const { data: account, error } = await supabase
            .from('social_accounts')
            .update(updates)
            .eq('id', req.params.id)
            .eq('auth_method', 'unipile')
            .select()
            .single();

        if (error) {
            throw error;
        }

        res.json({
            success: true,
            account
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error updating sender account:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * DELETE /api/linkedin-intent/sender-accounts/:id
 * Note: Since sender accounts are social_accounts used by the system,
 * we pause them instead of deleting
 */
router.delete('/sender-accounts/:id', authMiddleware, async (req, res) => {
    try {
        // Verify ownership
        const { data: account } = await supabase
            .from('social_accounts')
            .select('id')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .eq('auth_method', 'unipile')
            .single();

        if (!account) {
            return res.status(404).json({ error: 'Sender account not found' });
        }

        // Pause account instead of deleting (since it's a social account)
        const { error } = await supabase
            .from('social_accounts')
            .update({ status: 'paused' })
            .eq('id', req.params.id)
            .eq('auth_method', 'unipile');

        if (error) {
            throw error;
        }

        res.json({
            success: true,
            message: 'Sender account paused successfully'
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error pausing sender account:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/linkedin-intent/sender-accounts/:id/clear-cooldown
 * Clear cooldown for sender account (admin)
 */
router.post('/sender-accounts/:id/clear-cooldown', authMiddleware, async (req, res) => {
    try {
        // Verify ownership
        const { data: account } = await supabase
            .from('social_accounts')
            .select('id')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .eq('auth_method', 'unipile')
            .single();

        if (!account) {
            return res.status(404).json({ error: 'Sender account not found' });
        }

        const { data: updated, error } = await supabase
            .from('social_accounts')
            .update({ cooldown_until: null })
            .eq('id', req.params.id)
            .eq('auth_method', 'unipile')
            .select()
            .single();

        if (error) {
            throw error;
        }

        res.json({
            success: true,
            account: updated
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error clearing cooldown:', error);
        res.status(500).json({ error: error.message });
    }
});

// ====================================
// OUTREACH ACTIVITIES
// ====================================

/**
 * GET /api/linkedin-intent/outreach-activities
 * List outreach activities with filters
 */
router.get('/outreach-activities', authMiddleware, async (req, res) => {
    try {
        const { campaign_id, status, activity_type, limit = 50, offset = 0 } = req.query;

        let query = supabase
            .from('linkedin_intent_outreach_activities')
            .select(`
                *,
                campaign:linkedin_intent_campaigns!inner(id, name, user_id),
                lead:linkedin_intent_leads(id, full_name, linkedin_profile_url)
            `)
            .eq('campaign.user_id', req.user.id)
            .order('created_at', { ascending: false })
            .range(offset, offset + limit - 1);

        if (campaign_id) {
            query = query.eq('campaign_id', campaign_id);
        }

        if (status) {
            query = query.eq('status', status);
        }

        if (activity_type) {
            query = query.eq('activity_type', activity_type);
        }

        const { data: activities, error } = await query;

        if (error) {
            throw error;
        }

        res.json({
            success: true,
            activities: activities || [],
            pagination: {
                limit: parseInt(limit),
                offset: parseInt(offset)
            }
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error fetching outreach activities:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/linkedin-intent/campaigns/:id/outreach-activities
 * Get outreach activities for a campaign
 */
router.get('/campaigns/:id/outreach-activities', authMiddleware, async (req, res) => {
    try {
        // Verify ownership
        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (!campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        const { data: activities, error } = await supabase
            .from('linkedin_intent_outreach_activities')
            .select(`
                *,
                lead:linkedin_intent_leads(id, full_name, linkedin_profile_url)
            `)
            .eq('campaign_id', req.params.id)
            .order('created_at', { ascending: false })
            .limit(100);

        if (error) {
            throw error;
        }

        res.json({
            success: true,
            activities: activities || []
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error fetching campaign activities:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/linkedin-intent/campaigns/:id/outreach-stats
 * Get outreach statistics for a campaign
 */
router.get('/campaigns/:id/outreach-stats', authMiddleware, async (req, res) => {
    try {
        // Verify ownership
        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (!campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Get stats using database function
        const { data: stats, error } = await supabase
            .rpc('get_campaign_outreach_stats', { p_campaign_id: req.params.id });

        if (error) {
            throw error;
        }

        res.json({
            success: true,
            stats: stats[0] || {
                connections_sent: 0,
                connections_pending: 0,
                connections_accepted: 0,
                connections_rejected: 0,
                acceptance_rate: 0
            }
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error fetching outreach stats:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/linkedin-intent/campaigns/:id/outreach-queue-status
 * Get outreach queue status and scheduler info for a campaign
 */
router.get('/campaigns/:id/outreach-queue-status', authMiddleware, async (req, res) => {
    try {
        const { id: campaignId } = req.params;
        const userId = req.user.id;

        // Verify campaign ownership
        const { data: campaign, error: campaignError } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id, enable_outreach, status, sender_account_id, outreach_config, scoring_threshold')
            .eq('id', campaignId)
            .eq('user_id', userId)
            .single();

        if (campaignError || !campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Dynamically import queue services
        const { getQueueStats, getOutreachQueue } = await import('../../services/linkedinIntent/services/outreachSchedulerService.js');
        const { getSchedulerStats, isSchedulerRunning } = await import('../../services/linkedinIntent/jobs/outreachSchedulerCron.js');
        const { CONFIG: cfg } = await import('../../services/linkedinIntent/config.js');

        // Get global queue stats
        const queueStats = await getQueueStats();

        // Get campaign-specific job counts
        const queue = getOutreachQueue();
        const jobs = await queue.getJobs(['waiting', 'active', 'delayed']);
        const campaignJobs = jobs.filter(job => job.data.campaignId === campaignId);

        const campaignQueueStats = {
            waiting: 0,
            active: 0,
            delayed: 0,
            total: 0
        };

        for (const job of campaignJobs) {
            const state = await job.getState();
            if (state === 'waiting') campaignQueueStats.waiting++;
            else if (state === 'active') campaignQueueStats.active++;
            else if (state === 'delayed') campaignQueueStats.delayed++;
        }
        campaignQueueStats.total = campaignJobs.length;

        // Get scheduler status
        const schedulerStats = getSchedulerStats();

        // Get qualified leads ready for outreach (use intent_score threshold, not is_qualified)
        const threshold = campaign.scoring_threshold || cfg.DEFAULT_SCORING_THRESHOLD;
        const { count: leadsReadyCount } = await supabase
            .from('linkedin_intent_leads')
            .select('id', { count: 'exact', head: true })
            .eq('campaign_id', campaignId)
            .gte('intent_score', threshold)
            .eq('outreach_status', 'not_contacted')
            .is('archived_at', null);

        // Get AI message status breakdown for qualified leads
        const { count: messagesReadyCount } = await supabase
            .from('linkedin_intent_leads')
            .select('id', { count: 'exact', head: true })
            .eq('campaign_id', campaignId)
            .gte('intent_score', threshold)
            .eq('outreach_status', 'not_contacted')
            .eq('ai_message_status', 'ready')
            .is('archived_at', null);

        const { count: messagesPendingCount } = await supabase
            .from('linkedin_intent_leads')
            .select('id', { count: 'exact', head: true })
            .eq('campaign_id', campaignId)
            .gte('intent_score', threshold)
            .eq('outreach_status', 'not_contacted')
            .eq('ai_message_status', 'pending')
            .is('archived_at', null);

        const { count: messagesSkippedCount } = await supabase
            .from('linkedin_intent_leads')
            .select('id', { count: 'exact', head: true })
            .eq('campaign_id', campaignId)
            .gte('intent_score', threshold)
            .eq('outreach_status', 'not_contacted')
            .eq('ai_message_status', 'skipped')
            .is('archived_at', null);

        // Get per-campaign daily stats
        const campaignDailyLimit = campaign.outreach_config?.daily_connection_limit ?? cfg.DEFAULT_DAILY_CONNECTION_LIMIT;
        const todayStart = new Date();
        todayStart.setUTCHours(0, 0, 0, 0);
        const { count: sentTodayForCampaign } = await supabase
            .from('linkedin_intent_outreach_activities')
            .select('id', { count: 'exact', head: true })
            .eq('campaign_id', campaignId)
            .eq('activity_type', cfg.ACTIVITY_TYPES.CONNECTION_REQUEST_SENT)
            .gte('created_at', todayStart.toISOString());

        // Get sender account send window — check top-level field first, then junction table
        let sendWindow = { start: cfg.DEFAULT_SEND_WINDOW_START, end: cfg.DEFAULT_SEND_WINDOW_END, timezone: cfg.DEFAULT_TIMEZONE };
        let sendWindowAccountId = campaign.sender_account_id;
        if (!sendWindowAccountId) {
            const { data: junctionAccount } = await supabase
                .from('linkedin_intent_campaign_sender_accounts')
                .select('sender_account_id')
                .eq('campaign_id', campaignId)
                .eq('is_active', true)
                .limit(1)
                .single();
            sendWindowAccountId = junctionAccount?.sender_account_id;
        }
        if (sendWindowAccountId) {
            const { data: senderAcc } = await supabase
                .from('social_accounts')
                .select('send_window_start, send_window_end, outreach_timezone, daily_connection_limit')
                .eq('id', sendWindowAccountId)
                .single();
            if (senderAcc) {
                sendWindow = {
                    start: senderAcc.send_window_start || cfg.DEFAULT_SEND_WINDOW_START,
                    end: senderAcc.send_window_end || cfg.DEFAULT_SEND_WINDOW_END,
                    timezone: senderAcc.outreach_timezone || cfg.DEFAULT_TIMEZONE
                };
            }
        }

        res.json({
            success: true,
            data: {
                queueStats: campaignQueueStats,
                globalQueueStats: queueStats,
                schedulerStats: {
                    isRunning: isSchedulerRunning(),
                    lastRun: schedulerStats.lastRun,
                    lastSuccess: schedulerStats.lastSuccess,
                    totalRuns: schedulerStats.totalRuns,
                    successfulRuns: schedulerStats.successfulRuns,
                    failedRuns: schedulerStats.failedRuns
                },
                leadsReady: leadsReadyCount || 0,
                messageStats: {
                    ready: messagesReadyCount || 0,
                    pending: messagesPendingCount || 0,
                    skipped: messagesSkippedCount || 0
                },
                outreachEnabled: campaign.enable_outreach,
                campaignStatus: campaign.status,
                // Daily capacity
                campaignDailyLimit,
                sentTodayForCampaign: sentTodayForCampaign || 0,
                // Schedule params for send-time estimation
                sendWindow,
                schedulerIntervalMin: 5,
                batchSize: cfg.MAX_CONNECTIONS_PER_BATCH,
                avgMinPerRequest: 3
            }
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error fetching outreach queue status:', error);
        res.status(500).json({ error: 'Failed to fetch queue status' });
    }
});

/**
 * GET /api/linkedin-intent/campaigns/:id/time-window-status
 * Check if sender account is within configured time window
 */
router.get('/campaigns/:id/time-window-status', authMiddleware, async (req, res) => {
    try {
        const { id: campaignId } = req.params;
        const userId = req.user.id;

        // Verify campaign ownership
        const { data: campaign, error: campaignError } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id, sender_account_id')
            .eq('id', campaignId)
            .eq('user_id', userId)
            .single();

        if (campaignError || !campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Resolve sender account: campaign top-level field first, then junction table
        let senderAccountId = campaign.sender_account_id;
        if (!senderAccountId) {
            const { data: junctionAccount } = await supabase
                .from('linkedin_intent_campaign_sender_accounts')
                .select('sender_account_id')
                .eq('campaign_id', campaignId)
                .eq('is_active', true)
                .limit(1)
                .single();
            senderAccountId = junctionAccount?.sender_account_id;
        }

        if (!senderAccountId) {
            return res.status(400).json({ error: 'No sender account configured' });
        }

        // Get sender account details
        const { data: account, error: accountError } = await supabase
            .from('social_accounts')
            .select('username, send_window_start, send_window_end, outreach_timezone')
            .eq('id', senderAccountId)
            .single();

        if (accountError || !account) {
            return res.status(404).json({ error: 'Sender account not found' });
        }

        // Import time window check
        const { isWithinTimeWindow } = await import('../../services/linkedinIntent/pools/senderAccountPool.js');
        const { CONFIG } = await import('../../services/linkedinIntent/config.js');

        const withinWindow = isWithinTimeWindow(account);
        const timezone = account.outreach_timezone || CONFIG.DEFAULT_TIMEZONE || 'UTC';
        const startTime = account.send_window_start || CONFIG.DEFAULT_SEND_WINDOW_START;
        const endTime = account.send_window_end || CONFIG.DEFAULT_SEND_WINDOW_END;

        res.json({
            withinWindow,
            timezone,
            startTime,
            endTime,
            senderAccount: account.username
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error checking time window:', error);
        res.status(500).json({ error: 'Failed to check time window status' });
    }
});

/**
 * PATCH /api/linkedin-intent/campaigns/:id/send-window
 * Update the send window and timezone for a campaign's sender account
 */
router.patch('/campaigns/:id/send-window', authMiddleware, async (req, res) => {
    try {
        const { id: campaignId } = req.params;
        const userId = req.user.id;
        const { send_window_start, send_window_end, outreach_timezone } = req.body;

        // Verify campaign ownership and get sender account
        const { data: campaign, error: campaignError } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id, sender_account_id')
            .eq('id', campaignId)
            .eq('user_id', userId)
            .single();

        if (campaignError || !campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Resolve sender account: campaign top-level field first, then junction table
        let senderAccountId = campaign.sender_account_id;
        if (!senderAccountId) {
            const { data: junctionAccount } = await supabase
                .from('linkedin_intent_campaign_sender_accounts')
                .select('sender_account_id')
                .eq('campaign_id', campaignId)
                .eq('is_active', true)
                .limit(1)
                .single();
            senderAccountId = junctionAccount?.sender_account_id;
        }

        if (!senderAccountId) {
            return res.status(400).json({ error: 'No sender account configured for this campaign' });
        }

        // Validate time format HH:MM:SS or HH:MM
        const timeRegex = /^\d{2}:\d{2}(:\d{2})?$/;
        if (send_window_start && !timeRegex.test(send_window_start)) {
            return res.status(400).json({ error: 'Invalid send_window_start format (expected HH:MM or HH:MM:SS)' });
        }
        if (send_window_end && !timeRegex.test(send_window_end)) {
            return res.status(400).json({ error: 'Invalid send_window_end format (expected HH:MM or HH:MM:SS)' });
        }

        const updates = {};
        if (send_window_start) updates.send_window_start = send_window_start.length === 5 ? send_window_start + ':00' : send_window_start;
        if (send_window_end) updates.send_window_end = send_window_end.length === 5 ? send_window_end + ':00' : send_window_end;
        if (outreach_timezone) updates.outreach_timezone = outreach_timezone;
        updates.updated_at = new Date().toISOString();

        if (Object.keys(updates).length === 1) { // only updated_at
            return res.status(400).json({ error: 'No fields to update' });
        }

        const { error: updateError } = await supabase
            .from('social_accounts')
            .update(updates)
            .eq('id', senderAccountId)
            .eq('auth_method', 'unipile');

        if (updateError) throw updateError;

        console.log(`[LinkedInIntentAPI] Send window updated for campaign ${campaignId}`);
        res.json({ success: true });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error updating send window:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/linkedin-intent/campaigns/:id/trigger-outreach-now
 * Manually trigger outreach scheduler for a campaign
 */
router.post('/campaigns/:id/trigger-outreach-now', authMiddleware, async (req, res) => {
    try {
        const { id: campaignId } = req.params;
        const userId = req.user.id;
        const { bypassTimeWindow = false } = req.body;

        // Verify campaign ownership
        const { data: campaign, error: campaignError } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id, enable_outreach, status, sender_account_id')
            .eq('id', campaignId)
            .eq('user_id', userId)
            .single();

        if (campaignError || !campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        if (!campaign.enable_outreach) {
            return res.status(400).json({ error: 'Outreach is not enabled for this campaign' });
        }

        if (campaign.status !== 'active') {
            return res.status(400).json({ error: 'Campaign must be active to trigger outreach' });
        }

        // Dynamically import scheduler functions
        const { triggerSchedulerManually, isSchedulerRunning } = await import('../../services/linkedinIntent/jobs/outreachSchedulerCron.js');

        // Check if scheduler is already running
        if (isSchedulerRunning()) {
            return res.status(409).json({ error: 'Scheduler is already running, please wait' });
        }

        console.log(`[LinkedInIntentAPI] Manual outreach trigger requested for campaign ${campaignId} by user ${userId}${bypassTimeWindow ? ' (bypassing time window)' : ''}`);

        // Trigger the scheduler manually (processes ALL active campaigns, not just this one)
        const result = await triggerSchedulerManually({ bypassTimeWindow });

        res.json({
            success: true,
            message: 'Outreach triggered successfully',
            data: result
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error triggering outreach:', error);
        res.status(500).json({ error: 'Failed to trigger outreach' });
    }
});

/**
 * POST /api/linkedin-intent/campaigns/:id/pause-outreach
 * Immediately pause outreach: sets enable_outreach=false and drains queued Bull jobs.
 */
router.post('/campaigns/:id/pause-outreach', authMiddleware, async (req, res) => {
    try {
        const { id: campaignId } = req.params;
        const userId = req.user.id;

        const { data: campaign, error: campaignError } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', campaignId)
            .eq('user_id', userId)
            .single();

        if (campaignError || !campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Disable outreach
        await supabase
            .from('linkedin_intent_campaigns')
            .update({ enable_outreach: false, updated_at: new Date().toISOString() })
            .eq('id', campaignId);

        // Drain waiting/delayed Bull jobs for this campaign
        let removedJobs = 0;
        try {
            const { getOutreachQueue } = await import('../../services/linkedinIntent/services/outreachSchedulerService.js');
            const queue = getOutreachQueue();
            const jobs = await queue.getJobs(['waiting', 'delayed']);
            const campaignJobs = jobs.filter(j => j.data?.campaignId === campaignId);
            for (const job of campaignJobs) {
                try { await job.remove(); removedJobs++; } catch { /* already processing */ }
            }
        } catch (queueErr) {
            console.error('[LinkedInIntentAPI] Error draining queue during pause:', queueErr.message);
        }

        console.log(`[LinkedInIntentAPI] Outreach paused for campaign ${campaignId} — ${removedJobs} queued jobs removed`);

        res.json({ success: true, jobsRemoved: removedJobs });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error pausing outreach:', error);
        res.status(500).json({ error: 'Failed to pause outreach' });
    }
});

/**
 * POST /api/linkedin-intent/campaigns/:id/resume-outreach
 * Re-enable outreach for a campaign.
 */
router.post('/campaigns/:id/resume-outreach', authMiddleware, async (req, res) => {
    try {
        const { id: campaignId } = req.params;
        const userId = req.user.id;

        const { data: campaign, error: campaignError } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id, sender_account_id')
            .eq('id', campaignId)
            .eq('user_id', userId)
            .single();

        if (campaignError || !campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Resolve sender account: campaign top-level field first, then junction table
        let senderAccountId = campaign.sender_account_id;
        if (!senderAccountId) {
            const { data: junctionAccount } = await supabase
                .from('linkedin_intent_campaign_sender_accounts')
                .select('sender_account_id')
                .eq('campaign_id', campaignId)
                .eq('is_active', true)
                .limit(1)
                .single();
            senderAccountId = junctionAccount?.sender_account_id;
        }

        if (!senderAccountId) {
            return res.status(400).json({ error: 'No sender account configured — cannot resume outreach' });
        }

        await supabase
            .from('linkedin_intent_campaigns')
            .update({ enable_outreach: true, updated_at: new Date().toISOString() })
            .eq('id', campaignId);

        res.json({ success: true });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error resuming outreach:', error);
        res.status(500).json({ error: 'Failed to resume outreach' });
    }
});

// ====================================
// OVERVIEW STATS (Dashboard Performance Metrics)
// ====================================

/**
 * GET /api/linkedin-intent/overview-stats
 * Aggregate stats across all user's campaigns for the dashboard performance cards
 */
router.get('/overview-stats', authMiddleware, async (req, res) => {
    try {
        const userId = req.user.id;

        // Get all campaigns for user
        const { data: campaigns, error: campaignsError } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id, status, total_events_collected, total_leads_generated, total_posts_tracked, scoring_threshold')
            .eq('user_id', userId);

        if (campaignsError) {
            throw campaignsError;
        }

        if (!campaigns || campaigns.length === 0) {
            return res.json({
                qualified_leads: 0,
                high_intent_leads: 0,
                total_leads: 0,
                avg_intent_score: 0,
                total_events_tracked: 0,
                total_campaigns: 0,
                active_campaigns: 0
            });
        }

        const campaignIds = campaigns.map(c => c.id);

        // Get lead stats from actual leads table (non-archived only)
        const { data: leads, error: leadsError } = await supabase
            .from('linkedin_intent_leads')
            .select('intent_score, campaign_id, archived_at')
            .in('campaign_id', campaignIds)
            .is('archived_at', null);

        if (leadsError) {
            throw leadsError;
        }

        // Build threshold map per campaign
        const thresholdMap = new Map();
        campaigns.forEach(c => {
            thresholdMap.set(c.id, c.scoring_threshold || CONFIG.DEFAULT_SCORING_THRESHOLD);
        });

        const totalLeads = leads?.length || 0;
        const qualifiedLeads = leads?.filter(l => {
            const threshold = thresholdMap.get(l.campaign_id) || CONFIG.DEFAULT_SCORING_THRESHOLD;
            return l.intent_score >= threshold;
        }).length || 0;
        const highIntentLeads = leads?.filter(l => l.intent_score >= 80).length || 0;
        const avgIntentScore = qualifiedLeads > 0
            ? (leads.filter(l => {
                const threshold = thresholdMap.get(l.campaign_id) || CONFIG.DEFAULT_SCORING_THRESHOLD;
                return l.intent_score >= threshold;
            }).reduce((sum, l) => sum + (l.intent_score || 0), 0) / qualifiedLeads).toFixed(0)
            : 0;

        // Aggregate campaign stats
        const totalEventsTracked = campaigns.reduce((sum, c) => sum + (c.total_events_collected || 0), 0);
        const totalCampaigns = campaigns.length;
        const activeCampaigns = campaigns.filter(c => c.status === 'active').length;

        res.json({
            qualified_leads: qualifiedLeads,
            high_intent_leads: highIntentLeads,
            total_leads: totalLeads,
            avg_intent_score: parseFloat(avgIntentScore),
            total_events_tracked: totalEventsTracked,
            total_campaigns: totalCampaigns,
            active_campaigns: activeCampaigns
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error fetching overview stats:', error);
        res.status(500).json({ error: error.message });
    }
});

// ====================================
// AI MESSAGE TESTING
// ====================================

/**
 * POST /api/linkedin-intent/campaigns/:id/test-ai-message
 * Test AI personalization against a real LinkedIn profile (existing campaign)
 */
router.post('/campaigns/:id/test-ai-message', authMiddleware, async (req, res) => {
    try {
        const { linkedin_profile_url } = req.body;

        if (!linkedin_profile_url) {
            return res.status(400).json({ error: 'linkedin_profile_url is required' });
        }

        // Verify campaign ownership
        const { data: campaign, error: campaignError } = await supabase
            .from('linkedin_intent_campaigns')
            .select('*')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (campaignError || !campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        const { generateTestMessage } = await import('../../services/linkedinIntent/services/aiPersonalizationService.js');

        const result = await generateTestMessage(
            campaign.ai_personalization_prompt,
            linkedin_profile_url,
            {
                campaignName: campaign.name,
                painPoints: campaign.pain_points,
                offerDetails: campaign.ai_personalization_config?.offer_details,
                valueProposition: campaign.ai_personalization_config?.value_proposition,
                keyMessaging: campaign.ai_personalization_config?.key_messaging,
                uniqueDifferentiators: campaign.ai_personalization_config?.unique_differentiators
            }
        );

        res.json({
            success: true,
            ...result
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error testing AI message:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/linkedin-intent/test-ai-message
 * Test AI personalization during campaign creation (no campaign yet)
 */
router.post('/test-ai-message', authMiddleware, async (req, res) => {
    try {
        const {
            linkedin_profile_url,
            ai_personalization_prompt,
            campaign_name,
            pain_points,
            offer_details,
            value_proposition,
            key_messaging,
            unique_differentiators
        } = req.body;

        if (!linkedin_profile_url) {
            return res.status(400).json({ error: 'linkedin_profile_url is required' });
        }

        const { generateTestMessage } = await import('../../services/linkedinIntent/services/aiPersonalizationService.js');

        const result = await generateTestMessage(
            ai_personalization_prompt,
            linkedin_profile_url,
            {
                campaignName: campaign_name,
                painPoints: pain_points,
                offerDetails: offer_details,
                valueProposition: value_proposition,
                keyMessaging: key_messaging,
                uniqueDifferentiators: unique_differentiators
            }
        );

        res.json({
            success: true,
            ...result
        });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error testing AI message:', error);
        res.status(500).json({ error: error.message });
    }
});

// ====================================
// ADMIN — IMMEDIATE MESSAGE GENERATION
// ====================================

/**
 * POST /api/linkedin-intent/campaigns/:id/generate-messages-now
 * Admin-only: immediately runs the AI personalization batch for this campaign,
 * skipping the 10-minute cron delay.
 */
router.post('/campaigns/:id/generate-messages-now', authMiddleware, async (req, res) => {
    try {
        // Admin check
        const { data: callerProfile } = await supabase
            .from('user_profiles')
            .select('role')
            .eq('id', req.user.id)
            .single();

        if (!callerProfile || callerProfile.role !== 'admin') {
            return res.status(403).json({ error: 'Admin privileges required' });
        }

        // Verify campaign ownership
        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', req.params.id)
            .single();

        if (!campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        const limit = req.body.limit ? parseInt(req.body.limit, 10) : null;
        console.log(`[LinkedInIntentAPI] Admin ${req.user.id} triggered immediate message generation for campaign ${req.params.id}${limit ? ` (limit: ${limit})` : ''}`);

        const { messagesGenerated, skipped } = await runPersonalizationPrepForCampaign(req.params.id, limit);

        res.json({ success: true, messagesGenerated, skipped });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error running immediate message generation:', error);
        res.status(500).json({ error: error.message });
    }
});

// ====================================
// USER QUALIFICATION DEFAULTS
// ====================================

/**
 * PATCH /api/linkedin-intent/user/qualification-defaults
 * Update the user's account-level qualification context in user_profiles.
 * Called when the user clicks "Update account defaults" on the campaign creator.
 */
router.patch('/user/qualification-defaults', authMiddleware, async (req, res) => {
    try {
        const allowedFields = [
            'pain_points',
            'offer_details',
            'value_proposition',
            'key_messaging',
            'unique_differentiators',
            'icp_description',
            'campaign_goal',
            'business_description'
        ];

        const updates = {};
        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ error: 'No valid fields provided' });
        }

        updates.updated_at = new Date().toISOString();

        const { data, error } = await supabase
            .from('user_profiles')
            .update(updates)
            .eq('id', req.user.id)
            .select()
            .single();

        if (error) {
            throw error;
        }

        res.json({ success: true, profile: data });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error updating qualification defaults:', error);
        res.status(500).json({ error: error.message });
    }
});

// ====================================
// EXCLUDED PROFILES (CSV EXCLUSION LIST)
// ====================================

/**
 * Normalize a LinkedIn profile URL or username to a plain lowercase username.
 */
function normalizeLinkedInProfile(raw) {
    const trimmed = raw.trim();
    const match = trimmed.match(/linkedin\.com\/in\/([^/?#\s]+)/i);
    if (match) return match[1].toLowerCase().replace(/\/$/, '');
    return trimmed.toLowerCase().replace(/\/$/, '');
}

/**
 * POST /api/linkedin-intent/campaigns/:id/excluded-profiles
 * Import a list of LinkedIn profiles to exclude from outreach in this campaign.
 * Body: { profiles: string[], archive_matching?: boolean }
 */
router.post('/campaigns/:id/excluded-profiles', authMiddleware, async (req, res) => {
    try {
        const campaignId = req.params.id;

        // Verify campaign ownership
        const { data: existing } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', campaignId)
            .eq('user_id', req.user.id)
            .single();

        if (!existing) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        const { profiles, archive_matching = false } = req.body;

        if (!Array.isArray(profiles) || profiles.length === 0) {
            return res.status(400).json({ error: 'profiles must be a non-empty array' });
        }

        // Normalize each profile and build rows
        const rows = profiles
            .filter(p => typeof p === 'string' && p.trim())
            .map(raw => ({
                campaign_id: campaignId,
                user_id: req.user.id,
                linkedin_profile_id: normalizeLinkedInProfile(raw),
                raw_value: raw.trim()
            }))
            .filter(r => r.linkedin_profile_id.length > 0);

        if (rows.length === 0) {
            return res.json({ imported: 0, archived: 0 });
        }

        // Upsert (ignore conflicts on unique(campaign_id, linkedin_profile_id))
        const { error: upsertError } = await supabase
            .from('linkedin_intent_campaign_excluded_profiles')
            .upsert(rows, { onConflict: 'campaign_id,linkedin_profile_id', ignoreDuplicates: true });

        if (upsertError) {
            throw upsertError;
        }

        const normalizedIds = rows.map(r => r.linkedin_profile_id);

        // Optionally archive matching not_contacted leads
        let archivedCount = 0;
        if (archive_matching && normalizedIds.length > 0) {
            const { count } = await supabase
                .from('linkedin_intent_leads')
                .update({
                    is_archived: true,
                    archived_at: new Date().toISOString(),
                    archived_reason: 'csv_exclusion',
                    updated_at: new Date().toISOString()
                }, { count: 'exact' })
                .eq('campaign_id', campaignId)
                .eq('outreach_status', 'not_contacted')
                .in('linkedin_profile_id', normalizedIds);

            archivedCount = count || 0;
        }

        res.json({ imported: rows.length, archived: archivedCount });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error importing excluded profiles:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/linkedin-intent/campaigns/:id/excluded-profiles
 * Returns count and preview of excluded profiles for this campaign.
 */
router.get('/campaigns/:id/excluded-profiles', authMiddleware, async (req, res) => {
    try {
        const campaignId = req.params.id;

        // Verify campaign ownership
        const { data: existing } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', campaignId)
            .eq('user_id', req.user.id)
            .single();

        if (!existing) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Get count
        const { count } = await supabase
            .from('linkedin_intent_campaign_excluded_profiles')
            .select('id', { count: 'exact', head: true })
            .eq('campaign_id', campaignId);

        // Get preview (up to 100)
        const { data: profiles, error } = await supabase
            .from('linkedin_intent_campaign_excluded_profiles')
            .select('id, linkedin_profile_id, raw_value, created_at')
            .eq('campaign_id', campaignId)
            .order('created_at', { ascending: false })
            .limit(100);

        if (error) {
            throw error;
        }

        res.json({ count: count || 0, profiles: profiles || [] });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error fetching excluded profiles:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * DELETE /api/linkedin-intent/campaigns/:id/excluded-profiles
 * Clears all excluded profiles for this campaign.
 */
router.delete('/campaigns/:id/excluded-profiles', authMiddleware, async (req, res) => {
    try {
        const campaignId = req.params.id;

        // Verify campaign ownership
        const { data: existing } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', campaignId)
            .eq('user_id', req.user.id)
            .single();

        if (!existing) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        const { count, error } = await supabase
            .from('linkedin_intent_campaign_excluded_profiles')
            .delete({ count: 'exact' })
            .eq('campaign_id', campaignId);

        if (error) {
            throw error;
        }

        res.json({ deleted: count || 0 });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error clearing excluded profiles:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/linkedin-intent/user/qualification-defaults
 * Fetch the user's account-level qualification context from user_profiles.
 */
router.get('/user/qualification-defaults', authMiddleware, async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('user_profiles')
            .select('pain_points, offer_details, value_proposition, key_messaging, unique_differentiators, icp_description, campaign_goal, business_description')
            .eq('id', req.user.id)
            .single();

        if (error) {
            throw error;
        }

        res.json(data || {});

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error fetching qualification defaults:', error);
        res.status(500).json({ error: error.message });
    }
});

// ====================================
// CAMPAIGN SENDER ACCOUNTS (MULTI-ACCOUNT)
// ====================================

/**
 * GET /api/linkedin-intent/sender-accounts
 * Get user's available sender accounts for LinkedIn outreach
 */
router.get('/sender-accounts', authMiddleware, async (req, res) => {
    try {
        const userId = req.user.id;

        const { data: accounts, error } = await supabase
            .from('social_accounts')
            .select('id, username, status, outreach_health_score, connection_count_today, daily_connection_limit, cooldown_until')
            .eq('user_id', userId)
            .eq('auth_method', 'unipile')
            .order('username', { ascending: true });

        if (error) {
            throw error;
        }

        res.json({ success: true, accounts: accounts || [] });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error fetching sender accounts:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/linkedin-intent/campaigns/:id/sender-accounts
 * Add a sender account to a campaign
 */
router.post('/campaigns/:id/sender-accounts', authMiddleware, async (req, res) => {
    try {
        const { id: campaignId } = req.params;
        const { sender_account_id, daily_connection_limit = 20 } = req.body;
        const userId = req.user.id;

        // Validate daily_connection_limit
        if (daily_connection_limit < 5 || daily_connection_limit > 100) {
            return res.status(400).json({
                error: 'daily_connection_limit must be between 5 and 100'
            });
        }

        // Verify campaign ownership
        const { data: campaign, error: campaignError } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', campaignId)
            .eq('user_id', userId)
            .single();

        if (campaignError || !campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Verify sender account ownership and that it's a Unipile account
        const { data: senderAccount, error: accountError } = await supabase
            .from('social_accounts')
            .select('id, username')
            .eq('id', sender_account_id)
            .eq('user_id', userId)
            .eq('auth_method', 'unipile')
            .single();

        if (accountError || !senderAccount) {
            return res.status(400).json({
                error: 'Invalid sender account or account does not belong to you'
            });
        }

        // Add to junction table
        const { data: campaignAccount, error: insertError } = await supabase
            .from('linkedin_intent_campaign_sender_accounts')
            .insert({
                campaign_id: campaignId,
                sender_account_id,
                user_id: userId,
                daily_connection_limit,
                is_active: true,
                round_robin_position: 0
            })
            .select()
            .single();

        if (insertError) {
            if (insertError.code === '23505') { // Unique constraint violation
                return res.status(409).json({
                    error: 'This account is already added to this campaign'
                });
            }
            throw insertError;
        }

        res.json({ success: true, account: campaignAccount });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error adding sender account:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/linkedin-intent/campaigns/:id/sender-accounts
 * List all sender accounts for a campaign
 */
router.get('/campaigns/:id/sender-accounts', authMiddleware, async (req, res) => {
    try {
        const { id: campaignId } = req.params;
        const userId = req.user.id;

        // Verify campaign ownership
        const { data: campaign, error: campaignError } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('id', campaignId)
            .eq('user_id', userId)
            .single();

        if (campaignError || !campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Get all accounts with join to social_accounts for display info
        const { data: accounts, error: accountsError } = await supabase
            .from('linkedin_intent_campaign_sender_accounts')
            .select(`
                *,
                social_accounts (
                    id,
                    username,
                    status,
                    outreach_health_score,
                    connection_count_today,
                    daily_connection_limit,
                    cooldown_until
                )
            `)
            .eq('campaign_id', campaignId)
            .order('created_at', { ascending: true });

        if (accountsError) {
            throw accountsError;
        }

        res.json({ success: true, accounts: accounts || [] });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error fetching sender accounts:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * PATCH /api/linkedin-intent/campaigns/:id/sender-accounts/:accountId
 * Update settings for a specific account in the campaign
 */
router.patch('/campaigns/:id/sender-accounts/:accountId', authMiddleware, async (req, res) => {
    try {
        const { id: campaignId, accountId } = req.params;
        const { daily_connection_limit, is_active } = req.body;
        const userId = req.user.id;

        const updates = {};

        if (daily_connection_limit !== undefined) {
            if (daily_connection_limit < 5 || daily_connection_limit > 100) {
                return res.status(400).json({
                    error: 'daily_connection_limit must be between 5 and 100'
                });
            }
            updates.daily_connection_limit = daily_connection_limit;
        }

        if (is_active !== undefined) {
            updates.is_active = is_active;
        }

        updates.updated_at = new Date().toISOString();

        const { data, error } = await supabase
            .from('linkedin_intent_campaign_sender_accounts')
            .update(updates)
            .eq('campaign_id', campaignId)
            .eq('sender_account_id', accountId)
            .eq('user_id', userId)
            .select()
            .single();

        if (error || !data) {
            return res.status(404).json({
                error: 'Account not found in campaign or unauthorized'
            });
        }

        res.json({ success: true, account: data });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error updating sender account:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * DELETE /api/linkedin-intent/campaigns/:id/sender-accounts/:accountId
 * Remove an account from a campaign
 */
router.delete('/campaigns/:id/sender-accounts/:accountId', authMiddleware, async (req, res) => {
    try {
        const { id: campaignId, accountId } = req.params;
        const userId = req.user.id;

        // Check if this is the last account
        const { count } = await supabase
            .from('linkedin_intent_campaign_sender_accounts')
            .select('id', { count: 'exact', head: true })
            .eq('campaign_id', campaignId)
            .eq('user_id', userId);

        if (count === 1) {
            return res.status(400).json({
                error: 'Cannot remove the last sender account. Campaign must have at least one account.'
            });
        }

        const { error } = await supabase
            .from('linkedin_intent_campaign_sender_accounts')
            .delete()
            .eq('campaign_id', campaignId)
            .eq('sender_account_id', accountId)
            .eq('user_id', userId);

        if (error) {
            throw error;
        }

        res.json({ success: true });

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error removing sender account:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/linkedin-intent/campaigns/:id/leads/:leadId/send-now
 * Immediately send a connection request for a specific lead, bypassing the scheduler queue.
 */
router.post('/campaigns/:id/leads/:leadId/send-now', authMiddleware, async (req, res) => {
    try {
        const { id: campaignId, leadId } = req.params;
        const userId = req.user.id;

        // Verify campaign ownership
        const { data: campaign, error: campaignError } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id, enable_outreach, status, sender_account_id')
            .eq('id', campaignId)
            .eq('user_id', userId)
            .single();

        if (campaignError || !campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Verify lead belongs to this campaign
        const { data: lead, error: leadError } = await supabase
            .from('linkedin_intent_leads')
            .select('id, outreach_status, is_archived')
            .eq('id', leadId)
            .eq('campaign_id', campaignId)
            .single();

        if (leadError || !lead) {
            return res.status(404).json({ error: 'Lead not found in this campaign' });
        }

        if (lead.outreach_status !== 'not_contacted') {
            return res.status(400).json({ error: 'Lead has already been contacted' });
        }

        if (lead.is_archived) {
            return res.status(400).json({ error: 'Lead is archived' });
        }

        // Resolve sender account: campaign top-level field first, then junction table
        let senderAccountId = campaign.sender_account_id;
        if (!senderAccountId) {
            const { data: junctionAccount } = await supabase
                .from('linkedin_intent_campaign_sender_accounts')
                .select('sender_account_id')
                .eq('campaign_id', campaignId)
                .eq('is_active', true)
                .limit(1)
                .single();
            senderAccountId = junctionAccount?.sender_account_id;
        }

        if (!senderAccountId) {
            return res.status(400).json({ error: 'No sender account configured for this campaign' });
        }

        console.log(`[LinkedInIntentAPI] Send-now requested for lead ${leadId} in campaign ${campaignId} by user ${userId}`);

        const result = await sendConnectionRequest(campaignId, leadId, senderAccountId, { bypassTimeWindow: true });

        if (result.success) {
            res.json({ success: true, message: 'Connection request sent', data: result });
        } else if (result.skipped) {
            res.json({ success: false, skipped: true, reason: result.reason || 'Lead skipped' });
        } else {
            res.status(500).json({ success: false, error: result.error || 'Failed to send connection request' });
        }

    } catch (error) {
        console.error('[LinkedInIntentAPI] Error in send-now:', error);
        res.status(500).json({ error: error.message || 'Failed to send connection request' });
    }
});

export default router;
