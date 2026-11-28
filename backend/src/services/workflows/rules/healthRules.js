// Health-Based Auto-Action Rules for Workflow Rules Engine
import { supabase } from '../../../config/supabase.js';

export default [
    {
        name: 'auto_pause_dead_workflow',
        category: 'health',
        severity: 'critical',
        description: 'Workflow DEAD for 15+ minutes - auto-pause',

        condition: async (context) => {
            const { analytics, workflow } = context;

            // Get recent analytics (last 15 minutes = 3 snapshots at 5-min intervals)
            const deadSnapshots = analytics
                .filter(a => a.health_status === 'dead')
                .slice(0, 3);

            return {
                triggered: deadSnapshots.length >= 3,
                dead_duration_minutes: deadSnapshots.length * 5,
                latest_health_status: analytics[0]?.health_status
            };
        },

        action: async (context) => {
            const { workflow } = context;

            // Import dmEngine and alerting dynamically to avoid circular dependencies
            const dmEngine = (await import('../dmEngine.js')).default;
            const alerting = (await import('../../monitoring/alerting.js')).default;

            console.log(`[Rule:auto_pause_dead_workflow] Pausing workflow ${workflow.id} (DEAD for 15+ min)`);

            // Pause workflow
            await supabase
                .from('workflows')
                .update({ status: 'paused' })
                .eq('id', workflow.id);

            // Stop DM engine
            await dmEngine.stopDMEngine(workflow.id);

            // Send critical alert
            await alerting.sendCriticalAlert(workflow, 'Workflow auto-paused: DEAD status for 15+ minutes');

            return {
                action: 'workflow_paused',
                details: { reason: 'dead_for_15_minutes' }
            };
        }
    },

    {
        name: 'increase_intensity_slow_workflow',
        category: 'health',
        severity: 'warning',
        description: 'Workflow SLOW for 1+ hour - increase scraper intensity',

        condition: async (context) => {
            const { analytics } = context;

            // Get last hour (12 × 5-min snapshots)
            const slowSnapshots = analytics
                .filter(a => a.health_status === 'slow')
                .slice(0, 12);

            return {
                triggered: slowSnapshots.length >= 12,
                slow_duration_minutes: slowSnapshots.length * 5
            };
        },

        action: async (context) => {
            const { workflow } = context;

            // Import scraperIntegration dynamically to avoid circular dependencies
            const scraperIntegration = (await import('../scraperIntegration.js')).default;

            console.log(`[Rule:increase_intensity_slow_workflow] Increasing intensity for workflow ${workflow.id}`);

            const result = await scraperIntegration.increaseIntensity(workflow.id, 1.25);

            return {
                action: 'scraper_intensity_increased',
                details: { multiplier: 1.25, result }
            };
        }
    },

    {
        name: 'pause_empty_pool_failed_scraper',
        category: 'health',
        severity: 'critical',
        description: 'Pool empty for 30+ minutes AND scraper failed',

        condition: async (context) => {
            const { poolHealth, scraperStatus, workflow } = context;

            if (poolHealth.current_size > 0) {
                return { triggered: false };
            }

            // Check if pool was empty for 30+ minutes
            const { data: stateHistory } = await supabase
                .from('workflow_state_history')
                .select('*')
                .eq('workflow_id', workflow.id)
                .eq('state_key', 'pool_empty')
                .gte('created_at', new Date(Date.now() - 30 * 60 * 1000).toISOString());

            const emptyFor30Min = stateHistory && stateHistory.length >= 30;  // 30 checks over 30 min
            const scraperFailed = scraperStatus?.status === 'failed';

            return {
                triggered: emptyFor30Min && scraperFailed,
                pool_empty_duration: stateHistory?.length || 0,
                scraper_status: scraperStatus?.status
            };
        },

        action: async (context) => {
            const { workflow } = context;

            // Import dmEngine and alerting dynamically to avoid circular dependencies
            const dmEngine = (await import('../dmEngine.js')).default;
            const alerting = (await import('../../monitoring/alerting.js')).default;

            console.log(`[Rule:pause_empty_pool_failed_scraper] Pausing workflow ${workflow.id}`);

            await supabase
                .from('workflows')
                .update({ status: 'paused' })
                .eq('id', workflow.id);

            await dmEngine.stopDMEngine(workflow.id);

            await alerting.sendCriticalAlert(workflow, 'Workflow paused: Pool empty + scraper failed');

            return {
                action: 'workflow_paused',
                details: { reason: 'pool_empty_scraper_failed' }
            };
        }
    }
];
