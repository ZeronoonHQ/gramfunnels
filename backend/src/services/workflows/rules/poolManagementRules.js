// Pool Management Rules for Workflow Rules Engine
import { supabase } from '../../../config/supabase.js';

export default [
    {
        name: 'emergency_pool_refill',
        category: 'pool',
        severity: 'critical',
        description: 'Pool critically low (<20% of target) with no active scraper',

        condition: async (context) => {
            const { poolHealth, scraperStatus, workflow } = context;
            const targetSize = workflow.lead_pool_config?.target_pool_size || 150;
            const threshold = targetSize * 0.20;  // 20% of target

            const poolIsCritical = poolHealth.current_size < threshold && !scraperStatus?.isRunning;

            if (!poolIsCritical) {
                return { triggered: false };
            }

            // Add throttling: Check last emergency refill time to prevent spam
            const { data: recentRefills } = await supabase
                .from('workflow_state_history')
                .select('created_at')
                .eq('workflow_id', workflow.id)
                .eq('state_key', 'emergency_pool_refill')
                .order('created_at', { ascending: false })
                .limit(1);

            if (recentRefills && recentRefills.length > 0) {
                const lastRefillTime = new Date(recentRefills[0].created_at);
                const timeSinceLastRefill = Date.now() - lastRefillTime.getTime();
                const minRefillInterval = 5 * 60 * 1000;  // 5 minutes minimum between refills

                if (timeSinceLastRefill < minRefillInterval) {
                    const waitMinutes = Math.ceil((minRefillInterval - timeSinceLastRefill) / 60000);
                    console.log(`[Rule:emergency_pool_refill] Throttled for workflow ${workflow.id}, wait ${waitMinutes} more minute(s)`);
                    return {
                        triggered: false,
                        throttled: true,
                        wait_minutes: waitMinutes
                    };
                }
            }

            return {
                triggered: true,
                current_size: poolHealth.current_size,
                threshold: threshold,
                scraper_running: scraperStatus?.isRunning || false
            };
        },

        action: async (context) => {
            const { workflow } = context;

            // Import orchestrator dynamically to avoid circular dependencies
            const orchestrator = (await import('../orchestrator.js')).default;

            console.log(`[Rule:emergency_pool_refill] Triggering emergency refill for workflow ${workflow.id}`);

            // Record this refill attempt in state history for throttling
            await supabase.from('workflow_state_history').insert({
                workflow_id: workflow.id,
                state_key: 'emergency_pool_refill',
                state_value: { action: 'emergency_refill_triggered', timestamp: new Date().toISOString() }
            });

            const result = await orchestrator.refillPoolIfNeeded(workflow.id, workflow);

            return {
                action: 'emergency_refill_triggered',
                details: result
            };
        }
    },

    {
        name: 'consumption_exceeds_refill',
        category: 'pool',
        severity: 'warning',
        description: 'Consumption rate > refill rate for 3+ consecutive checks',

        condition: async (context) => {
            const { poolHealth, workflow } = context;

            if (poolHealth.consumption_rate_per_hour <= poolHealth.refill_rate_per_hour) {
                return { triggered: false };
            }

            // Check state history
            const { data: recentStates } = await supabase
                .from('workflow_state_history')
                .select('*')
                .eq('workflow_id', workflow.id)
                .eq('state_key', 'consumption_exceeds_refill')
                .gte('created_at', new Date(Date.now() - 3 * 60 * 1000).toISOString());  // Last 3 minutes

            return {
                triggered: recentStates && recentStates.length >= 2,  // 3 consecutive (2 previous + this one)
                consumption_rate: poolHealth.consumption_rate_per_hour,
                refill_rate: poolHealth.refill_rate_per_hour,
                consecutive_count: (recentStates?.length || 0) + 1
            };
        },

        action: async (context) => {
            const { workflow } = context;

            // Import scraperIntegration dynamically to avoid circular dependencies
            const scraperIntegration = (await import('../scraperIntegration.js')).default;

            console.log(`[Rule:consumption_exceeds_refill] Increasing scraper intensity for workflow ${workflow.id}`);

            // Increase scraper target by 50%
            const result = await scraperIntegration.increaseIntensity(workflow.id, 1.5);

            // Update state history
            await supabase.from('workflow_state_history').insert({
                workflow_id: workflow.id,
                state_key: 'consumption_exceeds_refill',
                state_value: { action: 'intensity_increased' }
            });

            return {
                action: 'scraper_intensity_increased',
                details: { multiplier: 1.5, result }
            };
        }
    },

    {
        name: 'preemptive_refill',
        category: 'pool',
        severity: 'info',
        description: 'Pool will be empty in < 2 hours at current consumption rate',

        condition: async (context) => {
            const { poolHealth } = context;

            return {
                triggered: poolHealth.time_until_empty_hours > 0 && poolHealth.time_until_empty_hours < 2,
                time_until_empty: poolHealth.time_until_empty_hours
            };
        },

        action: async (context) => {
            const { workflow } = context;

            // Import orchestrator dynamically to avoid circular dependencies
            const orchestrator = (await import('../orchestrator.js')).default;

            console.log(`[Rule:preemptive_refill] Starting preemptive refill for workflow ${workflow.id}`);

            const result = await orchestrator.refillPoolIfNeeded(workflow.id, workflow);

            return {
                action: 'preemptive_refill_started',
                details: result
            };
        }
    }
];
