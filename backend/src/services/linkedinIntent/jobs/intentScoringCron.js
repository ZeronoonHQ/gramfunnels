/**
 * Intent Scoring Cron Job
 *
 * Processes unprocessed events and calculates intent scores
 * Runs every 10 minutes
 * Direct processing (no watcher account needed)
 */

import cron from 'node-cron';
import { supabase } from '../../../config/supabase.js';
import { CONFIG } from '../config.js';
import { processUnprocessedEvents } from '../services/intentScoringService.js';

/**
 * Start intent scoring cron job
 */
export function startIntentScoringCron() {
    const cronSchedule = CONFIG.INTENT_SCORING_CRON; // Every 10 minutes

    const task = cron.schedule(cronSchedule, async () => {
        console.log('[IntentScoringCron] Starting intent scoring batch...');

        try {
            // Get all active campaigns
            const { data: campaigns, error } = await supabase
                .from('linkedin_intent_campaigns')
                .select('id, name')
                .eq('status', CONFIG.CAMPAIGN_STATUS.ACTIVE);

            if (error) {
                console.error('[IntentScoringCron] Error fetching campaigns:', error);
                return;
            }

            if (!campaigns || campaigns.length === 0) {
                console.log('[IntentScoringCron] No active campaigns');
                return;
            }

            console.log(`[IntentScoringCron] Processing ${campaigns.length} active campaign(s)...`);

            let totalEventsProcessed = 0;
            let totalLeadsUpdated = 0;
            let totalLeadsQualified = 0;

            // Process each campaign
            for (const campaign of campaigns) {
                try {
                    const stats = await processUnprocessedEvents(
                        campaign.id,
                        CONFIG.INTENT_SCORING_BATCH_SIZE
                    );

                    if (stats.eventsProcessed > 0) {
                        totalEventsProcessed += stats.eventsProcessed;
                        totalLeadsUpdated += stats.leadsUpdated;
                        totalLeadsQualified += stats.leadsQualified;

                        console.log(
                            `[IntentScoringCron] ✓ ${campaign.name}: ` +
                            `${stats.eventsProcessed} events processed, ` +
                            `${stats.leadsUpdated} leads updated, ` +
                            `${stats.leadsQualified} qualified`
                        );
                    }

                } catch (campaignError) {
                    console.error(
                        `[IntentScoringCron] Error scoring campaign ${campaign.id}:`,
                        campaignError.message
                    );
                }
            }

            if (totalEventsProcessed > 0) {
                // Update campaign stats
                for (const campaign of campaigns) {
                    const { data: leadCount } = await supabase
                        .from('linkedin_intent_leads')
                        .select('id', { count: 'exact', head: true })
                        .eq('campaign_id', campaign.id);

                    await supabase
                        .from('linkedin_intent_campaigns')
                        .update({
                            total_leads_generated: leadCount?.count || 0,
                            updated_at: new Date().toISOString()
                        })
                        .eq('id', campaign.id);
                }

                console.log(
                    `[IntentScoringCron] ✅ Batch complete: ` +
                    `${totalEventsProcessed} events processed, ` +
                    `${totalLeadsUpdated} leads updated, ` +
                    `${totalLeadsQualified} newly qualified ` +
                    `across ${campaigns.length} campaign(s)`
                );
            } else {
                console.log('[IntentScoringCron] No unprocessed events');
            }

        } catch (error) {
            console.error('[IntentScoringCron] Fatal error:', error);
        }
    }, {
        scheduled: true,
        timezone: "UTC"
    });

    console.log('[IntentScoringCron] ✓ Started (runs every 10 minutes)');

    return task;
}

/**
 * Stop intent scoring cron job
 */
export function stopIntentScoringCron(task) {
    if (task) {
        task.stop();
        console.log('[IntentScoringCron] Stopped');
    }
}

export default {
    startIntentScoringCron,
    stopIntentScoringCron
};
