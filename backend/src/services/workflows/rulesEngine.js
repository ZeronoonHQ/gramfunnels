// Workflow Rules Engine - Self-Healing System
// Monitors workflows every 1 minute and automatically executes corrective actions

import { supabase } from '../../config/supabase.js';
import leadPoolService from './leadPoolService.js';
import logger from '../../utils/logger.js';
import poolManagementRules from './rules/poolManagementRules.js';
import keywordRules from './rules/keywordRules.js';
import healthRules from './rules/healthRules.js';
import rateLimitRules from './rules/rateLimitRules.js';

class RulesEngine {
    constructor() {
        this.intervalId = null;
        this.isRunning = false;
        this.allRules = [
            ...poolManagementRules,
            ...keywordRules,
            ...healthRules,
            ...rateLimitRules
        ];
    }

    /**
     * Start the rules engine (runs every 1 minute)
     */
    async start() {
        if (this.isRunning) {
            console.log('[RulesEngine] Already running');
            return;
        }

        console.log('[RulesEngine] Starting rules engine (1-minute interval)');
        this.isRunning = true;

        // Run immediately on start
        await this.checkAllWorkflows();

        // Then run every 1 minute
        this.intervalId = setInterval(async () => {
            await this.checkAllWorkflows();
        }, 60 * 1000);  // 1 minute
    }

    /**
     * Stop the rules engine
     */
    stop() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
        this.isRunning = false;
        console.log('[RulesEngine] Stopped');
    }

    /**
     * Check all active continuous workflows
     */
    async checkAllWorkflows() {
        const startTime = Date.now();

        try {
            // Get all running continuous workflows
            const { data: workflows, error } = await supabase
                .from('workflows')
                .select('id, name, user_id, account_id, status')
                .eq('status', 'running')
                .eq('continuous_mode', true);

            if (error) throw error;

            if (!workflows || workflows.length === 0) {
                console.log('[RulesEngine] No active continuous workflows');
                return;
            }

            console.log(`[RulesEngine] Checking ${workflows.length} active workflows`);

            // Check workflows in parallel (batch of 10 at a time)
            const batchSize = 10;
            for (let i = 0; i < workflows.length; i += batchSize) {
                const batch = workflows.slice(i, i + batchSize);
                await Promise.all(
                    batch.map(workflow => this.evaluateWorkflowRules(workflow.id))
                );
            }

            const duration = Date.now() - startTime;
            console.log(`[RulesEngine] Checked ${workflows.length} workflows in ${duration}ms`);

        } catch (error) {
            console.error('[RulesEngine] Error checking workflows:', error);
        }
    }

    /**
     * Evaluate all rules for a single workflow
     */
    async evaluateWorkflowRules(workflowId) {
        try {
            // Get workflow context (all data needed for rule evaluation)
            const context = await this.getWorkflowContext(workflowId);

            if (!context.workflow) {
                console.error(`[RulesEngine] Workflow ${workflowId} not found`);
                return;
            }

            // Evaluate each rule
            for (const rule of this.allRules) {
                try {
                    const ruleStart = Date.now();

                    // Check if rule condition is met
                    const conditionResult = await rule.condition(context);

                    if (conditionResult && conditionResult.triggered) {
                        console.log(`[RulesEngine] Rule triggered: ${rule.name} for workflow ${workflowId}`);

                        // Execute action
                        const actionResult = await rule.action(context);

                        // Log violation
                        await this.logViolation(workflowId, rule, conditionResult, actionResult);

                        // Log execution
                        await this.logExecution(
                            workflowId,
                            rule.name,
                            true,
                            actionResult,
                            Date.now() - ruleStart
                        );
                    } else {
                        // Log execution (condition not met) - only 10% of the time to reduce DB load
                        if (Math.random() < 0.1) {
                            await this.logExecution(
                                workflowId,
                                rule.name,
                                false,
                                null,
                                Date.now() - ruleStart
                            );
                        }
                    }

                } catch (ruleError) {
                    console.error(`[RulesEngine] Error executing rule ${rule.name}:`, ruleError);
                    await this.logExecution(
                        workflowId,
                        rule.name,
                        false,
                        null,
                        0,
                        ruleError.message
                    );
                }
            }

        } catch (error) {
            console.error(`[RulesEngine] Error evaluating rules for workflow ${workflowId}:`, error);
        }
    }

    /**
     * Get all context data needed for rule evaluation
     */
    async getWorkflowContext(workflowId) {
        try {
            // Import scraperIntegration and dmEngine dynamically to avoid circular dependencies
            const scraperIntegration = (await import('./scraperIntegration.js')).default;
            const dmEngine = (await import('./dmEngine.js')).default;

            // Fetch workflow, pool health, analytics, keywords in parallel
            const [
                { data: workflow },
                poolHealth,
                { data: analytics },
                { data: keywords },
                { data: stateHistory }
            ] = await Promise.all([
                supabase.from('workflows').select('*').eq('id', workflowId).single(),
                leadPoolService.getPoolHealth(workflowId),
                supabase.from('workflow_analytics')
                    .select('*')
                    .eq('workflow_id', workflowId)
                    .eq('window_type', 'realtime')
                    .order('created_at', { ascending: false })
                    .limit(12),  // Last hour (12 × 5-min windows)
                supabase.from('workflow_keywords')
                    .select('*')
                    .eq('workflow_id', workflowId)
                    .eq('status', 'active'),
                supabase.from('workflow_state_history')
                    .select('*')
                    .eq('workflow_id', workflowId)
                    .order('created_at', { ascending: false})
                    .limit(100)
            ]);

            return {
                workflow,
                poolHealth,
                analytics: analytics || [],
                keywords: keywords || [],
                stateHistory: stateHistory || [],
                scraperStatus: scraperIntegration.getScraperStatus ? scraperIntegration.getScraperStatus(workflowId) : null,
                dmEngineStatus: dmEngine.getEngineStatus ? dmEngine.getEngineStatus(workflowId) : null
            };

        } catch (error) {
            console.error(`[RulesEngine] Error getting workflow context for ${workflowId}:`, error);
            return {};
        }
    }

    /**
     * Log rule violation
     */
    async logViolation(workflowId, rule, conditionData, actionResult) {
        try {
            await supabase.from('workflow_rule_violations').insert({
                workflow_id: workflowId,
                rule_name: rule.name,
                rule_category: rule.category,
                severity: rule.severity,
                condition_met: conditionData,
                action_taken: actionResult?.action || 'none',
                details: actionResult?.details || {}
            });
        } catch (error) {
            console.error(`[RulesEngine] Error logging violation:`, error);
        }
    }

    /**
     * Log rule execution
     */
    async logExecution(workflowId, ruleName, conditionMet, actionResult, executionTime, errorMessage = null) {
        try {
            // Only log to database if condition met or random 10% sample
            if (conditionMet || Math.random() < 0.1) {
                await supabase.from('workflow_rule_executions').insert({
                    workflow_id: workflowId,
                    rule_name: ruleName,
                    condition_met: conditionMet,
                    action_executed: actionResult?.action || null,
                    execution_time_ms: executionTime,
                    error_message: errorMessage
                });
            }
        } catch (error) {
            console.error(`[RulesEngine] Error logging execution:`, error);
        }
    }

    /**
     * Update workflow state history (for consecutive check rules)
     */
    async updateState(workflowId, stateKey, stateValue) {
        try {
            await supabase.from('workflow_state_history').insert({
                workflow_id: workflowId,
                state_key: stateKey,
                state_value: stateValue
            });
        } catch (error) {
            console.error(`[RulesEngine] Error updating state:`, error);
        }
    }

    /**
     * Get state history count (e.g., how many consecutive times pool was low)
     */
    async getStateCount(workflowId, stateKey, withinMinutes = 15) {
        try {
            const cutoff = new Date(Date.now() - withinMinutes * 60 * 1000);

            const { count, error } = await supabase
                .from('workflow_state_history')
                .select('*', { count: 'exact', head: true })
                .eq('workflow_id', workflowId)
                .eq('state_key', stateKey)
                .gte('created_at', cutoff.toISOString());

            if (error) throw error;

            return count || 0;
        } catch (error) {
            console.error(`[RulesEngine] Error getting state count:`, error);
            return 0;
        }
    }
}

export default new RulesEngine();
