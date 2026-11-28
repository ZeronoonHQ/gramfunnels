/**
 * Task Generator Cron Job
 *
 * Creates post discovery and engagement collection tasks for due campaigns/posts
 * Runs every 5 minutes
 * Does NOT select watcher accounts - that happens at task execution time
 */

import cron from 'node-cron';
import { supabase } from '../../../config/supabase.js';
import { CONFIG } from '../config.js';
import { intentQueue } from '../workers/intentQueueWorker.js';
import {
    checkPostsLimit,
    checkEventsLimit,
    incrementPostsChecked,
    incrementEventsCollected
} from '../services/dailyLimitsService.js';

/**
 * Start task generator cron job
 */
export function startTaskGeneratorCron() {
    const cronSchedule = CONFIG.TASK_GENERATOR_CRON; // Every 5 minutes

    const task = cron.schedule(cronSchedule, async () => {
        console.log('[TaskGeneratorCron] Starting task generation...');

        try {
            // Generate post discovery tasks
            const discoveryCount = await generatePostDiscoveryTasks();

            // Generate engagement collection tasks
            const engagementCount = await generateEngagementCollectionTasks();

            if (discoveryCount > 0 || engagementCount > 0) {
                console.log(
                    `[TaskGeneratorCron] ✓ Generated ${discoveryCount} discovery tasks and ` +
                    `${engagementCount} engagement tasks`
                );
            } else {
                console.log('[TaskGeneratorCron] No tasks to generate');
            }

        } catch (error) {
            console.error('[TaskGeneratorCron] Fatal error:', error);
        }
    }, {
        scheduled: true,
        timezone: "UTC"
    });

    console.log('[TaskGeneratorCron] ✓ Started (runs every 5 minutes)');

    return task;
}

/**
 * Generate post discovery tasks for due campaigns
 * @returns {Promise<number>} - Number of tasks generated
 */
async function generatePostDiscoveryTasks() {
    try {
        // Find active campaigns that are due for checking
        const { data: campaigns, error: campaignsError } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id, name, check_frequency_minutes, daily_max_posts_checked, daily_max_events_checked')
            .eq('status', CONFIG.CAMPAIGN_STATUS.ACTIVE)
            .lte('next_check_at', new Date().toISOString());

        if (campaignsError) {
            console.error('[TaskGeneratorCron] Error fetching campaigns:', campaignsError);
            return 0;
        }

        if (!campaigns || campaigns.length === 0) {
            return 0;
        }

        console.log(`[TaskGeneratorCron] Found ${campaigns.length} campaign(s) due for post discovery`);

        let tasksGenerated = 0;

        for (const campaign of campaigns) {
            try {
                // Check daily posts limit before generating discovery tasks
                try {
                    const postsLimitCheck = await checkPostsLimit(campaign.id, campaign);
                    if (postsLimitCheck.blocked) {
                        console.log(`[TaskGeneratorCron] Skipping campaign ${campaign.name}: ${postsLimitCheck.reason}`);
                        // Still update next_check_at so we don't re-check every 5 minutes
                        const nextCheckAt = new Date();
                        nextCheckAt.setMinutes(nextCheckAt.getMinutes() + campaign.check_frequency_minutes);
                        await supabase
                            .from('linkedin_intent_campaigns')
                            .update({ next_check_at: nextCheckAt.toISOString(), updated_at: new Date().toISOString() })
                            .eq('id', campaign.id);
                        continue;
                    }

                    const eventsLimitCheck = await checkEventsLimit(campaign.id, campaign);
                    if (eventsLimitCheck.blocked) {
                        console.log(`[TaskGeneratorCron] Skipping campaign ${campaign.name}: ${eventsLimitCheck.reason}`);
                        const nextCheckAt = new Date();
                        nextCheckAt.setMinutes(nextCheckAt.getMinutes() + campaign.check_frequency_minutes);
                        await supabase
                            .from('linkedin_intent_campaigns')
                            .update({ next_check_at: nextCheckAt.toISOString(), updated_at: new Date().toISOString() })
                            .eq('id', campaign.id);
                        continue;
                    }
                } catch (limitError) {
                    console.error(`[TaskGeneratorCron] Limit check failed for campaign ${campaign.id}:`, limitError.message);
                    // On limit-check failure, continue (don't block the pipeline)
                }

                // Get active sources for this campaign
                const { data: sources, error: sourcesError } = await supabase
                    .from('linkedin_intent_campaign_sources')
                    .select('*')
                    .eq('campaign_id', campaign.id)
                    .eq('is_active', true);

                if (sourcesError || !sources || sources.length === 0) {
                    console.log(`[TaskGeneratorCron] No active sources for campaign ${campaign.name}`);
                    continue;
                }

                // Create a task for each source
                for (const source of sources) {
                    const taskPayload = {
                        task_type: CONFIG.TASK_TYPES.POST_DISCOVERY,
                        campaign_id: campaign.id,
                        source_id: source.id,
                        source_type: source.source_type,
                        source_value: source.source_value
                    };

                    // Enqueue to Bull
                    await intentQueue.add('post_discovery', taskPayload, {
                        jobId: `discovery_${campaign.id}_${source.id}_${Date.now()}`,
                        removeOnComplete: true
                    });

                    tasksGenerated++;
                }

                // Increment posts-checked counter (one per source = one post check run)
                try {
                    await incrementPostsChecked(campaign.id, sources.length);
                } catch (incrError) {
                    console.error(`[TaskGeneratorCron] incrementPostsChecked error for ${campaign.id}:`, incrError.message);
                }

                // Update campaign next_check_at
                const nextCheckAt = new Date();
                nextCheckAt.setMinutes(nextCheckAt.getMinutes() + campaign.check_frequency_minutes);

                await supabase
                    .from('linkedin_intent_campaigns')
                    .update({
                        next_check_at: nextCheckAt.toISOString(),
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', campaign.id);

                console.log(
                    `[TaskGeneratorCron] Created ${sources.length} discovery tasks for campaign ${campaign.name} ` +
                    `(next check: ${nextCheckAt.toISOString()})`
                );

            } catch (error) {
                console.error(
                    `[TaskGeneratorCron] Error processing campaign ${campaign.id}:`,
                    error.message
                );
            }
        }

        return tasksGenerated;

    } catch (error) {
        console.error('[TaskGeneratorCron] Error generating post discovery tasks:', error);
        return 0;
    }
}

/**
 * Generate engagement collection tasks for due posts
 * @returns {Promise<number>} - Number of tasks generated
 */
async function generateEngagementCollectionTasks() {
    try {
        // Find active tracked posts that are due for checking
        const { data: posts, error: postsError } = await supabase
            .from('linkedin_intent_tracked_posts')
            .select('id, campaign_id, linkedin_post_id')
            .eq('is_active', true)
            .lte('next_check_at', new Date().toISOString())
            .limit(100); // Process max 100 posts per run to avoid overwhelming the queue

        if (postsError) {
            console.error('[TaskGeneratorCron] Error fetching posts:', postsError);
            return 0;
        }

        if (!posts || posts.length === 0) {
            return 0;
        }

        console.log(`[TaskGeneratorCron] Found ${posts.length} post(s) due for engagement collection`);

        let tasksGenerated = 0;

        for (const post of posts) {
            try {
                const taskPayload = {
                    task_type: CONFIG.TASK_TYPES.ENGAGEMENT_COLLECTION,
                    campaign_id: post.campaign_id,
                    tracked_post_id: post.id,
                    post_id: post.linkedin_post_id
                };

                // Enqueue to Bull
                await intentQueue.add('engagement_collection', taskPayload, {
                    jobId: `engagement_${post.campaign_id}_${post.id}_${Date.now()}`,
                    removeOnComplete: true
                });

                tasksGenerated++;

                // Increment events-collected counter per post scheduled
                try {
                    await incrementEventsCollected(post.campaign_id, 1);
                } catch (incrError) {
                    console.error(`[TaskGeneratorCron] incrementEventsCollected error for ${post.campaign_id}:`, incrError.message);
                }

                // Update post next_check_at immediately to prevent duplicate tasks
                const nextCheckAt = new Date();
                nextCheckAt.setMinutes(nextCheckAt.getMinutes() + CONFIG.ENGAGEMENT_CHECK_FREQUENCY_MINUTES);

                await supabase
                    .from('linkedin_intent_tracked_posts')
                    .update({
                        next_check_at: nextCheckAt.toISOString(),
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', post.id);

            } catch (error) {
                console.error(
                    `[TaskGeneratorCron] Error processing post ${post.linkedin_post_id}:`,
                    error.message
                );
            }
        }

        return tasksGenerated;

    } catch (error) {
        console.error('[TaskGeneratorCron] Error generating engagement collection tasks:', error);
        return 0;
    }
}

/**
 * Stop task generator cron job
 */
export function stopTaskGeneratorCron(task) {
    if (task) {
        task.stop();
        console.log('[TaskGeneratorCron] Stopped');
    }
}

export default {
    startTaskGeneratorCron,
    stopTaskGeneratorCron
};
