// src/api/routes/monitoring.js - Monitoring Dashboard API Routes

import express from 'express';
import { supabase } from '../../config/supabase.js';
import workflowAnalytics from '../../services/workflows/analytics.js';
import healthIndicator from '../../services/monitoring/healthIndicator.js';
import jobRouter from '../../services/multiPlatform/jobRouter.js';

const router = express.Router();

/**
 * GET /api/monitoring/workflows
 * Overview dashboard - All workflows with health indicators
 *
 * Response:
 * {
 *   summary: { total, stable, slow, dead, stale },
 *   workflows: [{ id, name, status, health_indicator, last_activity_at, ... }]
 * }
 */
router.get('/workflows', async (req, res) => {
    try {
        const { userId } = req.query;

        // Get all workflows for user
        let query = supabase
            .from('workflows')
            .select(`
                id,
                name,
                status,
                last_activity_at,
                updated_at,
                created_at,
                social_accounts (
                    id,
                    username,
                    platform_id,
                    status,
                    platforms (
                        name
                    )
                )
            `);

        if (userId) {
            query = query.eq('user_id', userId);
        }

        const { data: workflows, error: workflowError } = await query;

        if (workflowError) {
            throw new Error(`Failed to fetch workflows: ${workflowError.message}`);
        }

        if (!workflows || workflows.length === 0) {
            return res.json({
                summary: {
                    total: 0,
                    stable: 0,
                    slow: 0,
                    dead: 0,
                    stale: 0,
                    unknown: 0
                },
                workflows: []
            });
        }

        // Calculate health indicators for all workflows
        const indicators = await healthIndicator.calculateBatchHealthIndicators(workflows);

        // Get latest analytics for each workflow
        const workflowIds = workflows.map(w => w.id);
        const { data: analyticsData } = await supabase
            .from('workflow_analytics_latest')
            .select('*')
            .in('workflow_id', workflowIds);

        const analyticsMap = new Map();
        (analyticsData || []).forEach(a => {
            analyticsMap.set(a.workflow_id, a);
        });

        // Get pool sizes for all workflows
        const { data: poolData } = await supabase
            .from('workflow_lead_pool')
            .select('workflow_id, current_size, created_at')
            .in('workflow_id', workflowIds)
            .order('created_at', { ascending: false });

        const poolMap = new Map();
        (poolData || []).forEach(p => {
            if (!poolMap.has(p.workflow_id)) {
                poolMap.set(p.workflow_id, p.current_size);
            }
        });

        // Enrich workflows with health indicators and analytics
        const enrichedWorkflows = workflows.map(workflow => {
            const indicator = indicators[workflow.id] || {
                indicator: '⚪',
                status: 'unknown',
                reason: 'No data available'
            };

            const analytics = analyticsMap.get(workflow.id);
            const poolSize = poolMap.get(workflow.id) || 0;

            return {
                id: workflow.id,
                name: workflow.name,
                status: workflow.status,
                account: {
                    id: workflow.social_accounts?.id,
                    username: workflow.social_accounts?.username,
                    platform: workflow.social_accounts?.platforms?.name || 'unknown',
                    status: workflow.social_accounts?.status
                },
                health_indicator: indicator,
                pool_size: poolSize,
                analytics: analytics ? {
                    dms_sent_24h: analytics.dms_sent || 0,
                    leads_scraped_24h: analytics.leads_scraped || 0,
                    health_score: analytics.health_score || 0,
                    avg_dm_speed: analytics.avg_dm_speed || 0
                } : null,
                last_activity_at: workflow.last_activity_at,
                created_at: workflow.created_at
            };
        });

        // Calculate summary statistics
        const summary = {
            total: workflows.length,
            stable: 0,
            slow: 0,
            dead: 0,
            stale: 0,
            unknown: 0
        };

        Object.values(indicators).forEach(indicator => {
            const status = indicator.status;
            if (summary.hasOwnProperty(status)) {
                summary[status]++;
            } else {
                summary.unknown++;
            }
        });

        res.json({
            summary,
            workflows: enrichedWorkflows
        });

    } catch (error) {
        console.error('[Monitoring API] Error fetching workflows overview:', error);
        res.status(500).json({
            error: 'Failed to fetch workflows overview',
            message: error.message
        });
    }
});

/**
 * GET /api/monitoring/workflows/:id
 * Detail view - Single workflow with 24hr timeseries, recent activity
 *
 * Response:
 * {
 *   workflow: { id, name, status, health_indicator, ... },
 *   timeseries: [{ window_start, leads_scraped, dms_sent, health_score }],
 *   recent_dms: [{ target_username, status, sent_at }],
 *   keyword_performance: [{ keyword, status, leads_generated }],
 *   pool_history: [{ created_at, current_size, refill_rate }],
 *   worker_info: { worker_id, status, active_jobs }
 * }
 */
router.get('/workflows/:id', async (req, res) => {
    try {
        const { id: workflowId } = req.params;
        const { hours = 24 } = req.query;

        // Get workflow details
        const { data: workflow, error: workflowError } = await supabase
            .from('workflows')
            .select(`
                id,
                name,
                status,
                last_activity_at,
                updated_at,
                created_at,
                user_id,
                social_accounts (
                    id,
                    username,
                    platform_id,
                    status,
                    warmup_settings,
                    platforms (
                        name
                    )
                )
            `)
            .eq('id', workflowId)
            .single();

        if (workflowError || !workflow) {
            return res.status(404).json({
                error: 'Workflow not found',
                message: workflowError?.message
            });
        }

        // Calculate health indicator
        const indicator = await healthIndicator.calculateHealthIndicator(workflow);

        // Get timeseries analytics (last 24 hours, 5-minute snapshots)
        const { data: timeseries } = await supabase
            .from('workflow_analytics')
            .select('*')
            .eq('workflow_id', workflowId)
            .eq('window_type', 'realtime')
            .gte('created_at', new Date(Date.now() - hours * 60 * 60 * 1000).toISOString())
            .order('created_at', { ascending: true })
            .limit(100);

        // Get recent DMs (last 50)
        const { data: recentDMs } = await supabase
            .from('dm_logs')
            .select('id, target_username, status, created_at, sent_at, message_sent')
            .eq('workflow_id', workflowId)
            .order('created_at', { ascending: false })
            .limit(50);

        // Get keyword performance
        const { data: keywords } = await supabase
            .from('workflow_keywords')
            .select(`
                id,
                keyword,
                status,
                ai_generated,
                total_leads_generated,
                last_scraped_at,
                created_at
            `)
            .eq('workflow_id', workflowId)
            .order('total_leads_generated', { ascending: false });

        // Get pool history (last 7 days)
        const { data: poolHistory } = await supabase
            .from('workflow_lead_pool')
            .select('created_at, current_size, refill_rate_per_hour, consumption_rate_per_hour')
            .eq('workflow_id', workflowId)
            .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
            .order('created_at', { ascending: false })
            .limit(200);

        // Get worker info (if session assigned)
        const { data: workerSession } = await supabase
            .from('worker_sessions')
            .select(`
                worker_id,
                is_locked,
                locked_at,
                worker_nodes (
                    worker_id,
                    node_type,
                    status,
                    active_jobs,
                    max_concurrent_jobs,
                    cpu_usage,
                    memory_usage_mb,
                    last_heartbeat_at
                )
            `)
            .eq('account_id', workflow.social_accounts?.id)
            .eq('is_active', true)
            .maybeSingle();

        // Get DM analytics summary
        const { data: dmAnalytics } = await supabase
            .from('dm_analytics_summary')
            .select('*')
            .eq('workflow_id', workflowId)
            .maybeSingle();

        // Get current pool size
        const { data: currentPool } = await supabase
            .from('workflow_lead_pool')
            .select('current_size')
            .eq('workflow_id', workflowId)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

        res.json({
            workflow: {
                ...workflow,
                social_accounts: {
                    id: workflow.social_accounts?.id,
                    username: workflow.social_accounts?.username,
                    platform: workflow.social_accounts?.platforms?.name || 'unknown',
                    status: workflow.social_accounts?.status,
                    warmup_settings: workflow.social_accounts?.warmup_settings
                },
                health_indicator: indicator,
                pool_size: currentPool?.current_size || 0
            },
            timeseries: timeseries || [],
            recent_dms: recentDMs || [],
            keyword_performance: keywords || [],
            pool_history: poolHistory || [],
            worker_info: workerSession?.worker_nodes || null,
            dm_analytics: dmAnalytics || {
                total_dms: 0,
                queued: 0,
                sent: 0,
                failed: 0,
                delivery_rate_pct: 0,
                reply_rate_pct: 0
            }
        });

    } catch (error) {
        console.error('[Monitoring API] Error fetching workflow detail:', error);
        res.status(500).json({
            error: 'Failed to fetch workflow detail',
            message: error.message
        });
    }
});

/**
 * GET /api/monitoring/workflows/:id/health-history
 * Health indicator history for a workflow
 *
 * Response:
 * {
 *   history: [{ timestamp, health_status, health_score, reason }]
 * }
 */
router.get('/workflows/:id/health-history', async (req, res) => {
    try {
        const { id: workflowId } = req.params;
        const { hours = 24 } = req.query;

        const { data: history, error } = await supabase
            .from('workflow_analytics')
            .select('created_at, health_status, health_score, window_start, window_end')
            .eq('workflow_id', workflowId)
            .eq('window_type', 'realtime')
            .gte('created_at', new Date(Date.now() - hours * 60 * 60 * 1000).toISOString())
            .order('created_at', { ascending: true });

        if (error) {
            throw new Error(`Failed to fetch health history: ${error.message}`);
        }

        // Map health status to emoji
        const statusEmojiMap = {
            'stable': '🟢',
            'slow': '🟡',
            'dead': '🔴',
            'stale': '⚫'
        };

        const enrichedHistory = (history || []).map(h => ({
            timestamp: h.created_at,
            health_status: h.health_status,
            health_emoji: statusEmojiMap[h.health_status] || '⚪',
            health_score: h.health_score,
            window_start: h.window_start,
            window_end: h.window_end
        }));

        res.json({
            history: enrichedHistory
        });

    } catch (error) {
        console.error('[Monitoring API] Error fetching health history:', error);
        res.status(500).json({
            error: 'Failed to fetch health history',
            message: error.message
        });
    }
});

/**
 * POST /api/monitoring/workflows/:id/retry
 * Manual retry of failed jobs from DLQ
 *
 * Request body:
 * {
 *   dlq_job_id: "uuid"  // Optional - if not provided, retries all failed jobs for workflow
 * }
 *
 * Response:
 * {
 *   retried: number,
 *   jobs: [{ dlq_id, job_id, status }]
 * }
 */
router.post('/workflows/:id/retry', async (req, res) => {
    try {
        const { id: workflowId } = req.params;
        const { dlq_job_id } = req.body;

        let query = supabase
            .from('job_dead_letter_queue')
            .select('*')
            .eq('job_data->>workflowId', workflowId)
            .eq('retry_status', 'pending');

        if (dlq_job_id) {
            query = query.eq('id', dlq_job_id);
        }

        const { data: dlqJobs, error: fetchError } = await query;

        if (fetchError) {
            throw new Error(`Failed to fetch DLQ jobs: ${fetchError.message}`);
        }

        if (!dlqJobs || dlqJobs.length === 0) {
            return res.json({
                retried: 0,
                jobs: [],
                message: 'No failed jobs found for retry'
            });
        }

        const retriedJobs = [];

        for (const dlqJob of dlqJobs) {
            try {
                // Requeue the job
                const result = await jobRouter.requeueFromDLQ(dlqJob);

                retriedJobs.push({
                    dlq_id: dlqJob.id,
                    job_id: result.jobId,
                    status: 'retried',
                    job_type: dlqJob.job_data.jobType
                });

                console.log(`[Monitoring API] Retried DLQ job ${dlqJob.id} -> ${result.jobId}`);

            } catch (retryError) {
                console.error(`[Monitoring API] Failed to retry DLQ job ${dlqJob.id}:`, retryError);

                retriedJobs.push({
                    dlq_id: dlqJob.id,
                    status: 'failed',
                    error: retryError.message
                });
            }
        }

        const successCount = retriedJobs.filter(j => j.status === 'retried').length;

        res.json({
            retried: successCount,
            total: dlqJobs.length,
            jobs: retriedJobs
        });

    } catch (error) {
        console.error('[Monitoring API] Error retrying DLQ jobs:', error);
        res.status(500).json({
            error: 'Failed to retry DLQ jobs',
            message: error.message
        });
    }
});

/**
 * GET /api/monitoring/dlq
 * Get all dead letter queue jobs
 *
 * Query params:
 * - workflowId: filter by workflow
 * - limit: max results (default 50)
 * - status: pending, retried, failed
 *
 * Response:
 * {
 *   total: number,
 *   jobs: [{ id, job_type, failure_count, last_error, created_at }]
 * }
 */
router.get('/dlq', async (req, res) => {
    try {
        const { workflowId, limit = 50, status = 'pending' } = req.query;

        let query = supabase
            .from('job_dead_letter_queue')
            .select('*', { count: 'exact' })
            .eq('retry_status', status)
            .order('created_at', { ascending: false })
            .limit(parseInt(limit));

        if (workflowId) {
            query = query.eq('job_data->>workflowId', workflowId);
        }

        const { data: dlqJobs, count, error } = await query;

        if (error) {
            throw new Error(`Failed to fetch DLQ jobs: ${error.message}`);
        }

        const enrichedJobs = (dlqJobs || []).map(job => ({
            id: job.id,
            job_type: job.job_data?.jobType,
            workflow_id: job.job_data?.workflowId,
            failure_count: job.failure_count,
            last_error: job.error_messages?.[job.error_messages.length - 1]?.message,
            retry_strategy: job.retry_strategy,
            retry_status: job.retry_status,
            created_at: job.created_at,
            updated_at: job.updated_at,
            job_data: job.job_data
        }));

        res.json({
            total: count || 0,
            jobs: enrichedJobs
        });

    } catch (error) {
        console.error('[Monitoring API] Error fetching DLQ jobs:', error);
        res.status(500).json({
            error: 'Failed to fetch DLQ jobs',
            message: error.message
        });
    }
});

/**
 * GET /api/monitoring/workers
 * Get all worker nodes and their status
 *
 * Response:
 * {
 *   workers: [{ worker_id, status, active_jobs, cpu_usage, memory_usage_mb }]
 * }
 */
router.get('/workers', async (req, res) => {
    try {
        const { data: workers, error } = await supabase
            .from('worker_nodes')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) {
            throw new Error(`Failed to fetch workers: ${error.message}`);
        }

        // Categorize workers
        const brain = workers?.filter(w => w.node_type === 'brain') || [];
        const workerNodes = workers?.filter(w => w.node_type === 'worker') || [];

        // Check for stale heartbeats (>90 seconds)
        const now = new Date();
        const enrichedWorkers = workers?.map(w => {
            const lastHeartbeat = new Date(w.last_heartbeat_at);
            const secondsSinceHeartbeat = (now - lastHeartbeat) / 1000;
            const isStale = secondsSinceHeartbeat > 90;

            return {
                ...w,
                is_stale: isStale,
                seconds_since_heartbeat: Math.round(secondsSinceHeartbeat),
                capacity_used_pct: w.max_concurrent_jobs > 0
                    ? Math.round((w.active_jobs / w.max_concurrent_jobs) * 100)
                    : 0
            };
        });

        res.json({
            total: workers?.length || 0,
            brain: brain,
            workers: workerNodes,
            all_workers: enrichedWorkers
        });

    } catch (error) {
        console.error('[Monitoring API] Error fetching workers:', error);
        res.status(500).json({
            error: 'Failed to fetch workers',
            message: error.message
        });
    }
});

export default router;
