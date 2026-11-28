// src/services/workflows/analytics.js - Workflow analytics and metrics tracking

import { supabase } from '../../config/supabase.js';

/**
 * WorkflowAnalytics captures and stores workflow performance metrics
 * Runs every 5 minutes to create real-time snapshots
 */
class WorkflowAnalytics {
    constructor() {
        this.captureInterval = null;
        this.captureIntervalMs = 5 * 60 * 1000; // 5 minutes
    }

    /**
     * Start automatic analytics capture for all running workflows
     * @returns {void}
     */
    startAutomaticCapture() {
        if (this.captureInterval) {
            console.log('[WorkflowAnalytics] Capture already running');
            return;
        }

        console.log('[WorkflowAnalytics] Starting automatic analytics capture (every 5 minutes)');

        // Capture immediately
        this.captureAllWorkflows();

        // Then every 5 minutes
        this.captureInterval = setInterval(() => {
            this.captureAllWorkflows();
        }, this.captureIntervalMs);
    }

    /**
     * Stop automatic capture
     * @returns {void}
     */
    stopAutomaticCapture() {
        if (this.captureInterval) {
            clearInterval(this.captureInterval);
            this.captureInterval = null;
            console.log('[WorkflowAnalytics] Stopped automatic analytics capture');
        }
    }

    /**
     * Capture analytics for all running workflows
     * @returns {Promise<void>}
     */
    async captureAllWorkflows() {
        try {
            // Get all running workflows
            const { data: workflows, error } = await supabase
                .from('workflows')
                .select('id, name')
                .eq('status', 'running');

            if (error) {
                throw new Error(`Failed to fetch workflows: ${error.message}`);
            }

            if (!workflows || workflows.length === 0) {
                console.log('[WorkflowAnalytics] No running workflows to capture');
                return;
            }

            console.log(`[WorkflowAnalytics] Capturing analytics for ${workflows.length} workflows`);

            // Capture each workflow in parallel
            await Promise.all(
                workflows.map(workflow => this.captureRealtimeSnapshot(workflow.id))
            );

            console.log(`[WorkflowAnalytics] Captured analytics for ${workflows.length} workflows`);

        } catch (error) {
            console.error('[WorkflowAnalytics] Error capturing all workflows:', error);
        }
    }

    /**
     * Capture real-time analytics snapshot for a workflow
     * @param {string} workflowId - Workflow UUID
     * @returns {Promise<Object>} Captured analytics
     */
    async captureRealtimeSnapshot(workflowId) {
        try {
            const windowEnd = new Date();
            const windowStart = new Date(windowEnd.getTime() - this.captureIntervalMs);

            console.log(`[WorkflowAnalytics] Capturing snapshot for workflow ${workflowId}`);

            // Get recent scraping activity (last 5 minutes)
            const scrapingMetrics = await this.getScrapingMetrics(workflowId, windowStart, windowEnd);

            // Get recent DM activity (last 5 minutes)
            const dmMetrics = await this.getDMMetrics(workflowId, windowStart, windowEnd);

            // Get pool metrics
            const poolMetrics = await this.getPoolMetrics(workflowId, windowStart, windowEnd);

            // Get keyword metrics
            const keywordMetrics = await this.getKeywordMetrics(workflowId);

            // Calculate health score
            const healthScore = this.calculateHealthScore(workflowId, {
                pool: poolMetrics,
                dm: dmMetrics,
                scraping: scrapingMetrics,
                keywords: keywordMetrics
            });

            // Determine health status
            const healthStatus = this.determineHealthStatus(healthScore, poolMetrics, dmMetrics);

            // Store snapshot
            const { data: analytics, error } = await supabase
                .from('workflow_analytics')
                .insert({
                    workflow_id: workflowId,
                    window_start: windowStart.toISOString(),
                    window_end: windowEnd.toISOString(),
                    window_type: 'realtime',

                    // Scraping metrics
                    leads_scraped: scrapingMetrics.leads_scraped,
                    scraping_errors: scrapingMetrics.errors,
                    avg_scraping_speed: scrapingMetrics.avg_speed,
                    active_scrapers: scrapingMetrics.active_scrapers,

                    // DM metrics
                    dms_queued: dmMetrics.queued,
                    dms_sent: dmMetrics.sent,
                    dms_delivered: dmMetrics.delivered,
                    dms_failed: dmMetrics.failed,
                    dms_replied: dmMetrics.replied,
                    avg_dm_speed: dmMetrics.avg_speed,

                    // Pool metrics
                    pool_size_start: poolMetrics.size_start,
                    pool_size_end: poolMetrics.size_end,
                    pool_refills: poolMetrics.refills,
                    pool_consumptions: poolMetrics.consumptions,

                    // Keyword metrics
                    keywords_active: keywordMetrics.active,
                    keywords_generated: keywordMetrics.generated,
                    keywords_exhausted: keywordMetrics.exhausted,

                    // Health
                    health_score: healthScore,
                    health_status: healthStatus
                })
                .select()
                .single();

            if (error) {
                throw new Error(`Failed to store analytics: ${error.message}`);
            }

            console.log(`[WorkflowAnalytics] Snapshot captured for ${workflowId} (health: ${healthStatus}, score: ${healthScore})`);

            return analytics;

        } catch (error) {
            console.error(`[WorkflowAnalytics] Error capturing snapshot for ${workflowId}:`, error);
            throw error;
        }
    }

    /**
     * Get scraping metrics for time window
     * @param {string} workflowId - Workflow UUID
     * @param {Date} windowStart - Window start time
     * @param {Date} windowEnd - Window end time
     * @returns {Promise<Object>} Scraping metrics
     */
    async getScrapingMetrics(workflowId, windowStart, windowEnd) {
        try {
            // Count leads added to pool in window
            const { count: leadsScraped } = await supabase
                .from('workflow_lead_pool')
                .select('*', { count: 'exact', head: true })
                .eq('workflow_id', workflowId)
                .gte('created_at', windowStart.toISOString())
                .lte('created_at', windowEnd.toISOString());

            // Count scraping errors (campaigns that failed)
            const { count: errors } = await supabase
                .from('scraping_campaigns')
                .select('*', { count: 'exact', head: true })
                .eq('progress_data->>workflow_id', workflowId)
                .eq('status', 'failed')
                .gte('created_at', windowStart.toISOString())
                .lte('created_at', windowEnd.toISOString());

            // Calculate average scraping speed (leads per hour)
            const windowHours = (windowEnd - windowStart) / (1000 * 60 * 60);
            const avgSpeed = windowHours > 0 ? (leadsScraped || 0) / windowHours : 0;

            // Check active scrapers
            const { count: activeScrapers } = await supabase
                .from('scraping_campaigns')
                .select('*', { count: 'exact', head: true })
                .eq('progress_data->>workflow_id', workflowId)
                .eq('status', 'running');

            return {
                leads_scraped: leadsScraped || 0,
                errors: errors || 0,
                avg_speed: Math.round(avgSpeed * 10) / 10,
                active_scrapers: activeScrapers || 0
            };

        } catch (error) {
            console.error('[WorkflowAnalytics] Error getting scraping metrics:', error);
            return {
                leads_scraped: 0,
                errors: 0,
                avg_speed: 0,
                active_scrapers: 0
            };
        }
    }

    /**
     * Get DM metrics for time window
     * @param {string} workflowId - Workflow UUID
     * @param {Date} windowStart - Window start time
     * @param {Date} windowEnd - Window end time
     * @returns {Promise<Object>} DM metrics
     */
    async getDMMetrics(workflowId, windowStart, windowEnd) {
        try {
            const { data: dms } = await supabase
                .from('dm_logs')
                .select('status, created_at, sent_at')
                .eq('workflow_id', workflowId)
                .gte('created_at', windowStart.toISOString())
                .lte('created_at', windowEnd.toISOString());

            const dmArray = dms || [];

            const queued = dmArray.filter(dm => dm.status === 'queued').length;
            const sent = dmArray.filter(dm => dm.status === 'sent' || dm.status === 'delivered').length;
            const delivered = dmArray.filter(dm => dm.status === 'delivered').length;
            const failed = dmArray.filter(dm => dm.status === 'failed').length;
            const replied = dmArray.filter(dm => dm.status === 'replied').length;

            // Calculate average DM speed (DMs per hour)
            const windowHours = (windowEnd - windowStart) / (1000 * 60 * 60);
            const avgSpeed = windowHours > 0 ? sent / windowHours : 0;

            return {
                queued,
                sent,
                delivered,
                failed,
                replied,
                avg_speed: Math.round(avgSpeed * 10) / 10
            };

        } catch (error) {
            console.error('[WorkflowAnalytics] Error getting DM metrics:', error);
            return {
                queued: 0,
                sent: 0,
                delivered: 0,
                failed: 0,
                replied: 0,
                avg_speed: 0
            };
        }
    }

    /**
     * Get pool metrics
     * @param {string} workflowId - Workflow UUID
     * @param {Date} windowStart - Window start time
     * @param {Date} windowEnd - Window end time
     * @returns {Promise<Object>} Pool metrics
     */
    async getPoolMetrics(workflowId, windowStart, windowEnd) {
        try {
            // Get pool size at window start
            const { data: poolStart } = await supabase
                .from('workflow_lead_pool')
                .select('current_size')
                .eq('workflow_id', workflowId)
                .lte('created_at', windowStart.toISOString())
                .order('created_at', { ascending: false })
                .limit(1)
                .maybeSingle();

            // Get pool size at window end (current)
            const { data: poolEnd } = await supabase
                .from('workflow_lead_pool')
                .select('current_size')
                .eq('workflow_id', workflowId)
                .order('created_at', { ascending: false })
                .limit(1)
                .maybeSingle();

            // Count refills (scraping campaigns started)
            const { count: refills } = await supabase
                .from('scraping_campaigns')
                .select('*', { count: 'exact', head: true })
                .eq('progress_data->>workflow_id', workflowId)
                .gte('created_at', windowStart.toISOString())
                .lte('created_at', windowEnd.toISOString());

            // Count consumptions (DMs sent from pool)
            const { count: consumptions } = await supabase
                .from('dm_logs')
                .select('*', { count: 'exact', head: true })
                .eq('workflow_id', workflowId)
                .in('status', ['sent', 'delivered', 'failed'])
                .gte('created_at', windowStart.toISOString())
                .lte('created_at', windowEnd.toISOString());

            return {
                size_start: poolStart?.current_size || 0,
                size_end: poolEnd?.current_size || 0,
                refills: refills || 0,
                consumptions: consumptions || 0
            };

        } catch (error) {
            console.error('[WorkflowAnalytics] Error getting pool metrics:', error);
            return {
                size_start: 0,
                size_end: 0,
                refills: 0,
                consumptions: 0
            };
        }
    }

    /**
     * Get keyword metrics
     * @param {string} workflowId - Workflow UUID
     * @returns {Promise<Object>} Keyword metrics
     */
    async getKeywordMetrics(workflowId) {
        try {
            const { data: keywords } = await supabase
                .from('workflow_keywords')
                .select('status, ai_generated')
                .eq('workflow_id', workflowId);

            const keywordArray = keywords || [];

            const active = keywordArray.filter(k => k.status === 'active').length;
            const generated = keywordArray.filter(k => k.ai_generated === true).length;
            const exhausted = keywordArray.filter(k => k.status === 'exhausted').length;

            return {
                active,
                generated,
                exhausted
            };

        } catch (error) {
            console.error('[WorkflowAnalytics] Error getting keyword metrics:', error);
            return {
                active: 0,
                generated: 0,
                exhausted: 0
            };
        }
    }

    /**
     * Calculate overall health score (0-100)
     * @param {string} workflowId - Workflow UUID
     * @param {Object} metrics - All metrics
     * @returns {number} Health score 0-100
     */
    calculateHealthScore(workflowId, metrics) {
        let score = 0;

        // Pool health (25 points)
        // - Pool size > 50: 25 points
        // - Pool size 25-50: 15 points
        // - Pool size < 25: 5 points
        if (metrics.pool.size_end > 50) {
            score += 25;
        } else if (metrics.pool.size_end >= 25) {
            score += 15;
        } else if (metrics.pool.size_end > 0) {
            score += 5;
        }

        // DM success rate (25 points)
        const totalAttempts = metrics.dm.sent + metrics.dm.failed;
        if (totalAttempts > 0) {
            const successRate = metrics.dm.sent / totalAttempts;
            score += Math.round(successRate * 25);
        } else {
            score += 12; // Neutral if no DMs yet
        }

        // Keyword health (25 points)
        if (metrics.keywords.active > 5) {
            score += 25;
        } else if (metrics.keywords.active > 2) {
            score += 15;
        } else if (metrics.keywords.active > 0) {
            score += 10;
        } else {
            score += 0; // No active keywords is bad
        }

        // Error rate (25 points)
        const totalOperations = metrics.scraping.leads_scraped + metrics.scraping.errors + totalAttempts;
        if (totalOperations > 0) {
            const errorRate = (metrics.scraping.errors + metrics.dm.failed) / totalOperations;
            if (errorRate < 0.1) {
                score += 25; // < 10% errors
            } else if (errorRate < 0.3) {
                score += 15; // 10-30% errors
            } else if (errorRate < 0.5) {
                score += 5; // 30-50% errors
            }
        } else {
            score += 12; // Neutral if no operations yet
        }

        return Math.min(100, Math.max(0, score));
    }

    /**
     * Determine health status based on metrics
     * @param {number} healthScore - Health score 0-100
     * @param {Object} poolMetrics - Pool metrics
     * @param {Object} dmMetrics - DM metrics
     * @returns {string} Health status: 'stable', 'slow', 'dead', or 'stale'
     */
    determineHealthStatus(healthScore, poolMetrics, dmMetrics) {
        // STALE: No activity
        if (poolMetrics.size_end === 0 && dmMetrics.sent === 0 && dmMetrics.queued === 0) {
            return 'stale';
        }

        // DEAD: Critical failures
        if (healthScore < 30 || poolMetrics.size_end === 0) {
            return 'dead';
        }

        // SLOW: Low performance but functional
        if (healthScore < 60 || dmMetrics.avg_speed < 5) {
            return 'slow';
        }

        // STABLE: Everything working well
        return 'stable';
    }

    /**
     * Get analytics history for workflow
     * @param {string} workflowId - Workflow UUID
     * @param {string} windowType - 'realtime', 'hourly', or 'daily'
     * @param {number} limit - Max records to return
     * @returns {Promise<Array>} Analytics history
     */
    async getAnalyticsHistory(workflowId, windowType = 'realtime', limit = 100) {
        try {
            const { data: analytics, error } = await supabase
                .from('workflow_analytics')
                .select('*')
                .eq('workflow_id', workflowId)
                .eq('window_type', windowType)
                .order('created_at', { ascending: false })
                .limit(limit);

            if (error) {
                throw new Error(`Failed to get analytics history: ${error.message}`);
            }

            return analytics || [];

        } catch (error) {
            console.error('[WorkflowAnalytics] Error getting analytics history:', error);
            return [];
        }
    }
}

// Export singleton instance
const analytics = new WorkflowAnalytics();
export default analytics;
