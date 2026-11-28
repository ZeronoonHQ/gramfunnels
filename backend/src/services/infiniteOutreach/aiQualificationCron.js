/**
 * AI Qualification Cron Job
 *
 * Continuously qualifies pending leads for active infinite outreach campaigns
 * Runs every 15 minutes to process unqualified leads in batches
 *
 * Purpose:
 * - Keep qualification async and non-blocking for scraping cycles
 * - Process leads in batches to minimize AI API costs
 * - Ensure qualified leads are ready for DM queueing
 */

import cron from 'node-cron';
import { supabase } from '../../config/supabase.js';
import aiQualificationService from './aiQualificationService.js';

/**
 * Start AI qualification cron job
 * Runs every 15 minutes to qualify pending leads
 */
export function startAIQualificationCron() {
    // Run every 15 minutes
    const cronSchedule = '*/15 * * * *';

    const task = cron.schedule(cronSchedule, async () => {
        console.log('[AI Qualification Cron] Starting qualification batch...');

        try {
            // Get all active campaigns with AI qualification enabled
            const { data: campaigns, error } = await supabase
                .from('infinite_outreach_campaigns')
                .select('id, name, enable_ai_qualification')
                .eq('enable_ai_qualification', true)
                .in('status', ['running', 'paused']); // Process for running and paused (so leads are ready when resumed)

            if (error) {
                console.error('[AI Qualification Cron] Error fetching campaigns:', error);
                return;
            }

            if (!campaigns || campaigns.length === 0) {
                console.log('[AI Qualification Cron] No campaigns with AI qualification enabled');
                return;
            }

            console.log(`[AI Qualification Cron] Processing ${campaigns.length} campaign(s) with AI qualification enabled...`);

            let totalQualified = 0;
            let totalRejected = 0;
            let totalProcessed = 0;

            // Process each campaign
            for (const campaign of campaigns) {
                try {
                    // Qualify up to 100 leads per campaign per run (to avoid long-running jobs)
                    const stats = await aiQualificationService.qualifyPendingLeads(campaign.id, 100);

                    if (stats.qualified > 0 || stats.rejected > 0) {
                        totalQualified += stats.qualified;
                        totalRejected += stats.rejected;
                        totalProcessed += (stats.qualified + stats.rejected);

                        console.log(
                            `[AI Qualification Cron] ✓ ${campaign.name}: ` +
                            `✅ ${stats.qualified} qualified, ` +
                            `❌ ${stats.rejected} rejected ` +
                            `(avg score: ${stats.avgScore.toFixed(1)})`
                        );
                    }

                } catch (campaignError) {
                    console.error(`[AI Qualification Cron] Error qualifying leads for campaign ${campaign.id}:`, campaignError.message);
                }
            }

            if (totalProcessed > 0) {
                console.log(
                    `[AI Qualification Cron] ✅ Batch complete: ` +
                    `${totalProcessed} leads processed (${totalQualified} qualified, ${totalRejected} rejected) ` +
                    `across ${campaigns.length} campaign(s)`
                );
            } else {
                console.log('[AI Qualification Cron] No pending leads to qualify');
            }

        } catch (error) {
            console.error('[AI Qualification Cron] Fatal error:', error);
        }
    }, {
        scheduled: true,
        timezone: "UTC" // Run in UTC to match quota reset times
    });

    console.log('[AI Qualification Cron] ✓ Started (runs every 15 minutes)');

    return task;
}

/**
 * Stop AI qualification cron job
 * @param {object} task - Cron task to stop
 */
export function stopAIQualificationCron(task) {
    if (task) {
        task.stop();
        console.log('[AI Qualification Cron] Stopped');
    }
}
