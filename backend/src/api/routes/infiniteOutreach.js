// src/api/routes/infiniteOutreach.js - Infinite Outreach V1 API Endpoints

import express from 'express';
import { supabase } from '../../config/supabase.js';
import { authMiddleware } from '../middleware/auth.js';
import {
    quotaManager,
    creditGuard,
    aiKeywordExpander,
    loopCoordinator
} from '../../services/infiniteOutreach/index.js';
import multiAccountManager from '../../services/infiniteOutreach/multiAccountManager.js';
import intervalCalculator from '../../services/infiniteOutreach/intervalCalculator.js';
import dmEngine from '../../services/workflows/dmEngine.js';

const router = express.Router();

// ====================================
// CAMPAIGN MANAGEMENT
// ====================================

/**
 * POST /api/infinite-outreach/campaigns
 * Create and start new infinite outreach campaign
 */
router.post('/campaigns', authMiddleware, async (req, res) => {
    try {
        const {
            name,
            account_id,    // Legacy: single account
            account_ids,   // NEW: array of 1-5 accounts
            daily_dm_target,
            seed_sources,  // CHANGED: Array of audience source objects
            seed_keywords, // Legacy support for old clients
            dm_template,   // Legacy support for single template
            dm_templates,  // NEW: Array of 1-5 templates
            max_ai_keywords = 20,
            enable_ai_qualification,
            ai_target_description
        } = req.body;

        // MULTI-ACCOUNT: Handle both legacy account_id and new account_ids
        const accountIds = account_ids || (account_id ? [account_id] : null);

        // Handle both new seed_sources and legacy seed_keywords
        const audienceSources = seed_sources || (seed_keywords ? seed_keywords.map(kw => ({
            type: 'hashtag',
            value: kw
        })) : null);

        // Handle both new dm_templates array and legacy dm_template
        const templates = dm_templates || (dm_template ? [dm_template] : null);

        // Validate inputs
        if (!name || !accountIds || !daily_dm_target || !audienceSources || !templates) {
            return res.status(400).json({
                error: 'Missing required fields: name, account_ids (or account_id), daily_dm_target, seed_sources, dm_templates'
            });
        }

        // MULTI-ACCOUNT: Validate account_ids array
        if (!Array.isArray(accountIds)) {
            return res.status(400).json({
                error: 'account_ids must be an array of 1-5 account IDs'
            });
        }

        if (accountIds.length < 1 || accountIds.length > 5) {
            return res.status(400).json({
                error: 'You must provide 1-5 Instagram accounts'
            });
        }

        if (!Array.isArray(audienceSources) || audienceSources.length < 1 || audienceSources.length > 10) {
            return res.status(400).json({
                error: 'seed_sources must be an array of 1-10 audience sources'
            });
        }

        if (daily_dm_target <= 0) {
            return res.status(400).json({ error: 'daily_dm_target must be greater than 0' });
        }

        // Validate dm_templates array
        if (!Array.isArray(templates)) {
            return res.status(400).json({
                error: 'dm_templates must be an array of 1-5 message templates'
            });
        }

        if (templates.length < 1 || templates.length > 5) {
            return res.status(400).json({
                error: 'You must provide 1-5 DM templates'
            });
        }

        // Validate each template is at least 10 characters
        const invalidTemplates = templates.filter(t => !t || t.trim().length < 10);
        if (invalidTemplates.length > 0) {
            return res.status(400).json({
                error: 'Each DM template must be at least 10 characters'
            });
        }

        // MULTI-ACCOUNT: Validate all accounts using multiAccountManager
        const validation = await multiAccountManager.validateAccounts(accountIds, req.user.id);

        if (!validation.valid) {
            return res.status(400).json({ error: validation.error });
        }

        const accounts = validation.accounts;

        // OLD RESTRICTION REMOVED: No longer check for existing active campaigns per account
        // Users can now run multiple campaigns on the same account

        // Select primary account (first account for workflow/legacy compatibility)
        const primaryAccount = accounts[0];

        // 1. Create workflow (continuous mode)
        const { data: workflow, error: workflowError } = await supabase
            .from('workflows')
            .insert({
                user_id: req.user.id,
                account_id: primaryAccount.id,              // CHANGED: Use primary account (first in array)
                platform_id: primaryAccount.platform_id,    // CHANGED: Use primary account
                name: `Infinite: ${name}`,
                type: 'infinite_outreach',
                status: 'running',
                initial_keywords: audienceSources.filter(s => s.type === 'hashtag').map(s => s.value), // For legacy compatibility
                target_leads_min: daily_dm_target,
                target_leads_max: daily_dm_target,
                target_period: 'daily',
                ai_enabled: true,
                max_keywords: max_ai_keywords,
                start_date: new Date().toISOString(),
                end_date: null, // Runs forever
                filters: {}
            })
            .select()
            .single();

        if (workflowError) {
            throw new Error(`Failed to create workflow: ${workflowError.message}`);
        }

        // 2. Calculate quota reset time (tomorrow midnight UTC)
        const now = new Date();
        const tomorrowMidnight = new Date(Date.UTC(
            now.getUTCFullYear(),
            now.getUTCMonth(),
            now.getUTCDate() + 1,
            0, 0, 0, 0
        ));

        // 3. Auto-calculate optimal loop interval based on daily target
        const loop_interval_hours = intervalCalculator.calculateOptimalInterval({
            daily_dm_target
        });
        console.log(`[InfiniteOutreach] Auto-calculated interval: ${loop_interval_hours} hours for target ${daily_dm_target} DMs/day`);

        // 4. Create infinite outreach campaign
        const { data: campaign, error: campaignError } = await supabase
            .from('infinite_outreach_campaigns')
            .insert({
                user_id: req.user.id,
                workflow_id: workflow.id,
                account_id: accountIds[0],                    // Legacy: first account for backward compat
                account_ids: accountIds,                      // NEW: Array of 1-5 account UUIDs
                multi_account_enabled: accountIds.length > 1, // NEW: True if multiple accounts
                current_account_index: 0,                     // NEW: Start rotation at first account
                name,
                daily_dm_target,
                seed_keywords: audienceSources.filter(s => s.type === 'hashtag').map(s => s.value), // Legacy field
                seed_sources: audienceSources,                // New unified field
                dm_template: templates[0],                    // Legacy field (first template for backward compat)
                dm_templates: templates,                      // NEW: Array of all templates
                loop_interval_hours,
                max_ai_keywords,
                enable_ai_qualification: enable_ai_qualification || false,
                ai_target_description: ai_target_description || null,
                daily_quota_remaining: daily_dm_target,
                quota_reset_at: tomorrowMidnight.toISOString(),
                status: 'running'
            })
            .select()
            .single();

        if (campaignError) {
            // Rollback: delete workflow
            await supabase.from('workflows').delete().eq('id', workflow.id);
            throw new Error(`Failed to create campaign: ${campaignError.message}`);
        }

        // 4.5. MULTI-ACCOUNT: Create junction table entries
        const junctionRecords = accountIds.map((accountId, index) => ({
            campaign_id: campaign.id,
            account_id: accountId,
            position: index
        }));

        const { error: junctionError } = await supabase
            .from('infinite_campaign_accounts')
            .insert(junctionRecords);

        if (junctionError) {
            console.error('[InfiniteOutreach API] Error creating junction table entries:', junctionError);
            // Rollback campaign and workflow
            await supabase.from('infinite_outreach_campaigns').delete().eq('id', campaign.id);
            await supabase.from('workflows').delete().eq('id', workflow.id);
            throw new Error(`Failed to link accounts to campaign: ${junctionError.message}`);
        }

        console.log(`[InfiniteOutreach API] Created campaign with ${accountIds.length} account(s): ${accounts.map(a => a.username).join(', ')}`);

        // 5. Update workflow with infinite campaign reference
        await supabase
            .from('workflows')
            .update({ infinite_campaign_id: campaign.id })
            .eq('id', workflow.id);

        // 5. Insert seed sources into workflow_audience_sources
        const sourcesToInsert = audienceSources.map(source => ({
            workflow_id: workflow.id,
            source_type: source.type,
            source_value: source.value,
            target_account_username: (source.type === 'followers' || source.type === 'following') ? source.value : null,
            contact_list_id: source.type === 'contact_list' ? source.contactListId : null,
            status: 'active',
            is_seed_source: true,
            ai_can_modify: false,
            generated_by_ai: false
        }));

        const { error: sourcesError } = await supabase
            .from('workflow_audience_sources')
            .insert(sourcesToInsert);

        if (sourcesError) {
            console.error('[InfiniteOutreach API] Error inserting audience sources:', sourcesError);
        }

        // 6. Start dmEngine for workflow (consumer)
        await dmEngine.startDMEngine(workflow);

        // 7. Start loop coordinator (producer)
        const startResult = await loopCoordinator.startCampaign(campaign.id);

        res.status(201).json({
            success: true,
            campaign,
            workflow,
            loop_status: startResult,
            message: `Infinite campaign "${name}" created and started successfully`
        });

    } catch (error) {
        console.error('[InfiniteOutreach API] Error creating campaign:', error);
        res.status(500).json({ error: error.message || 'Failed to create campaign' });
    }
});

/**
 * GET /api/infinite-outreach/campaigns
 * List user's infinite outreach campaigns
 */
router.get('/campaigns', authMiddleware, async (req, res) => {
    try {
        const { status, limit = 50, offset = 0 } = req.query;

        let query = supabase
            .from('infinite_outreach_campaigns')
            .select(`
                *,
                workflows (*),
                social_accounts (
                    username,
                    platforms (name, display_name)
                )
            `)
            .eq('user_id', req.user.id)
            .order('created_at', { ascending: false });

        if (status) {
            query = query.eq('status', status);
        }

        const { data: campaigns, error } = await query.range(offset, offset + limit - 1);

        if (error) throw error;

        res.json(campaigns || []);

    } catch (error) {
        console.error('[InfiniteOutreach API] Error fetching campaigns:', error);
        res.status(500).json({ error: 'Failed to fetch campaigns' });
    }
});

/**
 * GET /api/infinite-outreach/campaigns/:id
 * Get campaign details with stats
 */
router.get('/campaigns/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const { data: campaign, error: campaignError } = await supabase
            .from('infinite_outreach_campaigns')
            .select(`
                *,
                workflows (*),
                social_accounts (
                    username,
                    platforms (name, display_name)
                )
            `)
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (campaignError || !campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Get quota status
        const quotaStatus = await quotaManager.getQuotaStatus(id);

        // Get recent cycles
        const { data: cycles } = await supabase
            .from('infinite_campaign_cycles')
            .select('*')
            .eq('campaign_id', id)
            .order('started_at', { ascending: false })
            .limit(20);

        // Get keywords with performance
        const { data: keywords } = await supabase
            .from('workflow_keywords')
            .select('*')
            .eq('workflow_id', campaign.workflow_id)
            .order('last_used_at', { ascending: false, nullsFirst: false });

        // Get expansion status
        const expansionStatus = await aiKeywordExpander.getExpansionStatus(id);

        // Get DM stats
        const { data: dmStats } = await supabase
            .from('dm_logs')
            .select('status')
            .eq('infinite_campaign_id', id);

        const stats = {
            total_dms_queued: dmStats?.length || 0,
            dms_sent: dmStats?.filter(d => d.status === 'sent').length || 0,
            dms_failed: dmStats?.filter(d => d.status === 'failed').length || 0,
            success_rate: dmStats?.length > 0
                ? Math.round((dmStats.filter(d => d.status === 'sent').length / dmStats.length) * 100)
                : 0
        };

        res.json({
            ...campaign,
            quota_status: quotaStatus,
            recent_cycles: cycles || [],
            keywords: keywords || [],
            expansion_status: expansionStatus,
            dm_stats: stats
        });

    } catch (error) {
        console.error('[InfiniteOutreach API] Error fetching campaign:', error);
        res.status(500).json({ error: 'Failed to fetch campaign' });
    }
});

/**
 * POST /api/infinite-outreach/campaigns/:id/pause
 * Pause campaign
 */
router.post('/campaigns/:id/pause', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Verify ownership
        const { data: campaign } = await supabase
            .from('infinite_outreach_campaigns')
            .select('*')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (!campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Stop campaign
        const result = await loopCoordinator.stopCampaign(id, 'paused');

        // Stop dmEngine
        await dmEngine.stopDMEngine(campaign.workflow_id);

        res.json({
            success: true,
            message: 'Campaign paused successfully',
            campaign: result
        });

    } catch (error) {
        console.error('[InfiniteOutreach API] Error pausing campaign:', error);
        res.status(500).json({ error: 'Failed to pause campaign' });
    }
});

/**
 * POST /api/infinite-outreach/campaigns/:id/resume
 * Resume paused campaign
 */
router.post('/campaigns/:id/resume', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Verify ownership
        const { data: campaign } = await supabase
            .from('infinite_outreach_campaigns')
            .select('*, workflows(*)')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (!campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        if (campaign.status !== 'paused') {
            return res.status(400).json({
                error: `Cannot resume campaign with status: ${campaign.status}`
            });
        }

        // Check quota available
        const quotaStatus = await quotaManager.getQuotaStatus(id);

        if (quotaStatus.remaining <= 0) {
            return res.status(400).json({
                error: 'No quota remaining. Campaign will resume after daily reset.',
                quota_reset_at: quotaStatus.reset_at
            });
        }

        // Start dmEngine
        await dmEngine.startDMEngine(campaign.workflows);

        // Start loop coordinator
        const startResult = await loopCoordinator.startCampaign(id);

        res.json({
            success: true,
            message: 'Campaign resumed successfully',
            loop_status: startResult
        });

    } catch (error) {
        console.error('[InfiniteOutreach API] Error resuming campaign:', error);
        res.status(500).json({ error: 'Failed to resume campaign' });
    }
});

/**
 * DELETE /api/infinite-outreach/campaigns/:id
 * Stop and delete campaign
 */
router.delete('/campaigns/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Verify ownership
        const { data: campaign } = await supabase
            .from('infinite_outreach_campaigns')
            .select('*, workflows(*)')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (!campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Stop campaign
        await loopCoordinator.stopCampaign(id, 'manual_stop');

        // Stop dmEngine
        await dmEngine.stopDMEngine(campaign.workflow_id);

        // Update campaign status to stopped
        await supabase
            .from('infinite_outreach_campaigns')
            .update({ status: 'stopped', stopped_at: new Date().toISOString() })
            .eq('id', id);

        // Update workflow status
        await supabase
            .from('workflows')
            .update({ status: 'stopped' })
            .eq('id', campaign.workflow_id);

        res.json({
            success: true,
            message: 'Campaign stopped and deleted successfully'
        });

    } catch (error) {
        console.error('[InfiniteOutreach API] Error deleting campaign:', error);
        res.status(500).json({ error: 'Failed to delete campaign' });
    }
});

/**
 * PATCH /api/infinite-outreach/campaigns/:id
 * Update campaign settings
 */
router.patch('/campaigns/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { dm_template, dm_templates, daily_dm_target } = req.body;

        // Verify ownership
        const { data: campaign } = await supabase
            .from('infinite_outreach_campaigns')
            .select('*')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (!campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        const updates = {};

        // Handle dm_templates (new) or dm_template (legacy)
        if (dm_templates !== undefined) {
            // Validate array
            if (!Array.isArray(dm_templates)) {
                return res.status(400).json({
                    error: 'dm_templates must be an array of 1-5 templates'
                });
            }

            if (dm_templates.length < 1 || dm_templates.length > 5) {
                return res.status(400).json({
                    error: 'You must provide 1-5 DM templates'
                });
            }

            const invalidTemplates = dm_templates.filter(t => !t || t.trim().length < 10);
            if (invalidTemplates.length > 0) {
                return res.status(400).json({
                    error: 'Each DM template must be at least 10 characters'
                });
            }

            updates.dm_templates = dm_templates;
            updates.dm_template = dm_templates[0]; // Keep legacy field in sync

            // Also update workflow dm_config
            await supabase
                .from('workflows')
                .update({
                    'dm_config.message_templates': dm_templates
                })
                .eq('id', campaign.workflow_id);

        } else if (dm_template !== undefined) {
            // Legacy single template support
            updates.dm_template = dm_template;
            updates.dm_templates = [dm_template]; // Update new field too

            // Also update workflow dm_config
            await supabase
                .from('workflows')
                .update({
                    'dm_config.message_templates': [dm_template]
                })
                .eq('id', campaign.workflow_id);
        }

        if (daily_dm_target !== undefined) {
            if (daily_dm_target <= 0) {
                return res.status(400).json({ error: 'daily_dm_target must be greater than 0' });
            }
            updates.daily_dm_target = daily_dm_target;

            // Auto-recalculate interval when target changes
            const newInterval = intervalCalculator.calculateOptimalInterval({
                daily_dm_target
            });
            updates.loop_interval_hours = newInterval;
            console.log(`[InfiniteOutreach] Recalculated interval for campaign ${id}: ${newInterval}h (new target: ${daily_dm_target} DMs/day)`);
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ error: 'No valid fields to update' });
        }

        updates.updated_at = new Date().toISOString();

        const { data: updatedCampaign, error } = await supabase
            .from('infinite_outreach_campaigns')
            .update(updates)
            .eq('id', id)
            .select()
            .single();

        if (error) throw error;

        res.json({
            success: true,
            campaign: updatedCampaign,
            message: 'Campaign updated successfully. Changes will take effect in next cycle.'
        });

    } catch (error) {
        console.error('[InfiniteOutreach API] Error updating campaign:', error);
        res.status(500).json({ error: 'Failed to update campaign' });
    }
});

// ====================================
// MONITORING
// ====================================

/**
 * GET /api/infinite-outreach/campaigns/:id/quota
 * Get current quota status
 */
router.get('/campaigns/:id/quota', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Verify ownership
        const { data: campaign } = await supabase
            .from('infinite_outreach_campaigns')
            .select('user_id')
            .eq('id', id)
            .single();

        if (!campaign || campaign.user_id !== req.user.id) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        const quotaStatus = await quotaManager.getQuotaStatus(id);

        res.json(quotaStatus);

    } catch (error) {
        console.error('[InfiniteOutreach API] Error fetching quota:', error);
        res.status(500).json({ error: 'Failed to fetch quota status' });
    }
});

/**
 * GET /api/infinite-outreach/campaigns/:id/cycles
 * Get cycle history
 */
router.get('/campaigns/:id/cycles', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { limit = 50, offset = 0 } = req.query;

        // Verify ownership
        const { data: campaign } = await supabase
            .from('infinite_outreach_campaigns')
            .select('user_id')
            .eq('id', id)
            .single();

        if (!campaign || campaign.user_id !== req.user.id) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        const { data: cycles, error } = await supabase
            .from('infinite_campaign_cycles')
            .select('*')
            .eq('campaign_id', id)
            .order('started_at', { ascending: false })
            .range(offset, offset + limit - 1);

        if (error) throw error;

        res.json(cycles || []);

    } catch (error) {
        console.error('[InfiniteOutreach API] Error fetching cycles:', error);
        res.status(500).json({ error: 'Failed to fetch cycles' });
    }
});

/**
 * GET /api/infinite-outreach/campaigns/:id/keywords
 * Get keywords with performance
 */
router.get('/campaigns/:id/keywords', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const { data: campaign } = await supabase
            .from('infinite_outreach_campaigns')
            .select('user_id, workflow_id, seed_keywords')
            .eq('id', id)
            .single();

        if (!campaign || campaign.user_id !== req.user.id) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        const { data: keywords, error } = await supabase
            .from('workflow_keywords')
            .select('*')
            .eq('workflow_id', campaign.workflow_id)
            .order('avg_leads_per_campaign', { ascending: false });

        if (error) throw error;

        // Separate seed vs AI keywords
        const seedKeywords = keywords?.filter(k => k.is_seed_keyword) || [];
        const aiKeywords = keywords?.filter(k => !k.is_seed_keyword) || [];

        res.json({
            total: keywords?.length || 0,
            seed_keywords: seedKeywords,
            ai_keywords: aiKeywords,
            seed_keywords_count: seedKeywords.length,
            ai_keywords_count: aiKeywords.length
        });

    } catch (error) {
        console.error('[InfiniteOutreach API] Error fetching keywords:', error);
        res.status(500).json({ error: 'Failed to fetch keywords' });
    }
});

/**
 * GET /api/infinite-outreach/campaigns/:id/pool-stats
 * Get AI qualification pool statistics
 */
router.get('/campaigns/:id/pool-stats', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Verify ownership
        const { data: campaign } = await supabase
            .from('infinite_outreach_campaigns')
            .select('user_id, workflow_id, enable_ai_qualification')
            .eq('id', id)
            .single();

        if (!campaign || campaign.user_id !== req.user.id) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Get all scraping campaigns for this workflow
        const { data: scrapingCampaigns } = await supabase
            .from('scraping_campaigns')
            .select('id')
            .eq('workflow_id', campaign.workflow_id);

        if (!scrapingCampaigns || scrapingCampaigns.length === 0) {
            return res.json({
                total_pool_size: 0,
                qualified_leads: 0,
                below_soft_floor: 0,
                unscored_leads: 0,
                avg_score: 0,
                score_distribution: {},
                by_status: { new: 0, queued_for_dm: 0, sent: 0, failed: 0 }
            });
        }

        const scrapingCampaignIds = scrapingCampaigns.map(sc => sc.id);

        // Get all leads across all scraping campaigns
        const { data: allLeads } = await supabase
            .from('scraping_campaign_leads')
            .select('status, is_filtered, ai_qualification_score')
            .in('scraping_campaign_id', scrapingCampaignIds);

        if (!allLeads || allLeads.length === 0) {
            return res.json({
                total_pool_size: 0,
                qualified_leads: 0,
                below_soft_floor: 0,
                unscored_leads: 0,
                avg_score: 0,
                score_distribution: {},
                by_status: { new: 0, queued_for_dm: 0, sent: 0, failed: 0 }
            });
        }

        // Calculate stats
        const totalPoolSize = allLeads.length;
        const qualifiedLeads = allLeads.filter(l => l.is_filtered === false).length;
        const belowSoftFloor = allLeads.filter(l => l.is_filtered === true).length;
        const unscoredLeads = allLeads.filter(l => l.is_filtered === null).length;

        // Calculate average score (only for scored leads)
        const scoredLeads = allLeads.filter(l => l.ai_qualification_score !== null);
        const avgScore = scoredLeads.length > 0
            ? scoredLeads.reduce((sum, l) => sum + l.ai_qualification_score, 0) / scoredLeads.length
            : 0;

        // Score distribution
        const scoreDistribution = {
            '0-29': allLeads.filter(l => l.ai_qualification_score >= 0 && l.ai_qualification_score < 30).length,
            '30-39': allLeads.filter(l => l.ai_qualification_score >= 30 && l.ai_qualification_score < 40).length,
            '40-49': allLeads.filter(l => l.ai_qualification_score >= 40 && l.ai_qualification_score < 50).length,
            '50-59': allLeads.filter(l => l.ai_qualification_score >= 50 && l.ai_qualification_score < 60).length,
            '60-69': allLeads.filter(l => l.ai_qualification_score >= 60 && l.ai_qualification_score < 70).length,
            '70-79': allLeads.filter(l => l.ai_qualification_score >= 70 && l.ai_qualification_score < 80).length,
            '80-89': allLeads.filter(l => l.ai_qualification_score >= 80 && l.ai_qualification_score < 90).length,
            '90-100': allLeads.filter(l => l.ai_qualification_score >= 90 && l.ai_qualification_score <= 100).length
        };

        // Status breakdown
        const byStatus = {
            new: allLeads.filter(l => l.status === 'new').length,
            queued_for_dm: allLeads.filter(l => l.status === 'queued_for_dm').length,
            sent: allLeads.filter(l => l.status === 'sent').length,
            failed: allLeads.filter(l => l.status === 'failed').length
        };

        res.json({
            total_pool_size: totalPoolSize,
            qualified_leads: qualifiedLeads,
            below_soft_floor: belowSoftFloor,
            unscored_leads: unscoredLeads,
            avg_score: Math.round(avgScore * 10) / 10, // Round to 1 decimal
            score_distribution: scoreDistribution,
            by_status: byStatus
        });

    } catch (error) {
        console.error('[InfiniteOutreach API] Error fetching pool stats:', error);
        res.status(500).json({ error: 'Failed to fetch pool stats' });
    }
});

/**
 * GET /api/infinite-outreach/campaigns/:id/queue-preview
 * Get next leads in priority queue (preview of what will be sent)
 */
router.get('/campaigns/:id/queue-preview', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { limit = 20 } = req.query;

        // Verify ownership
        const { data: campaign } = await supabase
            .from('infinite_outreach_campaigns')
            .select('user_id, workflow_id, enable_ai_qualification')
            .eq('id', id)
            .single();

        if (!campaign || campaign.user_id !== req.user.id) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Get all scraping campaigns for this workflow
        const { data: scrapingCampaigns } = await supabase
            .from('scraping_campaigns')
            .select('id')
            .eq('workflow_id', campaign.workflow_id);

        if (!scrapingCampaigns || scrapingCampaigns.length === 0) {
            return res.json({ queue: [], count: 0 });
        }

        const scrapingCampaignIds = scrapingCampaigns.map(sc => sc.id);

        // Build priority queue query (same as loopCoordinator.js)
        let leadsQuery = supabase
            .from('scraping_campaign_leads')
            .select('id, username, profile_data, ai_qualification_score, priority, created_at, is_filtered')
            .in('scraping_campaign_id', scrapingCampaignIds)
            .eq('status', 'new');

        // Apply soft floor if AI qualification is enabled
        if (campaign.enable_ai_qualification) {
            leadsQuery = leadsQuery
                .eq('is_filtered', false)
                .not('ai_qualification_score', 'is', null);
        }

        // Order by priority DESC (highest scores first)
        leadsQuery = leadsQuery
            .order('priority', { ascending: false })
            .order('created_at', { ascending: true })
            .limit(parseInt(limit));

        const { data: queue, error } = await leadsQuery;

        if (error) throw error;

        res.json({
            queue: queue || [],
            count: queue?.length || 0
        });

    } catch (error) {
        console.error('[InfiniteOutreach API] Error fetching queue preview:', error);
        res.status(500).json({ error: 'Failed to fetch queue preview' });
    }
});

/**
 * GET /api/infinite-outreach/campaigns/:id/score-history
 * Get AI qualification trends over time
 */
router.get('/campaigns/:id/score-history', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Verify ownership
        const { data: campaign } = await supabase
            .from('infinite_outreach_campaigns')
            .select('user_id')
            .eq('id', id)
            .single();

        if (!campaign || campaign.user_id !== req.user.id) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Get AI qualification batches
        const { data: batches, error } = await supabase
            .from('ai_qualification_batches')
            .select('*')
            .eq('campaign_id', id)
            .order('started_at', { ascending: true })
            .limit(50); // Last 50 batches

        if (error) throw error;

        // Transform into history points
        const history = (batches || []).map(batch => ({
            timestamp: batch.started_at,
            qualified: batch.leads_qualified || 0,
            rejected: batch.leads_rejected || 0,
            total_processed: batch.leads_processed || 0,
            avg_score: batch.avg_qualification_score || 0,
            qualification_rate: batch.leads_processed > 0
                ? Math.round((batch.leads_qualified / batch.leads_processed) * 100)
                : 0
        }));

        res.json({
            history,
            total_batches: batches?.length || 0
        });

    } catch (error) {
        console.error('[InfiniteOutreach API] Error fetching score history:', error);
        res.status(500).json({ error: 'Failed to fetch score history' });
    }
});

// ====================================
// MANUAL CONTROLS
// ====================================

/**
 * POST /api/infinite-outreach/campaigns/:id/expand-keywords
 * Manually trigger AI keyword expansion
 */
router.post('/campaigns/:id/expand-keywords', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Verify ownership
        const { data: campaign } = await supabase
            .from('infinite_outreach_campaigns')
            .select('user_id')
            .eq('id', id)
            .single();

        if (!campaign || campaign.user_id !== req.user.id) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        const result = await aiKeywordExpander.expandKeywords(id);

        res.json({
            success: true,
            ...result,
            message: `Generated ${result.generated.length} new keywords`
        });

    } catch (error) {
        console.error('[InfiniteOutreach API] Error expanding keywords:', error);
        res.status(500).json({ error: 'Failed to expand keywords' });
    }
});

/**
 * POST /api/infinite-outreach/campaigns/:id/run-cycle
 * Manually trigger a cycle (for testing/immediate execution)
 */
router.post('/campaigns/:id/run-cycle', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Verify ownership
        const { data: campaign } = await supabase
            .from('infinite_outreach_campaigns')
            .select('user_id, status')
            .eq('id', id)
            .single();

        if (!campaign || campaign.user_id !== req.user.id) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        if (campaign.status !== 'running') {
            return res.status(400).json({
                error: `Cannot run cycle for campaign with status: ${campaign.status}`
            });
        }

        const result = await loopCoordinator.runCycle(id);

        res.json({
            success: true,
            cycle: result,
            message: 'Cycle executed successfully'
        });

    } catch (error) {
        console.error('[InfiniteOutreach API] Error running cycle:', error);
        res.status(500).json({ error: 'Failed to run cycle' });
    }
});

/**
 * GET /api/infinite-outreach/campaigns/:id/leads
 * Get all leads in the lead pool for this infinite campaign
 */
router.get('/campaigns/:id/leads', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { limit = 100, offset = 0, status } = req.query;

        // Verify ownership
        const { data: campaign } = await supabase
            .from('infinite_outreach_campaigns')
            .select('user_id, workflow_id')
            .eq('id', id)
            .single();

        if (!campaign || campaign.user_id !== req.user.id) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Get all cycles for this campaign to find scraping campaigns
        const { data: cycles } = await supabase
            .from('infinite_campaign_cycles')
            .select('scraping_campaign_id')
            .eq('campaign_id', id)
            .not('scraping_campaign_id', 'is', null);

        if (!cycles || cycles.length === 0) {
            return res.json({
                leads: [],
                total: 0,
                by_status: {
                    new: 0,
                    queued_for_dm: 0,
                    sent: 0,
                    failed: 0
                }
            });
        }

        const scrapingCampaignIds = cycles.map(c => c.scraping_campaign_id);

        // Build query for leads
        let query = supabase
            .from('scraping_campaign_leads')
            .select('*', { count: 'exact' })
            .in('scraping_campaign_id', scrapingCampaignIds)
            .order('created_at', { ascending: false });

        // Filter by status if provided
        if (status) {
            query = query.eq('status', status);
        }

        // Apply pagination
        query = query.range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

        const { data: leads, error: leadsError, count } = await query;

        if (leadsError) {
            throw leadsError;
        }

        // Get status counts
        const { data: statusCounts } = await supabase
            .from('scraping_campaign_leads')
            .select('status')
            .in('scraping_campaign_id', scrapingCampaignIds);

        const by_status = {
            new: statusCounts?.filter(s => s.status === 'new').length || 0,
            queued_for_dm: statusCounts?.filter(s => s.status === 'queued_for_dm').length || 0,
            sent: statusCounts?.filter(s => s.status === 'sent').length || 0,
            failed: statusCounts?.filter(s => s.status === 'failed').length || 0
        };

        res.json({
            leads: leads || [],
            total: count || 0,
            by_status
        });

    } catch (error) {
        console.error('[InfiniteOutreach API] Error fetching leads:', error);
        res.status(500).json({ error: 'Failed to fetch leads' });
    }
});

export default router;
