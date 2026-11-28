// src/services/monitoring/alerting.js - Health-based alerting and notifications

import { supabase } from '../../config/supabase.js';
import healthIndicator from './healthIndicator.js';

/**
 * AlertingService monitors workflow health and sends notifications
 * when critical thresholds are reached
 *
 * Alert Levels:
 * - CRITICAL: 🔴 DEAD or ⚫ STALE status
 * - WARNING: 🟡 SLOW status
 * - INFO: 🟢 STABLE recovery
 */
class AlertingService {
    constructor() {
        this.checkInterval = null;
        this.checkIntervalMs = 5 * 60 * 1000; // 5 minutes
        this.alertCooldownMs = 60 * 60 * 1000; // 1 hour cooldown between alerts
        this.lastAlerts = new Map(); // workflowId -> { status, timestamp }
    }

    /**
     * Start automatic health monitoring and alerting
     * @returns {void}
     */
    startMonitoring() {
        if (this.checkInterval) {
            console.log('[Alerting] Monitoring already running');
            return;
        }

        console.log('[Alerting] Starting health monitoring (every 5 minutes)');

        // Check immediately
        this.checkAllWorkflows();

        // Then every 5 minutes
        this.checkInterval = setInterval(() => {
            this.checkAllWorkflows();
        }, this.checkIntervalMs);
    }

    /**
     * Stop monitoring
     * @returns {void}
     */
    stopMonitoring() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
            console.log('[Alerting] Stopped health monitoring');
        }
    }

    /**
     * Check all running workflows and send alerts
     * @returns {Promise<void>}
     */
    async checkAllWorkflows() {
        try {
            // Get all running workflows
            const { data: workflows, error } = await supabase
                .from('workflows')
                .select(`
                    id,
                    name,
                    status,
                    last_activity_at,
                    updated_at,
                    user_id,
                    social_accounts (
                        id,
                        username,
                        platform
                    )
                `)
                .eq('status', 'running');

            if (error) {
                throw new Error(`Failed to fetch workflows: ${error.message}`);
            }

            if (!workflows || workflows.length === 0) {
                console.log('[Alerting] No running workflows to monitor');
                return;
            }

            console.log(`[Alerting] Checking health for ${workflows.length} workflows`);

            // Calculate health indicators
            const indicators = await healthIndicator.calculateBatchHealthIndicators(workflows);

            // Check each workflow for alert conditions
            for (const workflow of workflows) {
                const indicator = indicators[workflow.id];
                if (!indicator) continue;

                await this.checkWorkflowHealth(workflow, indicator);
            }

        } catch (error) {
            console.error('[Alerting] Error checking workflows:', error);
        }
    }

    /**
     * Check single workflow health and send alerts if needed
     * @param {Object} workflow - Workflow object
     * @param {Object} indicator - Health indicator
     * @returns {Promise<void>}
     */
    async checkWorkflowHealth(workflow, indicator) {
        try {
            const { status, severity } = indicator;

            // Check if we should alert based on status
            const shouldAlert = this.shouldSendAlert(workflow.id, status, severity);

            if (!shouldAlert) {
                return;
            }

            // Send appropriate alert
            if (status === 'dead') {
                await this.sendCriticalAlert(workflow, indicator);
            } else if (status === 'stale') {
                await this.sendStaleAlert(workflow, indicator);
            } else if (status === 'slow') {
                await this.sendWarningAlert(workflow, indicator);
            } else if (status === 'stable') {
                // Check if previously had issues and now recovered
                const lastAlert = this.lastAlerts.get(workflow.id);
                if (lastAlert && ['dead', 'stale', 'slow'].includes(lastAlert.status)) {
                    await this.sendRecoveryAlert(workflow, indicator);
                }
            }

            // Update last alert tracking
            this.lastAlerts.set(workflow.id, {
                status,
                timestamp: Date.now()
            });

        } catch (error) {
            console.error(`[Alerting] Error checking workflow ${workflow.id}:`, error);
        }
    }

    /**
     * Determine if alert should be sent (cooldown + status change logic)
     * @param {string} workflowId - Workflow UUID
     * @param {string} currentStatus - Current health status
     * @param {string} severity - Alert severity
     * @returns {boolean} True if should send alert
     */
    shouldSendAlert(workflowId, currentStatus, severity) {
        const lastAlert = this.lastAlerts.get(workflowId);

        // No previous alert - send for critical/warning
        if (!lastAlert) {
            return ['critical', 'warning'].includes(severity);
        }

        // Status changed - always send
        if (lastAlert.status !== currentStatus) {
            return true;
        }

        // Same status - check cooldown
        const timeSinceLastAlert = Date.now() - lastAlert.timestamp;
        if (timeSinceLastAlert < this.alertCooldownMs) {
            return false; // Still in cooldown
        }

        // Cooldown expired - resend if still critical/warning
        return ['critical', 'warning'].includes(severity);
    }

    /**
     * Send critical alert (🔴 DEAD status)
     * @param {Object} workflow - Workflow object
     * @param {Object} indicator - Health indicator
     * @returns {Promise<void>}
     */
    async sendCriticalAlert(workflow, indicator) {
        const alert = {
            workflow_id: workflow.id,
            workflow_name: workflow.name,
            account_username: workflow.social_accounts?.username,
            alert_type: 'critical',
            health_status: 'dead',
            health_emoji: '🔴',
            reason: indicator.reason,
            details: indicator.details,
            timestamp: new Date().toISOString()
        };

        console.log(`[Alerting] 🔴 CRITICAL: Workflow "${workflow.name}" is DEAD - ${indicator.reason}`);

        // Store alert in database
        await this.storeAlert(alert);

        // Send notification (email, Slack, etc.)
        await this.sendNotification(workflow.user_id, alert);
    }

    /**
     * Send stale alert (⚫ STALE status)
     * @param {Object} workflow - Workflow object
     * @param {Object} indicator - Health indicator
     * @returns {Promise<void>}
     */
    async sendStaleAlert(workflow, indicator) {
        const alert = {
            workflow_id: workflow.id,
            workflow_name: workflow.name,
            account_username: workflow.social_accounts?.username,
            alert_type: 'critical',
            health_status: 'stale',
            health_emoji: '⚫',
            reason: indicator.reason,
            details: indicator.details,
            timestamp: new Date().toISOString()
        };

        console.log(`[Alerting] ⚫ CRITICAL: Workflow "${workflow.name}" is STALE - ${indicator.reason}`);

        await this.storeAlert(alert);
        await this.sendNotification(workflow.user_id, alert);
    }

    /**
     * Send warning alert (🟡 SLOW status)
     * @param {Object} workflow - Workflow object
     * @param {Object} indicator - Health indicator
     * @returns {Promise<void>}
     */
    async sendWarningAlert(workflow, indicator) {
        const alert = {
            workflow_id: workflow.id,
            workflow_name: workflow.name,
            account_username: workflow.social_accounts?.username,
            alert_type: 'warning',
            health_status: 'slow',
            health_emoji: '🟡',
            reason: indicator.reason,
            details: indicator.details,
            timestamp: new Date().toISOString()
        };

        console.log(`[Alerting] 🟡 WARNING: Workflow "${workflow.name}" is SLOW - ${indicator.reason}`);

        await this.storeAlert(alert);
        // Only send notification if configured for warnings
        // await this.sendNotification(workflow.user_id, alert);
    }

    /**
     * Send recovery alert (🟢 STABLE after issues)
     * @param {Object} workflow - Workflow object
     * @param {Object} indicator - Health indicator
     * @returns {Promise<void>}
     */
    async sendRecoveryAlert(workflow, indicator) {
        const lastAlert = this.lastAlerts.get(workflow.id);

        const alert = {
            workflow_id: workflow.id,
            workflow_name: workflow.name,
            account_username: workflow.social_accounts?.username,
            alert_type: 'info',
            health_status: 'stable',
            health_emoji: '🟢',
            reason: `Recovered from ${lastAlert.status.toUpperCase()} status`,
            details: indicator.details,
            timestamp: new Date().toISOString()
        };

        console.log(`[Alerting] 🟢 INFO: Workflow "${workflow.name}" recovered to STABLE`);

        await this.storeAlert(alert);
        await this.sendNotification(workflow.user_id, alert);
    }

    /**
     * Store alert in database
     * @param {Object} alert - Alert data
     * @returns {Promise<void>}
     */
    async storeAlert(alert) {
        try {
            // Store in workflow_alerts table
            const { error } = await supabase
                .from('workflow_alerts')
                .insert({
                    workflow_id: alert.workflow_id,
                    alert_type: alert.alert_type,
                    health_status: alert.health_status,
                    reason: alert.reason,
                    details: alert.details,
                    notified_at: null // Will be updated when notification sent
                });

            if (error) {
                console.error('[Alerting] Failed to store alert:', error);
            }

        } catch (error) {
            console.error('[Alerting] Error storing alert:', error);
        }
    }

    /**
     * Send notification to user (email, Slack, etc.)
     * @param {string} userId - User UUID
     * @param {Object} alert - Alert data
     * @returns {Promise<void>}
     */
    async sendNotification(userId, alert) {
        try {
            // Get user notification preferences
            const { data: user } = await supabase
                .from('users')
                .select('email, notification_settings')
                .eq('id', userId)
                .single();

            if (!user) {
                console.log('[Alerting] User not found, skipping notification');
                return;
            }

            // Check if user wants this type of alert
            const notificationSettings = user.notification_settings || {};
            const shouldNotify = this.shouldNotifyUser(alert.alert_type, notificationSettings);

            if (!shouldNotify) {
                console.log(`[Alerting] User disabled ${alert.alert_type} notifications`);
                return;
            }

            // Send email notification
            await this.sendEmailNotification(user.email, alert);

            // Update alert as notified
            await supabase
                .from('workflow_alerts')
                .update({ notified_at: new Date().toISOString() })
                .eq('workflow_id', alert.workflow_id)
                .eq('created_at', alert.timestamp);

            console.log(`[Alerting] Notification sent to ${user.email}`);

        } catch (error) {
            console.error('[Alerting] Error sending notification:', error);
        }
    }

    /**
     * Check if user wants this type of notification
     * @param {string} alertType - Alert type (critical, warning, info)
     * @param {Object} settings - User notification settings
     * @returns {boolean} True if should notify
     */
    shouldNotifyUser(alertType, settings) {
        // Default: notify for critical, don't notify for warning/info
        const defaults = {
            critical: true,
            warning: false,
            info: true // Notify on recovery
        };

        if (!settings || !settings.workflow_alerts) {
            return defaults[alertType] ?? false;
        }

        return settings.workflow_alerts[alertType] ?? defaults[alertType] ?? false;
    }

    /**
     * Send email notification (placeholder - integrate with email service)
     * @param {string} email - User email
     * @param {Object} alert - Alert data
     * @returns {Promise<void>}
     */
    async sendEmailNotification(email, alert) {
        // TODO: Integrate with email service (SendGrid, AWS SES, etc.)
        // For now, just log

        const subject = `${alert.health_emoji} Workflow Alert: ${alert.workflow_name}`;
        const body = `
Workflow Health Alert

Workflow: ${alert.workflow_name}
Account: @${alert.account_username}
Status: ${alert.health_emoji} ${alert.health_status.toUpperCase()}
Reason: ${alert.reason}

Details:
${JSON.stringify(alert.details, null, 2)}

Timestamp: ${alert.timestamp}

---
View workflow: https://app.gramfunnels.com/workflows/${alert.workflow_id}
        `.trim();

        console.log(`[Alerting] Email notification:
To: ${email}
Subject: ${subject}
Body:
${body}
`);

        // Example integration with SendGrid:
        /*
        const sgMail = require('@sendgrid/mail');
        sgMail.setApiKey(process.env.SENDGRID_API_KEY);

        await sgMail.send({
            to: email,
            from: 'alerts@gramfunnels.com',
            subject,
            text: body,
            html: this.renderEmailHTML(alert)
        });
        */
    }

    /**
     * Get recent alerts for a workflow
     * @param {string} workflowId - Workflow UUID
     * @param {number} limit - Max results
     * @returns {Promise<Array>} Recent alerts
     */
    async getRecentAlerts(workflowId, limit = 10) {
        try {
            const { data: alerts, error } = await supabase
                .from('workflow_alerts')
                .select('*')
                .eq('workflow_id', workflowId)
                .order('created_at', { ascending: false })
                .limit(limit);

            if (error) {
                throw new Error(`Failed to fetch alerts: ${error.message}`);
            }

            return alerts || [];

        } catch (error) {
            console.error('[Alerting] Error fetching recent alerts:', error);
            return [];
        }
    }

    /**
     * Get alert summary statistics
     * @param {string} userId - User UUID (optional)
     * @param {number} hours - Time window in hours
     * @returns {Promise<Object>} Alert statistics
     */
    async getAlertStats(userId = null, hours = 24) {
        try {
            let query = supabase
                .from('workflow_alerts')
                .select('alert_type, health_status, workflow_id')
                .gte('created_at', new Date(Date.now() - hours * 60 * 60 * 1000).toISOString());

            if (userId) {
                // Join with workflows to filter by user
                query = supabase
                    .from('workflow_alerts')
                    .select(`
                        alert_type,
                        health_status,
                        workflows!inner (
                            user_id
                        )
                    `)
                    .eq('workflows.user_id', userId)
                    .gte('created_at', new Date(Date.now() - hours * 60 * 60 * 1000).toISOString());
            }

            const { data: alerts, error } = await query;

            if (error) {
                throw new Error(`Failed to fetch alert stats: ${error.message}`);
            }

            const stats = {
                total: alerts?.length || 0,
                critical: 0,
                warning: 0,
                info: 0,
                by_status: {
                    dead: 0,
                    stale: 0,
                    slow: 0,
                    stable: 0
                }
            };

            (alerts || []).forEach(alert => {
                stats[alert.alert_type]++;
                if (alert.health_status && stats.by_status.hasOwnProperty(alert.health_status)) {
                    stats.by_status[alert.health_status]++;
                }
            });

            return stats;

        } catch (error) {
            console.error('[Alerting] Error fetching alert stats:', error);
            return {
                total: 0,
                critical: 0,
                warning: 0,
                info: 0,
                by_status: { dead: 0, stale: 0, slow: 0, stable: 0 }
            };
        }
    }
}

// Export singleton instance
const alerting = new AlertingService();
export default alerting;
