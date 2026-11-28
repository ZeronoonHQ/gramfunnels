/**
 * Manual trigger for Intent Scoring
 * Processes unprocessed events to generate leads
 */

import { processUnprocessedEvents } from '../src/services/linkedinIntent/services/intentScoringService.js';
import { supabase } from '../src/config/supabase.js';

async function run() {
    try {
        console.log('[Manual Trigger] Starting intent scoring...\n');

        // Get all campaigns (including paused ones for manual trigger)
        const { data: campaigns, error: campaignsError } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id, name, status');

        if (campaignsError) {
            throw campaignsError;
        }

        if (!campaigns || campaigns.length === 0) {
            console.log('No active campaigns found');
            process.exit(0);
        }

        console.log(`Found ${campaigns.length} active campaign(s)\n`);

        for (const campaign of campaigns) {
            console.log(`Processing campaign: ${campaign.name} (${campaign.id})`);

            // Check unprocessed events count
            const { data: unprocessedEvents } = await supabase
                .from('linkedin_intent_events')
                .select('id')
                .eq('campaign_id', campaign.id)
                .eq('is_processed', false);

            console.log(`  Unprocessed events: ${unprocessedEvents?.length || 0}`);

            if (unprocessedEvents && unprocessedEvents.length > 0) {
                const result = await processUnprocessedEvents(campaign.id);
                console.log(`  ✓ Result:`, JSON.stringify(result, null, 2));

                // Show created leads
                const { data: leads } = await supabase
                    .from('linkedin_intent_leads')
                    .select('name, intent_score, is_qualified, total_comments, total_reactions')
                    .eq('campaign_id', campaign.id)
                    .order('intent_score', { ascending: false });

                console.log(`\n  Generated Leads (${leads?.length || 0}):`);
                if (leads && leads.length > 0) {
                    leads.forEach(lead => {
                        console.log(`    - ${lead.name}: Score ${lead.intent_score} (${lead.is_qualified ? 'QUALIFIED' : 'not qualified'}) - ${lead.total_comments} comments, ${lead.total_reactions} reactions`);
                    });
                }
            } else {
                console.log('  No unprocessed events');
            }

            console.log('');
        }

        console.log('[Manual Trigger] ✓ Intent scoring complete\n');
        process.exit(0);

    } catch (error) {
        console.error('[Manual Trigger] Error:', error);
        process.exit(1);
    }
}

run();
