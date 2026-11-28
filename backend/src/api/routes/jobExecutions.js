/**
 * Job Executions API Routes
 *
 * Dashboard endpoints for viewing and managing Fargate job execution history.
 * Provides visibility into job status, retry history, and error details.
 */

import express from 'express';
import { supabase } from '../../config/supabase.js';
import ECSTaskLauncher from '../../services/fargate/ecsTaskLauncher.js';
import crypto from 'crypto';

const router = express.Router();

/**
 * GET /api/jobs/executions
 * List job executions with filtering and pagination
 *
 * Query params:
 * - status: Filter by status (pending, running, succeeded, failed_retryable, failed_permanent, etc.)
 * - jobType: Filter by job type (scraping, dm)
 * - accountId: Filter by social account ID
 * - campaignId: Filter by scraping campaign ID
 * - limit: Results per page (default 50, max 100)
 * - offset: Pagination offset (default 0)
 * - sortBy: Sort field (default: created_at)
 * - sortOrder: asc or desc (default: desc)
 *
 * Response:
 * {
 *   executions: [...],
 *   total: number,
 *   hasMore: boolean,
 *   page: { limit, offset }
 * }
 */
router.get('/executions', async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const {
      status,
      jobType,
      accountId,
      campaignId,
      limit = 50,
      offset = 0,
      sortBy = 'created_at',
      sortOrder = 'desc'
    } = req.query;

    // Validate and cap limit
    const validatedLimit = Math.min(parseInt(limit) || 50, 100);
    const validatedOffset = parseInt(offset) || 0;

    // Build query
    let query = supabase
      .from('fargate_job_executions')
      .select(`
        *,
        scraping_campaigns (
          id,
          name,
          target_count,
          leads_collected
        ),
        campaigns:dm_campaign_id (
          id,
          name
        ),
        social_accounts (
          id,
          username,
          platform_id,
          platforms (
            name
          )
        )
      `, { count: 'exact' })
      .eq('user_id', userId);

    // Apply filters
    if (status) {
      query = query.eq('status', status);
    }
    if (jobType) {
      query = query.eq('job_type', jobType);
    }
    if (accountId) {
      query = query.eq('account_id', accountId);
    }
    if (campaignId) {
      query = query.eq('scraping_campaign_id', campaignId);
    }

    // Apply sorting
    const validSortFields = ['created_at', 'started_at', 'completed_at', 'duration_seconds', 'status'];
    const sortField = validSortFields.includes(sortBy) ? sortBy : 'created_at';
    query = query.order(sortField, { ascending: sortOrder === 'asc' });

    // Apply pagination
    query = query.range(validatedOffset, validatedOffset + validatedLimit - 1);

    const { data, error, count } = await query;

    if (error) {
      console.error('[JobExecutions API] Query error:', error);
      return res.status(500).json({ error: 'Failed to fetch job executions' });
    }

    return res.json({
      executions: data || [],
      total: count || 0,
      hasMore: (count || 0) > validatedOffset + validatedLimit,
      page: {
        limit: validatedLimit,
        offset: validatedOffset
      }
    });
  } catch (error) {
    console.error('[JobExecutions API] Error in GET /executions:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/jobs/executions/stats
 * Get execution statistics for dashboard
 *
 * Response:
 * {
 *   total: number,
 *   byStatus: { pending: number, running: number, succeeded: number, ... },
 *   byJobType: { scraping: number, dm: number },
 *   recentFailures: number (last 24 hours),
 *   avgDuration: number (seconds),
 *   retryRate: number (percentage)
 * }
 */
router.get('/executions/stats', async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Get total count by status
    const { data: statusData, error: statusError } = await supabase
      .from('fargate_job_executions')
      .select('status')
      .eq('user_id', userId);

    if (statusError) {
      throw statusError;
    }

    const byStatus = statusData.reduce((acc, row) => {
      acc[row.status] = (acc[row.status] || 0) + 1;
      return acc;
    }, {});

    // Get count by job type
    const { data: typeData, error: typeError } = await supabase
      .from('fargate_job_executions')
      .select('job_type')
      .eq('user_id', userId);

    if (typeError) {
      throw typeError;
    }

    const byJobType = typeData.reduce((acc, row) => {
      acc[row.job_type] = (acc[row.job_type] || 0) + 1;
      return acc;
    }, {});

    // Get recent failures (last 24 hours)
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { count: recentFailures } = await supabase
      .from('fargate_job_executions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .in('status', ['failed_retryable', 'failed_permanent'])
      .gte('created_at', oneDayAgo);

    // Get average duration for succeeded jobs
    const { data: durationData } = await supabase
      .from('fargate_job_executions')
      .select('duration_seconds')
      .eq('user_id', userId)
      .eq('status', 'succeeded')
      .not('duration_seconds', 'is', null);

    const avgDuration = durationData && durationData.length > 0
      ? Math.round(durationData.reduce((sum, row) => sum + (row.duration_seconds || 0), 0) / durationData.length)
      : 0;

    // Calculate retry rate
    const totalJobs = statusData.length;
    const retriedJobs = statusData.filter(row => row.status === 'failed_retryable').length;
    const retryRate = totalJobs > 0 ? Math.round((retriedJobs / totalJobs) * 100) : 0;

    return res.json({
      total: totalJobs,
      byStatus,
      byJobType,
      recentFailures: recentFailures || 0,
      avgDuration,
      retryRate
    });
  } catch (error) {
    console.error('[JobExecutions API] Error in GET /executions/stats:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/jobs/executions/:jobId/history
 * Get full execution history for a specific job (all retry attempts)
 *
 * Response:
 * {
 *   jobId: string,
 *   attempts: [...],
 *   totalAttempts: number,
 *   currentStatus: string
 * }
 */
router.get('/executions/:jobId/history', async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { jobId } = req.params;

    const { data, error } = await supabase
      .from('fargate_job_executions')
      .select(`
        *,
        social_accounts (
          id,
          username,
          platform_id
        )
      `)
      .eq('job_id', jobId)
      .eq('user_id', userId)
      .order('attempt_number', { ascending: true });

    if (error) {
      console.error('[JobExecutions API] Query error:', error);
      return res.status(500).json({ error: 'Failed to fetch job history' });
    }

    if (!data || data.length === 0) {
      return res.status(404).json({ error: 'Job not found' });
    }

    const currentStatus = data[data.length - 1].status;

    return res.json({
      jobId,
      attempts: data,
      totalAttempts: data.length,
      currentStatus
    });
  } catch (error) {
    console.error('[JobExecutions API] Error in GET /executions/:jobId/history:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/jobs/executions/:id/retry
 * Manually trigger retry for a failed job
 *
 * Response:
 * {
 *   success: boolean,
 *   taskId: string,
 *   message: string
 * }
 */
router.post('/executions/:id/retry', async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { id } = req.params;

    // Get execution record
    const { data: execution, error: fetchError } = await supabase
      .from('fargate_job_executions')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .single();

    if (fetchError || !execution) {
      return res.status(404).json({ error: 'Execution not found' });
    }

    // Check if job can be retried
    if (execution.status === 'succeeded') {
      return res.status(400).json({ error: 'Cannot retry a succeeded job' });
    }

    if (execution.status === 'running' || execution.status === 'pending') {
      return res.status(400).json({ error: 'Job is already running' });
    }

    // Launch new Fargate task
    const ecsLauncher = new ECSTaskLauncher();

    const envOverrides = {
      JOB_ID: execution.job_id,
      JOB_TYPE: execution.job_type,
      JOB_PAYLOAD: JSON.stringify(execution.job_payload),
      EXECUTION_ID: crypto.randomUUID(),
      ATTEMPT_NUMBER: (execution.attempt_number + 1).toString(),
      RETRY_COUNT: (execution.retry_count + 1).toString()
    };

    const taskResult = await ecsLauncher.launchTask(
      execution.job_type,
      execution.job_payload,
      envOverrides
    );

    if (!taskResult || !taskResult.taskArn) {
      throw new Error('Failed to launch Fargate task');
    }

    // Create new execution record
    const newExecution = {
      id: envOverrides.EXECUTION_ID,
      job_id: execution.job_id,
      job_type: execution.job_type,
      user_id: userId,
      account_id: execution.account_id,
      task_arn: taskResult.taskArn,
      task_id: taskResult.taskId || `manual-retry-${Date.now()}`,
      status: 'pending',
      attempt_number: execution.attempt_number + 1,
      retry_count: execution.retry_count + 1,
      job_payload: execution.job_payload,
      scraping_campaign_id: execution.scraping_campaign_id || null,
      dm_campaign_id: execution.dm_campaign_id || null,
      scheduled_at: new Date().toISOString()
    };

    const { error: insertError } = await supabase
      .from('fargate_job_executions')
      .insert(newExecution);

    if (insertError) {
      console.error('[JobExecutions API] Failed to create execution record:', insertError);
      // Don't fail the request - task is already launched
    }

    return res.json({
      success: true,
      taskId: taskResult.taskId,
      executionId: newExecution.id,
      message: 'Job retry initiated successfully'
    });
  } catch (error) {
    console.error('[JobExecutions API] Error in POST /executions/:id/retry:', error);
    return res.status(500).json({ error: 'Failed to retry job' });
  }
});

/**
 * GET /api/jobs/executions/:id
 * Get details for a single execution
 */
router.get('/executions/:id', async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { id } = req.params;

    const { data, error } = await supabase
      .from('fargate_job_executions')
      .select(`
        *,
        scraping_campaigns (
          id,
          name,
          target_count,
          leads_collected,
          status
        ),
        campaigns:dm_campaign_id (
          id,
          name
        ),
        social_accounts (
          id,
          username,
          platform_id,
          platforms (
            name
          )
        )
      `)
      .eq('id', id)
      .eq('user_id', userId)
      .single();

    if (error || !data) {
      return res.status(404).json({ error: 'Execution not found' });
    }

    return res.json(data);
  } catch (error) {
    console.error('[JobExecutions API] Error in GET /executions/:id:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/jobs/executions/recent
 * Get recent executions (last 24 hours)
 */
router.get('/executions/recent', async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { limit = 20 } = req.query;
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const { data, error } = await supabase
      .from('fargate_job_executions')
      .select(`
        *,
        scraping_campaigns (name),
        social_accounts (username, platform_id)
      `)
      .eq('user_id', userId)
      .gte('created_at', oneDayAgo)
      .order('created_at', { ascending: false })
      .limit(parseInt(limit) || 20);

    if (error) {
      throw error;
    }

    return res.json(data || []);
  } catch (error) {
    console.error('[JobExecutions API] Error in GET /executions/recent:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
