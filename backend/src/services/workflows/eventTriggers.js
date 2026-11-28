// src/services/workflows/eventTriggers.js - Event-driven workflow triggers
// Replaces hourly cron with real-time event-driven execution

import { supabase } from '../../config/supabase.js';

/**
 * WorkflowEventTriggers handles event-driven workflow actions
 * Triggers refills, keyword generation, and other actions based on real-time events
 */
class WorkflowEventTriggers {
    constructor() {
        // Will be injected to avoid circular dependencies
        this.orchestrator = null;
        this.scraperIntegration = null;
        this.leadPoolService = null;
    }

    /**
     * Initialize event triggers with dependencies
     * @param {Object} deps - Dependencies (orchestrator, scraperIntegration, leadPoolService)
     */
    initialize(deps) {
        this.orchestrator = deps.orchestrator;
        this.scraperIntegration = deps.scraperIntegration;
        this.leadPoolService = deps.leadPoolService;

        console.log('[EventTriggers] Initialized with dependencies');
    }

    /**
     * Trigger when pool size drops below threshold
     * Called by leadPoolService after consuming leads
     * @param {string} workflowId - Workflow UUID
     * @param {Object} poolHealth - Current pool health
     * @returns {Promise<void>}
     */
    async onPoolLow(workflowId, poolHealth) {
        try {
            console.log(`[EventTriggers] Pool low event for workflow ${workflowId}`);
            console.log(`[EventTriggers] Current size: ${poolHealth.current_size}, Refill threshold: ${poolHealth.refill_threshold}`);

            // Check if scraper already running
            const scraperStatus = this.scraperIntegration?.getScraperStatus(workflowId);
            if (scraperStatus?.isRunning) {
                console.log('[EventTriggers] Scraper already running, skipping refill');
                return;
            }

            // Get workflow details
            const { data: workflow, error } = await supabase
                .from('workflows')
                .select('*')
                .eq('id', workflowId)
                .single();

            if (error || !workflow) {
                console.error('[EventTriggers] Workflow not found:', error);
                return;
            }

            if (workflow.status !== 'running') {
                console.log(`[EventTriggers] Workflow status is ${workflow.status}, skipping refill`);
                return;
            }

            // Trigger pool refill
            console.log('[EventTriggers] Triggering pool refill...');
            await this.orchestrator?.refillPoolIfNeeded(workflowId, workflow);

        } catch (error) {
            console.error('[EventTriggers] Error handling pool low event:', error);
        }
    }

    /**
     * Trigger when keyword is exhausted (low yield)
     * Called by scraperIntegration when keyword performance drops
     * @param {string} workflowId - Workflow UUID
     * @param {string} keywordId - Exhausted keyword UUID
     * @returns {Promise<void>}
     */
    async onKeywordExhausted(workflowId, keywordId) {
        try {
            console.log(`[EventTriggers] Keyword exhausted event for workflow ${workflowId}, keyword ${keywordId}`);

            // Get workflow details
            const { data: workflow, error } = await supabase
                .from('workflows')
                .select('*')
                .eq('id', workflowId)
                .single();

            if (error || !workflow) {
                console.error('[EventTriggers] Workflow not found:', error);
                return;
            }

            // Check if AI keyword generation is enabled
            if (!workflow.ai_enabled) {
                console.log('[EventTriggers] AI keyword generation not enabled for this workflow');
                return;
            }

            // Trigger new keyword generation
            console.log('[EventTriggers] Triggering AI keyword generation...');
            await this.orchestrator?.generateNewKeywords(workflow);

        } catch (error) {
            console.error('[EventTriggers] Error handling keyword exhausted event:', error);
        }
    }

    /**
     * Trigger when scraping campaign completes
     * Called by containerWorker after scraping job finishes
     * @param {string} workflowId - Workflow UUID
     * @param {string} campaignId - Completed scraping campaign UUID
     * @param {number} leadsCollected - Number of leads collected
     * @returns {Promise<void>}
     */
    async onScrapingComplete(workflowId, campaignId, leadsCollected) {
        try {
            console.log(`[EventTriggers] Scraping complete event for workflow ${workflowId}`);
            console.log(`[EventTriggers] Campaign ${campaignId} collected ${leadsCollected} leads`);

            // Update workflow last activity
            await supabase
                .from('workflows')
                .update({ last_activity_at: new Date().toISOString() })
                .eq('id', workflowId);

            // Get updated pool health
            const poolHealth = await this.leadPoolService?.getPoolHealth(workflowId);

            if (!poolHealth) {
                console.error('[EventTriggers] Failed to get pool health');
                return;
            }

            console.log(`[EventTriggers] Pool health after scraping: ${poolHealth.health_status}`);
            console.log(`[EventTriggers] Pool size: ${poolHealth.current_size}, Needs refill: ${poolHealth.needs_refill}`);

            // If pool still needs refill, trigger another scrape
            if (poolHealth.needs_refill) {
                console.log('[EventTriggers] Pool still needs refill, triggering another scrape...');
                await this.onPoolLow(workflowId, poolHealth);
            }

        } catch (error) {
            console.error('[EventTriggers] Error handling scraping complete event:', error);
        }
    }

    /**
     * Trigger when DM campaign completes
     * Called by containerWorker after DM job finishes
     * @param {string} workflowId - Workflow UUID
     * @param {string} campaignId - Completed DM campaign UUID
     * @param {number} dmsSent - Number of DMs sent
     * @returns {Promise<void>}
     */
    async onDMCampaignComplete(workflowId, campaignId, dmsSent) {
        try {
            console.log(`[EventTriggers] DM campaign complete event for workflow ${workflowId}`);
            console.log(`[EventTriggers] Campaign ${campaignId} sent ${dmsSent} DMs`);

            // Update workflow last activity
            await supabase
                .from('workflows')
                .update({ last_activity_at: new Date().toISOString() })
                .eq('id', workflowId);

            // Get updated pool health
            const poolHealth = await this.leadPoolService?.getPoolHealth(workflowId);

            if (!poolHealth) {
                console.error('[EventTriggers] Failed to get pool health');
                return;
            }

            console.log(`[EventTriggers] Pool size after DM campaign: ${poolHealth.current_size}`);

            // Check if pool needs refill after consumption
            if (poolHealth.needs_refill) {
                console.log('[EventTriggers] Pool needs refill after DM campaign, triggering refill...');
                await this.onPoolLow(workflowId, poolHealth);
            }

        } catch (error) {
            console.error('[EventTriggers] Error handling DM campaign complete event:', error);
        }
    }

    /**
     * Trigger when workflow starts
     * Ensures initial pool has enough leads
     * @param {string} workflowId - Workflow UUID
     * @returns {Promise<void>}
     */
    async onWorkflowStart(workflowId) {
        try {
            console.log(`[EventTriggers] Workflow start event for ${workflowId}`);

            // Get pool health
            const poolHealth = await this.leadPoolService?.getPoolHealth(workflowId);

            if (!poolHealth) {
                console.error('[EventTriggers] Failed to get pool health');
                return;
            }

            // If pool is empty or low, trigger initial refill
            if (poolHealth.current_size === 0 || poolHealth.needs_refill) {
                console.log('[EventTriggers] Pool empty or low on workflow start, triggering initial refill...');
                await this.onPoolLow(workflowId, poolHealth);
            } else {
                console.log(`[EventTriggers] Pool has ${poolHealth.current_size} leads, no initial refill needed`);
            }

        } catch (error) {
            console.error('[EventTriggers] Error handling workflow start event:', error);
        }
    }

    /**
     * Trigger when account hits rate limit
     * Pauses sending and schedules resume
     * @param {string} accountId - Social account UUID
     * @param {string} limitType - 'hourly' or 'daily'
     * @returns {Promise<void>}
     */
    async onRateLimitReached(accountId, limitType) {
        try {
            console.log(`[EventTriggers] Rate limit reached for account ${accountId} (${limitType})`);

            // Get all running workflows using this account
            const { data: workflows, error } = await supabase
                .from('workflows')
                .select('id, name')
                .eq('account_id', accountId)
                .eq('status', 'running');

            if (error) {
                console.error('[EventTriggers] Error fetching workflows:', error);
                return;
            }

            if (!workflows || workflows.length === 0) {
                console.log('[EventTriggers] No running workflows for this account');
                return;
            }

            console.log(`[EventTriggers] Found ${workflows.length} workflows affected by rate limit`);

            // Calculate resume time
            const resumeTime = limitType === 'hourly'
                ? new Date(Date.now() + 3600000) // 1 hour
                : (() => {
                    const midnight = new Date();
                    midnight.setHours(24, 0, 0, 0);
                    return midnight;
                })();

            console.log(`[EventTriggers] Workflows will resume at ${resumeTime.toISOString()}`);

            // Note: Don't actually pause workflows here
            // This is just a notification/logging event
            // The rateLimiter will prevent DMs from being sent

        } catch (error) {
            console.error('[EventTriggers] Error handling rate limit event:', error);
        }
    }

    /**
     * Trigger when pool is refilled successfully
     * Starts DM engine if not running
     * @param {string} workflowId - Workflow UUID
     * @param {number} leadsAdded - Number of leads added
     * @returns {Promise<void>}
     */
    async onPoolRefilled(workflowId, leadsAdded) {
        try {
            console.log(`[EventTriggers] Pool refilled event for workflow ${workflowId}`);
            console.log(`[EventTriggers] Added ${leadsAdded} leads to pool`);

            // Get workflow details
            const { data: workflow, error } = await supabase
                .from('workflows')
                .select('*')
                .eq('id', workflowId)
                .single();

            if (error || !workflow) {
                console.error('[EventTriggers] Workflow not found:', error);
                return;
            }

            // Check if DM engine should start
            const poolHealth = await this.leadPoolService?.getPoolHealth(workflowId);

            if (poolHealth && poolHealth.current_size > 0) {
                console.log('[EventTriggers] Pool has leads, DM engine can start sending');
                // DM engine will be triggered by orchestrator's continuous loop
            }

        } catch (error) {
            console.error('[EventTriggers] Error handling pool refilled event:', error);
        }
    }

    /**
     * Trigger when critical error occurs
     * Logs error and can notify user
     * @param {string} workflowId - Workflow UUID
     * @param {string} errorType - Type of error
     * @param {Error} error - Error object
     * @returns {Promise<void>}
     */
    async onCriticalError(workflowId, errorType, error) {
        try {
            console.error(`[EventTriggers] Critical error for workflow ${workflowId}:`, errorType, error);

            // Log to database
            await supabase
                .from('workflow_logs')
                .insert({
                    workflow_id: workflowId,
                    log_type: 'error',
                    log_level: 'critical',
                    message: `${errorType}: ${error.message}`,
                    metadata: {
                        error_type: errorType,
                        error_stack: error.stack,
                        timestamp: new Date().toISOString()
                    }
                });

            // TODO: Send email notification to user (Phase 3)

        } catch (loggingError) {
            console.error('[EventTriggers] Error logging critical error:', loggingError);
        }
    }
}

// Export singleton instance
const eventTriggers = new WorkflowEventTriggers();
export default eventTriggers;
