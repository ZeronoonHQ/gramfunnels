// src/api/routes/multiPlatformCampaigns.js - Enhanced multi-platform campaign management

import express from 'express';
import { supabase } from '../../config/supabase.js';
import { authMiddleware } from '../middleware/auth.js';
import { multiPlatformWarmupService } from '../../services/multiPlatform/warmup.js';
import { JobRouter } from '../../services/multiPlatform/jobRouter.js';
import Bull from 'bull';
import emailService from '../../services/emailService.js';

const router = express.Router();

// Initialize containerized job router
const jobRouter = new JobRouter();

// Initialize message queue (legacy - for Instagram)
const messageQueue = new Bull('message-scheduling', process.env.REDIS_URL);

// Initialize Twitter DM queue (containerWorker with Playwright)
const twitterDMQueue = new Bull('twitter-dm-queue', process.env.REDIS_URL);

// Get all campaigns for user (multi-platform enhanced)
router.get('/', authMiddleware, async (req, res) => {
    try {
        const { platform, status, limit = 50, offset = 0 } = req.query;

        let query = supabase
            .from('campaigns')
            .select(`
                *,
                social_accounts!campaigns_account_id_fkey (
                    id,
                    username,
                    status,
                    profile_data,
                    platforms!social_accounts_platform_id_fkey (
                        name,
                        display_name
                    )
                ),
                lead_lists (
                    id,
                    name,
                    lead_count,
                    status
                ),
                platforms!campaigns_platform_id_fkey (
                    name,
                    display_name
                )
            `)
            .eq('user_id', req.user.id);

        // Apply filters
        if (platform) {
            query = query.eq('platforms.name', platform);
        }
        if (status) {
            query = query.eq('status', status);
        }

        const { data: campaigns, error } = await query
            .order('created_at', { ascending: false })
            .range(offset, offset + limit - 1);

        if (error) throw error;

        // Enhance campaigns with additional data
        const enhancedCampaigns = await Promise.all(
            campaigns.map(async (campaign) => {
                try {
                    // Get campaign statistics
                    const [leadsCount, messagesCount, responsesCount] = await Promise.all([
                        supabase
                            .from('campaign_leads')
                            .select('id', { count: 'exact' })
                            .eq('campaign_id', campaign.id),
                        supabase
                            .from('dm_logs')
                            .select('id', { count: 'exact' })
                            .eq('campaign_id', campaign.id)
                            .eq('status', 'sent'),
                        supabase
                            .from('dm_logs')
                            .select('id', { count: 'exact' })
                            .eq('campaign_id', campaign.id)
                            .eq('status', 'responded')
                    ]);

                    // Get daily limits for the account
                    const dailyLimits = await multiPlatformWarmupService.getDailyLimits(campaign.account_id);

                    return {
                        ...campaign,
                        // Map to frontend expected fields
                        collected_leads: leadsCount.count || 0,
                        sent_messages: messagesCount.count || 0,
                        replies: responsesCount.count || 0,
                        account_username: campaign.social_accounts?.username,
                        account_status: campaign.social_accounts?.status,
                        platform_name: campaign.platforms?.name || campaign.social_accounts?.platforms?.name,
                        platform_display_name: campaign.platforms?.display_name || campaign.social_accounts?.platforms?.display_name,
                        lead_source_type: campaign.lead_sources?.type || 'unknown',
                        lead_source_value: campaign.lead_sources?.value || '',
                        // Keep the stats object as well for backward compatibility
                        stats: {
                            leads_collected: leadsCount.count || 0,
                            messages_sent: messagesCount.count || 0,
                            responses_received: responsesCount.count || 0,
                            response_rate: messagesCount.count > 0 ? 
                                ((responsesCount.count || 0) / messagesCount.count * 100).toFixed(1) : '0.0'
                        },
                        account_limits: dailyLimits
                    };
                } catch (statsError) {
                    console.error(`Error getting stats for campaign ${campaign.id}:`, statsError);
                    return {
                        ...campaign,
                        // Map to frontend expected fields
                        collected_leads: 0,
                        sent_messages: 0,
                        replies: 0,
                        account_username: campaign.social_accounts?.username,
                        account_status: campaign.social_accounts?.status,
                        platform_name: campaign.platforms?.name || campaign.social_accounts?.platforms?.name,
                        platform_display_name: campaign.platforms?.display_name || campaign.social_accounts?.platforms?.display_name,
                        lead_source_type: campaign.lead_sources?.type || 'unknown',
                        lead_source_value: campaign.lead_sources?.value || '',
                        stats: {
                            leads_collected: 0,
                            messages_sent: 0,
                            responses_received: 0,
                            response_rate: '0.0'
                        },
                        account_limits: null
                    };
                }
            })
        );

        res.json(enhancedCampaigns);

    } catch (error) {
        console.error('Error fetching campaigns:', error);
        res.status(500).json({ error: 'Failed to fetch campaigns' });
    }
});

// Get campaign stats (aggregated statistics) - MOVED BEFORE /:id routes to fix ordering
router.get('/stats', authMiddleware, async (req, res) => {
    try {
        // Get all campaigns for the user to calculate stats
        const { data: campaigns, error: campaignsError } = await supabase
            .from('campaigns')
            .select('id, status, created_at')
            .eq('user_id', req.user.id);

        if (campaignsError) throw campaignsError;

        const campaignIds = campaigns.map(c => c.id);
        
        // Get aggregated stats in parallel
        const [leadsResult, messagesResult, responsesResult] = await Promise.all([
            // Total leads across all campaigns
            supabase
                .from('campaign_leads')
                .select('id', { count: 'exact' })
                .in('campaign_id', campaignIds),
            
            // Total messages sent across all campaigns
            supabase
                .from('dm_logs')
                .select('id', { count: 'exact' })
                .in('campaign_id', campaignIds)
                .eq('status', 'sent'),
            
            // Total responses across all campaigns
            supabase
                .from('dm_logs')
                .select('id', { count: 'exact' })
                .in('campaign_id', campaignIds)
                .eq('status', 'responded')
        ]);

        const totalCampaigns = campaigns.length;
        const activeCampaigns = campaigns.filter(c => c.status === 'running' || c.status === 'active').length;
        const totalLeads = leadsResult.count || 0;
        const totalMessages = messagesResult.count || 0;
        const totalReplies = responsesResult.count || 0;
        const avgReplyRate = totalMessages > 0 ? (totalReplies / totalMessages) * 100 : 0;

        const stats = {
            total_campaigns: totalCampaigns,
            active_campaigns: activeCampaigns,
            total_leads: totalLeads,
            total_messages: totalMessages,
            total_replies: totalReplies,
            avg_reply_rate: avgReplyRate
        };

        res.json(stats);
    } catch (error) {
        console.error('Error fetching campaign stats:', error);
        res.status(500).json({ error: 'Failed to fetch campaign stats' });
    }
});

// Get specific campaign with detailed information
router.get('/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const { data: campaign, error } = await supabase
            .from('campaigns')
            .select(`
                *,
                social_accounts!campaigns_account_id_fkey (
                    id,
                    username,
                    status,
                    profile_data,
                    platforms!social_accounts_platform_id_fkey (
                        name,
                        display_name
                    )
                ),
                lead_lists (
                    id,
                    name,
                    lead_count,
                    status
                ),
                platforms!campaigns_platform_id_fkey (
                    name,
                    display_name,
                    is_active
                ),
                message_templates (
                    id,
                    template_type,
                    template_index,
                    content
                )
            `)
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (error || !campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Get campaign leads with pagination
        const { data: leads, error: leadsError } = await supabase
            .from('campaign_leads')
            .select('*')
            .eq('campaign_id', id)
            .order('created_at', { ascending: false })
            .limit(100);

        if (leadsError) {
            console.error('Error fetching campaign leads:', leadsError);
        }

        // Get recent DM logs
        const { data: recentMessages, error: messagesError } = await supabase
            .from('dm_logs')
            .select('*')
            .eq('campaign_id', id)
            .order('sent_at', { ascending: false })
            .limit(50);

        if (messagesError) {
            console.error('Error fetching campaign messages:', messagesError);
        }

        // Get schedule information
        const { data: scheduleInfo, error: scheduleError } = await supabase
            .from('campaign_schedule')
            .select('*')
            .eq('campaign_id', id)
            .order('scheduled_for', { ascending: true })
            .limit(100);

        if (scheduleError) {
            console.error('Error fetching campaign schedule:', scheduleError);
        }

        // Get account warmup status
        let warmupStatus = null;
        try {
            warmupStatus = await multiPlatformWarmupService.getAccountWarmupStatus(campaign.account_id);
        } catch (warmupError) {
            console.error('Error getting warmup status:', warmupError);
        }

        res.json({
            ...campaign,
            leads: leads || [],
            recent_messages: recentMessages || [],
            schedule: scheduleInfo || [],
            warmup_status: warmupStatus,
            account_username: campaign.social_accounts?.username,
            platform_name: campaign.platforms?.name,
            platform_display_name: campaign.platforms?.display_name
        });

    } catch (error) {
        console.error('Error fetching campaign:', error);
        res.status(500).json({ error: 'Failed to fetch campaign details' });
    }
});

// Create new campaign (multi-platform)
router.post('/', authMiddleware, async (req, res) => {
    try {
        const {
            name,
            account_id,
            platform,
            target_count = 100,
            lead_source_type,
            lead_source_value,
            scraping_campaign_id,
            lead_list_id,
            filters = {},
            sequences = {},
            schedule = {},
            run_immediately = false
        } = req.body;

        // Validate required fields
        if (!name || !account_id || !platform) {
            return res.status(400).json({
                error: 'Name, account_id, and platform are required'
            });
        }

        // For Twitter campaigns, validate that either scraping campaign or lead list is provided
        if (platform === 'twitter' && !scraping_campaign_id && !lead_list_id && !lead_source_value) {
            return res.status(400).json({
                error: 'Either scraping_campaign_id or lead_list_id is required for Twitter campaigns'
            });
        }

        // Verify account exists and belongs to user
        const { data: account, error: accountError } = await supabase
            .from('social_accounts')
            .select('*, platforms(*)')
            .eq('id', account_id)
            .eq('user_id', req.user.id)
            .single();

        if (accountError || !account) {
            return res.status(404).json({ error: 'Account not found' });
        }

        if (account.platforms.name !== platform) {
            return res.status(400).json({ error: 'Account platform mismatch' });
        }

        // Get platform ID
        const { data: platformData, error: platformError } = await supabase
            .from('platforms')
            .select('id')
            .eq('name', platform)
            .single();

        if (platformError || !platformData) {
            return res.status(400).json({ error: 'Invalid platform' });
        }

        // Check account warmup status and daily limits
        const warmupStatus = await multiPlatformWarmupService.getAccountWarmupStatus(account_id);
        if (!warmupStatus.remainingLimits.canSendMore) {
            return res.status(400).json({ 
                error: 'Account has reached daily message limit',
                limits: warmupStatus.remainingLimits
            });
        }

        // Determine lead source type and value
        const determinedLeadSourceType = lead_source_type ||
            (lead_list_id ? 'lead_list' : 'scraping_campaign');
        const determinedLeadSourceValue = lead_list_id || scraping_campaign_id || lead_source_value;

        // Create campaign
        const { data: campaign, error: campaignError } = await supabase
            .from('campaigns')
            .insert({
                user_id: req.user.id,
                account_id,
                platform_id: platformData.id,
                name,
                status: run_immediately ? 'queued' : 'draft',
                target_count,
                lead_sources: {
                    type: determinedLeadSourceType,
                    value: determinedLeadSourceValue
                },
                filters,
                sequences,
                schedule,
                run_immediately: run_immediately ? 'yes' : 'no',
                targeting_description: `${determinedLeadSourceType}: ${determinedLeadSourceValue}`,
                created_at: new Date().toISOString()
            })
            .select()
            .single();

        if (campaignError) {
            console.error('Error creating campaign:', campaignError);
            return res.status(500).json({ error: 'Failed to create campaign' });
        }

        // Save message templates
        console.log('Sequences received:', JSON.stringify(sequences, null, 2));
        if (sequences.messages && sequences.messages.length > 0) {
            const templates = sequences.messages.map((message, index) => ({
                campaign_id: campaign.id,
                template_type: 'initial',
                template_index: index,
                content: message
            }));

            // Add follow-up templates if enabled
            if (sequences.followUpEnabled && sequences.followUpMessages) {
                const followUpTemplates = sequences.followUpMessages.map((message, index) => ({
                    campaign_id: campaign.id,
                    template_type: 'followup',
                    template_index: index,
                    content: message
                }));
                templates.push(...followUpTemplates);
            }

            // Add no-firstname template if provided
            if (sequences.noFirstnameMessage) {
                templates.push({
                    campaign_id: campaign.id,
                    template_type: 'no_firstname',
                    template_index: 0,
                    content: sequences.noFirstnameMessage
                });
            }

            const { error: templatesError } = await supabase
                .from('message_templates')
                .insert(templates);

            if (templatesError) {
                console.error('Error saving message templates:', templatesError);
            }
        }

        // If running immediately, start message scheduling from existing scraped leads or lead lists
        if (run_immediately) {
            try {
                if (platform === 'twitter') {
                    setImmediate(async () => {
                        try {
                            console.log(`Starting message scheduling for campaign ${campaign.id}`);

                            let leadsCount = 0;

                            // Copy leads based on source type
                            if (lead_list_id) {
                                // Copy leads from lead list
                                leadsCount = await copyLeadsFromLeadList(campaign.id, lead_list_id, account_id, filters);
                            } else {
                                // Copy leads from scraping campaign
                                const scrapingCampaignIdToUse = scraping_campaign_id || lead_source_value;
                                leadsCount = await copyLeadsFromScrapingCampaign(campaign.id, scrapingCampaignIdToUse, account_id, filters);
                            }

                            if (leadsCount > 0) {
                                await scheduleMessagesForTwitterCampaign(campaign.id);
                            } else {
                                throw new Error('No leads found in selected source');
                            }

                            // Update campaign status and progress message
                            console.log(`Updating campaign ${campaign.id} status to 'running'`);
                            const { data: updatedCampaign, error: statusUpdateError } = await supabase
                                .from('campaigns')
                                .update({
                                    status: 'running',
                                    progress_data: {
                                        phase: 'sending_dms',
                                        sent: 0,
                                        failed: 0,
                                        skipped: 0,
                                        total: leadsCount,
                                        message: 'Sending DMs...',
                                        updated_at: new Date().toISOString()
                                    }
                                })
                                .eq('id', campaign.id)
                                .select();

                            if (statusUpdateError) {
                                console.error(`Failed to update campaign status to 'running':`, statusUpdateError);
                                throw statusUpdateError;
                            }

                            console.log(`Campaign ${campaign.id} status successfully updated to 'running'`);

                        } catch (schedulingError) {
                            console.error('Message scheduling failed:', schedulingError);
                            await supabase
                                .from('campaigns')
                                .update({
                                    status: 'error',
                                    error_message: schedulingError.message
                                })
                                .eq('id', campaign.id);
                        }
                    });
                } else if (platform === 'instagram') {
                    setImmediate(async () => {
                        try {
                            console.log(`Starting Instagram message scheduling for campaign ${campaign.id}`);

                            let leadsCount = 0;

                            // Copy leads based on source type
                            if (lead_list_id) {
                                // Copy leads from lead list
                                leadsCount = await copyLeadsFromLeadList(campaign.id, lead_list_id, account_id, filters);
                            } else {
                                // Copy leads from scraping campaign
                                const scrapingCampaignIdToUse = scraping_campaign_id || lead_source_value;
                                leadsCount = await copyLeadsFromScrapingCampaign(campaign.id, scrapingCampaignIdToUse, account_id, filters);
                            }

                            if (leadsCount > 0) {
                                await scheduleMessagesForInstagramCampaign(campaign.id);
                            } else {
                                throw new Error('No leads found in selected source');
                            }

                            // Update campaign status and progress message
                            console.log(`Updating campaign ${campaign.id} status to 'running'`);
                            const { data: updatedCampaign, error: statusUpdateError } = await supabase
                                .from('campaigns')
                                .update({
                                    status: 'running',
                                    progress_data: {
                                        phase: 'sending_dms',
                                        sent: 0,
                                        failed: 0,
                                        skipped: 0,
                                        total: leadsCount,
                                        message: 'Sending DMs...',
                                        updated_at: new Date().toISOString()
                                    }
                                })
                                .eq('id', campaign.id)
                                .select();

                            if (statusUpdateError) {
                                console.error(`Failed to update campaign status to 'running':`, statusUpdateError);
                                throw statusUpdateError;
                            }

                            console.log(`Campaign ${campaign.id} status successfully updated to 'running'`);

                        } catch (schedulingError) {
                            console.error('Instagram scheduling failed:', schedulingError);
                            await supabase
                                .from('campaigns')
                                .update({
                                    status: 'error',
                                    error_message: schedulingError.message
                                })
                                .eq('id', campaign.id);
                        }
                    });
                }
            } catch (error) {
                console.error('Error starting campaign automation:', error);
            }
        }

        // Send email notification
        try {
            await emailService.sendDMCampaignCreatedNotification(
                {
                    id: campaign.id,
                    name: campaign.name,
                    platform: platform,
                    target_count: target_count,
                    run_immediately: run_immediately
                },
                {
                    username: account.username,
                    platform_name: account.platforms.name
                },
                req.user.email
            );
        } catch (emailError) {
            console.error('Failed to send campaign creation email:', emailError);
            // Don't fail the request if email fails
        }

        res.status(201).json({
            ...campaign,
            message: 'Campaign created successfully',
            warmup_status: warmupStatus
        });

    } catch (error) {
        console.error('Error creating campaign:', error);
        res.status(500).json({ error: 'Failed to create campaign' });
    }
});

// Update campaign
router.put('/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const updates = req.body;

        // Remove fields that shouldn't be updated directly
        delete updates.id;
        delete updates.user_id;
        delete updates.created_at;
        
        updates.updated_at = new Date().toISOString();

        const { data: campaign, error } = await supabase
            .from('campaigns')
            .update(updates)
            .eq('id', id)
            .eq('user_id', req.user.id)
            .select()
            .single();

        if (error) {
            return res.status(500).json({ error: error.message });
        }

        if (!campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        res.json(campaign);

    } catch (error) {
        console.error('Error updating campaign:', error);
        res.status(500).json({ error: 'Failed to update campaign' });
    }
});

// Launch campaign
router.post('/:id/launch', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Get campaign details
        const { data: campaign, error: campaignError } = await supabase
            .from('campaigns')
            .select(`
                *,
                social_accounts!campaigns_account_id_fkey (
                    id,
                    username,
                    status,
                    platforms!social_accounts_platform_id_fkey (
                        name,
                        display_name
                    )
                ),
                platforms!campaigns_platform_id_fkey (
                    name,
                    display_name
                )
            `)
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (campaignError || !campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        if (campaign.status !== 'draft' && campaign.status !== 'paused') {
            return res.status(400).json({ error: 'Campaign cannot be launched from current status' });
        }

        // Check account status
        if (campaign.social_accounts.status !== 'active') {
            return res.status(400).json({ error: 'Account is not active' });
        }

        // Check warmup status and limits
        const warmupStatus = await multiPlatformWarmupService.getAccountWarmupStatus(campaign.account_id);
        if (!warmupStatus.remainingLimits.canSendMore) {
            return res.status(400).json({ 
                error: 'Account has reached daily message limit',
                limits: warmupStatus.remainingLimits
            });
        }

        // Update campaign status
        const { error: updateError } = await supabase
            .from('campaigns')
            .update({ 
                status: 'queued',
                started_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            })
            .eq('id', id);

        if (updateError) {
            return res.status(500).json({ error: 'Failed to launch campaign' });
        }

        // Start message scheduling from existing scraped leads
        const platform = campaign.platforms.name;
        if (platform === 'twitter') {
            setImmediate(async () => {
                try {
                    const leadSources = campaign.lead_sources || {};
                    
                    // Copy leads from selected scraping campaign and schedule messages
                    if (leadSources.type && leadSources.value) {
                        console.log(`Starting message scheduling for campaign ${id}`);
                        const leadsCount = await copyLeadsFromScrapingCampaign(id, leadSources.value, campaign.account_id, campaign.filters || {});

                        if (leadsCount > 0) {
                            // UPDATE total_leads to match actual leads copied
                            console.log(`[Launch] Setting total_leads to ${leadsCount} for campaign ${id}`);
                            await supabase
                                .from('campaigns')
                                .update({ total_leads: leadsCount })
                                .eq('id', id);

                            await scheduleMessagesForTwitterCampaign(id);
                        } else {
                            throw new Error('No leads found in selected scraping campaign');
                        }
                    }

                    // Get total leads count for progress initialization
                    const { count: totalLeads } = await supabase
                        .from('campaign_leads')
                        .select('*', { count: 'exact', head: true })
                        .eq('campaign_id', id);

                    // Update campaign to running and initialize progress_data
                    console.log(`Updating campaign ${id} status to 'running'`);
                    const { data: updatedCampaign, error: statusUpdateError } = await supabase
                        .from('campaigns')
                        .update({
                            status: 'running',
                            progress_data: {
                                sent: 0,
                                failed: 0,
                                skipped: 0,
                                message: 'Campaign started - preparing to send DMs...',
                                current: 0,
                                total: totalLeads || 0,
                                updated_at: new Date().toISOString()
                            }
                        })
                        .eq('id', id)
                        .select();

                    if (statusUpdateError) {
                        console.error(`Failed to update campaign status to 'running':`, statusUpdateError);
                        throw statusUpdateError;
                    }

                    console.log(`Campaign ${id} status successfully updated to 'running'`);

                } catch (error) {
                    console.error('Campaign launch error:', error);
                    await supabase
                        .from('campaigns')
                        .update({ 
                            status: 'error',
                            error_message: error.message 
                        })
                        .eq('id', id);
                }
            });
        } else if (platform === 'instagram') {
            setImmediate(async () => {
                try {
                    const leadSources = campaign.lead_sources || {};

                    // Copy leads from selected scraping campaign and schedule messages
                    if (leadSources.type && leadSources.value) {
                        console.log(`Starting Instagram message scheduling for campaign ${id}`);
                        const leadsCount = await copyLeadsFromScrapingCampaign(id, leadSources.value, campaign.account_id, campaign.filters || {});

                        if (leadsCount > 0) {
                            // UPDATE total_leads to match actual leads copied
                            console.log(`[Launch] Setting total_leads to ${leadsCount} for campaign ${id}`);
                            await supabase
                                .from('campaigns')
                                .update({ total_leads: leadsCount })
                                .eq('id', id);

                            await scheduleMessagesForInstagramCampaign(id);
                        } else {
                            throw new Error('No leads found in selected scraping campaign');
                        }
                    }

                    // Get total leads count for progress initialization
                    const { count: totalLeads } = await supabase
                        .from('campaign_leads')
                        .select('*', { count: 'exact', head: true })
                        .eq('campaign_id', id);

                    // Update campaign to running and initialize progress_data
                    console.log(`Updating campaign ${id} status to 'running'`);
                    const { data: updatedCampaign, error: statusUpdateError } = await supabase
                        .from('campaigns')
                        .update({
                            status: 'running',
                            progress_data: {
                                sent: 0,
                                failed: 0,
                                skipped: 0,
                                message: 'Campaign started - preparing to send DMs...',
                                current: 0,
                                total: totalLeads || 0,
                                updated_at: new Date().toISOString()
                            }
                        })
                        .eq('id', id)
                        .select();

                    if (statusUpdateError) {
                        console.error(`Failed to update campaign status to 'running':`, statusUpdateError);
                        throw statusUpdateError;
                    }

                    console.log(`Campaign ${id} status successfully updated to 'running'`);

                } catch (error) {
                    console.error('Instagram campaign launch error:', error);
                    await supabase
                        .from('campaigns')
                        .update({
                            status: 'error',
                            error_message: error.message
                        })
                        .eq('id', id);
                }
            });
        }

        res.json({
            message: 'Campaign launched successfully',
            campaign_id: id,
            status: 'queued'
        });

    } catch (error) {
        console.error('Error launching campaign:', error);
        res.status(500).json({ error: 'Failed to launch campaign' });
    }
});

// Stop/terminate campaign
router.post('/:id/stop', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Get campaign to check status
        const { data: campaign, error: fetchError } = await supabase
            .from('campaigns')
            .select('*, total_leads, progress_data')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (fetchError || !campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        if (!['running', 'active', 'queued'].includes(campaign.status.toLowerCase())) {
            return res.status(400).json({ error: `Cannot stop campaign with status: ${campaign.status}` });
        }

        // Cancel all pending scheduled messages in campaign_schedule
        const { data: cancelledSchedules, error: cancelError } = await supabase
            .from('campaign_schedule')
            .update({
                status: 'cancelled',
                error_message: 'Campaign stopped by user',
                updated_at: new Date().toISOString()
            })
            .eq('campaign_id', id)
            .eq('status', 'pending')
            .select();

        if (cancelError) {
            console.error('Error cancelling scheduled messages:', cancelError);
        }

        console.log(`Cancelled ${cancelledSchedules?.length || 0} pending messages for campaign ${id}`);

        // Clean pending jobs from Bull queue for this campaign
        // Note: This removes waiting jobs, but active jobs will complete
        try {
            const waitingJobs = await messageQueue.getWaiting();
            const delayedJobs = await messageQueue.getDelayed();

            const jobsToRemove = [...waitingJobs, ...delayedJobs].filter(job =>
                job.data.scheduleId && cancelledSchedules?.some(s => s.id === job.data.scheduleId)
            );

            for (const job of jobsToRemove) {
                await job.remove();
            }

            console.log(`Removed ${jobsToRemove.length} jobs from queue for campaign ${id}`);
        } catch (queueError) {
            console.error('Error cleaning queue:', queueError);
        }

        // Get final stats from dm_logs before stopping
        const { data: dmLogs } = await supabase
            .from('dm_logs')
            .select('status')
            .eq('campaign_id', id);

        const stats = {
            sent: dmLogs?.filter(log => log.status === 'sent').length || 0,
            failed: dmLogs?.filter(log => log.status === 'failed').length || 0,
            skipped: dmLogs?.filter(log => log.status === 'skipped').length || 0,
            total: campaign.total_leads || 0
        };

        // Update campaign status to stopped
        const { data: updatedCampaign, error: updateError } = await supabase
            .from('campaigns')
            .update({
                status: 'stopped',
                completed_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            })
            .eq('id', id)
            .eq('user_id', req.user.id)
            .select()
            .single();

        if (updateError) {
            return res.status(500).json({ error: updateError.message });
        }

        // Send email notification
        try {
            await emailService.sendDMCampaignStoppedNotification(
                campaign,
                stats,
                req.user.email
            );
        } catch (emailError) {
            console.error('Failed to send campaign stopped email:', emailError);
            // Don't fail the request if email fails
        }

        res.json({
            message: 'Campaign stopped successfully',
            campaign_id: id,
            status: 'stopped',
            cancelled_messages: cancelledSchedules?.length || 0
        });

    } catch (error) {
        console.error('Error stopping campaign:', error);
        res.status(500).json({ error: 'Failed to stop campaign' });
    }
});

// Pause campaign
router.post('/:id/pause', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Get campaign to check status
        const { data: campaign, error: fetchError } = await supabase
            .from('campaigns')
            .select('*, total_leads, progress_data')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (fetchError || !campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        if (!['running', 'active'].includes(campaign.status.toLowerCase())) {
            return res.status(400).json({ error: `Cannot pause campaign with status: ${campaign.status}` });
        }

        // Temporarily hold pending scheduled messages
        const { data: pausedSchedules, error: pauseError } = await supabase
            .from('campaign_schedule')
            .update({
                status: 'paused',
                updated_at: new Date().toISOString()
            })
            .eq('campaign_id', id)
            .eq('status', 'pending')
            .select();

        if (pauseError) {
            console.error('Error pausing scheduled messages:', pauseError);
        }

        console.log(`Paused ${pausedSchedules?.length || 0} pending messages for campaign ${id}`);

        // Clean pending jobs from Bull queue
        try {
            const waitingJobs = await messageQueue.getWaiting();
            const delayedJobs = await messageQueue.getDelayed();

            const jobsToRemove = [...waitingJobs, ...delayedJobs].filter(job =>
                job.data.scheduleId && pausedSchedules?.some(s => s.id === job.data.scheduleId)
            );

            for (const job of jobsToRemove) {
                await job.remove();
            }

            console.log(`Removed ${jobsToRemove.length} jobs from queue for campaign ${id}`);
        } catch (queueError) {
            console.error('Error cleaning queue:', queueError);
        }

        // Get current stats from dm_logs
        const { data: dmLogs } = await supabase
            .from('dm_logs')
            .select('status')
            .eq('campaign_id', id);

        const stats = {
            sent: dmLogs?.filter(log => log.status === 'sent').length || 0,
            failed: dmLogs?.filter(log => log.status === 'failed').length || 0,
            skipped: dmLogs?.filter(log => log.status === 'skipped').length || 0,
            total: campaign.total_leads || 0
        };

        // Update campaign status
        const { data: updatedCampaign, error: updateError } = await supabase
            .from('campaigns')
            .update({
                status: 'paused',
                updated_at: new Date().toISOString()
            })
            .eq('id', id)
            .eq('user_id', req.user.id)
            .select()
            .single();

        if (updateError) {
            return res.status(500).json({ error: updateError.message });
        }

        // Send email notification
        try {
            await emailService.sendDMCampaignPausedNotification(
                campaign,
                stats,
                req.user.email
            );
        } catch (emailError) {
            console.error('Failed to send campaign paused email:', emailError);
            // Don't fail the request if email fails
        }

        res.json({
            message: 'Campaign paused successfully',
            campaign_id: id,
            status: 'paused',
            paused_messages: pausedSchedules?.length || 0
        });

    } catch (error) {
        console.error('Error pausing campaign:', error);
        res.status(500).json({ error: 'Failed to pause campaign' });
    }
});

// Resume campaign
router.post('/:id/resume', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Check warmup status before resuming
        const { data: campaign, error: campaignError } = await supabase
            .from('campaigns')
            .select('account_id, status')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (campaignError || !campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        if (campaign.status !== 'paused') {
            return res.status(400).json({ error: 'Campaign is not paused' });
        }

        const warmupStatus = await multiPlatformWarmupService.getAccountWarmupStatus(campaign.account_id);
        if (!warmupStatus.remainingLimits.canSendMore) {
            return res.status(400).json({ 
                error: 'Account has reached daily message limit',
                limits: warmupStatus.remainingLimits
            });
        }

        const { error } = await supabase
            .from('campaigns')
            .update({ 
                status: 'running',
                updated_at: new Date().toISOString()
            })
            .eq('id', id);

        if (error) {
            return res.status(500).json({ error: error.message });
        }

        res.json({ 
            message: 'Campaign resumed successfully',
            campaign_id: id,
            status: 'running'
        });

    } catch (error) {
        console.error('Error resuming campaign:', error);
        res.status(500).json({ error: 'Failed to resume campaign' });
    }
});

// Delete campaign
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Get campaign to check status
        const { data: campaign, error: campaignError } = await supabase
            .from('campaigns')
            .select('status')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (campaignError || !campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Prevent deletion of running or queued campaigns
        if (['running', 'active', 'queued'].includes(campaign.status.toLowerCase())) {
            return res.status(400).json({
                error: 'Cannot delete a running or queued campaign. Please stop it first.',
                status: campaign.status
            });
        }

        // Delete campaign (cascades to related tables)
        const { error } = await supabase
            .from('campaigns')
            .delete()
            .eq('id', id)
            .eq('user_id', req.user.id);

        if (error) {
            return res.status(500).json({ error: error.message });
        }

        res.json({ message: 'Campaign deleted successfully' });

    } catch (error) {
        console.error('Error deleting campaign:', error);
        res.status(500).json({ error: 'Failed to delete campaign' });
    }
});

// Get individual campaign stats  
router.get('/:id/stats', authMiddleware, async (req, res) => {
    try {
        const { data: campaign, error: campaignError } = await supabase
            .from('campaigns')
            .select(`
                *,
                lead_lists (
                    lead_count
                )
            `)
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (campaignError) throw campaignError;
        if (!campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Get message statistics
        const { data: messageStats } = await supabase
            .from('dm_logs')
            .select('status', { count: 'exact' })
            .eq('campaign_id', req.params.id);

        const totalMessages = messageStats?.length || 0;
        const successfulMessages = messageStats?.filter(m => m.status === 'sent').length || 0;
        const failedMessages = messageStats?.filter(m => m.status === 'failed').length || 0;

        // Get response count (placeholder - would need response tracking)
        const responseCount = campaign.response_count || 0;

        const stats = {
            campaign_id: campaign.id,
            name: campaign.name,
            status: campaign.status,
            target_count: campaign.target_count,
            messages_sent: successfulMessages,
            messages_failed: failedMessages,
            messages_pending: campaign.target_count - totalMessages,
            response_count: responseCount,
            response_rate: totalMessages > 0 ? (responseCount / totalMessages * 100).toFixed(2) : 0,
            completion_percentage: campaign.target_count > 0 ?
                (totalMessages / campaign.target_count * 100).toFixed(2) : 0,
            started_at: campaign.started_at,
            completed_at: campaign.completed_at
        };

        res.json(stats);
    } catch (error) {
        console.error('Error fetching campaign stats:', error);
        res.status(500).json({ error: 'Failed to fetch campaign stats' });
    }
});

// Get campaign analytics
router.get('/:id/analytics', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { period = '7d' } = req.query;

        // Calculate date range
        const endDate = new Date();
        const startDate = new Date();
        
        switch (period) {
            case '24h':
                startDate.setHours(startDate.getHours() - 24);
                break;
            case '7d':
                startDate.setDate(startDate.getDate() - 7);
                break;
            case '30d':
                startDate.setDate(startDate.getDate() - 30);
                break;
            default:
                startDate.setDate(startDate.getDate() - 7);
        }

        // Get campaign verification
        const { data: campaign, error: campaignError } = await supabase
            .from('campaigns')
            .select('id')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (campaignError || !campaign) {
            return res.status(404).json({ error: 'Campaign not found' });
        }

        // Get analytics data
        const [messagesData, leadsData, responseData] = await Promise.all([
            // Messages sent over time
            supabase
                .from('dm_logs')
                .select('sent_at, status')
                .eq('campaign_id', id)
                .gte('sent_at', startDate.toISOString())
                .lte('sent_at', endDate.toISOString())
                .order('sent_at'),
            
            // Leads collected over time
            supabase
                .from('campaign_leads')
                .select('collected_at, status')
                .eq('campaign_id', id)
                .gte('collected_at', startDate.toISOString())
                .lte('collected_at', endDate.toISOString())
                .order('collected_at'),
            
            // Response tracking
            supabase
                .from('dm_logs')
                .select('status')
                .eq('campaign_id', id)
                .in('status', ['sent', 'delivered', 'responded', 'failed'])
        ]);

        if (messagesData.error || leadsData.error || responseData.error) {
            throw new Error('Failed to fetch analytics data');
        }

        // Process analytics data
        const analytics = {
            summary: {
                total_leads: leadsData.data?.length || 0,
                total_messages: messagesData.data?.length || 0,
                messages_sent: messagesData.data?.filter(m => m.status === 'sent').length || 0,
                messages_failed: messagesData.data?.filter(m => m.status === 'failed').length || 0,
                responses_received: responseData.data?.filter(r => r.status === 'responded').length || 0,
                response_rate: messagesData.data?.length > 0 ? 
                    ((responseData.data?.filter(r => r.status === 'responded').length || 0) / messagesData.data.length * 100).toFixed(1) : '0.0'
            },
            timeline: {
                messages: processTimelineData(messagesData.data, 'sent_at'),
                leads: processTimelineData(leadsData.data, 'collected_at')
            },
            status_breakdown: {
                messages: processStatusBreakdown(messagesData.data),
                leads: processStatusBreakdown(leadsData.data),
                responses: processStatusBreakdown(responseData.data)
            }
        };

        res.json(analytics);

    } catch (error) {
        console.error('Error fetching campaign analytics:', error);
        res.status(500).json({ error: 'Failed to fetch analytics' });
    }
});

// Helper function to process timeline data
function processTimelineData(data, dateField) {
    if (!data || data.length === 0) return [];
    
    const timeline = {};
    data.forEach(item => {
        const date = new Date(item[dateField]).toDateString();
        timeline[date] = (timeline[date] || 0) + 1;
    });
    
    return Object.entries(timeline).map(([date, count]) => ({
        date,
        count
    })).sort((a, b) => new Date(a.date) - new Date(b.date));
}

// Helper function to process status breakdown
function processStatusBreakdown(data) {
    if (!data || data.length === 0) return {};
    
    const breakdown = {};
    data.forEach(item => {
        const status = item.status || 'new';
        breakdown[status] = (breakdown[status] || 0) + 1;
    });
    
    return breakdown;
}

// Helper function to copy scraped leads from scraping_campaign_leads to campaign_leads
async function copyScrapedLeadsToCampaign(campaignId) {
    console.log(`Copying scraped leads to campaign ${campaignId}`);
    
    try {
        // Get scraped leads from scraping_campaign_leads
        const { data: scrapedLeads, error: leadsError } = await supabase
            .from('scraping_campaign_leads')
            .select('*')
            .eq('scraping_campaign_id', campaignId)
            .eq('status', null); // Only unprocessed leads
            
        if (leadsError) {
            console.error('Error fetching scraped leads:', leadsError);
            throw leadsError;
        }
        
        if (!scrapedLeads || scrapedLeads.length === 0) {
            console.log('No scraped leads found to copy');
            return;
        }
        
        // Transform leads for campaign_leads table
        const campaignLeads = scrapedLeads.map(lead => ({
            campaign_id: campaignId,
            username: lead.username,
            source_type: lead.source_type,
            source_value: lead.source_value,
            profile_data: lead.profile_data || {},
            priority: Math.floor(Math.random() * 100),
            status: 'pending',
            collected_at: lead.collected_at || new Date().toISOString(),
            created_at: new Date().toISOString()
        }));
        
        // Insert into campaign_leads using upsert to handle duplicates
        const { error: insertError } = await supabase
            .from('campaign_leads')
            .upsert(campaignLeads, { 
                onConflict: 'campaign_id,username',
                ignoreDuplicates: true 
            });
            
        if (insertError) {
            console.error('Error inserting campaign leads:', insertError);
            throw insertError;
        }
        
        console.log(`Copied ${campaignLeads.length} leads to campaign ${campaignId}`);
        return campaignLeads.length;
        
    } catch (error) {
        console.error('Error copying scraped leads to campaign:', error);
        throw error;
    }
}

// Helper function to schedule messages for Twitter campaign
async function scheduleMessagesForTwitterCampaign(campaignId) {
    console.log(`Scheduling messages for Twitter campaign ${campaignId}`);
    
    try {
        // Get campaign leads that need to be scheduled
        const { data: leads, error: leadsError } = await supabase
            .from('campaign_leads')
            .select('*')
            .eq('campaign_id', campaignId)
            .eq('status', 'pending')
            .order('priority', { ascending: false });
            
        if (leadsError || !leads || leads.length === 0) {
            console.log('No leads found to schedule messages for');
            return;
        }
        
        const scheduledMessages = [];
        
        // Schedule messages starting now with delays between them
        for (let i = 0; i < leads.length; i++) {
            const lead = leads[i];
            // Add 30 seconds to 5 minutes between each message to avoid rate limits
            const delayMinutes = Math.random() * 4.5 + 0.5; // 0.5 to 5 minutes
            const scheduledTime = new Date(Date.now() + (i * delayMinutes * 60 * 1000));
            
            scheduledMessages.push({
                campaign_id: campaignId,
                lead_id: lead.id,
                message_type: 'initial',
                scheduled_for: scheduledTime.toISOString(),
                status: 'pending'
            });
        }
        
        // Save all scheduled messages
        if (scheduledMessages.length > 0) {
            console.log(`Inserting ${scheduledMessages.length} scheduled messages:`, scheduledMessages[0]);
            const { data: schedules, error: scheduleError } = await supabase
                .from('campaign_schedule')
                .insert(scheduledMessages)
                .select();
                
            if (scheduleError) {
                console.error('Database error inserting scheduled messages:', scheduleError);
                throw scheduleError;
            }
            
            if (!schedules || schedules.length === 0) {
                console.error('No schedules returned from database insert');
                throw new Error('Failed to create scheduled messages in database');
            }
            
            console.log(`Successfully inserted ${schedules.length} schedules:`, schedules.map(s => s.id));

            // Schedules are now automatically processed by DM Scheduler
            // DM Scheduler polls campaign_schedule table every minute and routes pending DMs through JobRouter to Fargate
            console.log(`Created ${schedules.length} DM schedules for campaign ${campaignId} - will be processed by DM Scheduler`);

            return schedules.length;
        }
        
    } catch (error) {
        console.error('Error scheduling messages for Twitter campaign:', error);
        throw error;
    }
}

/**
 * Helper function to schedule messages for Instagram campaign
 * Similar to Twitter but routes to instagram-dm-queue
 */
async function scheduleMessagesForInstagramCampaign(campaignId) {
    console.log(`Scheduling messages for Instagram campaign ${campaignId}`);

    try {
        // Get campaign leads that need to be scheduled
        const { data: leads, error: leadsError } = await supabase
            .from('campaign_leads')
            .select('*')
            .eq('campaign_id', campaignId)
            .eq('status', 'pending')
            .order('priority', { ascending: false });

        if (leadsError || !leads || leads.length === 0) {
            console.log('No leads found to schedule messages for');
            return;
        }

        const scheduledMessages = [];

        // Schedule messages with delays (2-5 minutes between messages)
        for (let i = 0; i < leads.length; i++) {
            const lead = leads[i];
            // Random delay between 2-5 minutes for each message
            const delaySeconds = Math.floor(Math.random() * (300 - 120 + 1)) + 120;
            const scheduledTime = new Date(Date.now() + (i * delaySeconds * 1000));

            // Log scheduling details
            const timeUntilDM = i === 0 ? '0 seconds (immediate)' : `${delaySeconds * i} seconds`;
            console.log(`[Schedule] Lead ${i + 1}/${leads.length}: @${lead.username}`);
            console.log(`  → Scheduled for: ${scheduledTime.toISOString()}`);
            console.log(`  → Time until DM: ${timeUntilDM}`);

            scheduledMessages.push({
                campaign_id: campaignId,
                lead_id: lead.id,
                message_type: 'initial',
                scheduled_for: scheduledTime.toISOString(),
                status: 'pending'
            });
        }

        // Save all scheduled messages
        if (scheduledMessages.length > 0) {
            console.log(`Inserting ${scheduledMessages.length} scheduled Instagram messages`);
            const { data: schedules, error: scheduleError } = await supabase
                .from('campaign_schedule')
                .insert(scheduledMessages)
                .select();

            if (scheduleError) {
                console.error('Database error inserting scheduled messages:', scheduleError);
                throw scheduleError;
            }

            if (!schedules || schedules.length === 0) {
                console.error('No schedules returned from database insert');
                throw new Error('Failed to create scheduled messages in database');
            }

            console.log(`Successfully inserted ${schedules.length} Instagram DM schedules`);
            console.log(`Created ${schedules.length} DM schedules for campaign ${campaignId} - will be processed by DM Scheduler`);

            return schedules.length;
        }

    } catch (error) {
        console.error('Error scheduling messages for Instagram campaign:', error);
        throw error;
    }
}

// Helper function to copy leads from selected scraping campaign to campaign_leads
async function copyLeadsFromScrapingCampaign(campaignId, scrapingCampaignId, accountId = null, filters = {}) {
    console.log(`Copying leads from scraping campaign ${scrapingCampaignId} to campaign ${campaignId}`);

    try {
        // Get scraped leads from the selected scraping campaign
        const { data: scrapedLeads, error: leadsError } = await supabase
            .from('scraping_campaign_leads')
            .select('*')
            .eq('scraping_campaign_id', scrapingCampaignId)
            .or('status.is.null,status.neq.used'); // Include null status or not 'used'

        if (leadsError) {
            console.error('Error fetching scraped leads:', leadsError);
            throw leadsError;
        }

        if (!scrapedLeads || scrapedLeads.length === 0) {
            console.log(`No available leads found in scraping campaign ${scrapingCampaignId}`);
            return 0;
        }

        // Filter out previously messaged users if enabled
        let filteredLeads = scrapedLeads;
        if (filters?.exclude_previously_messaged && accountId) {
            console.log(`Filtering out previously messaged users (scope: ${filters.exclude_scope})`);

            // Build query to get previously messaged usernames
            let dmLogsQuery = supabase
                .from('dm_logs')
                .select('target_username');

            if (filters.exclude_scope === 'account') {
                // Exclude users messaged by this account in any campaign
                dmLogsQuery = dmLogsQuery.eq('account_id', accountId);
            } else if (filters.exclude_scope === 'campaign') {
                // Exclude users messaged in campaigns using this scraping source
                // First, find all campaigns that used this scraping campaign
                const { data: relatedCampaigns } = await supabase
                    .from('campaigns')
                    .select('id')
                    .contains('lead_sources', { value: scrapingCampaignId });

                if (relatedCampaigns && relatedCampaigns.length > 0) {
                    const campaignIds = relatedCampaigns.map(c => c.id);
                    dmLogsQuery = dmLogsQuery.in('campaign_id', campaignIds);
                }
            }

            const { data: previouslyMessaged, error: dmError } = await dmLogsQuery;

            if (dmError) {
                console.error('Error fetching dm_logs:', dmError);
            } else if (previouslyMessaged && previouslyMessaged.length > 0) {
                const excludedUsernames = new Set(previouslyMessaged.map(dm => dm.target_username.toLowerCase()));
                filteredLeads = scrapedLeads.filter(lead =>
                    !excludedUsernames.has(lead.username.toLowerCase())
                );

                const excludedCount = scrapedLeads.length - filteredLeads.length;
                console.log(`Excluded ${excludedCount} previously messaged users. Remaining leads: ${filteredLeads.length}`);
            }
        }

        // Transform leads for campaign_leads table
        const campaignLeads = filteredLeads.map(lead => ({
            campaign_id: campaignId,
            username: lead.username,
            source_type: lead.source_type,
            source_value: lead.source_value,
            profile_data: lead.profile_data || {},
            priority: Math.floor(Math.random() * 100),
            status: 'pending',
            collected_at: lead.collected_at || new Date().toISOString(),
            created_at: new Date().toISOString(),
            lead_list_lead_id: null // This is for multi-platform campaigns
        }));
        
        // Insert into campaign_leads using upsert to handle duplicates
        const { error: insertError } = await supabase
            .from('campaign_leads')
            .upsert(campaignLeads, { 
                onConflict: 'campaign_id,username',
                ignoreDuplicates: true 
            });
            
        if (insertError) {
            console.error('Error inserting campaign leads:', insertError);
            throw insertError;
        }
        
        // Mark scraped leads as used (optional - prevents reuse)
        // await supabase
        //     .from('scraping_campaign_leads')
        //     .update({ status: 'used' })
        //     .eq('scraping_campaign_id', scrapingCampaignId)
        //     .in('id', scrapedLeads.map(lead => lead.id));

        // Update campaign with total_leads and initialize progress
        await supabase
            .from('campaigns')
            .update({
                total_leads: campaignLeads.length,
                progress_data: {
                    phase: 'copying_leads',
                    sent: 0,
                    failed: 0,
                    skipped: 0,
                    total: campaignLeads.length,
                    message: `Copied ${campaignLeads.length} leads to campaign`,
                    updated_at: new Date().toISOString()
                }
            })
            .eq('id', campaignId);

        console.log(`Copied ${campaignLeads.length} leads from scraping campaign ${scrapingCampaignId} to campaign ${campaignId}`);
        return campaignLeads.length;

    } catch (error) {
        console.error('Error copying leads from scraping campaign:', error);
        throw error;
    }
}

async function copyLeadsFromLeadList(campaignId, leadListId, accountId = null, filters = {}) {
    console.log(`Copying leads from lead list ${leadListId} to campaign ${campaignId}`);

    try {
        // Get leads from the selected lead list
        const { data: leadListLeads, error: leadsError } = await supabase
            .from('lead_list_leads')
            .select('*')
            .eq('lead_list_id', leadListId)
            .eq('status', 'active');

        if (leadsError) {
            console.error('Error fetching lead list leads:', leadsError);
            throw leadsError;
        }

        if (!leadListLeads || leadListLeads.length === 0) {
            console.log(`No available leads found in lead list ${leadListId}`);
            return 0;
        }

        // Filter out previously messaged users if enabled
        let filteredLeads = leadListLeads;
        if (filters?.exclude_previously_messaged && accountId) {
            console.log(`Filtering out previously messaged users (scope: ${filters.exclude_scope})`);

            // Build query to get previously messaged usernames
            let dmLogsQuery = supabase
                .from('dm_logs')
                .select('target_username');

            if (filters.exclude_scope === 'account') {
                // Exclude users messaged by this account in any campaign
                dmLogsQuery = dmLogsQuery.eq('account_id', accountId);
            } else if (filters.exclude_scope === 'campaign') {
                // Exclude users messaged in campaigns using this lead list
                const { data: relatedCampaigns } = await supabase
                    .from('campaigns')
                    .select('id')
                    .contains('lead_sources', { value: leadListId });

                if (relatedCampaigns && relatedCampaigns.length > 0) {
                    const campaignIds = relatedCampaigns.map(c => c.id);
                    dmLogsQuery = dmLogsQuery.in('campaign_id', campaignIds);
                }
            }

            const { data: previouslyMessaged, error: dmError } = await dmLogsQuery;

            if (dmError) {
                console.error('Error fetching dm_logs:', dmError);
            } else if (previouslyMessaged && previouslyMessaged.length > 0) {
                const excludedUsernames = new Set(previouslyMessaged.map(dm => dm.target_username.toLowerCase()));
                filteredLeads = leadListLeads.filter(lead =>
                    !excludedUsernames.has(lead.username.toLowerCase())
                );

                const excludedCount = leadListLeads.length - filteredLeads.length;
                console.log(`Excluded ${excludedCount} previously messaged users. Remaining leads: ${filteredLeads.length}`);
            }
        }

        // Transform leads for campaign_leads table
        const campaignLeads = filteredLeads.map(lead => ({
            campaign_id: campaignId,
            username: lead.username,
            source_type: 'lead_list',
            source_value: leadListId,
            profile_data: lead.profile_data || {},
            priority: Math.floor(Math.random() * 100),
            status: 'pending',
            collected_at: lead.created_at || new Date().toISOString(),
            created_at: new Date().toISOString(),
            lead_list_lead_id: lead.id
        }));

        // Insert into campaign_leads using upsert to handle duplicates
        const { error: insertError } = await supabase
            .from('campaign_leads')
            .upsert(campaignLeads, {
                onConflict: 'campaign_id,username',
                ignoreDuplicates: true
            });

        if (insertError) {
            console.error('Error inserting campaign leads:', insertError);
            throw insertError;
        }

        // Update campaign with total_leads and initialize progress
        await supabase
            .from('campaigns')
            .update({
                total_leads: campaignLeads.length,
                progress_data: {
                    phase: 'copying_leads',
                    sent: 0,
                    failed: 0,
                    skipped: 0,
                    total: campaignLeads.length,
                    message: `Copied ${campaignLeads.length} leads to campaign`,
                    updated_at: new Date().toISOString()
                }
            })
            .eq('id', campaignId);

        console.log(`Copied ${campaignLeads.length} leads from lead list ${leadListId} to campaign ${campaignId}`);
        return campaignLeads.length;

    } catch (error) {
        console.error('Error copying leads from lead list:', error);
        throw error;
    }
}

export default router;