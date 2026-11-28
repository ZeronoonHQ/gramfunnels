// API Routes for Workflow Rules Engine
import express from 'express';
import { supabase } from '../../config/supabase.js';

const router = express.Router();

/**
 * GET /api/workflow-rules/violations/:workflowId
 * Get rule violations for a workflow
 *
 * Query params:
 * - hours: number of hours to look back (default: 24)
 * - severity: filter by severity (info, warning, critical)
 */
router.get('/violations/:workflowId', async (req, res) => {
    try {
        const { workflowId } = req.params;
        const { hours = 24, severity } = req.query;

        let query = supabase
            .from('workflow_rule_violations')
            .select('*')
            .eq('workflow_id', workflowId)
            .gte('created_at', new Date(Date.now() - hours * 60 * 60 * 1000).toISOString())
            .order('created_at', { ascending: false });

        if (severity) {
            query = query.eq('severity', severity);
        }

        const { data, error } = await query;

        if (error) throw error;

        res.json({
            violations: data || [],
            total: data?.length || 0
        });

    } catch (error) {
        console.error('[API] Error fetching rule violations:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/workflow-rules/executions/:workflowId
 * Get rule execution history
 *
 * Query params:
 * - hours: number of hours to look back (default: 1)
 */
router.get('/executions/:workflowId', async (req, res) => {
    try {
        const { workflowId } = req.params;
        const { hours = 1 } = req.query;

        const { data, error } = await supabase
            .from('workflow_rule_executions')
            .select('*')
            .eq('workflow_id', workflowId)
            .gte('created_at', new Date(Date.now() - hours * 60 * 60 * 1000).toISOString())
            .order('created_at', { ascending: false })
            .limit(100);

        if (error) throw error;

        // Calculate statistics
        const stats = {
            total_executions: data?.length || 0,
            conditions_met: data?.filter(e => e.condition_met).length || 0,
            avg_execution_time_ms: data?.length
                ? Math.round(data.reduce((sum, e) => sum + (e.execution_time_ms || 0), 0) / data.length)
                : 0
        };

        res.json({
            executions: data || [],
            stats
        });

    } catch (error) {
        console.error('[API] Error fetching rule executions:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/workflow-rules/stats
 * Get overall rules engine statistics
 */
router.get('/stats', async (req, res) => {
    try {
        // Get violation counts by severity (last 24 hours)
        const { data: violations, error: violationsError } = await supabase
            .from('workflow_rule_violations')
            .select('severity')
            .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());

        if (violationsError) throw violationsError;

        const violationsBySeverity = {
            critical: violations?.filter(v => v.severity === 'critical').length || 0,
            warning: violations?.filter(v => v.severity === 'warning').length || 0,
            info: violations?.filter(v => v.severity === 'info').length || 0
        };

        // Get execution stats (last hour)
        const { data: executions, error: executionsError } = await supabase
            .from('workflow_rule_executions')
            .select('execution_time_ms, condition_met')
            .gte('created_at', new Date(Date.now() - 60 * 60 * 1000).toISOString());

        if (executionsError) throw executionsError;

        const executionStats = {
            total: executions?.length || 0,
            conditions_met: executions?.filter(e => e.condition_met).length || 0,
            avg_execution_time_ms: executions?.length
                ? Math.round(executions.reduce((sum, e) => sum + (e.execution_time_ms || 0), 0) / executions.length)
                : 0
        };

        res.json({
            violations_24h: violationsBySeverity,
            executions_1h: executionStats
        });

    } catch (error) {
        console.error('[API] Error fetching rules stats:', error);
        res.status(500).json({ error: error.message });
    }
});

export default router;
