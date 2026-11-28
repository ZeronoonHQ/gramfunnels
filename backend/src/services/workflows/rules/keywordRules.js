// Keyword Performance Rules for Workflow Rules Engine
import { supabase } from '../../../config/supabase.js';

export default [
    {
        name: 'auto_exhaust_low_performing_keyword',
        category: 'keyword',
        severity: 'info',
        description: 'Keyword avg_leads < 10 for 3+ campaigns',

        condition: async (context) => {
            const { keywords } = context;

            const lowPerformingKeywords = keywords.filter(k =>
                k.campaigns_created >= 3 && k.avg_leads_per_campaign < 10
            );

            return {
                triggered: lowPerformingKeywords.length > 0,
                keywords: lowPerformingKeywords.map(k => ({
                    id: k.id,
                    keyword: k.keyword,
                    avg_leads: k.avg_leads_per_campaign,
                    campaigns: k.campaigns_created
                }))
            };
        },

        action: async (context) => {
            const { keywords } = context;

            const lowPerformingKeywords = keywords.filter(k =>
                k.campaigns_created >= 3 && k.avg_leads_per_campaign < 10
            );

            if (lowPerformingKeywords.length === 0) {
                return { action: 'none' };
            }

            for (const keyword of lowPerformingKeywords) {
                await supabase
                    .from('workflow_keywords')
                    .update({
                        status: 'exhausted',
                        exhausted_at: new Date()
                    })
                    .eq('id', keyword.id);

                console.log(`[Rule:auto_exhaust_low_performing_keyword] Exhausted keyword: ${keyword.keyword}`);
            }

            return {
                action: 'keywords_exhausted',
                details: { count: lowPerformingKeywords.length }
            };
        }
    },

    {
        name: 'emergency_ai_keyword_generation',
        category: 'keyword',
        severity: 'warning',
        description: 'All active keywords exhausted - trigger AI immediately',

        condition: async (context) => {
            const { keywords, workflow } = context;

            return {
                triggered: keywords.length === 0 && workflow.ai_enabled,
                active_keywords_count: keywords.length
            };
        },

        action: async (context) => {
            const { workflow } = context;

            // Import orchestrator dynamically to avoid circular dependencies
            const orchestrator = (await import('../orchestrator.js')).default;

            console.log(`[Rule:emergency_ai_keyword_generation] Generating keywords for workflow ${workflow.id}`);

            const result = await orchestrator.generateNewKeywords(workflow);

            return {
                action: 'ai_keywords_generated',
                details: result
            };
        }
    }
];
