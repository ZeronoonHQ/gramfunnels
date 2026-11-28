// src/services/workflows/scraperIntegration.js - Continuous Scraping Integration
// Producer component of the producer-consumer model

import { supabase } from '../../config/supabase.js';
import { JobRouter } from '../multiPlatform/jobRouter.js';
import leadPoolService from './leadPoolService.js';
import deduplicationService from './deduplicationService.js';

class ScraperIntegration {
    constructor() {
        this.jobRouter = new JobRouter();
        this.activeScrapers = new Map(); // workflowId -> { keyword, campaignId, startTime }
        this.yieldRates = new Map(); // keywordId -> { leadsPerHour, lastChecked }
    }

    /**
     * Start continuous scraper for a workflow
     * @param {Object} workflow - Workflow object
     * @param {Object} keyword - Keyword object
     * @returns {Promise<Object>} Scraping campaign details
     */
    async startScraperWorker(workflow, keyword) {
        try {
            console.log(`[ScraperIntegration] Starting scraper worker for workflow ${workflow.id} with keyword "${keyword.keyword}"`);

            // Check if scraper already running for this workflow
            if (this.activeScrapers.has(workflow.id)) {
                const existing = this.activeScrapers.get(workflow.id);

                // Verify it's actually still running by checking database
                const { data: campaign } = await supabase
                    .from('scraping_campaigns')
                    .select('status, bull_job_id')
                    .eq('id', existing.campaign_id)
                    .single();

                if (campaign && campaign.status === 'running') {
                    console.log(`[ScraperIntegration] Scraper already running for workflow ${workflow.id} with keyword "${existing.keyword}"`);
                    return existing;
                } else {
                    // Stale entry - campaign is no longer running, clear it
                    console.log(`[ScraperIntegration] Clearing stale scraper entry for workflow ${workflow.id} (status: ${campaign?.status || 'not found'})`);
                    this.activeScrapers.delete(workflow.id);
                }
            }

            // Get pool health to determine target count
            const poolHealth = await leadPoolService.getPoolHealth(workflow.id);
            const targetCount = this.calculateTargetCount(workflow, poolHealth);

            console.log(`[ScraperIntegration] Pool health: ${poolHealth.health_status}, target count: ${targetCount}`);

            // Create scraping campaign
            const scrapingCampaign = await this.createScrapingCampaign(workflow, keyword, targetCount);

            // Track active scraper
            this.activeScrapers.set(workflow.id, {
                workflow_id: workflow.id,
                keyword: keyword.keyword,
                keyword_id: keyword.id,
                campaign_id: scrapingCampaign.id,
                start_time: new Date(),
                target_count: targetCount
            });

            console.log(`[ScraperIntegration] Scraper worker started for workflow ${workflow.id}, campaign ${scrapingCampaign.id}`);

            // Start monitoring this scraper's yield
            this.monitorScraperYield(workflow.id, keyword.id);

            return scrapingCampaign;

        } catch (error) {
            console.error(`[ScraperIntegration] Error starting scraper worker:`, error);
            throw error;
        }
    }

    /**
     * Create scraping campaign that feeds into lead pool
     * @param {Object} workflow - Workflow object
     * @param {Object} keyword - Keyword object
     * @param {number} targetCount - Target number of leads
     * @returns {Promise<Object>} Created campaign
     */
    async createScrapingCampaign(workflow, keyword, targetCount) {
        try {
            // Get platform info
            const { data: account } = await supabase
                .from('social_accounts')
                .select('*, platforms(*)')
                .eq('id', workflow.account_id)
                .single();

            if (!account) {
                throw new Error('Social account not found');
            }

            // For continuous workflows, leads go directly to workflow_lead_pool
            // No need to create a lead_list (that's for legacy one-time scraping)
            const leadListId = null;

            // Build search config for keyword
            const searchConfig = {
                keywords: [keyword.keyword],
                matchLogic: 'any',
                includeHashtags: workflow.filters?.includeHashtags || false,
                includeMentions: workflow.filters?.includeMentions || false,
                advancedFilters: {
                    lang: workflow.filters?.lang || '',
                    minFaves: workflow.filters?.minFaves || null,
                    verified: workflow.filters?.verified_only || false,
                    hasLinks: workflow.filters?.hasLinks || false,
                    noRetweets: workflow.filters?.noRetweets !== false
                }
            };

            // Create scraping campaign
            const { data: campaign, error: campaignError } = await supabase
                .from('scraping_campaigns')
                .insert({
                    user_id: workflow.user_id,
                    account_id: workflow.account_id,
                    name: `Workflow: ${workflow.name} | Keyword: ${keyword.keyword}`,
                    sources: {
                        type: 'keyword_search',
                        value: JSON.stringify([keyword.keyword]),
                        keywords: [keyword.keyword] // For compatibility
                    },
                    target_count: targetCount,
                    filters: {
                        ...workflow.filters,
                        // Embed search config into filters for compatibility
                        matchLogic: searchConfig.matchLogic,
                        includeHashtags: searchConfig.includeHashtags,
                        includeMentions: searchConfig.includeMentions,
                        advancedFilters: searchConfig.advancedFilters
                    },
                    lead_list_id: leadListId, // null for continuous workflows
                    status: 'queued',
                    progress_data: {
                        workflow_id: workflow.id,
                        keyword_id: keyword.id,
                        keyword: keyword.keyword,
                        continuous_mode: true,
                        feeds_to_pool: true
                    }
                })
                .select()
                .single();

            if (campaignError) throw campaignError;

            // Queue scraping job using JobRouter
            const jobResult = await this.jobRouter.routeScrapingJob(
                workflow.user_id,
                workflow.account_id,
                {
                    campaignId: campaign.id,
                    targetValue: keyword.keyword,
                    targetType: 'keyword_search',
                    targetCount: targetCount,
                    filters: campaign.filters,
                    leadListId: leadListId, // null for continuous workflows
                    searchConfig: searchConfig,
                    // Additional params for continuous mode
                    workflowId: workflow.id,
                    keywordId: keyword.id,
                    continuousMode: true,
                    feedsToPool: true
                },
                campaign.id
            );

            if (!jobResult.success) {
                throw new Error(`Failed to queue scraping job: ${jobResult.error}`);
            }

            // Update campaign with Bull job info
            await supabase
                .from('scraping_campaigns')
                .update({
                    bull_job_id: jobResult.jobId,
                    bull_queue_name: jobResult.queue,
                    status: 'queued'
                })
                .eq('id', campaign.id);

            console.log(`[ScraperIntegration] Created scraping campaign ${campaign.id} and queued job ${jobResult.jobId}`);

            return campaign;

        } catch (error) {
            console.error(`[ScraperIntegration] Error creating scraping campaign:`, error);
            throw error;
        }
    }

    /**
     * Calculate target count based on pool health with ADAPTIVE BUFFER SIZING
     * Adjusts buffer size based on scraping speed:
     * - Fast scraping (50+ leads/hr) = 3 hour buffer (small)
     * - Medium scraping (20-50 leads/hr) = 8 hour buffer (medium)
     * - Slow scraping (<20 leads/hr) = 24 hour buffer (large)
     *
     * Also accounts for 20% delivery rate - scrapes 5x the user's target to ensure enough leads
     * @param {Object} workflow - Workflow object
     * @param {Object} poolHealth - Pool health metrics
     * @returns {number} Target lead count
     */
    calculateTargetCount(workflow, poolHealth) {
        const poolConfig = workflow.lead_pool_config || {};
        const currentSize = poolHealth.current_size || 0;

        // Get consumption and refill rates from pool health
        const consumptionRate = poolHealth.consumption_rate_per_hour || 0;
        const refillRate = poolHealth.refill_rate_per_hour || 0;

        console.log(`[ScraperIntegration] Pool health - Current: ${currentSize}, Consumption: ${consumptionRate}/hr, Refill: ${refillRate}/hr`);

        // ADAPTIVE BUFFER SIZING: Calculate buffer hours based on scraping speed
        let bufferHours;
        let bufferReason;

        if (refillRate >= 50) {
            bufferHours = 3; // Fast scraping = small buffer
            bufferReason = 'fast scraping';
        } else if (refillRate >= 20) {
            bufferHours = 8; // Medium scraping = medium buffer
            bufferReason = 'medium scraping';
        } else {
            bufferHours = 24; // Slow scraping = large buffer
            bufferReason = 'slow scraping';
        }

        // If we don't have refill rate data yet (first scrape), use medium buffer
        if (refillRate === 0) {
            bufferHours = 12;
            bufferReason = 'no history (first scrape)';
        }

        // Calculate buffer size based on consumption rate
        const bufferSize = Math.ceil(consumptionRate * bufferHours);

        // Calculate daily target (user's desired messaging target)
        const dailyTarget = workflow.target_period === 'daily'
            ? (workflow.target_leads_min + workflow.target_leads_max) / 2
            : ((workflow.target_leads_min + workflow.target_leads_max) / 2) / 7;

        // Account for 20% delivery rate -> scrape 5x to ensure enough deliverable leads
        const DELIVERY_RATE = 0.20;
        const adjustedDailyTarget = Math.ceil(dailyTarget / DELIVERY_RATE);

        // Target size = current size + buffer
        const targetSize = currentSize + bufferSize;

        // Make sure we have at least adjusted daily target
        const minTarget = Math.max(adjustedDailyTarget, 50);

        // Final target count (how many to scrape this time)
        let targetCount = Math.max(
            Math.ceil(bufferSize),
            Math.ceil(minTarget)
        );

        // Respect max pool size if configured
        const maxPoolSize = poolConfig.max_pool_size || 500;
        if (currentSize + targetCount > maxPoolSize) {
            targetCount = Math.max(0, maxPoolSize - currentSize);
        }

        // Cap at 500 per scrape to avoid long-running jobs
        targetCount = Math.min(targetCount, 500);

        console.log(`[ScraperIntegration] ADAPTIVE BUFFER: ${bufferHours}hr buffer (${bufferReason})`);
        console.log(`[ScraperIntegration] Buffer size: ${bufferSize}, Target count: ${targetCount}`);
        console.log(`[ScraperIntegration] Pool will grow: ${currentSize} → ${currentSize + targetCount} (max: ${maxPoolSize})`);

        return targetCount;
    }

    /**
     * Handle scraped leads - add to pool
     * Called by scraping job when leads are found
     * @param {string} workflowId - Workflow UUID
     * @param {string} campaignId - Scraping campaign ID
     * @param {Array} leads - Array of scraped leads
     * @param {Object} keyword - Keyword object
     * @returns {Promise<Object>} Addition result
     */
    async handleScrapedLeads(workflowId, campaignId, leads, keyword) {
        try {
            console.log(`[ScraperIntegration] Handling ${leads.length} scraped leads for workflow ${workflowId}`);

            if (!leads || leads.length === 0) {
                console.log(`[ScraperIntegration] No leads to add`);
                return { added: 0, duplicates: 0, errors: 0 };
            }

            // Deduplicate leads before adding to pool
            const uniqueLeads = await this.deduplicateLeads(workflowId, leads);

            console.log(`[ScraperIntegration] After deduplication: ${uniqueLeads.length} unique leads`);

            // Add to pool
            const result = await leadPoolService.addLeadsToPool(
                workflowId,
                uniqueLeads,
                keyword.keyword,
                keyword.id,
                campaignId
            );

            // Update keyword performance metrics
            await this.updateKeywordPerformance(keyword.id, result.added);

            console.log(`[ScraperIntegration] Added ${result.added} leads to pool (${result.duplicates} duplicates skipped)`);

            return result;

        } catch (error) {
            console.error(`[ScraperIntegration] Error handling scraped leads:`, error);
            throw error;
        }
    }

    /**
     * Deduplicate leads against pool and existing leads
     * @param {string} workflowId - Workflow UUID
     * @param {Array} leads - Array of leads
     * @returns {Promise<Array>} Deduplicated leads
     */
    async deduplicateLeads(workflowId, leads) {
        try {
            const uniqueLeads = [];
            const seenInBatch = new Set();

            for (const lead of leads) {
                const key = `${lead.platform_id}:${lead.username.toLowerCase()}`;

                // Check batch duplicates
                if (seenInBatch.has(key)) {
                    continue;
                }

                // Check pool duplicates
                const existsInPool = await leadPoolService.leadExistsInPool(
                    workflowId,
                    lead.platform_id,
                    lead.username
                );

                if (existsInPool) {
                    continue;
                }

                // Check global deduplication (if user has messaged this lead before)
                // This will be handled by deduplicationService during DM sending

                uniqueLeads.push(lead);
                seenInBatch.add(key);
            }

            return uniqueLeads;

        } catch (error) {
            console.error(`[ScraperIntegration] Error deduplicating leads:`, error);
            return leads; // Return all if dedup fails
        }
    }

    /**
     * Monitor scraper yield rate and detect exhaustion
     * @param {string} workflowId - Workflow UUID
     * @param {string} keywordId - Keyword UUID
     */
    async monitorScraperYield(workflowId, keywordId) {
        try {
            // Get scraper info
            const scraperInfo = this.activeScrapers.get(workflowId);
            if (!scraperInfo) return;

            // Calculate time elapsed
            const elapsedHours = (new Date() - scraperInfo.start_time) / (1000 * 60 * 60);

            // Get leads collected in this session
            const poolSize = await leadPoolService.getPoolSize(workflowId);

            // Calculate yield rate (leads per hour)
            const yieldRate = elapsedHours > 0 ? poolSize / elapsedHours : 0;

            // Store yield rate
            this.yieldRates.set(keywordId, {
                leadsPerHour: Math.round(yieldRate * 10) / 10,
                lastChecked: new Date(),
                totalLeads: poolSize,
                elapsedHours: Math.round(elapsedHours * 10) / 10
            });

            console.log(`[ScraperIntegration] Keyword ${keywordId} yield: ${yieldRate.toFixed(1)} leads/hour`);

            // Check if keyword is exhausted (yield dropped significantly)
            if (elapsedHours >= 1 && yieldRate < 5) {
                console.log(`[ScraperIntegration] Keyword ${keywordId} appears exhausted (low yield)`);
                await this.markKeywordAsExhausted(keywordId);
            }

        } catch (error) {
            console.error(`[ScraperIntegration] Error monitoring scraper yield:`, error);
        }
    }

    /**
     * Update keyword performance metrics
     * @param {string} keywordId - Keyword UUID
     * @param {number} leadsCollected - Number of leads collected
     */
    async updateKeywordPerformance(keywordId, leadsCollected) {
        try {
            // Get current keyword data
            const { data: keyword } = await supabase
                .from('workflow_keywords')
                .select('*')
                .eq('id', keywordId)
                .single();

            if (!keyword) return;

            // Update performance metrics
            const newLeadsTotal = (keyword.leads_collected || 0) + leadsCollected;
            const newCampaignsCount = (keyword.campaigns_created || 0) + 1;
            const newAvgLeads = newCampaignsCount > 0 ? newLeadsTotal / newCampaignsCount : 0;

            await supabase
                .from('workflow_keywords')
                .update({
                    leads_collected: newLeadsTotal,
                    campaigns_created: newCampaignsCount,
                    avg_leads_per_campaign: newAvgLeads,
                    last_used_at: new Date().toISOString()
                })
                .eq('id', keywordId);

            console.log(`[ScraperIntegration] Updated keyword ${keywordId} performance: ${newLeadsTotal} total leads, avg ${newAvgLeads.toFixed(1)} per campaign`);

        } catch (error) {
            console.error(`[ScraperIntegration] Error updating keyword performance:`, error);
        }
    }

    /**
     * Mark keyword as exhausted
     * @param {string} keywordId - Keyword UUID
     */
    async markKeywordAsExhausted(keywordId) {
        try {
            await supabase
                .from('workflow_keywords')
                .update({
                    status: 'exhausted',
                    exhausted_at: new Date().toISOString()
                })
                .eq('id', keywordId);

            console.log(`[ScraperIntegration] Marked keyword ${keywordId} as exhausted`);

        } catch (error) {
            console.error(`[ScraperIntegration] Error marking keyword as exhausted:`, error);
        }
    }

    /**
     * Stop scraper worker for workflow
     * @param {string} workflowId - Workflow UUID
     */
    async stopScraperWorker(workflowId) {
        try {
            const scraperInfo = this.activeScrapers.get(workflowId);
            if (!scraperInfo) {
                console.log(`[ScraperIntegration] No active scraper for workflow ${workflowId}`);
                return;
            }

            console.log(`[ScraperIntegration] Stopping scraper worker for workflow ${workflowId}`);

            // Update campaign status to stopped
            await supabase
                .from('scraping_campaigns')
                .update({ status: 'stopped' })
                .eq('id', scraperInfo.campaign_id);

            // Remove from active scrapers
            this.activeScrapers.delete(workflowId);
            this.yieldRates.delete(scraperInfo.keyword_id);

            console.log(`[ScraperIntegration] Stopped scraper worker for workflow ${workflowId}`);

        } catch (error) {
            console.error(`[ScraperIntegration] Error stopping scraper worker:`, error);
        }
    }

    /**
     * Get scraper status
     * @param {string} workflowId - Workflow UUID
     * @returns {Object|null} Scraper info or null
     */
    getScraperStatus(workflowId) {
        const scraperInfo = this.activeScrapers.get(workflowId);
        if (!scraperInfo) return null;

        const yieldInfo = this.yieldRates.get(scraperInfo.keyword_id);

        return {
            ...scraperInfo,
            yield_rate: yieldInfo || null,
            uptime_hours: ((new Date() - scraperInfo.start_time) / (1000 * 60 * 60)).toFixed(2)
        };
    }

    /**
     * Get all active scrapers
     * @returns {Array} Array of active scraper info
     */
    getAllActiveScrapers() {
        const scrapers = [];
        for (const [workflowId, info] of this.activeScrapers.entries()) {
            scrapers.push(this.getScraperStatus(workflowId));
        }
        return scrapers;
    }

    /**
     * Get yield rate for keyword
     * @param {string} keywordId - Keyword UUID
     * @returns {Object|null} Yield info or null
     */
    getKeywordYieldRate(keywordId) {
        return this.yieldRates.get(keywordId) || null;
    }

    /**
     * Run parallel keyword tests to quickly gather performance data
     * Creates small test campaigns (10-20 leads each) for all untested keywords
     * @param {Object} workflow - Workflow object
     * @param {Array} untestedKeywords - Array of keywords with no performance history
     * @param {number} testSize - Number of leads to test per keyword (default: 15)
     * @returns {Promise<Object>} Test results summary
     */
    async runParallelKeywordTests(workflow, untestedKeywords, testSize = 15) {
        try {
            console.log(`[ScraperIntegration] Starting parallel keyword tests for ${untestedKeywords.length} keywords`);
            console.log(`[ScraperIntegration] Test size: ${testSize} leads per keyword`);

            const testResults = {
                workflow_id: workflow.id,
                keywords_tested: untestedKeywords.length,
                campaigns_created: [],
                started_at: new Date()
            };

            // Create parallel test campaigns for each untested keyword
            for (const keyword of untestedKeywords) {
                try {
                    console.log(`[ScraperIntegration] Creating test campaign for keyword "${keyword.keyword}"`);

                    // Create small test campaign
                    const campaign = await this.createScrapingCampaign(workflow, keyword, testSize);

                    testResults.campaigns_created.push({
                        keyword_id: keyword.id,
                        keyword: keyword.keyword,
                        campaign_id: campaign.id,
                        test_size: testSize
                    });

                    // Small delay to avoid overwhelming the queue
                    await new Promise(resolve => setTimeout(resolve, 500));

                } catch (error) {
                    console.error(`[ScraperIntegration] Failed to create test campaign for "${keyword.keyword}":`, error);
                }
            }

            console.log(`[ScraperIntegration] Parallel testing started: ${testResults.campaigns_created.length} test campaigns created`);

            return testResults;

        } catch (error) {
            console.error(`[ScraperIntegration] Error running parallel keyword tests:`, error);
            throw error;
        }
    }

    /**
     * Check if workflow has untested keywords that should be tested in parallel
     * @param {string} workflowId - Workflow UUID
     * @returns {Promise<Object>} Analysis of untested keywords
     */
    async analyzeUntestedKeywords(workflowId) {
        try {
            // Get all keywords for this workflow
            const { data: keywords } = await supabase
                .from('workflow_keywords')
                .select('*')
                .eq('workflow_id', workflowId)
                .eq('status', 'active');

            if (!keywords || keywords.length === 0) {
                return {
                    has_untested: false,
                    untested_count: 0,
                    untested_keywords: [],
                    recommendation: 'No active keywords found'
                };
            }

            // Find keywords with no performance history
            const untestedKeywords = keywords.filter(k => (k.campaigns_created || 0) === 0);

            const shouldRunParallelTests = untestedKeywords.length > 2;

            return {
                has_untested: untestedKeywords.length > 0,
                untested_count: untestedKeywords.length,
                untested_keywords: untestedKeywords,
                should_run_parallel_tests: shouldRunParallelTests,
                recommendation: shouldRunParallelTests
                    ? `Run parallel tests for ${untestedKeywords.length} untested keywords to gather performance data`
                    : untestedKeywords.length > 0
                        ? `${untestedKeywords.length} untested keyword(s) - can test sequentially`
                        : 'All keywords have performance history'
            };

        } catch (error) {
            console.error(`[ScraperIntegration] Error analyzing untested keywords:`, error);
            throw error;
        }
    }
}

// Singleton instance
const scraperIntegration = new ScraperIntegration();

export default scraperIntegration;
