// Rate Limit Protection Rules for Workflow Rules Engine
import { supabase } from '../../../config/supabase.js';

export default [
    {
        name: 'reduce_rate_approaching_hourly_limit',
        category: 'rate_limit',
        severity: 'warning',
        description: 'Hourly usage > 90% - reduce DM rate by 50%',

        condition: async (context) => {
            const { workflow, dmEngineStatus } = context;

            // Get hourly usage
            const { data: account } = await supabase
                .from('social_accounts')
                .select('warmup_settings')
                .eq('id', workflow.account_id)
                .single();

            const hourlyLimit = account?.warmup_settings?.currentLimits?.hourlyMessages || 10;
            const hourlyCount = dmEngineStatus?.hourly_count || 0;
            const usagePercent = (hourlyCount / hourlyLimit) * 100;

            return {
                triggered: usagePercent > 90,
                usage_percent: usagePercent,
                hourly_count: hourlyCount,
                hourly_limit: hourlyLimit
            };
        },

        action: async (context) => {
            const { workflow } = context;

            // Import dmEngine dynamically to avoid circular dependencies
            const dmEngine = (await import('../dmEngine.js')).default;

            console.log(`[Rule:reduce_rate_approaching_hourly_limit] Reducing DM rate for workflow ${workflow.id}`);

            // Reduce DM sending rate by 50%
            await dmEngine.adjustSendingRate(workflow.id, 0.5);

            return {
                action: 'dm_rate_reduced',
                details: { multiplier: 0.5 }
            };
        }
    },

    {
        name: 'pause_on_high_error_rate',
        category: 'rate_limit',
        severity: 'critical',
        description: 'Account error rate > 10% in last hour - pause for 1 hour',

        condition: async (context) => {
            const { workflow } = context;

            // Get DM logs from last hour
            const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

            const { data: dmLogs } = await supabase
                .from('dm_logs')
                .select('status')
                .eq('account_id', workflow.account_id)
                .gte('created_at', oneHourAgo.toISOString());

            if (!dmLogs || dmLogs.length === 0) {
                return { triggered: false };
            }

            const failedCount = dmLogs.filter(dm => dm.status === 'failed').length;
            const errorRate = (failedCount / dmLogs.length) * 100;

            return {
                triggered: errorRate > 10,
                error_rate: errorRate,
                failed_count: failedCount,
                total_count: dmLogs.length
            };
        },

        action: async (context) => {
            const { workflow } = context;

            // Import dmEngine dynamically to avoid circular dependencies
            const dmEngine = (await import('../dmEngine.js')).default;

            console.log(`[Rule:pause_on_high_error_rate] Pausing workflow ${workflow.id} for 1 hour`);

            // Pause workflow temporarily
            await supabase
                .from('workflows')
                .update({
                    status: 'paused',
                    resume_at: new Date(Date.now() + 60 * 60 * 1000)  // Resume in 1 hour
                })
                .eq('id', workflow.id);

            await dmEngine.stopDMEngine(workflow.id);

            // Schedule auto-resume (note: this won't persist across server restarts)
            setTimeout(async () => {
                const orchestrator = (await import('../orchestrator.js')).default;
                await orchestrator.startContinuousWorkflow(workflow.id);
            }, 60 * 60 * 1000);

            return {
                action: 'workflow_paused_temporarily',
                details: { duration_minutes: 60 }
            };
        }
    }
];
