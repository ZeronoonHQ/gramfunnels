import Bull from 'bull';
import { JobRouter } from './jobRouter.js';
import { supabase } from '../../config/supabase.js';

export class OrchestratorService {
    constructor() {
        this.jobRouter = new JobRouter();
        this.scalingConfig = {
            targetQueueDepth: 10, // Target jobs per worker
            minWorkers: 1,
            maxWorkers: 10,
            scaleUpThreshold: 20, // Scale up when queue depth > this
            scaleDownThreshold: 5, // Scale down when queue depth < this
            cooldownPeriod: 300000, // 5 minutes between scaling actions
        };
        
        this.lastScalingAction = 0;
        this.currentWorkers = parseInt(process.env.WORKER_SCALE_TARGET) || 2;
        
        // Start monitoring
        this.startQueueMonitoring();
    }

    /**
     * Process campaign and route jobs to appropriate workers
     */
    async processCampaign(campaignId, runImmediately = false) {
        console.log(`[Orchestrator] Processing campaign ${campaignId}, runImmediately: ${runImmediately}`);

        try {
            // Get campaign with all related data
            const { data: campaign, error } = await supabase
                .from('campaigns')
                .select(`
                    *,
                    social_accounts!inner(*),
                    campaign_leads(*),
                    message_templates(*)
                `)
                .eq('id', campaignId)
                .single();

            if (error || !campaign) {
                throw new Error(`Campaign ${campaignId} not found`);
            }

            const account = campaign.social_accounts;
            const leads = campaign.campaign_leads || [];
            const templates = campaign.message_templates || [];

            if (leads.length === 0) {
                throw new Error('No leads found for campaign');
            }

            if (templates.length === 0) {
                throw new Error('No message templates found for campaign');
            }

            console.log(`[Orchestrator] Campaign ${campaignId}: ${leads.length} leads, ${templates.length} templates`);

            // Update campaign status
            await supabase
                .from('campaigns')
                .update({
                    status: 'running',
                    started_at: new Date().toISOString()
                })
                .eq('id', campaignId);

            // Process each lead
            const jobResults = [];
            for (const lead of leads) {
                try {
                    const jobResult = await this.processLeadForCampaign(
                        campaign,
                        lead,
                        templates,
                        runImmediately
                    );
                    jobResults.push(jobResult);
                } catch (error) {
                    console.error(`[Orchestrator] Error processing lead ${lead.username}:`, error);
                    jobResults.push({
                        success: false,
                        leadId: lead.id,
                        username: lead.username,
                        error: error.message
                    });
                }
            }

            const successfulJobs = jobResults.filter(r => r.success);
            const failedJobs = jobResults.filter(r => !r.success);

            console.log(`[Orchestrator] Campaign ${campaignId} processed: ${successfulJobs.length} successful, ${failedJobs.length} failed`);

            return {
                success: true,
                campaignId,
                jobsCreated: successfulJobs.length,
                jobsFailed: failedJobs.length,
                results: jobResults
            };

        } catch (error) {
            console.error(`[Orchestrator] Error processing campaign ${campaignId}:`, error);

            // Update campaign status to failed
            await supabase
                .from('campaigns')
                .update({
                    status: 'failed',
                    error_message: error.message,
                    updated_at: new Date().toISOString()
                })
                .eq('id', campaignId);

            return {
                success: false,
                campaignId,
                error: error.message
            };
        }
    }

    async processLeadForCampaign(campaign, lead, templates, runImmediately) {
        const account = campaign.social_accounts;
        
        // Select appropriate template
        const template = this.selectTemplateForLead(templates, lead, 'initial');
        
        if (!template) {
            throw new Error(`No suitable template found for lead ${lead.username}`);
        }

        // Prepare message content
        const variables = {
            firstname: lead.profile_data?.first_name || '',
            username: lead.username
        };

        const messageContent = template.content
            .replace(/{firstname}/gi, variables.firstname || variables.username)
            .replace(/{username}/gi, variables.username);

        // Calculate delay if not running immediately
        let delay = 0;
        if (!runImmediately) {
            // Spread messages over time to avoid rate limiting
            delay = this.calculateMessageDelay(campaign, lead);
        }

        // Route job through JobRouter
        const routingResult = await this.jobRouter.routeDMJob(
            campaign.user_id,
            account.id,
            lead.username,
            messageContent,
            variables,
            campaign.id
        );

        if (!routingResult.success) {
            throw new Error(`Job routing failed: ${routingResult.error}`);
        }

        // Create schedule entry for tracking
        const { data: scheduleEntry } = await supabase
            .from('campaign_schedule')
            .insert({
                campaign_id: campaign.id,
                lead_id: lead.id,
                message_type: 'initial',
                scheduled_for: runImmediately ? 
                    new Date().toISOString() : 
                    new Date(Date.now() + delay).toISOString(),
                status: 'queued'
            })
            .select()
            .single();

        return {
            success: true,
            leadId: lead.id,
            username: lead.username,
            jobId: routingResult.jobId,
            queue: routingResult.queue,
            scheduleId: scheduleEntry?.id,
            delay: delay
        };
    }

    selectTemplateForLead(templates, lead, messageType) {
        const matchingTemplates = templates.filter(t => 
            t.template_type === messageType && t.content.trim().length > 0
        );

        if (matchingTemplates.length === 0) {
            return null;
        }

        // For initial messages, check if lead has first name
        if (messageType === 'initial') {
            const hasFirstName = lead.profile_data?.first_name;
            
            if (!hasFirstName) {
                // Try to find fallback template
                const fallbackTemplate = templates.find(t =>
                    (t.template_type === 'fallback' || t.template_type === 'no_firstname') &&
                    t.content.trim().length > 0
                );
                
                if (fallbackTemplate) {
                    return fallbackTemplate;
                }
            }
        }

        // Random selection from matching templates
        return matchingTemplates[Math.floor(Math.random() * matchingTemplates.length)];
    }

    calculateMessageDelay(campaign, lead, baseDelay = 0) {
        // Spread messages over configured time period
        const schedule = campaign.schedule || {};
        const spreadHours = schedule.spreadHours || 8; // Default 8 hour spread
        
        // Random delay within the spread period
        const maxDelay = spreadHours * 60 * 60 * 1000; // Convert to milliseconds
        const randomDelay = Math.random() * maxDelay;
        
        // Add priority-based adjustment
        const priority = lead.priority || 0;
        const priorityAdjustment = priority * 1000 * 60; // Higher priority = less delay
        
        return Math.max(baseDelay, randomDelay - priorityAdjustment);
    }

    /**
     * Start queue monitoring for auto-scaling
     */
    startQueueMonitoring() {
        setInterval(async () => {
            await this.monitorAndScale();
        }, 60000); // Check every minute

        console.log('[Orchestrator] Started queue monitoring for auto-scaling');
    }

    async monitorAndScale() {
        try {
            const queueStats = await this.jobRouter.getQueueStats();
            
            // Calculate total pending jobs across all queues
            let totalPending = 0;
            let totalActive = 0;
            
            Object.values(queueStats).forEach(stats => {
                if (stats.waiting !== undefined && stats.active !== undefined) {
                    totalPending += stats.waiting;
                    totalActive += stats.active;
                }
            });

            const totalJobs = totalPending + totalActive;
            const jobsPerWorker = this.currentWorkers > 0 ? totalJobs / this.currentWorkers : totalJobs;

            console.log(`[Orchestrator] Queue depth: ${totalJobs} jobs, ${this.currentWorkers} workers, ${jobsPerWorker.toFixed(1)} jobs/worker`);

            // Check if scaling action is needed and cooldown period has passed
            const now = Date.now();
            if (now - this.lastScalingAction < this.scalingConfig.cooldownPeriod) {
                return;
            }

            // Scale up logic
            if (totalJobs > this.scalingConfig.scaleUpThreshold && 
                this.currentWorkers < this.scalingConfig.maxWorkers) {
                
                const newWorkerCount = Math.min(
                    this.scalingConfig.maxWorkers,
                    Math.ceil(totalJobs / this.scalingConfig.targetQueueDepth)
                );

                if (newWorkerCount > this.currentWorkers) {
                    console.log(`[Orchestrator] Scaling UP: ${this.currentWorkers} -> ${newWorkerCount} workers`);
                    await this.scaleWorkers(newWorkerCount);
                }
            }
            
            // Scale down logic
            else if (totalJobs < this.scalingConfig.scaleDownThreshold && 
                     this.currentWorkers > this.scalingConfig.minWorkers) {
                
                const newWorkerCount = Math.max(
                    this.scalingConfig.minWorkers,
                    Math.ceil(totalJobs / this.scalingConfig.targetQueueDepth) || 1
                );

                if (newWorkerCount < this.currentWorkers) {
                    console.log(`[Orchestrator] Scaling DOWN: ${this.currentWorkers} -> ${newWorkerCount} workers`);
                    await this.scaleWorkers(newWorkerCount);
                }
            }

        } catch (error) {
            console.error('[Orchestrator] Error during monitoring and scaling:', error);
        }
    }

    async scaleWorkers(targetCount) {
        try {
            console.log(`[Orchestrator] Scaling workers to ${targetCount}`);
            
            // In a real implementation, this would interact with Docker Swarm, Kubernetes, or ECS
            // For now, we'll log the scaling action and update our internal counter
            
            // TODO: Implement actual scaling logic
            // Examples:
            // - Docker Swarm: docker service scale gramfunnels-worker=${targetCount}
            // - Kubernetes: kubectl scale deployment gramfunnels-worker --replicas=${targetCount}
            // - ECS: aws ecs update-service --service gramfunnels-worker --desired-count ${targetCount}
            
            this.currentWorkers = targetCount;
            this.lastScalingAction = Date.now();
            
            console.log(`[Orchestrator] Worker scaling completed: ${targetCount} workers`);
            
            return { success: true, workerCount: targetCount };

        } catch (error) {
            console.error('[Orchestrator] Error scaling workers:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Process scraping campaign
     */
    async processScrapingCampaign(scrapingCampaignId) {
        console.log(`[Orchestrator] Processing scraping campaign ${scrapingCampaignId}`);

        try {
            // Get scraping campaign details
            const { data: scrapingCampaign, error } = await supabase
                .from('scraping_campaigns')
                .select('*, social_accounts!inner(*)')
                .eq('id', scrapingCampaignId)
                .single();

            if (error || !scrapingCampaign) {
                throw new Error(`Scraping campaign ${scrapingCampaignId} not found`);
            }

            const account = scrapingCampaign.social_accounts;
            const sources = scrapingCampaign.sources || {};

            // Route scraping job
            const routingResult = await this.jobRouter.routeScrapingJob(
                scrapingCampaign.user_id,
                account.id,
                {
                    sources,
                    targetCount: scrapingCampaign.target_count,
                    filters: scrapingCampaign.filters
                },
                scrapingCampaignId
            );

            if (!routingResult.success) {
                throw new Error(`Scraping job routing failed: ${routingResult.error}`);
            }

            // Update scraping campaign status
            await supabase
                .from('scraping_campaigns')
                .update({
                    status: 'queued',
                    started_at: new Date().toISOString()
                })
                .eq('id', scrapingCampaignId);

            console.log(`[Orchestrator] Scraping campaign ${scrapingCampaignId} queued successfully`);

            return {
                success: true,
                scrapingCampaignId,
                jobId: routingResult.jobId,
                queue: routingResult.queue
            };

        } catch (error) {
            console.error(`[Orchestrator] Error processing scraping campaign ${scrapingCampaignId}:`, error);

            await supabase
                .from('scraping_campaigns')
                .update({
                    status: 'failed',
                    error_message: error.message,
                    updated_at: new Date().toISOString()
                })
                .eq('id', scrapingCampaignId);

            return {
                success: false,
                scrapingCampaignId,
                error: error.message
            };
        }
    }

    /**
     * Get orchestrator statistics
     */
    async getStats() {
        const queueStats = await this.jobRouter.getQueueStats();
        
        return {
            currentWorkers: this.currentWorkers,
            targetWorkers: this.scalingConfig.targetQueueDepth,
            scalingConfig: this.scalingConfig,
            lastScalingAction: new Date(this.lastScalingAction).toISOString(),
            queueStats,
            uptime: process.uptime(),
            memory: process.memoryUsage()
        };
    }

    /**
     * Pause all jobs for a campaign
     */
    async pauseCampaignJobs(campaignId) {
        console.log(`[Orchestrator] Pausing jobs for campaign ${campaignId}`);
        
        try {
            // This would need to be implemented to remove jobs from queues
            // For now, we'll update the campaign status
            await supabase
                .from('campaigns')
                .update({
                    status: 'paused',
                    updated_at: new Date().toISOString()
                })
                .eq('id', campaignId);

            // Also pause pending scheduled messages
            await supabase
                .from('campaign_schedule')
                .update({
                    status: 'paused',
                    updated_at: new Date().toISOString()
                })
                .eq('campaign_id', campaignId)
                .eq('status', 'pending');

            return { success: true, campaignId };

        } catch (error) {
            console.error(`[Orchestrator] Error pausing campaign jobs:`, error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Shutdown orchestrator
     */
    async shutdown() {
        console.log('[Orchestrator] Shutting down...');
        await this.jobRouter.shutdown();
        console.log('[Orchestrator] Shutdown complete');
    }
}