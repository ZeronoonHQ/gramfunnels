/**
 * Recalculate all lead scores with new logic
 */

import { recalculateAllScores } from '../src/services/linkedinIntent/services/intentScoringService.js';
import { supabase } from '../src/config/supabase.js';

async function run() {
    try {
        console.log('[Recalculate] Starting score recalculation...\n');

        // Get all campaigns
        const { data: campaigns, error: campaignsError } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id, name, status');

        if (campaignsError) {
            throw campaignsError;
        }

        if (!campaigns || campaigns.length === 0) {
            console.log('No campaigns found');
            process.exit(0);
        }

        console.log(`Found ${campaigns.length} campaign(s)\n`);

        for (const campaign of campaigns) {
            console.log(`Processing campaign: ${campaign.name} (${campaign.id})`);

            const recalculated = await recalculateAllScores(campaign.id);

            console.log(`  ✓ Recalculated ${recalculated} leads`);

            // Show updated leads
            const { data: leads } = await supabase
                .from('linkedin_intent_leads')
                .select('name, intent_score, is_qualified, total_comments, total_reactions, score_breakdown')
                .eq('campaign_id', campaign.id)
                .order('intent_score', { ascending: false });

            console.log(`\n  Updated Leads (${leads?.length || 0}):`);
            if (leads && leads.length > 0) {
                leads.forEach(lead => {
                    const detailed = lead.score_breakdown?.detailed;
                    console.log(`    - ${lead.name}: Score ${lead.intent_score} (${lead.is_qualified ? 'QUALIFIED ✓' : 'not qualified'}) - ${lead.total_comments} comments, ${lead.total_reactions} reactions`);
                    if (detailed) {
                        console.log(`      Posts engaged: ${detailed.engagementsByPost?.length || 0}`);
                        if (detailed.allComments?.length > 0) {
                            console.log(`      Comments: ${detailed.allComments.length}`);
                            detailed.allComments.forEach((comment, idx) => {
                                const preview = comment.text?.substring(0, 80) || '';
                                console.log(`        ${idx + 1}. "${preview}${comment.text?.length > 80 ? '...' : ''}"`);
                            });
                        }
                        if (detailed.allReactions?.length > 0) {
                            const reactionTypes = detailed.allReactions.reduce((acc, r) => {
                                acc[r.type] = (acc[r.type] || 0) + 1;
                                return acc;
                            }, {});
                            console.log(`      Reactions: ${Object.entries(reactionTypes).map(([type, count]) => `${count}x ${type}`).join(', ')}`);
                        }
                    }
                });
            }

            console.log('');
        }

        console.log('[Recalculate] ✓ Score recalculation complete\n');
        process.exit(0);

    } catch (error) {
        console.error('[Recalculate] Error:', error);
        process.exit(1);
    }
}

run();
