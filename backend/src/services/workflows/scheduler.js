// src/services/workflows/scheduler.js - Cron-based workflow scheduler

import cron from 'node-cron';
import { supabase } from '../../config/supabase.js';
import orchestrator from './orchestrator.js';

class WorkflowScheduler {
    constructor() {
        this.isRunning = false;
        this.cronJob = null;
    }

    /**
     * Start the workflow scheduler
     * Runs every hour to check for workflows that need execution
     */
    start() {
        if (this.isRunning) {
            console.log('[Workflow Scheduler] Already running');
            return;
        }

        // Run every hour at minute 0
        this.cronJob = cron.schedule('0 * * * *', async () => {
            await this.processWorkflows();
        });

        this.isRunning = true;
        console.log('[Workflow Scheduler] ✓ Started - runs every hour');

        // Run immediately on startup
        console.log('[Workflow Scheduler] Running initial check...');
        this.processWorkflows();
    }

    /**
     * Stop the scheduler
     */
    stop() {
        if (this.cronJob) {
            this.cronJob.stop();
            this.isRunning = false;
            console.log('[Workflow Scheduler] Stopped');
        }
    }

    /**
     * Process all workflows that are due for execution
     */
    async processWorkflows() {
        const startTime = Date.now();
        console.log('[Workflow Scheduler] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('[Workflow Scheduler] Checking for workflows to execute...');

        try {
            // Get all running workflows that are due for execution
            const now = new Date().toISOString();
            const { data: workflows, error } = await supabase
                .from('workflows')
                .select('id, name, user_id, next_execution_at')
                .eq('status', 'running')
                .or(`next_execution_at.is.null,next_execution_at.lte.${now}`);

            if (error) {
                console.error('[Workflow Scheduler] Error fetching workflows:', error);
                return;
            }

            if (!workflows || workflows.length === 0) {
                console.log('[Workflow Scheduler] No workflows due for execution');
                console.log('[Workflow Scheduler] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
                return;
            }

            console.log(`[Workflow Scheduler] Found ${workflows.length} workflow(s) to process`);
            console.log('[Workflow Scheduler] ───────────────────────────────────────');

            const results = {
                executed: 0,
                skipped: 0,
                failed: 0
            };

            // Process each workflow
            for (const workflow of workflows) {
                try {
                    console.log(`[Workflow Scheduler] Processing: "${workflow.name}" (${workflow.id})`);

                    const result = await orchestrator.executeWorkflow(workflow.id);

                    if (result.executed) {
                        results.executed++;
                        console.log(`[Workflow Scheduler] ✓ "${workflow.name}" executed successfully`);
                        console.log(`[Workflow Scheduler]   → Campaign: ${result.campaignId}`);
                        console.log(`[Workflow Scheduler]   → Keyword: "${result.keyword}"`);
                        console.log(`[Workflow Scheduler]   → Target: ${result.intensity.targetCount} leads`);
                    } else {
                        results.skipped++;
                        console.log(`[Workflow Scheduler] ⊘ "${workflow.name}" skipped: ${result.reason}`);
                    }

                } catch (error) {
                    results.failed++;
                    console.error(`[Workflow Scheduler] ✗ "${workflow.name}" failed:`, error.message);

                    // Update workflow with error (but don't stop it)
                    await supabase
                        .from('workflows')
                        .update({
                            updated_at: new Date().toISOString()
                        })
                        .eq('id', workflow.id);
                }

                console.log('[Workflow Scheduler] ───────────────────────────────────────');
            }

            // Summary
            const duration = Date.now() - startTime;
            console.log('[Workflow Scheduler] Summary:');
            console.log(`[Workflow Scheduler]   Executed: ${results.executed}`);
            console.log(`[Workflow Scheduler]   Skipped:  ${results.skipped}`);
            console.log(`[Workflow Scheduler]   Failed:   ${results.failed}`);
            console.log(`[Workflow Scheduler]   Duration: ${duration}ms`);
            console.log('[Workflow Scheduler] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

        } catch (error) {
            console.error('[Workflow Scheduler] Fatal error:', error);
            console.log('[Workflow Scheduler] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        }
    }

    /**
     * Manually trigger workflow execution (for testing/admin)
     * @param {string} workflowId - Workflow UUID
     * @returns {Promise<Object>} Execution result
     */
    async executeWorkflowNow(workflowId) {
        console.log(`[Workflow Scheduler] Manual execution requested for workflow ${workflowId}`);

        try {
            const result = await orchestrator.executeWorkflow(workflowId);
            console.log(`[Workflow Scheduler] Manual execution completed:`, result);
            return result;
        } catch (error) {
            console.error(`[Workflow Scheduler] Manual execution failed:`, error);
            throw error;
        }
    }

    /**
     * Get scheduler status
     * @returns {Object} Status information
     */
    getStatus() {
        return {
            running: this.isRunning,
            nextRun: this.cronJob?.nextDate?.()?.toISOString() || null
        };
    }

    /**
     * Get statistics about workflow executions
     * @returns {Promise<Object>} Statistics
     */
    async getStatistics() {
        try {
            // Get all workflows
            const { data: workflows } = await supabase
                .from('workflows')
                .select('id, status');

            // Get executions from last 24 hours
            const yesterday = new Date();
            yesterday.setHours(yesterday.getHours() - 24);

            const { data: recentExecutions } = await supabase
                .from('workflow_executions')
                .select('status')
                .gte('started_at', yesterday.toISOString());

            // Count by status
            const workflowsByStatus = workflows?.reduce((acc, w) => {
                acc[w.status] = (acc[w.status] || 0) + 1;
                return acc;
            }, {}) || {};

            const executionsByStatus = recentExecutions?.reduce((acc, e) => {
                acc[e.status] = (acc[e.status] || 0) + 1;
                return acc;
            }, {}) || {};

            return {
                workflows: {
                    total: workflows?.length || 0,
                    byStatus: workflowsByStatus
                },
                executions24h: {
                    total: recentExecutions?.length || 0,
                    byStatus: executionsByStatus
                },
                scheduler: this.getStatus()
            };

        } catch (error) {
            console.error('[Workflow Scheduler] Error getting statistics:', error);
            return null;
        }
    }
}

// Export singleton instance
export default new WorkflowScheduler();
