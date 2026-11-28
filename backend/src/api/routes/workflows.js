// src/api/routes/workflows.js - Workflow management API endpoints

import express from 'express';
import { supabase } from '../../config/supabase.js';
import { authMiddleware } from '../middleware/auth.js';
import orchestrator from '../../services/workflows/orchestrator.js';
import keywordGenerator from '../../services/ai/keywordGenerator.js';
import scheduler from '../../services/workflows/scheduler.js';
import canvasInterpreter from '../../services/workflows/canvasInterpreter.js';

const router = express.Router();

// Get all workflows for user
router.get('/', authMiddleware, async (req, res) => {
    try {
        const { status, limit = 50, offset = 0 } = req.query;

        let query = supabase
            .from('workflows')
            .select(`
                *,
                social_accounts (
                    username,
                    platforms (name, display_name)
                )
            `)
            .eq('user_id', req.user.id)
            .order('created_at', { ascending: false });

        // Filter by status if provided
        if (status) {
            query = query.eq('status', status);
        }

        const { data: workflows, error } = await query.range(offset, offset + limit - 1);

        if (error) throw error;

        res.json(workflows || []);
    } catch (error) {
        console.error('[Workflows API] Error fetching workflows:', error);
        res.status(500).json({ error: 'Failed to fetch workflows' });
    }
});

// Get workflow by ID with full details
router.get('/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const { data: workflow, error } = await supabase
            .from('workflows')
            .select(`
                *,
                social_accounts (
                    username,
                    platforms (name, display_name)
                )
            `)
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (error || !workflow) {
            return res.status(404).json({ error: 'Workflow not found' });
        }

        // Get keywords with performance data
        const { data: keywords } = await supabase
            .from('workflow_keywords')
            .select('*')
            .eq('workflow_id', id)
            .order('avg_leads_per_campaign', { ascending: false });

        // Get recent executions
        const { data: executions } = await supabase
            .from('workflow_executions')
            .select(`
                *,
                scraping_campaigns (
                    id,
                    name,
                    status,
                    leads_collected,
                    target_count,
                    created_at
                )
            `)
            .eq('workflow_id', id)
            .order('started_at', { ascending: false })
            .limit(20);

        // Analyze keyword performance
        const analysis = await keywordGenerator.analyzeKeywordPerformance(keywords || []);

        res.json({
            ...workflow,
            keywords: keywords || [],
            recent_executions: executions || [],
            performance_analysis: analysis
        });
    } catch (error) {
        console.error('[Workflows API] Error fetching workflow details:', error);
        res.status(500).json({ error: 'Failed to fetch workflow details' });
    }
});

// Create new workflow
router.post('/', authMiddleware, async (req, res) => {
    try {
        let workflowConfig;
        let canvas_data = null;

        // Check if request includes canvas data (MVP visual builder)
        if (req.body.canvas_data && req.body.canvas_data.nodes) {
            console.log('[Workflows API] Creating workflow from canvas data');

            // Validate canvas structure
            const validation = canvasInterpreter.validateCanvas(
                req.body.canvas_data.nodes,
                req.body.canvas_data.edges
            );

            if (!validation.valid) {
                return res.status(400).json({
                    error: 'Invalid canvas structure',
                    details: validation.errors
                });
            }

            // Parse canvas into workflow config
            try {
                workflowConfig = canvasInterpreter.parseSimplified(req.body.canvas_data.nodes);
                canvas_data = req.body.canvas_data; // Store for later editing

                console.log('[Workflows API] Canvas parsed successfully:', {
                    keywords: workflowConfig.initial_keywords,
                    targetRange: `${workflowConfig.target_leads_min}-${workflowConfig.target_leads_max}`,
                    dmEnabled: workflowConfig.dm_config?.enabled
                });
            } catch (parseError) {
                console.error('[Workflows API] Canvas parsing error:', parseError);
                return res.status(400).json({
                    error: 'Failed to parse canvas',
                    details: parseError.message
                });
            }
        } else {
            // Legacy: Direct field input (wizard or API)
            console.log('[Workflows API] Creating workflow from direct fields');

            const {
                initial_keywords,
                target_leads_min,
                target_leads_max,
                target_period,
                start_date,
                end_date,
                ai_enabled = true,
                max_keywords = 20,
                keyword_rotation_strategy = 'performance',
                filters = {},
                dm_config = {
                    enabled: true,
                    start_after_leads: 50,
                    message_templates: [],
                    schedule: { start_time: '09:00', end_time: '17:00' },
                    daily_limit: 50,
                    exclude_previously_messaged: true,
                    exclude_scope: 'account'
                }
            } = req.body;

            // Validation
            if (!initial_keywords || !target_leads_min || !target_leads_max || !target_period) {
                return res.status(400).json({
                    error: 'Missing required fields',
                    required: ['initial_keywords', 'target_leads_min', 'target_leads_max', 'target_period']
                });
            }

            if (!Array.isArray(initial_keywords) || initial_keywords.length === 0) {
                return res.status(400).json({ error: 'initial_keywords must be a non-empty array' });
            }

            if (target_leads_min < 1 || target_leads_max < target_leads_min) {
                return res.status(400).json({ error: 'Invalid target lead range' });
            }

            if (!['daily', 'weekly'].includes(target_period)) {
                return res.status(400).json({ error: 'target_period must be "daily" or "weekly"' });
            }

            workflowConfig = {
                initial_keywords,
                target_leads_min,
                target_leads_max,
                target_period,
                start_date,
                end_date,
                ai_enabled,
                max_keywords,
                keyword_rotation_strategy,
                filters,
                dm_config,
                type: 'scraping'
            };
        }

        // Common validation for both paths
        const { name, account_id, platform } = req.body;

        if (!name) {
            return res.status(400).json({ error: 'Workflow name is required' });
        }

        if (!account_id) {
            return res.status(400).json({ error: 'Social account selection is required' });
        }

        // Verify account exists and belongs to user
        const { data: account, error: accountError } = await supabase
            .from('social_accounts')
            .select('*, platforms(*)')
            .eq('id', account_id)
            .eq('user_id', req.user.id)
            .single();

        if (accountError || !account) {
            return res.status(404).json({ error: 'Account not found or does not belong to you' });
        }

        if (account.status !== 'active') {
            return res.status(400).json({ error: 'Account is not active' });
        }

        // Get platform ID
        const { data: platformData, error: platformError } = await supabase
            .from('platforms')
            .select('id')
            .eq('name', platform || account.platforms.name)
            .single();

        if (platformError || !platformData) {
            return res.status(400).json({ error: 'Invalid platform' });
        }

        // Create workflow
        const { data: workflow, error: workflowError} = await supabase
            .from('workflows')
            .insert({
                user_id: req.user.id,
                name,
                account_id,
                platform_id: platformData.id,
                initial_keywords: workflowConfig.initial_keywords,
                target_leads_min: workflowConfig.target_leads_min,
                target_leads_max: workflowConfig.target_leads_max,
                target_period: workflowConfig.target_period,
                start_date: workflowConfig.start_date || new Date().toISOString(),
                end_date: workflowConfig.end_date,
                ai_enabled: workflowConfig.ai_enabled,
                max_keywords: workflowConfig.max_keywords,
                keyword_rotation_strategy: workflowConfig.keyword_rotation_strategy,
                filters: workflowConfig.filters,
                dm_config: workflowConfig.dm_config,
                canvas_data: canvas_data, // Store canvas for editing
                status: 'draft',
                current_active_keywords: workflowConfig.initial_keywords,
                type: workflowConfig.type
            })
            .select()
            .single();

        if (workflowError) {
            console.error('[Workflows API] Error creating workflow:', workflowError);
            return res.status(500).json({ error: 'Failed to create workflow' });
        }

        // Insert initial keywords
        const keywordsToInsert = workflowConfig.initial_keywords.map(kw => ({
            workflow_id: workflow.id,
            keyword: kw.toLowerCase().trim(),
            generated_by_ai: false,
            status: 'active'
        }));

        const { error: keywordsError } = await supabase
            .from('workflow_keywords')
            .insert(keywordsToInsert);

        if (keywordsError) {
            console.error('[Workflows API] Error inserting keywords:', keywordsError);
            // Don't fail the request, workflow is created
        }

        // Auto-start workflow if DM is enabled (continuous mode)
        const useContinuousMode = workflowConfig.dm_config && workflowConfig.dm_config.enabled;

        if (useContinuousMode) {
            console.log('[Workflows API] Auto-starting workflow in continuous mode');
            try {
                const startResult = await orchestrator.startContinuousWorkflow(workflow.id);

                return res.status(201).json({
                    message: 'Workflow created and started successfully',
                    workflow: {
                        ...workflow,
                        status: 'running'
                    },
                    mode: 'continuous',
                    ...startResult
                });
            } catch (startError) {
                console.error('[Workflows API] Error auto-starting workflow:', startError);
                // Return workflow as created but not started
                return res.status(201).json({
                    message: 'Workflow created but failed to start',
                    workflow,
                    error: startError.message
                });
            }
        }

        res.status(201).json({
            message: 'Workflow created successfully',
            workflow
        });
    } catch (error) {
        console.error('[Workflows API] Error creating workflow:', error);
        res.status(500).json({ error: 'Failed to create workflow' });
    }
});

// Update workflow
router.patch('/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const updates = req.body;

        // Remove fields that shouldn't be directly updated
        delete updates.id;
        delete updates.user_id;
        delete updates.created_at;
        delete updates.total_leads_collected;
        delete updates.total_campaigns_created;

        const { data: workflow, error } = await supabase
            .from('workflows')
            .update(updates)
            .eq('id', id)
            .eq('user_id', req.user.id)
            .select()
            .single();

        if (error || !workflow) {
            return res.status(404).json({ error: 'Workflow not found or update failed' });
        }

        res.json({
            message: 'Workflow updated successfully',
            workflow
        });
    } catch (error) {
        console.error('[Workflows API] Error updating workflow:', error);
        res.status(500).json({ error: 'Failed to update workflow' });
    }
});

// Start workflow (handles both legacy and continuous mode)
router.post('/:id/start', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Verify workflow exists and belongs to user
        const { data: existing } = await supabase
            .from('workflows')
            .select('*')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (!existing) {
            return res.status(404).json({ error: 'Workflow not found' });
        }

        if (existing.status === 'running') {
            return res.status(400).json({ error: 'Workflow is already running' });
        }

        // Check if workflow should use continuous mode (has DM config)
        const useContinuousMode = existing.dm_config && existing.dm_config.enabled;

        if (useContinuousMode) {
            // Start continuous workflow (Producer-Consumer model)
            console.log('[Workflows API] Starting workflow in continuous mode');
            const result = await orchestrator.startContinuousWorkflow(id);

            return res.json({
                message: 'Workflow started in continuous mode',
                mode: 'continuous',
                ...result
            });
        } else {
            // Legacy mode: periodic execution
            console.log('[Workflows API] Starting workflow in legacy mode');
            const { data: workflow, error } = await supabase
                .from('workflows')
                .update({
                    status: 'running',
                    start_date: existing.start_date || new Date().toISOString(),
                    next_execution_at: new Date().toISOString() // Execute immediately
                })
                .eq('id', id)
                .eq('user_id', req.user.id)
                .select()
                .single();

            if (error) throw error;

            return res.json({
                message: 'Workflow started successfully',
                mode: 'legacy',
                workflow
            });
        }
    } catch (error) {
        console.error('[Workflows API] Error starting workflow:', error);
        res.status(500).json({ error: 'Failed to start workflow' });
    }
});

// Pause workflow
router.post('/:id/pause', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Get workflow to check if it's in continuous mode
        const { data: existing, error: fetchError } = await supabase
            .from('workflows')
            .select('*')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (fetchError || !existing) {
            return res.status(404).json({ error: 'Workflow not found' });
        }

        // If continuous mode, stop the orchestrator
        if (existing.continuous_mode) {
            console.log('[Workflows API] Pausing continuous workflow, stopping orchestrator');
            await orchestrator.stopContinuousWorkflow(id);
        }

        // Update workflow status
        const { data: workflow, error } = await supabase
            .from('workflows')
            .update({
                status: 'paused',
                continuous_mode: false // Reset continuous mode when paused
            })
            .eq('id', id)
            .eq('user_id', req.user.id)
            .select()
            .single();

        if (error || !workflow) {
            return res.status(404).json({ error: 'Workflow not found or pause failed' });
        }

        // Stop any active scraping campaigns
        await supabase
            .from('scraping_campaigns')
            .update({ status: 'stopped' })
            .eq('progress_data->workflow_id', id)
            .in('status', ['queued', 'running']);

        res.json({
            message: 'Workflow paused successfully',
            workflow
        });
    } catch (error) {
        console.error('[Workflows API] Error pausing workflow:', error);
        res.status(500).json({ error: 'Failed to pause workflow' });
    }
});

// Resume workflow (from paused)
router.post('/:id/resume', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const { data: workflow, error } = await supabase
            .from('workflows')
            .update({
                status: 'running',
                next_execution_at: new Date().toISOString() // Execute immediately
            })
            .eq('id', id)
            .eq('user_id', req.user.id)
            .select()
            .single();

        if (error || !workflow) {
            return res.status(404).json({ error: 'Workflow not found or resume failed' });
        }

        res.json({
            message: 'Workflow resumed successfully',
            workflow
        });
    } catch (error) {
        console.error('[Workflows API] Error resuming workflow:', error);
        res.status(500).json({ error: 'Failed to resume workflow' });
    }
});

// Stop workflow (permanently)
router.post('/:id/stop', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const { data: workflow, error } = await supabase
            .from('workflows')
            .update({
                status: 'stopped',
                end_date: new Date().toISOString()
            })
            .eq('id', id)
            .eq('user_id', req.user.id)
            .select()
            .single();

        if (error || !workflow) {
            return res.status(404).json({ error: 'Workflow not found or stop failed' });
        }

        res.json({
            message: 'Workflow stopped successfully',
            workflow
        });
    } catch (error) {
        console.error('[Workflows API] Error stopping workflow:', error);
        res.status(500).json({ error: 'Failed to stop workflow' });
    }
});

// Delete workflow
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Check if workflow is running
        const { data: existing } = await supabase
            .from('workflows')
            .select('status')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (!existing) {
            return res.status(404).json({ error: 'Workflow not found' });
        }

        if (existing.status === 'running') {
            return res.status(400).json({
                error: 'Cannot delete running workflow. Please stop it first.'
            });
        }

        const { error } = await supabase
            .from('workflows')
            .delete()
            .eq('id', id)
            .eq('user_id', req.user.id);

        if (error) throw error;

        res.json({ message: 'Workflow deleted successfully' });
    } catch (error) {
        console.error('[Workflows API] Error deleting workflow:', error);
        res.status(500).json({ error: 'Failed to delete workflow' });
    }
});

// Get keyword performance for a workflow
router.get('/:id/keywords', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Verify workflow belongs to user
        const { data: workflow } = await supabase
            .from('workflows')
            .select('id')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (!workflow) {
            return res.status(404).json({ error: 'Workflow not found' });
        }

        const { data: keywords, error } = await supabase
            .from('workflow_keywords')
            .select('*')
            .eq('workflow_id', id)
            .order('avg_leads_per_campaign', { ascending: false });

        if (error) throw error;

        // Add performance analysis
        const analysis = await keywordGenerator.analyzeKeywordPerformance(keywords || []);

        res.json({
            keywords: keywords || [],
            analysis
        });
    } catch (error) {
        console.error('[Workflows API] Error fetching keywords:', error);
        res.status(500).json({ error: 'Failed to fetch keywords' });
    }
});

// Manually trigger keyword generation
router.post('/:id/keywords/generate', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { count = 5 } = req.body;

        const { data: workflow } = await supabase
            .from('workflows')
            .select('*')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (!workflow) {
            return res.status(404).json({ error: 'Workflow not found' });
        }

        if (!workflow.ai_enabled) {
            return res.status(400).json({ error: 'AI keyword generation is not enabled for this workflow' });
        }

        await orchestrator.generateNewKeywords(workflow);

        res.json({ message: 'Keywords generated successfully' });
    } catch (error) {
        console.error('[Workflows API] Error generating keywords:', error);
        res.status(500).json({ error: 'Failed to generate keywords' });
    }
});

// Get execution history
router.get('/:id/executions', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { limit = 50, offset = 0 } = req.query;

        // Verify workflow belongs to user
        const { data: workflow } = await supabase
            .from('workflows')
            .select('id')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (!workflow) {
            return res.status(404).json({ error: 'Workflow not found' });
        }

        const { data: executions, error } = await supabase
            .from('workflow_executions')
            .select(`
                *,
                scraping_campaigns (
                    id,
                    name,
                    status,
                    leads_collected,
                    target_count,
                    created_at,
                    completed_at
                )
            `)
            .eq('workflow_id', id)
            .order('started_at', { ascending: false })
            .range(offset, offset + limit - 1);

        if (error) throw error;

        res.json(executions || []);
    } catch (error) {
        console.error('[Workflows API] Error fetching executions:', error);
        res.status(500).json({ error: 'Failed to fetch executions' });
    }
});

// Get workflow statistics
router.get('/:id/stats', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const { data: workflow } = await supabase
            .from('workflows')
            .select('*')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (!workflow) {
            return res.status(404).json({ error: 'Workflow not found' });
        }

        // Get total executions
        const { count: totalExecutions } = await supabase
            .from('workflow_executions')
            .select('*', { count: 'exact', head: true })
            .eq('workflow_id', id);

        // Get completed executions
        const { count: completedExecutions } = await supabase
            .from('workflow_executions')
            .select('*', { count: 'exact', head: true })
            .eq('workflow_id', id)
            .eq('status', 'completed');

        // Get total keywords
        const { count: totalKeywords } = await supabase
            .from('workflow_keywords')
            .select('*', { count: 'exact', head: true })
            .eq('workflow_id', id);

        // Get active keywords
        const { count: activeKeywords } = await supabase
            .from('workflow_keywords')
            .select('*', { count: 'exact', head: true })
            .eq('workflow_id', id)
            .eq('status', 'active');

        res.json({
            workflow: {
                name: workflow.name,
                status: workflow.status,
                created_at: workflow.created_at,
                start_date: workflow.start_date,
                end_date: workflow.end_date
            },
            stats: {
                total_leads_collected: workflow.total_leads_collected || 0,
                total_campaigns_created: workflow.total_campaigns_created || 0,
                total_keywords_generated: workflow.total_keywords_generated || 0,
                total_executions: totalExecutions || 0,
                completed_executions: completedExecutions || 0,
                total_keywords: totalKeywords || 0,
                active_keywords: activeKeywords || 0,
                avg_leads_per_campaign: workflow.total_campaigns_created > 0
                    ? Math.round((workflow.total_leads_collected / workflow.total_campaigns_created) * 10) / 10
                    : 0
            }
        });
    } catch (error) {
        console.error('[Workflows API] Error fetching stats:', error);
        res.status(500).json({ error: 'Failed to fetch statistics' });
    }
});

// Admin: Get scheduler status
router.get('/admin/scheduler/status', authMiddleware, async (req, res) => {
    try {
        // TODO: Add admin role check
        const status = scheduler.getStatus();
        const stats = await scheduler.getStatistics();

        res.json({
            scheduler: status,
            statistics: stats
        });
    } catch (error) {
        console.error('[Workflows API] Error fetching scheduler status:', error);
        res.status(500).json({ error: 'Failed to fetch scheduler status' });
    }
});

// Admin: Manually trigger workflow execution
router.post('/admin/:id/execute', authMiddleware, async (req, res) => {
    try {
        // TODO: Add admin role check
        const { id } = req.params;

        const result = await scheduler.executeWorkflowNow(id);

        res.json({
            message: 'Workflow execution triggered',
            result
        });
    } catch (error) {
        console.error('[Workflows API] Error triggering workflow:', error);
        res.status(500).json({ error: 'Failed to trigger workflow execution' });
    }
});

// ============================================================
// CONTINUOUS WORKFLOW / LEAD POOL ENDPOINTS
// ============================================================

// Get pool status/health for a workflow
router.get('/:id/pool-status', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Verify workflow belongs to user
        const { data: workflow } = await supabase
            .from('workflows')
            .select('id, continuous_mode')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (!workflow) {
            return res.status(404).json({ error: 'Workflow not found' });
        }

        // Get pool health metrics
        const poolHealth = await import('../../services/workflows/leadPoolService.js')
            .then(mod => mod.default.getPoolHealth(id));

        // Get pool statistics
        const poolStats = await import('../../services/workflows/leadPoolService.js')
            .then(mod => mod.default.getPoolStatistics(id));

        res.json({
            pool_health: poolHealth,
            pool_statistics: poolStats
        });
    } catch (error) {
        console.error('[Workflows API] Error fetching pool status:', error);
        res.status(500).json({ error: 'Failed to fetch pool status' });
    }
});

// Get live workflow stats (scraper + DM engine status)
router.get('/:id/live-stats', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Verify workflow belongs to user
        const { data: workflow } = await supabase
            .from('workflows')
            .select('*')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (!workflow) {
            return res.status(404).json({ error: 'Workflow not found' });
        }

        // Get scraper status
        const scraperIntegration = await import('../../services/workflows/scraperIntegration.js')
            .then(mod => mod.default);
        const scraperStatus = scraperIntegration.getScraperStatus(id);

        // Get DM engine status
        const dmEngine = await import('../../services/workflows/dmEngine.js')
            .then(mod => mod.default);
        const dmEngineStatus = dmEngine.getEngineStatus(id);

        // Get pool health
        const leadPoolService = await import('../../services/workflows/leadPoolService.js')
            .then(mod => mod.default);
        const poolHealth = await leadPoolService.getPoolHealth(id);

        res.json({
            workflow_id: id,
            workflow_name: workflow.name,
            status: workflow.status,
            continuous_mode: workflow.continuous_mode,
            scraper: scraperStatus || { status: 'inactive' },
            dm_engine: dmEngineStatus || { status: 'inactive' },
            pool: poolHealth,
            updated_at: new Date().toISOString()
        });
    } catch (error) {
        console.error('[Workflows API] Error fetching live stats:', error);
        res.status(500).json({ error: 'Failed to fetch live stats' });
    }
});

// Manually refill pool (admin/debugging)
router.post('/:id/refill-pool', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { count = 100 } = req.body;

        // Verify workflow belongs to user
        const { data: workflow } = await supabase
            .from('workflows')
            .select('*')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (!workflow) {
            return res.status(404).json({ error: 'Workflow not found' });
        }

        // Get a keyword
        const { data: keywords } = await supabase
            .from('workflow_keywords')
            .select('*')
            .eq('workflow_id', id)
            .eq('status', 'active')
            .limit(1);

        if (!keywords || keywords.length === 0) {
            return res.status(400).json({ error: 'No active keywords available' });
        }

        const keyword = keywords[0];

        // Start scraper to refill pool
        const scraperIntegration = await import('../../services/workflows/scraperIntegration.js')
            .then(mod => mod.default);

        const result = await scraperIntegration.startScraperWorker(workflow, keyword);

        res.json({
            message: 'Pool refill triggered',
            scraper_campaign_id: result.id,
            keyword: keyword.keyword,
            target_count: count
        });
    } catch (error) {
        console.error('[Workflows API] Error refilling pool:', error);
        res.status(500).json({ error: 'Failed to refill pool' });
    }
});

export default router;
