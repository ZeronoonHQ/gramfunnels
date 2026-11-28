// src/services/workflows/orchestrator.js - Core workflow execution and management logic

import { supabase } from '../../config/supabase.js';
import keywordGenerator from '../ai/keywordGenerator.js';
import { JobRouter } from '../multiPlatform/jobRouter.js';
import deduplicationService from './deduplicationService.js';
import leadPoolService from './leadPoolService.js';
import scraperIntegration from './scraperIntegration.js';
import dmEngine from './dmEngine.js';
import { SequenceEnroller } from '../sequences/sequenceEnroller.js';
import Redis from 'ioredis';

class WorkflowOrchestrator {
    constructor() {
        this.jobRouter = new JobRouter();
        this.continuousWorkflows = new Map(); // Track continuous workflows
        this.monitoringIntervals = new Map(); // Track monitoring intervals
        this.sequenceEnrollmentIntervals = new Map(); // Track sequence enrollment polling

        // Sequence enroller instance
        this.sequenceEnroller = new SequenceEnroller();

        // Redis client for distributed locking
        this.redisClient = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
            retryStrategy: (times) => {
                const delay = Math.min(times * 50, 2000);
                return delay;
            },
            maxRetriesPerRequest: 3
        });

        this.redisClient.on('error', (err) => {
            console.error('[WorkflowOrchestrator] Redis connection error:', err);
        });

        this.redisClient.on('connect', () => {
            console.log('[WorkflowOrchestrator] Redis connected successfully');
        });
    }

    /**
     * Start continuous workflow (Producer-Consumer Model)
     * This is the NEW main entry point for continuous workflows
     *
     * DUAL MODE SUPPORT:
     * - SEQUENCE MODE: If workflow.sequence_enabled = true, uses Sequence Engine (multi-step automation)
     * - DM MODE: If workflow.sequence_enabled = false, uses traditional DM Engine (single message campaigns)
     *
     * Both modes share the same scraper (Producer) but use different consumers:
     * - Sequence Mode: SequenceEnroller polls pool and creates sequence enrollments
     * - DM Mode: DMEngine polls pool and sends direct messages
     *
     * @param {string} workflowId - Workflow UUID
     * @returns {Promise<Object>} Workflow start result
     */
    async startContinuousWorkflow(workflowId) {
        try {
            console.log(`[WorkflowOrchestrator] Starting continuous workflow ${workflowId}`);

            // Get workflow details
            const { data: workflow, error } = await supabase
                .from('workflows')
                .select('*')
                .eq('id', workflowId)
                .single();

            if (error || !workflow) {
                throw new Error(`Workflow not found: ${workflowId}`);
            }

            // Mark as continuous mode
            await supabase
                .from('workflows')
                .update({
                    continuous_mode: true,
                    status: 'running',
                    start_date: workflow.start_date || new Date().toISOString()
                })
                .eq('id', workflowId);

            // CHECK FOR UNTESTED KEYWORDS - Run parallel tests if needed
            const untestedAnalysis = await scraperIntegration.analyzeUntestedKeywords(workflowId);

            if (untestedAnalysis.should_run_parallel_tests) {
                console.log(`[WorkflowOrchestrator] ${untestedAnalysis.untested_count} untested keywords detected`);
                console.log(`[WorkflowOrchestrator] Running parallel tests before starting continuous mode...`);

                const testSize = workflow.parallel_test_size || 15;
                const testResults = await scraperIntegration.runParallelKeywordTests(
                    workflow,
                    untestedAnalysis.untested_keywords,
                    testSize
                );

                console.log(`[WorkflowOrchestrator] Parallel testing initiated: ${testResults.campaigns_created.length} test campaigns`);
                console.log(`[WorkflowOrchestrator] Workflow will gather performance data before starting full continuous mode`);

                return {
                    success: true,
                    workflow_id: workflowId,
                    mode: 'parallel_testing',
                    test_campaigns: testResults.campaigns_created.length,
                    message: `Running parallel tests for ${untestedAnalysis.untested_count} keywords. Continuous mode will start after gathering performance data.`
                };
            }

            // Select initial keyword (all keywords have performance data at this point)
            const keyword = await this.selectNextKeyword(workflow);
            if (!keyword) {
                throw new Error('No active keywords available');
            }

            console.log(`[WorkflowOrchestrator] Selected initial keyword: "${keyword.keyword}"`);

            // Start scraper worker (Producer)
            const scraperResult = await scraperIntegration.startScraperWorker(workflow, keyword);

            // SEQUENCE MODE vs DM MODE
            let consumerResult;

            if (workflow.sequence_enabled) {
                // SEQUENCE MODE: Start sequence enrollment polling
                console.log(`[WorkflowOrchestrator] Workflow uses Sequence Engine mode`);
                consumerResult = await this.startSequenceEnrollment(workflow);
            } else {
                // TRADITIONAL DM MODE: Start DM engine
                const minLeadsToStart = workflow.dm_config?.start_after_leads || 50;
                console.log(`[WorkflowOrchestrator] Waiting for ${minLeadsToStart} leads in pool before starting DM engine...`);
                consumerResult = await dmEngine.startDMEngine(workflow);
            }

            // Start continuous monitoring interval if AI enabled
            if (workflow.ai_enabled) {
                const monitoringIntervalMinutes = workflow.monitoring_interval_minutes || 5;
                console.log(`[WorkflowOrchestrator] Starting pool monitoring (every ${monitoringIntervalMinutes} minutes)`);

                const intervalId = setInterval(async () => {
                    try {
                        await this.monitorAndTriggerAI(workflowId);
                    } catch (error) {
                        console.error(`[WorkflowOrchestrator] Monitoring error for workflow ${workflowId}:`, error);
                    }
                }, monitoringIntervalMinutes * 60 * 1000);

                this.monitoringIntervals.set(workflowId, intervalId);
            }

            // Track this workflow
            this.continuousWorkflows.set(workflowId, {
                workflow_id: workflowId,
                scraper: scraperResult,
                consumer: consumerResult,
                mode: workflow.sequence_enabled ? 'sequence' : 'dm',
                started_at: new Date(),
                monitoring_active: workflow.ai_enabled
            });

            console.log(`[WorkflowOrchestrator] Continuous workflow ${workflowId} started successfully`);

            // Build response based on mode
            const response = {
                success: true,
                workflow_id: workflowId,
                scraper_started: true,
                monitoring_active: workflow.ai_enabled
            };

            if (workflow.sequence_enabled) {
                // Sequence mode response
                response.mode = 'sequence';
                response.sequence_enrollment_started = consumerResult.status === 'running';
                response.sequence_enrollment_status = consumerResult.status;
                response.message = consumerResult.status === 'running'
                    ? 'Workflow running in sequence mode'
                    : `Workflow running. Sequence enrollment will start when pool reaches threshold.`;
            } else {
                // DM mode response (original behavior)
                const minLeadsToStart = workflow.dm_config?.start_after_leads || 50;
                response.mode = 'dm';
                response.dm_engine_started = consumerResult.status === 'running';
                response.dm_engine_status = consumerResult.status;
                response.message = consumerResult.status === 'waiting_for_leads'
                    ? `Workflow running. DM engine will start when pool reaches ${minLeadsToStart} leads.`
                    : 'Workflow running in continuous mode';
            }

            return response;

        } catch (error) {
            console.error(`[WorkflowOrchestrator] Error starting continuous workflow ${workflowId}:`, error);
            throw error;
        }
    }

    /**
     * Stop continuous workflow
     * @param {string} workflowId - Workflow UUID
     */
    async stopContinuousWorkflow(workflowId) {
        try {
            console.log(`[WorkflowOrchestrator] Stopping continuous workflow ${workflowId}`);

            // Get workflow mode
            const workflowState = this.continuousWorkflows.get(workflowId);

            // Stop monitoring interval
            if (this.monitoringIntervals.has(workflowId)) {
                clearInterval(this.monitoringIntervals.get(workflowId));
                this.monitoringIntervals.delete(workflowId);
                console.log(`[WorkflowOrchestrator] Stopped monitoring interval for ${workflowId}`);
            }

            // Stop sequence enrollment interval if exists
            if (this.sequenceEnrollmentIntervals.has(workflowId)) {
                clearInterval(this.sequenceEnrollmentIntervals.get(workflowId));
                this.sequenceEnrollmentIntervals.delete(workflowId);
                console.log(`[WorkflowOrchestrator] Stopped sequence enrollment interval for ${workflowId}`);
            }

            // Stop scraper
            await scraperIntegration.stopScraperWorker(workflowId);

            // Stop consumer (DM engine or sequence enrollment)
            if (workflowState?.mode === 'sequence') {
                console.log(`[WorkflowOrchestrator] Stopping sequence enrollment for ${workflowId}`);
                // Sequence enrollment stops when interval is cleared (no additional cleanup needed)
            } else {
                // Stop DM engine
                await dmEngine.stopDMEngine(workflowId);
            }

            // Update workflow status
            await supabase
                .from('workflows')
                .update({
                    continuous_mode: false,
                    status: 'paused'
                })
                .eq('id', workflowId);

            // Remove from tracking
            this.continuousWorkflows.delete(workflowId);

            console.log(`[WorkflowOrchestrator] Stopped continuous workflow ${workflowId}`);

        } catch (error) {
            console.error(`[WorkflowOrchestrator] Error stopping continuous workflow:`, error);
            throw error;
        }
    }

    /**
     * Start sequence enrollment polling
     * Periodically checks pool and enrolls pending leads into sequences
     * @param {Object} workflow - Workflow object
     * @returns {Promise<Object>} - Start result
     */
    async startSequenceEnrollment(workflow) {
        try {
            console.log(`[WorkflowOrchestrator] Starting sequence enrollment for workflow ${workflow.id}`);

            // Verify sequence configuration
            if (!workflow.sequence_enabled) {
                return {
                    status: 'disabled',
                    message: 'Sequence mode not enabled for this workflow'
                };
            }

            if (!workflow.sequence_template_id) {
                return {
                    status: 'error',
                    message: 'No sequence template assigned to workflow'
                };
            }

            // Check pool health
            const poolHealth = await leadPoolService.getPoolHealth(workflow.id);
            const minLeadsToStart = 10; // Start enrolling when we have at least 10 leads

            if (poolHealth.current_size < minLeadsToStart) {
                console.log(`[WorkflowOrchestrator] Pool has ${poolHealth.current_size} leads, waiting for ${minLeadsToStart} to start enrollment`);

                // Start polling interval anyway - it will process leads as they arrive
                this.startSequenceEnrollmentPolling(workflow.id);

                return {
                    status: 'waiting_for_leads',
                    current_pool_size: poolHealth.current_size,
                    minimum_required: minLeadsToStart,
                    message: `Waiting for leads. Pool has ${poolHealth.current_size}/${minLeadsToStart} leads.`
                };
            }

            // Start enrollment polling
            this.startSequenceEnrollmentPolling(workflow.id);

            console.log(`[WorkflowOrchestrator] Sequence enrollment started for workflow ${workflow.id}`);

            return {
                status: 'running',
                current_pool_size: poolHealth.current_size,
                message: 'Sequence enrollment active'
            };

        } catch (error) {
            console.error(`[WorkflowOrchestrator] Error starting sequence enrollment:`, error);
            return {
                status: 'error',
                message: error.message
            };
        }
    }

    /**
     * Start sequence enrollment polling interval
     * @param {string} workflowId - Workflow UUID
     */
    startSequenceEnrollmentPolling(workflowId) {
        // Check if already polling
        if (this.sequenceEnrollmentIntervals.has(workflowId)) {
            console.log(`[WorkflowOrchestrator] Sequence enrollment already polling for workflow ${workflowId}`);
            return;
        }

        // Poll every 2 minutes (120 seconds)
        const pollIntervalMs = 2 * 60 * 1000;
        const batchSize = 20; // Enroll up to 20 leads per poll

        console.log(`[WorkflowOrchestrator] Starting sequence enrollment polling (every 2 minutes, batch size: ${batchSize})`);

        const intervalId = setInterval(async () => {
            try {
                const result = await this.sequenceEnroller.enrollLeadsFromPool(workflowId, batchSize);

                if (result.enrolled > 0) {
                    console.log(`[WorkflowOrchestrator] Enrolled ${result.enrolled} leads into sequence (workflow: ${workflowId})`);
                }

            } catch (error) {
                console.error(`[WorkflowOrchestrator] Error during sequence enrollment polling:`, error);
            }
        }, pollIntervalMs);

        this.sequenceEnrollmentIntervals.set(workflowId, intervalId);
        console.log(`[WorkflowOrchestrator] Sequence enrollment polling started for workflow ${workflowId}`);
    }

    /**
     * Monitor and trigger AI keyword generation (Dual Trigger)
     * Checks BOTH yield rate and pool size
     * @param {string} workflowId - Workflow UUID
     * @returns {Promise<boolean>} True if triggered
     */
    async monitorAndTriggerAI(workflowId) {
        try {
            const { data: workflow } = await supabase
                .from('workflows')
                .select('*')
                .eq('id', workflowId)
                .single();

            if (!workflow || !workflow.ai_enabled) {
                return false;
            }

            // Get pool health
            const poolHealth = await leadPoolService.getPoolHealth(workflowId);

            // Get scraper status for yield rate
            const scraperStatus = scraperIntegration.getScraperStatus(workflowId);

            // Trigger conditions for AI keyword generation
            let shouldGenerateKeywords = false;
            let triggerReason = '';

            // Condition A: Pool size below threshold
            if (poolHealth.needs_refill || poolHealth.current_size < workflow.target_leads_min) {
                shouldGenerateKeywords = true;
                triggerReason = `Low pool size (${poolHealth.current_size} < ${workflow.target_leads_min})`;
            }

            // Condition B: Yield rate dropped below 50% of target
            if (scraperStatus?.yield_rate) {
                const targetDailyRate = (workflow.target_leads_min + workflow.target_leads_max) / 2;
                const targetHourlyRate = targetDailyRate / 24;
                const currentYieldRate = scraperStatus.yield_rate.leadsPerHour;

                if (currentYieldRate < targetHourlyRate * 0.5) {
                    shouldGenerateKeywords = true;
                    triggerReason = `Low yield rate (${currentYieldRate}/hr < ${targetHourlyRate * 0.5}/hr)`;
                }
            }

            // Generate new keywords if triggered
            if (shouldGenerateKeywords) {
                console.log(`[WorkflowOrchestrator] AI trigger activated for workflow ${workflowId}: ${triggerReason}`);
                await this.generateNewKeywords(workflow);
            }

            // ALWAYS check if pool needs refill (even if we didn't just generate keywords)
            // This ensures we refill pool with existing keywords if available
            const refillResult = await this.refillPoolIfNeeded(workflowId, workflow);

            if (refillResult.refilled) {
                console.log(`[WorkflowOrchestrator] Pool refill initiated: ${refillResult.message}`);
            } else if (refillResult.reason) {
                console.log(`[WorkflowOrchestrator] Pool refill not needed: ${refillResult.reason}`);
            }

            return shouldGenerateKeywords || refillResult.refilled;

        } catch (error) {
            console.error(`[WorkflowOrchestrator] Error in monitorAndTriggerAI:`, error);
            return false;
        }
    }

    /**
     * Refill pool if below threshold by starting new scraper worker
     * @param {string} workflowId - Workflow UUID
     * @param {Object} workflow - Workflow object (optional, will fetch if not provided)
     * @returns {Promise<Object>} { refilled: boolean, reason: string, message: string }
     */
    async refillPoolIfNeeded(workflowId, workflow = null) {
        // Acquire distributed lock to prevent concurrent refills (race condition fix)
        const lockKey = `workflow:${workflowId}:refill-lock`;
        const lockValue = `${Date.now()}-${Math.random()}`; // Unique lock value
        const lockTTL = 60; // 60 seconds lock TTL

        let lockAcquired = false;

        try {
            // Try to acquire lock (SET with NX and EX options)
            const result = await this.redisClient.set(lockKey, lockValue, 'EX', lockTTL, 'NX');
            lockAcquired = result === 'OK';

            if (!lockAcquired) {
                console.log(`[WorkflowOrchestrator] Refill lock already held for workflow ${workflowId}, skipping`);
                return {
                    refilled: false,
                    reason: 'Refill lock held by another process'
                };
            }

            console.log(`[WorkflowOrchestrator] Acquired refill lock for workflow ${workflowId}`);

            // Get workflow if not provided
            if (!workflow) {
                const { data: fetchedWorkflow } = await supabase
                    .from('workflows')
                    .select('*')
                    .eq('id', workflowId)
                    .single();

                workflow = fetchedWorkflow;
            }

            if (!workflow) {
                return { refilled: false, reason: 'Workflow not found' };
            }

            // Get current pool health
            const poolHealth = await leadPoolService.getPoolHealth(workflowId);
            const currentSize = poolHealth.current_size;
            const refillThreshold = workflow.target_leads_min || 75;
            const targetMax = workflow.target_leads_max || 150;

            console.log(`[WorkflowOrchestrator] Pool health check: ${currentSize}/${targetMax} leads (refill at ${refillThreshold})`);

            // Check if pool needs refill
            if (currentSize >= refillThreshold) {
                return {
                    refilled: false,
                    reason: `Pool healthy: ${currentSize} leads >= ${refillThreshold} threshold`
                };
            }

            // Check if scraper already running for this workflow
            const scraperStatus = scraperIntegration.getScraperStatus(workflowId);
            if (scraperStatus?.isRunning) {
                return {
                    refilled: false,
                    reason: `Scraper already running for workflow ${workflowId}`
                };
            }

            // Select best available keyword
            const keyword = await this.selectNextKeyword(workflow);

            if (!keyword) {
                console.warn(`[WorkflowOrchestrator] No active keywords available for pool refill`);

                // Try to generate new keywords if AI enabled
                if (workflow.ai_enabled) {
                    console.log(`[WorkflowOrchestrator] Attempting to generate new keywords for refill...`);
                    await this.generateNewKeywords(workflow);

                    // Retry keyword selection
                    const retryKeyword = await this.selectNextKeyword(workflow);
                    if (!retryKeyword) {
                        return {
                            refilled: false,
                            reason: 'No keywords available even after AI generation'
                        };
                    }

                    // Use newly generated keyword
                    return await this.startRefillScraper(workflow, retryKeyword, currentSize, targetMax);
                }

                return {
                    refilled: false,
                    reason: 'No active keywords available and AI disabled'
                };
            }

            // Start scraper worker to refill pool
            return await this.startRefillScraper(workflow, keyword, currentSize, targetMax);

        } catch (error) {
            console.error(`[WorkflowOrchestrator] Error in refillPoolIfNeeded:`, error);
            return {
                refilled: false,
                reason: `Error: ${error.message}`
            };
        } finally {
            // Release distributed lock (only if we acquired it)
            if (lockAcquired) {
                try {
                    // Use Lua script to safely release lock (only if we still own it)
                    const script = `
                        if redis.call("get", KEYS[1]) == ARGV[1] then
                            return redis.call("del", KEYS[1])
                        else
                            return 0
                        end
                    `;
                    await this.redisClient.eval(script, 1, lockKey, lockValue);
                    console.log(`[WorkflowOrchestrator] Released refill lock for workflow ${workflowId}`);
                } catch (releaseError) {
                    console.error('[WorkflowOrchestrator] Error releasing lock:', releaseError);
                }
            }
        }
    }

    /**
     * Start scraper worker to refill pool
     * @param {Object} workflow - Workflow object
     * @param {Object} keyword - Keyword object to use
     * @param {number} currentSize - Current pool size
     * @param {number} targetMax - Target maximum pool size
     * @returns {Promise<Object>} { refilled: boolean, message: string }
     */
    async startRefillScraper(workflow, keyword, currentSize, targetMax) {
        try {
            const leadsNeeded = targetMax - currentSize;

            console.log(`[WorkflowOrchestrator] Starting pool refill scraper:`);
            console.log(`  - Keyword: "${keyword.keyword}"`);
            console.log(`  - Current pool: ${currentSize} leads`);
            console.log(`  - Target: ${targetMax} leads`);
            console.log(`  - Needs: ~${leadsNeeded} leads`);

            // Start scraper worker (Producer)
            const scraperResult = await scraperIntegration.startScraperWorker(workflow, keyword);

            return {
                refilled: true,
                message: `Started scraper with keyword "${keyword.keyword}" to collect ~${leadsNeeded} leads`,
                scraper_result: scraperResult
            };

        } catch (error) {
            console.error(`[WorkflowOrchestrator] Error starting refill scraper:`, error);
            return {
                refilled: false,
                reason: `Failed to start scraper: ${error.message}`
            };
        }
    }

    /**
     * Execute workflow - main entry point called by scheduler
     * @param {string} workflowId - Workflow UUID
     * @returns {Promise<Object>} Execution result
     */
    async executeWorkflow(workflowId) {
        try {
            console.log(`[WorkflowOrchestrator] Executing workflow ${workflowId}`);

            // Get workflow details
            const { data: workflow, error } = await supabase
                .from('workflows')
                .select('*')
                .eq('id', workflowId)
                .single();

            if (error || !workflow) {
                throw new Error(`Workflow not found: ${workflowId}`);
            }

            // Check if workflow should run
            if (!this.shouldExecute(workflow)) {
                console.log(`[WorkflowOrchestrator] Workflow ${workflowId} should not execute yet`);
                return { executed: false, reason: 'Not time to execute' };
            }

            // Calculate intensity
            const intensity = await this.calculateIntensity(workflow);
            console.log(`[WorkflowOrchestrator] Intensity for ${workflow.name}:`, intensity);

            // Select keyword to use
            const keyword = await this.selectNextKeyword(workflow);

            if (!keyword) {
                console.error(`[WorkflowOrchestrator] No active keywords available for workflow ${workflowId}`);
                throw new Error('No active keywords available');
            }

            console.log(`[WorkflowOrchestrator] Selected keyword: "${keyword.keyword}"`);

            // Create scraping campaign
            const campaign = await this.createScrapingCampaign(workflow, keyword, intensity);
            console.log(`[WorkflowOrchestrator] Created scraping campaign ${campaign.id}`);

            // Record execution
            await this.recordExecution(workflow.id, campaign.id, keyword);

            // Update workflow stats
            await this.updateWorkflowStats(workflow.id);

            // Schedule next execution
            await this.scheduleNextExecution(workflow, intensity);

            return {
                executed: true,
                campaignId: campaign.id,
                keyword: keyword.keyword,
                intensity
            };

        } catch (error) {
            console.error(`[WorkflowOrchestrator] Workflow execution failed for ${workflowId}:`, error);
            throw error;
        }
    }

    /**
     * Check if workflow should execute now
     * @param {Object} workflow - Workflow object
     * @returns {boolean} Whether to execute
     */
    shouldExecute(workflow) {
        const now = new Date();

        // Check status
        if (workflow.status !== 'running') {
            return false;
        }

        // Check start date
        if (workflow.start_date && new Date(workflow.start_date) > now) {
            console.log(`[WorkflowOrchestrator] Workflow not yet started (starts ${workflow.start_date})`);
            return false;
        }

        // Check end date
        if (workflow.end_date && new Date(workflow.end_date) < now) {
            // Mark as completed
            console.log(`[WorkflowOrchestrator] Workflow ended, marking as completed`);
            supabase
                .from('workflows')
                .update({ status: 'completed', updated_at: new Date().toISOString() })
                .eq('id', workflow.id)
                .then(() => console.log(`[WorkflowOrchestrator] Workflow ${workflow.id} marked as completed`));
            return false;
        }

        // Check next execution time
        if (workflow.next_execution_at && new Date(workflow.next_execution_at) > now) {
            console.log(`[WorkflowOrchestrator] Next execution scheduled for ${workflow.next_execution_at}`);
            return false;
        }

        return true;
    }

    /**
     * Calculate intensity based on targets and current performance
     * @param {Object} workflow - Workflow object
     * @returns {Promise<Object>} Intensity configuration
     */
    async calculateIntensity(workflow) {
        // Calculate target leads per day
        const targetLeadsPerDay = workflow.target_period === 'daily'
            ? (workflow.target_leads_min + workflow.target_leads_max) / 2
            : ((workflow.target_leads_min + workflow.target_leads_max) / 2) / 7;

        // Get recent performance (last 7 days)
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

        const { data: recentExecutions } = await supabase
            .from('workflow_executions')
            .select('leads_collected, started_at')
            .eq('workflow_id', workflow.id)
            .gte('started_at', sevenDaysAgo.toISOString())
            .eq('status', 'completed');

        const recentLeadsTotal = recentExecutions?.reduce((sum, ex) => sum + (ex.leads_collected || 0), 0) || 0;
        const currentDailyRate = recentLeadsTotal / 7;

        // Adjust target based on performance
        let targetCount = Math.round(targetLeadsPerDay);
        let frequency = 'medium'; // How often to run
        let multiplier = 1.0;

        if (currentDailyRate < targetLeadsPerDay * 0.7) {
            // Under-performing: increase intensity
            multiplier = 1.3;
            targetCount = Math.round(targetLeadsPerDay * multiplier);
            frequency = 'high';
        } else if (currentDailyRate > targetLeadsPerDay * 1.3) {
            // Over-performing: decrease intensity
            multiplier = 0.8;
            targetCount = Math.round(targetLeadsPerDay * multiplier);
            frequency = 'low';
        }

        return {
            targetCount: Math.max(targetCount, 20), // Minimum 20 leads per campaign
            frequency,
            currentDailyRate: Math.round(currentDailyRate * 10) / 10,
            targetDailyRate: Math.round(targetLeadsPerDay * 10) / 10,
            multiplier,
            performanceRatio: targetLeadsPerDay > 0 ? (currentDailyRate / targetLeadsPerDay) : 0
        };
    }

    /**
     * Select next keyword to use based on strategy
     * @param {Object} workflow - Workflow object
     * @returns {Promise<Object|null>} Selected keyword or null
     */
    async selectNextKeyword(workflow) {
        // Get all active keywords
        const { data: keywords } = await supabase
            .from('workflow_keywords')
            .select('*')
            .eq('workflow_id', workflow.id)
            .eq('status', 'active')
            .order('last_used_at', { ascending: true, nullsFirst: true });

        if (!keywords || keywords.length === 0) {
            console.log(`[WorkflowOrchestrator] No active keywords found for workflow ${workflow.id}`);

            // No active keywords - generate new ones if AI enabled
            if (workflow.ai_enabled) {
                console.log(`[WorkflowOrchestrator] AI enabled, generating new keywords...`);
                await this.generateNewKeywords(workflow);
                return this.selectNextKeyword(workflow); // Retry after generation
            }

            return null;
        }

        let selectedKeyword;

        // Performance-based selection
        if (workflow.keyword_rotation_strategy === 'performance') {
            // Sort by performance score (avg leads * success rate)
            const keywordsWithScore = keywords.map(kw => ({
                ...kw,
                score: (kw.avg_leads_per_campaign || 0) * (kw.success_rate || 0.5)
            }));

            keywordsWithScore.sort((a, b) => b.score - a.score);

            // Select from top performers (with some randomness to explore)
            const topPerformersCount = Math.min(3, keywordsWithScore.length);
            const randomIndex = Math.floor(Math.random() * topPerformersCount);
            selectedKeyword = keywordsWithScore[randomIndex];

            console.log(`[WorkflowOrchestrator] Selected keyword using performance strategy: "${selectedKeyword.keyword}" (score: ${selectedKeyword.score.toFixed(2)})`);
        } else {
            // Round-robin: use least recently used
            selectedKeyword = keywords[0];
            console.log(`[WorkflowOrchestrator] Selected keyword using round-robin: "${selectedKeyword.keyword}"`);
        }

        return selectedKeyword;
    }

    /**
     * Generate new keywords using AI
     * @param {Object} workflow - Workflow object
     * @returns {Promise<void>}
     */
    async generateNewKeywords(workflow) {
        try {
            // Get best performing keyword as base
            const { data: keywords } = await supabase
                .from('workflow_keywords')
                .select('*')
                .eq('workflow_id', workflow.id)
                .order('avg_leads_per_campaign', { ascending: false })
                .limit(1);

            const baseKeyword = keywords?.[0]?.keyword || workflow.initial_keywords[0];

            // Check if we've hit max keywords
            const { count: totalKeywords } = await supabase
                .from('workflow_keywords')
                .select('*', { count: 'exact', head: true })
                .eq('workflow_id', workflow.id);

            if (totalKeywords >= workflow.max_keywords) {
                console.log(`[WorkflowOrchestrator] Max keywords (${workflow.max_keywords}) reached for workflow ${workflow.id}`);
                return;
            }

            const countToGenerate = Math.min(5, workflow.max_keywords - totalKeywords);

            console.log(`[WorkflowOrchestrator] Generating ${countToGenerate} new keywords from base: "${baseKeyword}"`);

            const newKeywords = await keywordGenerator.generateRelatedKeywords(
                baseKeyword,
                {
                    niche: workflow.name,
                    platform: 'Twitter',
                    performanceData: keywords?.[0]
                },
                countToGenerate
            );

            // Filter out duplicates
            const { data: existingKeywords } = await supabase
                .from('workflow_keywords')
                .select('keyword')
                .eq('workflow_id', workflow.id);

            const existingSet = new Set(existingKeywords?.map(k => k.keyword.toLowerCase()) || []);
            const uniqueNewKeywords = newKeywords.filter(kw => !existingSet.has(kw.toLowerCase()));

            if (uniqueNewKeywords.length === 0) {
                console.log(`[WorkflowOrchestrator] All generated keywords were duplicates, skipping insert`);
                return;
            }

            // Insert new keywords
            const keywordsToInsert = uniqueNewKeywords.map(kw => ({
                workflow_id: workflow.id,
                keyword: kw,
                generated_by_ai: true,
                parent_keyword: baseKeyword,
                status: 'active'
            }));

            const { error: insertError } = await supabase
                .from('workflow_keywords')
                .insert(keywordsToInsert);

            if (insertError) {
                console.error(`[WorkflowOrchestrator] Error inserting keywords:`, insertError);
                throw insertError;
            }

            // Update workflow stats
            await supabase
                .from('workflows')
                .update({
                    total_keywords_generated: totalKeywords + uniqueNewKeywords.length,
                    updated_at: new Date().toISOString()
                })
                .eq('id', workflow.id);

            console.log(`[WorkflowOrchestrator] Successfully generated ${uniqueNewKeywords.length} new keywords for workflow ${workflow.id}`);

        } catch (error) {
            console.error('[WorkflowOrchestrator] Failed to generate keywords:', error);
            // Don't throw - workflow can continue with existing keywords
        }
    }

    /**
     * Create scraping campaign from workflow
     * @param {Object} workflow - Workflow object
     * @param {Object} keyword - Keyword object
     * @param {Object} intensity - Intensity configuration
     * @returns {Promise<Object>} Created campaign
     */
    async createScrapingCampaign(workflow, keyword, intensity) {
        // Create lead list first
        const { data: leadList, error: leadListError } = await supabase
            .from('lead_lists')
            .insert({
                user_id: workflow.user_id,
                name: `${workflow.name} - ${keyword.keyword}`,
                source_type: 'workflow',
                lead_count: 0,
                status: 'active'
            })
            .select()
            .single();

        if (leadListError) {
            console.error(`[WorkflowOrchestrator] Error creating lead list:`, leadListError);
            throw leadListError;
        }

        // Create scraping campaign
        const { data: campaign, error: campaignError } = await supabase
            .from('scraping_campaigns')
            .insert({
                user_id: workflow.user_id,
                account_id: workflow.account_id,
                name: `[Workflow] ${workflow.name} - ${keyword.keyword}`,
                status: 'queued',
                target_count: intensity.targetCount,
                leads_collected: 0,
                sources: {
                    type: 'keyword_search',
                    value: keyword.keyword,
                    workflow_id: workflow.id
                },
                filters: workflow.filters || {},
                lead_list_id: leadList.id,
                created_at: new Date().toISOString()
            })
            .select()
            .single();

        if (campaignError) {
            console.error(`[WorkflowOrchestrator] Error creating campaign:`, campaignError);
            throw campaignError;
        }

        // Route to job queue
        const jobResult = await this.jobRouter.routeScrapingJob(
            workflow.user_id,
            workflow.account_id,
            {
                campaignId: campaign.id,
                targetValue: keyword.keyword,
                targetType: 'keyword_search',
                targetCount: intensity.targetCount,
                filters: workflow.filters || {},
                leadListId: leadList.id,
                searchConfig: {
                    keywords: [keyword.keyword],
                    matchLogic: 'any',
                    includeHashtags: true,
                    includeMentions: false
                }
            },
            campaign.id
        );

        // Update campaign with job info
        await supabase
            .from('scraping_campaigns')
            .update({
                status: 'running',
                started_at: new Date().toISOString(),
                bull_job_id: jobResult.jobId,
                bull_queue_name: jobResult.queue
            })
            .eq('id', campaign.id);

        console.log(`[WorkflowOrchestrator] Routed scraping job ${jobResult.jobId} to queue ${jobResult.queue}`);

        return campaign;
    }

    /**
     * Record execution in history
     * @param {string} workflowId - Workflow UUID
     * @param {string} campaignId - Campaign UUID
     * @param {Object} keyword - Keyword object
     * @returns {Promise<void>}
     */
    async recordExecution(workflowId, campaignId, keyword) {
        await supabase
            .from('workflow_executions')
            .insert({
                workflow_id: workflowId,
                scraping_campaign_id: campaignId,
                keyword_id: keyword.id,
                keyword_used: keyword.keyword,
                target_count: 0, // Will be updated when campaign completes
                execution_type: 'scheduled',
                status: 'running'
            });

        // Update keyword last_used_at and campaigns_created
        await supabase
            .from('workflow_keywords')
            .update({
                last_used_at: new Date().toISOString(),
                campaigns_created: (keyword.campaigns_created || 0) + 1
            })
            .eq('id', keyword.id);
    }

    /**
     * Update workflow statistics
     * @param {string} workflowId - Workflow UUID
     * @returns {Promise<void>}
     */
    async updateWorkflowStats(workflowId) {
        const { data: executions } = await supabase
            .from('workflow_executions')
            .select('leads_collected')
            .eq('workflow_id', workflowId)
            .eq('status', 'completed');

        const totalLeads = executions?.reduce((sum, ex) => sum + (ex.leads_collected || 0), 0) || 0;
        const totalCampaigns = executions?.length || 0;

        await supabase
            .from('workflows')
            .update({
                total_leads_collected: totalLeads,
                total_campaigns_created: totalCampaigns,
                last_executed_at: new Date().toISOString()
            })
            .eq('id', workflowId);
    }

    /**
     * Schedule next execution based on intensity
     * @param {Object} workflow - Workflow object
     * @param {Object} intensity - Intensity configuration
     * @returns {Promise<void>}
     */
    async scheduleNextExecution(workflow, intensity) {
        const now = new Date();
        let nextExecution = new Date(now);

        // Calculate interval based on intensity
        if (workflow.target_period === 'daily') {
            // Daily targets - run more frequently
            if (intensity.frequency === 'high') {
                nextExecution.setHours(nextExecution.getHours() + 3); // Every 3 hours
            } else if (intensity.frequency === 'low') {
                nextExecution.setHours(nextExecution.getHours() + 8); // Every 8 hours
            } else {
                nextExecution.setHours(nextExecution.getHours() + 6); // Every 6 hours
            }
        } else {
            // Weekly targets - run less frequently
            if (intensity.frequency === 'high') {
                nextExecution.setHours(nextExecution.getHours() + 6); // Every 6 hours
            } else if (intensity.frequency === 'low') {
                nextExecution.setHours(nextExecution.getHours() + 24); // Every 24 hours
            } else {
                nextExecution.setHours(nextExecution.getHours() + 12); // Every 12 hours
            }
        }

        await supabase
            .from('workflows')
            .update({
                next_execution_at: nextExecution.toISOString(),
                updated_at: new Date().toISOString()
            })
            .eq('id', workflow.id);

        console.log(`[WorkflowOrchestrator] Next execution scheduled for ${nextExecution.toISOString()}`);
    }

    /**
     * Update keyword performance metrics (called after campaign completes)
     * @param {string} keywordId - Keyword UUID
     * @param {number} leadsCollected - Number of leads collected
     * @returns {Promise<void>}
     */
    async updateKeywordPerformance(keywordId, leadsCollected) {
        const { data: keyword } = await supabase
            .from('workflow_keywords')
            .select('*')
            .eq('id', keywordId)
            .single();

        if (!keyword) return;

        // Calculate new average
        const totalLeads = (keyword.leads_collected || 0) + leadsCollected;
        const totalCampaigns = keyword.campaigns_created || 1;
        const avgLeads = totalLeads / totalCampaigns;

        // Calculate success rate (campaigns that collected > 5 leads)
        const successRate = leadsCollected > 5 ? 1.0 : 0.5;

        // Determine if keyword is exhausted (< 5 leads for 3+ campaigns)
        let status = keyword.status;
        if (totalCampaigns >= 3 && avgLeads < 5) {
            status = 'exhausted';
        }

        await supabase
            .from('workflow_keywords')
            .update({
                leads_collected: totalLeads,
                avg_leads_per_campaign: Math.round(avgLeads * 10) / 10,
                success_rate: successRate,
                status
            })
            .eq('id', keywordId);

        console.log(`[WorkflowOrchestrator] Updated keyword ${keywordId} performance: ${leadsCollected} leads, avg ${avgLeads.toFixed(1)}, status: ${status}`);
    }

    /**
     * Check if scraping campaign has met threshold for DM campaign creation
     * @param {string} scrapingCampaignId - Scraping campaign UUID
     * @param {string} workflowId - Workflow UUID
     * @returns {Promise<Object>} { shouldCreate: boolean, leadsCount: number }
     */
    async checkDMCampaignThreshold(scrapingCampaignId, workflowId) {
        try {
            // Get workflow with DM config
            const { data: workflow } = await supabase
                .from('workflows')
                .select('*, dm_config')
                .eq('id', workflowId)
                .single();

            if (!workflow || !workflow.dm_config || !workflow.dm_config.enabled) {
                return { shouldCreate: false, leadsCount: 0, reason: 'DM creation disabled' };
            }

            const threshold = workflow.dm_config.start_after_leads || 50;

            // Check uncontacted leads count
            const result = await deduplicationService.checkLeadThreshold(
                scrapingCampaignId,
                workflow.user_id,
                workflow.dm_config,
                workflow.account_id,
                threshold
            );

            return {
                shouldCreate: result.hasEnough,
                leadsCount: result.count,
                threshold,
                leads: result.leads
            };

        } catch (error) {
            console.error('[WorkflowOrchestrator] Error checking DM threshold:', error);
            return { shouldCreate: false, leadsCount: 0, reason: error.message };
        }
    }

    /**
     * Create DM campaign automatically from workflow scraping results
     * @param {string} workflowId - Workflow UUID
     * @param {string} scrapingCampaignId - Scraping campaign UUID
     * @returns {Promise<Object>} Created DM campaign
     */
    async createDMCampaignFromWorkflow(workflowId, scrapingCampaignId) {
        try {
            console.log(`[WorkflowOrchestrator] Creating DM campaign for workflow ${workflowId} from scraping campaign ${scrapingCampaignId}`);

            // Get workflow details
            const { data: workflow, error: workflowError } = await supabase
                .from('workflows')
                .select('*')
                .eq('id', workflowId)
                .single();

            if (workflowError || !workflow) {
                throw new Error(`Workflow not found: ${workflowId}`);
            }

            const dmConfig = workflow.dm_config || {};

            if (!dmConfig.enabled) {
                console.log('[WorkflowOrchestrator] DM creation disabled for this workflow');
                return null;
            }

            // Get lead list from scraping campaign
            const { data: scrapingCampaign } = await supabase
                .from('scraping_campaigns')
                .select('lead_list_id, name')
                .eq('id', scrapingCampaignId)
                .single();

            if (!scrapingCampaign || !scrapingCampaign.lead_list_id) {
                throw new Error('Scraping campaign has no lead list');
            }

            // Check threshold
            const thresholdCheck = await this.checkDMCampaignThreshold(scrapingCampaignId, workflowId);

            if (!thresholdCheck.shouldCreate) {
                console.log(`[WorkflowOrchestrator] Not enough leads for DM campaign: ${thresholdCheck.leadsCount}/${thresholdCheck.threshold}`);
                return null;
            }

            // Create DM campaign
            const campaignName = `[Auto] ${workflow.name} - ${scrapingCampaign.name}`;

            const { data: dmCampaign, error: campaignError } = await supabase
                .from('campaigns')
                .insert({
                    user_id: workflow.user_id,
                    account_id: workflow.account_id,
                    workflow_id: workflowId, // Link to workflow
                    name: campaignName,
                    status: 'queued',
                    lead_source_type: 'lead_list',
                    lead_list_id: scrapingCampaign.lead_list_id,
                    message_template: dmConfig.message_templates?.[0] || '',
                    sequences: {
                        messages: dmConfig.message_templates || [''],
                        noFirstnameMessage: dmConfig.message_templates?.[0] || '',
                        followUpEnabled: false,
                        followUpMessages: [],
                        followUpDays: 3
                    },
                    schedule: dmConfig.schedule || {
                        timezone: 'UTC',
                        timeFrom: '09:00',
                        timeTo: '17:00',
                        activeDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']
                    },
                    daily_message_limit: dmConfig.daily_limit || 50,
                    run_immediately: true,
                    created_at: new Date().toISOString()
                })
                .select()
                .single();

            if (campaignError) {
                console.error('[WorkflowOrchestrator] Error creating DM campaign:', campaignError);
                throw campaignError;
            }

            console.log(`[WorkflowOrchestrator] Successfully created DM campaign ${dmCampaign.id} with ${thresholdCheck.leadsCount} leads`);

            return dmCampaign;

        } catch (error) {
            console.error('[WorkflowOrchestrator] Failed to create DM campaign:', error);
            throw error;
        }
    }

    /**
     * Handle scraping campaign completion - check for DM creation
     * @param {string} scrapingCampaignId - Scraping campaign UUID
     * @returns {Promise<void>}
     */
    async handleScrapingCompletion(scrapingCampaignId) {
        try {
            console.log(`[WorkflowOrchestrator] Handling scraping completion for campaign ${scrapingCampaignId}`);

            // Find workflow that created this scraping campaign
            const { data: execution } = await supabase
                .from('workflow_executions')
                .select('workflow_id, keyword_id')
                .eq('scraping_campaign_id', scrapingCampaignId)
                .single();

            if (!execution) {
                console.log('[WorkflowOrchestrator] No workflow execution found for this scraping campaign');
                return;
            }

            // Update execution status
            const { data: scrapingCampaign } = await supabase
                .from('scraping_campaigns')
                .select('leads_collected')
                .eq('id', scrapingCampaignId)
                .single();

            await supabase
                .from('workflow_executions')
                .update({
                    status: 'completed',
                    leads_collected: scrapingCampaign?.leads_collected || 0,
                    completed_at: new Date().toISOString()
                })
                .eq('scraping_campaign_id', scrapingCampaignId);

            // Update keyword performance
            if (execution.keyword_id) {
                const leadsCollected = scrapingCampaign?.leads_collected || 0;

                await this.updateKeywordPerformance(
                    execution.keyword_id,
                    leadsCollected
                );

                // ZERO RESULTS DETECTION - Fast-fail for keywords returning no leads
                if (leadsCollected === 0) {
                    console.log(`[WorkflowOrchestrator] ⚠️  ZERO RESULTS for keyword ${execution.keyword_id}`);

                    // Increment zero_result_campaigns counter
                    await supabase.rpc('increment_keyword_zero_results', {
                        keyword_id: execution.keyword_id
                    });

                    // Get updated keyword data
                    const { data: keywordData } = await supabase
                        .from('workflow_keywords')
                        .select('*')
                        .eq('id', execution.keyword_id)
                        .single();

                    if (keywordData) {
                        // Check if should mark as exhausted using fast-fail threshold
                        const shouldExhaust = keywordGenerator.shouldMarkAsExhausted(keywordData, {
                            minCampaigns: 2,
                            minAvgLeads: 10,
                            zeroResultThreshold: 1
                        });

                        if (shouldExhaust) {
                            console.log(`[WorkflowOrchestrator] Marking keyword as exhausted (fast-fail threshold met)`);
                            await supabase
                                .from('workflow_keywords')
                                .update({ status: 'exhausted', exhausted_at: new Date().toISOString() })
                                .eq('id', execution.keyword_id);
                        }
                    }
                }

                // Check if keyword exhausted (< 50% of target) - trigger AI generation
                const { data: workflow } = await supabase
                    .from('workflows')
                    .select('*')
                    .eq('id', execution.workflow_id)
                    .single();

                if (workflow) {
                    // Calculate dynamic threshold: 50% of average target
                    const avgTarget = (workflow.target_leads_min + workflow.target_leads_max) / 2;
                    const threshold = avgTarget * 0.5;

                    if (leadsCollected < threshold || leadsCollected === 0) {
                        console.log(`[WorkflowOrchestrator] Keyword underperforming: ${leadsCollected} < ${threshold} (50% of target ${avgTarget})`);

                        // Check remaining active keywords
                        const { data: activeKeywords } = await supabase
                            .from('workflow_keywords')
                            .select('id')
                            .eq('workflow_id', workflow.id)
                            .eq('status', 'active');

                        const activeCount = activeKeywords?.length || 0;

                        // Trigger AI generation if enabled AND we're running low on keywords
                        if (workflow.ai_enabled && activeCount < 3) {
                            console.log(`[WorkflowOrchestrator] Low keyword count (${activeCount}), triggering AI keyword generation`);
                            await this.generateNewKeywords(workflow);
                        } else if (workflow.ai_enabled) {
                            console.log(`[WorkflowOrchestrator] Keyword underperforming but ${activeCount} active keywords remain`);
                        } else {
                            console.warn(`[WorkflowOrchestrator] AI keyword generation disabled for workflow ${workflow.id}`);
                        }
                    } else {
                        console.log(`[WorkflowOrchestrator] Keyword performance acceptable: ${leadsCollected} >= ${threshold}`);
                    }
                }
            }

            // Check if we should create DM campaign
            const thresholdCheck = await this.checkDMCampaignThreshold(
                scrapingCampaignId,
                execution.workflow_id
            );

            if (thresholdCheck.shouldCreate) {
                console.log(`[WorkflowOrchestrator] Threshold met (${thresholdCheck.leadsCount} leads), creating DM campaign`);
                await this.createDMCampaignFromWorkflow(execution.workflow_id, scrapingCampaignId);
            } else {
                console.log(`[WorkflowOrchestrator] Threshold not met: ${thresholdCheck.leadsCount}/${thresholdCheck.threshold} leads`);
            }

        } catch (error) {
            console.error('[WorkflowOrchestrator] Error handling scraping completion:', error);
        }
    }
}

// Export singleton instance
export default new WorkflowOrchestrator();
