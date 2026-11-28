// src/services/monitoring/healthIndicator.js - Workflow health status indicators

import { supabase } from '../../config/supabase.js';
import scraperIntegration from '../workflows/scraperIntegration.js';
import dmEngine from '../workflows/dmEngine.js';

/**
 * Health status indicators:
 * 🟢 STABLE - Everything working, pool healthy, no errors
 * 🟡 SLOW - Low yield rate or slow DM sending, but functional
 * 🔴 DEAD - Critical failure (scraper crashed, pool empty, many errors)
 * ⚫ STALE - No activity in last 30 minutes
 */

/**
 * Calculate health indicator for a workflow
 * @param {Object} workflow - Workflow object
 * @param {Object} analytics - Latest analytics snapshot (optional)
 * @returns {Promise<Object>} Health indicator with emoji, reason, and details
 */
export async function calculateHealthIndicator(workflow, analytics = null) {
    try {
        // Get latest analytics if not provided
        if (!analytics) {
            const { data: latestAnalytics } = await supabase
                .from('workflow_analytics')
                .select('*')
                .eq('workflow_id', workflow.id)
                .eq('window_type', 'realtime')
                .order('created_at', { ascending: false })
                .limit(1)
                .maybeSingle();

            analytics = latestAnalytics;
        }

        // Get last activity time
        const lastActivityAt = workflow.last_activity_at || workflow.updated_at;
        const minutesSinceActivity = getMinutesSinceLastActivity(lastActivityAt);

        // Get scraper status
        const scraperStatus = scraperIntegration.getScraperStatus(workflow.id);

        // Get DM engine status
        const dmEngineStatus = dmEngine.activeEngines?.get(workflow.id);

        // Get pool health
        const { data: poolHealth } = await supabase
            .from('workflow_lead_pool')
            .select('current_size')
            .eq('workflow_id', workflow.id)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

        const poolSize = poolHealth?.current_size || 0;

        // ⚫ STALE: No activity in last 30 minutes
        if (minutesSinceActivity > 30 && workflow.status === 'running') {
            return {
                indicator: '⚫',
                emoji: '⚫',
                status: 'stale',
                reason: 'No activity in 30+ minutes',
                details: {
                    minutes_since_activity: minutesSinceActivity,
                    last_activity_at: lastActivityAt
                },
                severity: 'warning'
            };
        }

        // 🔴 DEAD: Pool completely empty
        if (poolSize === 0 && workflow.status === 'running') {
            return {
                indicator: '🔴',
                emoji: '🔴',
                status: 'dead',
                reason: 'Pool completely empty',
                details: {
                    pool_size: poolSize,
                    scraper_running: !!scraperStatus
                },
                severity: 'critical'
            };
        }

        // 🔴 DEAD: High error rate (>50%)
        if (analytics) {
            const totalOperations = (analytics.leads_scraped || 0) + (analytics.dms_sent || 0);
            const totalErrors = (analytics.scraping_errors || 0) + (analytics.dms_failed || 0);

            if (totalOperations > 10) { // Only check if we have enough data
                const errorRate = totalErrors / totalOperations;

                if (errorRate > 0.5) {
                    return {
                        indicator: '🔴',
                        emoji: '🔴',
                        status: 'dead',
                        reason: `High error rate (${Math.round(errorRate * 100)}%)`,
                        details: {
                            error_rate: Math.round(errorRate * 100),
                            total_operations: totalOperations,
                            total_errors: totalErrors
                        },
                        severity: 'critical'
                    };
                }
            }
        }

        // 🟡 SLOW: Low scraping yield rate
        if (scraperStatus && scraperStatus.yield_rate) {
            const yieldRate = scraperStatus.yield_rate.leadsPerHour || 0;

            if (yieldRate > 0 && yieldRate < 10) {
                return {
                    indicator: '🟡',
                    emoji: '🟡',
                    status: 'slow',
                    reason: `Low scraping yield (${yieldRate.toFixed(1)} leads/hr)`,
                    details: {
                        yield_rate: yieldRate,
                        pool_size: poolSize,
                        scraper_uptime_hours: scraperStatus.uptime_hours
                    },
                    severity: 'warning'
                };
            }
        }

        // 🟡 SLOW: Low DM sending rate
        if (analytics && analytics.avg_dm_speed > 0 && analytics.avg_dm_speed < 5) {
            return {
                indicator: '🟡',
                emoji: '🟡',
                status: 'slow',
                reason: `Low DM rate (${analytics.avg_dm_speed.toFixed(1)} DMs/hr)`,
                details: {
                    dm_rate: analytics.avg_dm_speed,
                    dms_sent: analytics.dms_sent,
                    dms_failed: analytics.dms_failed
                },
                severity: 'warning'
            };
        }

        // 🟡 SLOW: Pool getting low (< 25 leads)
        if (poolSize > 0 && poolSize < 25) {
            return {
                indicator: '🟡',
                emoji: '🟡',
                status: 'slow',
                reason: `Pool running low (${poolSize} leads remaining)`,
                details: {
                    pool_size: poolSize,
                    scraper_running: !!scraperStatus
                },
                severity: 'warning'
            };
        }

        // 🟢 STABLE: All systems operational
        return {
            indicator: '🟢',
            emoji: '🟢',
            status: 'stable',
            reason: 'All systems operational',
            details: {
                pool_size: poolSize,
                scraper_running: !!scraperStatus,
                dm_engine_running: !!dmEngineStatus,
                health_score: analytics?.health_score || null
            },
            severity: 'info'
        };

    } catch (error) {
        console.error('[HealthIndicator] Error calculating health indicator:', error);

        // Return unknown status on error
        return {
            indicator: '⚪',
            emoji: '⚪',
            status: 'unknown',
            reason: 'Error checking health',
            details: {
                error: error.message
            },
            severity: 'error'
        };
    }
}

/**
 * Get minutes since last activity
 * @param {string|Date} lastActivityAt - Last activity timestamp
 * @returns {number} Minutes since last activity
 */
function getMinutesSinceLastActivity(lastActivityAt) {
    if (!lastActivityAt) return Infinity;

    const lastActivity = new Date(lastActivityAt);
    const now = new Date();
    const diffMs = now - lastActivity;
    const diffMinutes = Math.floor(diffMs / (1000 * 60));

    return diffMinutes;
}

/**
 * Calculate batch health indicators for multiple workflows
 * @param {Array<Object>} workflows - Array of workflow objects
 * @returns {Promise<Object>} Map of workflowId -> health indicator
 */
export async function calculateBatchHealthIndicators(workflows) {
    const indicators = {};

    // Get all latest analytics in one query
    const workflowIds = workflows.map(w => w.id);

    const { data: analyticsData } = await supabase
        .from('workflow_analytics_latest')
        .select('*')
        .in('workflow_id', workflowIds);

    // Create analytics lookup map
    const analyticsMap = new Map();
    (analyticsData || []).forEach(a => {
        analyticsMap.set(a.workflow_id, a);
    });

    // Calculate indicators for each workflow
    await Promise.all(
        workflows.map(async (workflow) => {
            const analytics = analyticsMap.get(workflow.id);
            const indicator = await calculateHealthIndicator(workflow, analytics);
            indicators[workflow.id] = indicator;
        })
    );

    return indicators;
}

/**
 * Get health summary statistics for all workflows
 * @param {string} userId - User UUID (optional, for filtering)
 * @returns {Promise<Object>} Health summary statistics
 */
export async function getHealthSummaryStats(userId = null) {
    try {
        let query = supabase
            .from('workflows')
            .select('id, status, last_activity_at, updated_at');

        if (userId) {
            query = query.eq('user_id', userId);
        }

        const { data: workflows } = await query;

        if (!workflows || workflows.length === 0) {
            return {
                total: 0,
                stable: 0,
                slow: 0,
                dead: 0,
                stale: 0,
                unknown: 0
            };
        }

        // Calculate indicators for all workflows
        const indicators = await calculateBatchHealthIndicators(workflows);

        // Count by status
        const stats = {
            total: workflows.length,
            stable: 0,
            slow: 0,
            dead: 0,
            stale: 0,
            unknown: 0
        };

        Object.values(indicators).forEach(indicator => {
            const status = indicator.status;
            if (stats.hasOwnProperty(status)) {
                stats[status]++;
            } else {
                stats.unknown++;
            }
        });

        return stats;

    } catch (error) {
        console.error('[HealthIndicator] Error getting health summary stats:', error);
        return {
            total: 0,
            stable: 0,
            slow: 0,
            dead: 0,
            stale: 0,
            unknown: 0,
            error: error.message
        };
    }
}

/**
 * Get workflows by health status
 * @param {string} status - Health status: 'stable', 'slow', 'dead', or 'stale'
 * @param {string} userId - User UUID (optional)
 * @returns {Promise<Array>} Workflows with matching health status
 */
export async function getWorkflowsByHealthStatus(status, userId = null) {
    try {
        let query = supabase
            .from('workflows')
            .select('*, social_accounts(username, platform)')
            .eq('status', 'running');

        if (userId) {
            query = query.eq('user_id', userId);
        }

        const { data: workflows } = await query;

        if (!workflows || workflows.length === 0) {
            return [];
        }

        // Calculate indicators
        const indicators = await calculateBatchHealthIndicators(workflows);

        // Filter by health status
        const matching = workflows.filter(workflow => {
            const indicator = indicators[workflow.id];
            return indicator && indicator.status === status;
        });

        // Enrich with health indicator
        return matching.map(workflow => ({
            ...workflow,
            health_indicator: indicators[workflow.id]
        }));

    } catch (error) {
        console.error('[HealthIndicator] Error getting workflows by health status:', error);
        return [];
    }
}

export default {
    calculateHealthIndicator,
    calculateBatchHealthIndicators,
    getHealthSummaryStats,
    getWorkflowsByHealthStatus
};
