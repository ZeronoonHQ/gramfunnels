// src/api/routes/leadScraping.js - Multi-platform lead scraping management

import express from 'express';
import { supabase } from '../../config/supabase.js';
import { authMiddleware } from '../middleware/auth.js';
import { JobRouter } from '../../services/multiPlatform/jobRouter.js';
import { multiPlatformWarmupService } from '../../services/multiPlatform/warmup.js';
import emailService from '../../services/emailService.js';
import { scrapeLeads } from '../../services/unipile/scrapingService.js';
import { parsePostId } from '../../services/unipile/parsePostId.js';
import * as creditsService from '../../services/creditsService.js';
import { scrapeHashtagLeads, scrapeProfileLeads } from '../../services/apify/scrapingService.js';

// Initialize job router for containerized system
const jobRouter = new JobRouter();

const router = express.Router();

// Get all scraping campaigns for user
router.get('/campaigns', authMiddleware, async (req, res) => {
    try {
        const { platform, status, limit = 50, offset = 0 } = req.query;

        let query = supabase
            .from('scraping_campaigns')
            .select(`
                *,
                social_accounts!scraping_campaigns_account_id_fkey (
                    id,
                    username,
                    status,
                    platforms (
                        name,
                        display_name
                    )
                ),
                lead_lists (
                    id,
                    name,
                    lead_count,
                    status
                )
            `)
            .eq('user_id', req.user.id);

        // Apply filters
        if (platform) {
            query = query.eq('social_accounts.platforms.name', platform);
        }
        if (status) {
            query = query.eq('status', status);
        }

        const { data: campaigns, error } = await query
            .order('created_at', { ascending: false })
            .range(offset, offset + limit - 1);

        if (error) throw error;

        // Transform campaigns to match frontend expectations
        const transformedCampaigns = campaigns?.map(campaign => ({
            id: campaign.id,
            name: campaign.name,
            status: campaign.status,
            platform_name: campaign.social_accounts?.platforms?.name || 'unknown',
            platform_display_name: campaign.social_accounts?.platforms?.display_name || 'Unknown',
            account_username: campaign.social_accounts?.username || '',
            source_type: campaign.sources?.type || '',
            source_value: campaign.sources?.value || '',
            target_count: campaign.target_count || 0,
            collected_count: campaign.leads_collected || 0,
            filters: campaign.filters || {},
            created_at: campaign.created_at,
            updated_at: campaign.updated_at,
            started_at: campaign.started_at,
            completed_at: campaign.completed_at,
            error_message: campaign.error_message
        })) || [];

        res.json(transformedCampaigns);

    } catch (error) {
        console.error('Error fetching scraping campaigns:', error);
        res.status(500).json({ error: 'Failed to fetch scraping campaigns' });
    }
});

// Get specific scraping campaign
router.get('/campaigns/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const { data: campaign, error } = await supabase
            .from('scraping_campaigns')
            .select(`
                *,
                social_accounts!scraping_campaigns_account_id_fkey (
                    id,
                    username,
                    status,
                    platforms (
                        name,
                        display_name
                    )
                ),
                lead_lists (
                    id,
                    name,
                    lead_count,
                    status,
                    created_at
                )
            `)
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (error || !campaign) {
            return res.status(404).json({ error: 'Scraping campaign not found' });
        }

        // Get collected leads sample from scraping_campaign_leads
        const { data: sampleLeads, error: leadsError } = await supabase
            .from('scraping_campaign_leads')
            .select('*')
            .eq('scraping_campaign_id', campaign.id)
            .order('created_at', { ascending: false })
            .limit(20);

        if (leadsError) {
            console.error('Error fetching sample leads:', leadsError);
        }

        res.json({
            ...campaign,
            sample_leads: sampleLeads || []
        });

    } catch (error) {
        console.error('Error fetching scraping campaign:', error);
        res.status(500).json({ error: 'Failed to fetch scraping campaign' });
    }
});

// Create new lead scraping campaign
router.post('/campaigns', authMiddleware, async (req, res) => {
    try {
        // DEBUG: Log incoming request
        console.log('[DEBUG] POST /api/lead-scraping/campaigns - Incoming request:', {
            user_id: req.user?.id,
            user_email: req.user?.email,
            body_keys: Object.keys(req.body),
            account_id: req.body.account_id,
            name: req.body.name,
            timestamp: new Date().toISOString()
        });

        const {
            name,
            account_id,
            target_count = 1000,
            sources,
            filters = {},
            lead_list_name,
            searchConfig // New parameter for keyword/advanced search
        } = req.body;

        // Validate required fields
        const isPostComments = sources?.type === 'post_comments';
        const isSearchType = sources?.type === 'keyword_search' || sources?.type === 'advanced_search';

        if (!name || !account_id || !sources || !sources.type) {
            return res.status(400).json({
                error: 'Name, account_id, and sources.type are required'
            });
        }

        // Post comments validation
        if (isPostComments) {
            if (!sources.value) {
                return res.status(400).json({
                    error: 'Post URL or ID is required for post_comments type'
                });
            }

            // Parse and validate post ID
            const parseResult = parsePostId(sources.value);
            if (!parseResult.success) {
                return res.status(400).json({ error: parseResult.error });
            }

            // Store the extracted post ID
            sources.value = parseResult.postId;
        }
        // Search type validation
        else if (isSearchType && (!searchConfig || !searchConfig.keywords || searchConfig.keywords.length === 0)) {
            return res.status(400).json({
                error: 'searchConfig with keywords is required for keyword_search and advanced_search types'
            });
        }
        // Followers/following validation
        else if (!isSearchType && !isPostComments && !sources.value) {
            return res.status(400).json({
                error: 'sources.value is required for followers and following types'
            });
        }

        // Credit validation for Apify features
        const requiresCredits = sources.type === 'apify_hashtag' || sources.type === 'apify_profile';

        if (requiresCredits) {
            // 1. Check active subscription
            const { data: subscription, error: subError } = await supabase
                .from('subscriptions')
                .select('*')
                .eq('user_id', req.user.id)
                .eq('status', 'active')
                .single();

            if (subError || !subscription) {
                return res.status(403).json({
                    error: 'Active paid subscription required for APIFY scraping features',
                    details: 'Please upgrade your plan to access premium scraping features (hashtag search, profile search)'
                });
            }

            // 2. Check credit balance
            const balance = await creditsService.getCreditBalance(req.user.id);
            if (balance.available < target_count) {
                return res.status(402).json({
                    error: 'Insufficient credits',
                    available: balance.available,
                    needed: target_count,
                    message: `You need ${target_count} credits but only have ${balance.available} available`
                });
            }
        }

        // Verify account exists and belongs to user
        // DEBUG: Log the query parameters
        console.log('[DEBUG] Creating scraping campaign - Account lookup:', {
            account_id,
            user_id: req.user.id,
            user_email: req.user.email,
            timestamp: new Date().toISOString()
        });

        // DEBUG: First, check what accounts this user has
        const { data: userAccounts, error: userAccountsError } = await supabase
            .from('social_accounts')
            .select('id, username, user_id, status')
            .eq('user_id', req.user.id);

        console.log('[DEBUG] User\'s available accounts:', {
            count: userAccounts?.length || 0,
            accounts: userAccounts?.map(a => ({ id: a.id, username: a.username, status: a.status })) || [],
            error: userAccountsError?.message
        });

        const { data: account, error: accountError } = await supabase
            .from('social_accounts')
            .select('*, platforms(*)')
            .eq('id', account_id)
            .eq('user_id', req.user.id)
            .single();

        // DEBUG: Log the result
        console.log('[DEBUG] Account query result:', {
            found: !!account,
            account_user_id: account?.user_id,
            account_username: account?.username,
            account_status: account?.status,
            supabase_error: accountError?.message,
            supabase_error_code: accountError?.code,
            timestamp: new Date().toISOString()
        });

        if (accountError || !account) {
            // DEBUG: Check if account exists at all (without user_id filter)
            const { data: accountExists, error: accountExistsError } = await supabase
                .from('social_accounts')
                .select('id, user_id, username')
                .eq('id', account_id)
                .single();

            console.error('[ERROR] Account not found:', {
                account_id,
                requested_by_user_id: req.user.id,
                account_exists: !!accountExists,
                account_belongs_to: accountExists?.user_id,
                is_permission_issue: !!accountExists && accountExists.user_id !== req.user.id,
                error: accountError,
                timestamp: new Date().toISOString()
            });

            return res.status(404).json({
                error: 'Account not found',
                debug: process.env.NODE_ENV === 'production' ? undefined : {
                    account_id,
                    user_id: req.user.id,
                    account_exists: !!accountExists,
                    is_permission_issue: !!accountExists && accountExists.user_id !== req.user.id,
                    supabase_error: accountError?.message
                }
            });
        }

        if (account.status !== 'active') {
            return res.status(400).json({ error: 'Account is not active' });
        }

        // Create lead list for storing results
        const listName = lead_list_name || `${name} - Leads`;
        const { data: leadList, error: listError } = await supabase
            .from('lead_lists')
            .insert({
                user_id: req.user.id,
                name: listName,
                source_type: 'scraping',
                lead_count: 0,
                status: 'active'
            })
            .select()
            .single();

        if (listError) {
            console.error('Error creating lead list:', listError);
            return res.status(500).json({ error: 'Failed to create lead list' });
        }

        // Create scraping campaign
        const { data: campaign, error: campaignError } = await supabase
            .from('scraping_campaigns')
            .insert({
                user_id: req.user.id,
                account_id,
                name,
                status: 'queued',
                target_count,
                leads_collected: 0,
                sources,
                filters,
                lead_list_id: leadList.id,
                created_at: new Date().toISOString()
            })
            .select()
            .single();

        if (campaignError) {
            console.error('Error creating scraping campaign:', campaignError);
            return res.status(500).json({ error: 'Failed to create scraping campaign' });
        }

        // Update lead list with campaign reference
        await supabase
            .from('lead_lists')
            .update({ scraping_campaign_id: campaign.id })
            .eq('id', leadList.id);

        // Start scraping asynchronously
        const platform = account.platforms.name;
        if (platform === 'twitter') {
            // Capture variables for async callback
            const campaignData = {
                campaignId: campaign.id,
                userId: req.user.id,
                accountId: account_id,
                targetValue: sources.value,
                targetType: sources.type,
                targetCount: target_count,
                filters: filters,
                leadListId: leadList.id,
                searchConfig: searchConfig // Pass searchConfig for keyword/advanced search
            };

            setImmediate(async () => {
                try {
                    console.log(`Starting lead scraping for campaign ${campaignData.campaignId}`);

                    // Update status to running
                    await supabase
                        .from('scraping_campaigns')
                        .update({
                            status: 'running',
                            started_at: new Date().toISOString()
                        })
                        .eq('id', campaignData.campaignId);

                    // Route scraping job to containerized worker system
                    const scrapingParams = {
                        campaignId: campaignData.campaignId,
                        targetValue: campaignData.targetValue,
                        targetType: campaignData.targetType,
                        targetCount: campaignData.targetCount,
                        filters: campaignData.filters,
                        leadListId: campaignData.leadListId,
                        searchConfig: campaignData.searchConfig // Include searchConfig for workers
                    };

                    const jobResult = await jobRouter.routeScrapingJob(
                        campaignData.userId,
                        campaignData.accountId,
                        scrapingParams,
                        campaignData.campaignId
                    );

                    if (!jobResult.success) {
                        throw new Error(jobResult.error || 'Failed to route scraping job');
                    }

                    console.log(`Scraping job routed successfully: ${jobResult.jobId} to queue: ${jobResult.queue}`);

                    // Store job ID and queue name for pause/stop functionality
                    await supabase
                        .from('scraping_campaigns')
                        .update({
                            bull_job_id: jobResult.jobId,
                            bull_queue_name: jobResult.queue
                        })
                        .eq('id', campaignData.campaignId);

                    // The job will be processed by the containerized worker
                    // For now, we'll mark as running - the worker will update status when complete
                    const result = {
                        success: true,
                        jobId: jobResult.jobId,
                        message: 'Scraping job queued successfully',
                        isAsync: true // Indicates this is async processing
                    };

                    // Job has been successfully routed to containerized worker
                    // The worker will handle the actual scraping and database updates
                    console.log(`Campaign ${campaignData.campaignId} job routed successfully - containerized worker will process`)

                } catch (scrapingError) {
                    console.error('Lead scraping failed:', scrapingError);
                    await supabase
                        .from('scraping_campaigns')
                        .update({
                            status: 'error',
                            error_message: scrapingError.message
                        })
                        .eq('id', campaignData.campaignId);
                }
            });
        } else if (platform === 'instagram' || platform === 'linkedin') {
            // Unipile-based scraping for Instagram and LinkedIn
            // Capture variables for async callback
            const campaignData = {
                campaignId: campaign.id,
                userId: req.user.id,
                accountId: account_id,
                unipileAccountId: account.unipile_account_id,
                sourceType: sources.type,
                sourceValue: sources.value,
                targetCount: target_count,
                filters: filters,
                leadListId: leadList.id
            };

            // Validate that account has Unipile ID
            if (!campaignData.unipileAccountId) {
                await supabase
                    .from('scraping_campaigns')
                    .update({
                        status: 'error',
                        error_message: `Account is not connected via Unipile. Please reconnect your ${platform} account.`
                    })
                    .eq('id', campaign.id);
            } else {
                setImmediate(async () => {
                    try {
                        console.log(`[Unipile] Starting ${platform} lead scraping for campaign ${campaignData.campaignId}`);

                        // Update status to running
                        await supabase
                            .from('scraping_campaigns')
                            .update({
                                status: 'running',
                                started_at: new Date().toISOString()
                            })
                            .eq('id', campaignData.campaignId);

                        // Call Unipile scraping service
                        const result = await scrapeLeads({
                            campaignId: campaignData.campaignId,
                            accountId: campaignData.accountId,
                            unipileAccountId: campaignData.unipileAccountId,
                            postId: campaignData.sourceType === 'post_comments' ? campaignData.sourceValue : null,
                            userId: campaignData.sourceType !== 'post_comments' && campaignData.sourceValue !== 'self' ? campaignData.sourceValue : null,
                            sourceType: campaignData.sourceType,
                            targetCount: campaignData.targetCount,
                            leadListId: campaignData.leadListId,
                            filters: campaignData.filters
                        });

                        if (result.success) {
                            console.log(`[Unipile] ${platform} scraping completed: ${result.collected} leads collected`);
                        } else {
                            console.error(`[Unipile] ${platform} scraping failed:`, result.error);
                        }

                    } catch (scrapingError) {
                        console.error(`[Unipile] ${platform} lead scraping failed:`, scrapingError);
                        await supabase
                            .from('scraping_campaigns')
                            .update({
                                status: 'error',
                                error_message: scrapingError.message
                            })
                            .eq('id', campaignData.campaignId);
                    }
                });
            }
        } else if (platform === 'instagram' && (sources.type === 'apify_hashtag' || sources.type === 'apify_profile')) {
            // Apify Instagram scraping (hashtag or profile search)
            const campaignData = {
                campaignId: campaign.id,
                searchTerm: sources.value, // Hashtag or profile search term
                targetCount: target_count,
                leadListId: leadList.id,
                userId: req.user.id,
                sourceType: sources.type
            };

            console.log(`[Apify] Starting Instagram ${sources.type} search for campaign: ${campaignData.campaignId}`);

            // Call appropriate Apify scraping service asynchronously
            setImmediate(async () => {
                try {
                    let result;

                    if (sources.type === 'apify_hashtag') {
                        result = await scrapeHashtagLeads({
                            campaignId: campaignData.campaignId,
                            hashtag: campaignData.searchTerm,
                            targetCount: campaignData.targetCount,
                            leadListId: campaignData.leadListId,
                            userId: campaignData.userId
                        });
                    } else if (sources.type === 'apify_profile') {
                        result = await scrapeProfileLeads({
                            campaignId: campaignData.campaignId,
                            searchTerm: campaignData.searchTerm,
                            targetCount: campaignData.targetCount,
                            leadListId: campaignData.leadListId,
                            userId: campaignData.userId
                        });
                    }

                    if (result.success) {
                        console.log(`[Apify] ${sources.type} scraping completed: ${result.collected} leads collected`);
                    } else {
                        console.error(`[Apify] ${sources.type} scraping failed:`, result.error);
                    }

                } catch (scrapingError) {
                    console.error(`[Apify] ${sources.type} scraping error:`, scrapingError);
                }
            });
        } else {
            // Platform not supported yet
            await supabase
                .from('scraping_campaigns')
                .update({
                    status: 'error',
                    error_message: `Platform ${platform} not yet supported for lead scraping`
                })
                .eq('id', campaign.id);
        }

        // Send email notification
        try {
            await emailService.sendScrapingCampaignCreatedNotification(
                {
                    id: campaign.id,
                    name: campaign.name,
                    target_count: target_count,
                    source_type: sources.type
                },
                {
                    username: account.username,
                    platform_name: account.platforms.name
                },
                req.user.email
            );
        } catch (emailError) {
            console.error('Failed to send scraping campaign creation email:', emailError);
            // Don't fail the request if email fails
        }

        res.status(201).json({
            ...campaign,
            lead_list: leadList,
            message: 'Lead scraping campaign created and started'
        });

    } catch (error) {
        console.error('Error creating lead scraping campaign:', error);
        res.status(500).json({ error: 'Failed to create lead scraping campaign' });
    }
});

// Stop/terminate scraping campaign
router.post('/campaigns/:id/stop', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Get campaign to check status and get job info
        const { data: campaign, error: fetchError } = await supabase
            .from('scraping_campaigns')
            .select('*, name, target_count, leads_collected')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (fetchError || !campaign) {
            return res.status(404).json({ error: 'Scraping campaign not found' });
        }

        if (!['running', 'queued'].includes(campaign.status)) {
            return res.status(400).json({ error: `Cannot stop campaign with status: ${campaign.status}` });
        }

        // Stop the Bull queue job if it exists
        if (campaign.bull_job_id && campaign.bull_queue_name) {
            const stopResult = await jobRouter.stopJob(campaign.bull_job_id, campaign.bull_queue_name);
            if (!stopResult.success) {
                console.warn(`Failed to stop Bull job: ${stopResult.error}`);
            }
        }

        // Get stats from scraping_campaign_leads
        const { data: leads } = await supabase
            .from('scraping_campaign_leads')
            .select('id')
            .eq('scraping_campaign_id', id);

        const stats = {
            collected: leads?.length || campaign.leads_collected || 0,
            target: campaign.target_count || 0
        };

        // Update campaign status to stopped
        const { data: updatedCampaign, error: updateError } = await supabase
            .from('scraping_campaigns')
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
            await emailService.sendScrapingCampaignStoppedNotification(
                campaign,
                stats,
                req.user.email
            );
        } catch (emailError) {
            console.error('Failed to send scraping campaign stopped email:', emailError);
            // Don't fail the request if email fails
        }

        res.json({
            message: 'Scraping campaign stopped successfully',
            campaign_id: id,
            status: 'stopped'
        });

    } catch (error) {
        console.error('Error stopping scraping campaign:', error);
        res.status(500).json({ error: 'Failed to stop scraping campaign' });
    }
});

// Pause scraping campaign
router.post('/campaigns/:id/pause', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Get campaign to check status and get job info
        const { data: campaign, error: fetchError } = await supabase
            .from('scraping_campaigns')
            .select('*, name, target_count, leads_collected')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (fetchError || !campaign) {
            return res.status(404).json({ error: 'Scraping campaign not found' });
        }

        if (campaign.status !== 'running') {
            return res.status(400).json({ error: `Cannot pause campaign with status: ${campaign.status}` });
        }

        // Pause the Bull queue job if it exists
        if (campaign.bull_job_id && campaign.bull_queue_name) {
            const pauseResult = await jobRouter.pauseJob(campaign.bull_job_id, campaign.bull_queue_name);
            if (!pauseResult.success) {
                console.warn(`Failed to pause Bull job: ${pauseResult.error}`);
            }
        }

        // Get stats from scraping_campaign_leads
        const { data: leads } = await supabase
            .from('scraping_campaign_leads')
            .select('id')
            .eq('scraping_campaign_id', id);

        const stats = {
            collected: leads?.length || campaign.leads_collected || 0,
            target: campaign.target_count || 0
        };

        // Update campaign status to paused
        const { data: updatedCampaign, error: updateError } = await supabase
            .from('scraping_campaigns')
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
            await emailService.sendScrapingCampaignPausedNotification(
                campaign,
                stats,
                req.user.email
            );
        } catch (emailError) {
            console.error('Failed to send scraping campaign paused email:', emailError);
            // Don't fail the request if email fails
        }

        res.json({
            message: 'Scraping campaign paused successfully',
            campaign_id: id,
            status: 'paused'
        });

    } catch (error) {
        console.error('Error pausing scraping campaign:', error);
        res.status(500).json({ error: 'Failed to pause scraping campaign' });
    }
});

// Resume scraping campaign
router.post('/campaigns/:id/resume', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const { data: campaign, error } = await supabase
            .from('scraping_campaigns')
            .select('*')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (error || !campaign) {
            return res.status(404).json({ error: 'Scraping campaign not found' });
        }

        if (campaign.status !== 'paused') {
            return res.status(400).json({ error: 'Campaign is not paused' });
        }

        // Update status
        const { error: updateError } = await supabase
            .from('scraping_campaigns')
            .update({ 
                status: 'running',
                updated_at: new Date().toISOString()
            })
            .eq('id', id);

        if (updateError) {
            return res.status(500).json({ error: updateError.message });
        }

        // TODO: Resume scraping process

        res.json({ 
            message: 'Scraping campaign resumed successfully',
            campaign_id: id,
            status: 'running'
        });

    } catch (error) {
        console.error('Error resuming scraping campaign:', error);
        res.status(500).json({ error: 'Failed to resume scraping campaign' });
    }
});

// Delete scraping campaign
router.delete('/campaigns/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Get campaign to check status and lead list
        const { data: campaign, error: campaignError } = await supabase
            .from('scraping_campaigns')
            .select('lead_list_id, status, bull_job_id, bull_queue_name')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (campaignError || !campaign) {
            return res.status(404).json({ error: 'Scraping campaign not found' });
        }

        // Prevent deletion of running or queued campaigns
        if (['running', 'queued'].includes(campaign.status)) {
            return res.status(400).json({
                error: 'Cannot delete a running or queued campaign. Please stop it first.',
                status: campaign.status
            });
        }

        // If campaign was stopped but job still exists, try to clean it up
        if (campaign.bull_job_id && campaign.bull_queue_name) {
            try {
                await jobRouter.stopJob(campaign.bull_job_id, campaign.bull_queue_name);
            } catch (jobError) {
                console.warn(`Failed to clean up job during deletion: ${jobError.message}`);
            }
        }

        // Delete campaign (cascades to related records)
        const { error } = await supabase
            .from('scraping_campaigns')
            .delete()
            .eq('id', id);

        if (error) {
            return res.status(500).json({ error: error.message });
        }

        // Optionally keep the lead list for future use
        // The user can delete it separately if they want

        res.json({ message: 'Scraping campaign deleted successfully' });

    } catch (error) {
        console.error('Error deleting scraping campaign:', error);
        res.status(500).json({ error: 'Failed to delete scraping campaign' });
    }
});

// Get available lead sources for a platform
router.get('/sources/:platform', authMiddleware, async (req, res) => {
    try {
        const { platform } = req.params;

        const { data: platformData, error: platformError } = await supabase
            .from('platforms')
            .select('id')
            .eq('name', platform)
            .single();

        if (platformError || !platformData) {
            return res.status(404).json({ error: 'Platform not found' });
        }

        const { data: sources, error } = await supabase
            .from('lead_collection_sources')
            .select('*')
            .eq('platform_id', platformData.id)
            .eq('is_active', true)
            .order('display_name');

        if (error) {
            return res.status(500).json({ error: error.message });
        }

        res.json(sources || []);

    } catch (error) {
        console.error('Error fetching lead sources:', error);
        res.status(500).json({ error: 'Failed to fetch lead sources' });
    }
});

// Get available filters for a platform
router.get('/filters/:platform', authMiddleware, async (req, res) => {
    try {
        const { platform } = req.params;

        const { data: platformData, error: platformError } = await supabase
            .from('platforms')
            .select('id')
            .eq('name', platform)
            .single();

        if (platformError || !platformData) {
            return res.status(404).json({ error: 'Platform not found' });
        }

        const { data: filters, error } = await supabase
            .from('platform_campaign_filters')
            .select('*')
            .eq('platform_id', platformData.id)
            .eq('is_active', true)
            .order('sort_order');

        if (error) {
            return res.status(500).json({ error: error.message });
        }

        res.json(filters || []);

    } catch (error) {
        console.error('Error fetching campaign filters:', error);
        res.status(500).json({ error: 'Failed to fetch campaign filters' });
    }
});

// Validate lead source (check if target exists and is accessible)
router.post('/validate-source', authMiddleware, async (req, res) => {
    try {
        const { platform, source_type, source_value, account_id } = req.body;

        if (!platform || !source_type || !source_value || !account_id) {
            return res.status(400).json({ 
                error: 'Platform, source_type, source_value, and account_id are required' 
            });
        }

        // Verify account exists and belongs to user
        const { data: account, error: accountError } = await supabase
            .from('social_accounts')
            .select('*')
            .eq('id', account_id)
            .eq('user_id', req.user.id)
            .single();

        if (accountError || !account) {
            return res.status(404).json({ error: 'Account not found' });
        }

        // Platform-specific validation
        let validationResult = { valid: false, error: 'Platform not supported' };

        if (platform === 'twitter') {
            try {
                // Quick validation by attempting to navigate to the profile
                // This would be implemented in the Twitter scraper
                validationResult = {
                    valid: true,
                    message: 'Source appears to be valid',
                    estimated_leads: 'Unknown', // Could estimate based on follower count
                    source_info: {
                        username: source_value,
                        type: source_type
                    }
                };
            } catch (error) {
                validationResult = {
                    valid: false,
                    error: error.message
                };
            }
        }

        res.json(validationResult);

    } catch (error) {
        console.error('Error validating lead source:', error);
        res.status(500).json({ error: 'Failed to validate lead source' });
    }
});

// Get collected leads from scraping campaigns
router.get('/leads', authMiddleware, async (req, res) => {
    try {
        const { platform, campaign_id, limit = 50, offset = 0 } = req.query;

        // Query scraping_campaign_leads directly
        let query = supabase
            .from('scraping_campaign_leads')
            .select(`
                id,
                username,
                profile_data,
                collected_at,
                created_at,
                status,
                source_type,
                source_value,
                scraping_campaigns!inner (
                    id,
                    name,
                    user_id,
                    social_accounts (
                        platforms (
                            name
                        )
                    )
                )
            `)
            .eq('scraping_campaigns.user_id', req.user.id);

        // Apply filters
        if (campaign_id) {
            query = query.eq('scraping_campaign_id', campaign_id);
        }

        const { data: leads, error } = await query
            .order('created_at', { ascending: false })
            .range(offset, offset + limit - 1);

        if (error) throw error;

        // Transform to match frontend expectations
        const transformedLeads = leads?.map(lead => ({
            id: lead.id,
            username: lead.username,
            full_name: lead.profile_data?.displayName || lead.profile_data?.name || '',
            bio: lead.profile_data?.bio || lead.profile_data?.description || '',
            follower_count: lead.profile_data?.followersCount || lead.profile_data?.followers_count || 0,
            following_count: lead.profile_data?.followingCount || lead.profile_data?.following_count || 0,
            is_verified: lead.profile_data?.isVerified || lead.profile_data?.verified || false,
            profile_pic_url: lead.profile_data?.profileImage || lead.profile_data?.profile_image_url || '',
            collected_at: lead.collected_at || lead.created_at,
            campaign_id: lead.scraping_campaigns?.id || '',
            campaign_name: lead.scraping_campaigns?.name || '',
            platform: lead.scraping_campaigns?.social_accounts?.platforms?.name || 'twitter',
            status: lead.status || 'new',
            source_type: lead.source_type,
            source_value: lead.source_value,
            tags: [],
            notes: '',
            metadata: lead.profile_data
        })) || [];

        res.json(transformedLeads);

    } catch (error) {
        console.error('Error fetching leads:', error);
        res.status(500).json({ error: 'Failed to fetch leads' });
    }
});

// Get scraping statistics
router.get('/stats', authMiddleware, async (req, res) => {
    try {
        const { platform, period = '30d' } = req.query;

        // Calculate date range
        const endDate = new Date();
        const startDate = new Date();
        
        switch (period) {
            case '7d':
                startDate.setDate(startDate.getDate() - 7);
                break;
            case '30d':
                startDate.setDate(startDate.getDate() - 30);
                break;
            case '90d':
                startDate.setDate(startDate.getDate() - 90);
                break;
            default:
                startDate.setDate(startDate.getDate() - 30);
        }

        let campaignQuery = supabase
            .from('scraping_campaigns')
            .select(`
                id,
                status,
                leads_collected,
                created_at,
                completed_at,
                social_accounts!scraping_campaigns_account_id_fkey (
                    platforms (
                        name
                    )
                )
            `)
            .eq('user_id', req.user.id)
            .gte('created_at', startDate.toISOString());

        if (platform) {
            campaignQuery = campaignQuery.eq('social_accounts.platforms.name', platform);
        }

        const { data: campaigns, error } = await campaignQuery;

        if (error) throw error;

        // Calculate statistics
        const totalLeads = campaigns?.reduce((sum, c) => sum + (c.leads_collected || 0), 0) || 0;
        const totalCampaigns = campaigns?.length || 0;
        const activeCampaigns = campaigns?.filter(c => ['running', 'queued'].includes(c.status)).length || 0;
        
        const stats = {
            total_campaigns: totalCampaigns,
            active_campaigns: activeCampaigns,
            completed_campaigns: campaigns?.filter(c => c.status === 'completed').length || 0,
            running_campaigns: campaigns?.filter(c => c.status === 'running').length || 0,
            failed_campaigns: campaigns?.filter(c => c.status === 'error').length || 0,
            total_leads: totalLeads,
            total_leads_collected: totalLeads,
            leads_today: 0, // TODO: calculate leads collected today
            success_rate: totalCampaigns > 0 ? 
                ((campaigns?.filter(c => c.status === 'completed').length || 0) / totalCampaigns) * 100 : 0,
            avg_leads_per_campaign: totalCampaigns > 0 ? 
                Math.round(totalLeads / totalCampaigns) : 0,
            platform_breakdown: {}
        };

        // Platform breakdown
        if (campaigns) {
            campaigns.forEach(campaign => {
                const platform = campaign.social_accounts?.platforms?.name || 'unknown';
                if (!stats.platform_breakdown[platform]) {
                    stats.platform_breakdown[platform] = {
                        campaigns: 0,
                        leads: 0
                    };
                }
                stats.platform_breakdown[platform].campaigns++;
                stats.platform_breakdown[platform].leads += campaign.leads_collected || 0;
            });
        }

        res.json(stats);

    } catch (error) {
        console.error('Error fetching scraping statistics:', error);
        res.status(500).json({ error: 'Failed to fetch scraping statistics' });
    }
});

// Get user's credit balance
router.get('/credits', authMiddleware, async (req, res) => {
    try {
        const balance = await creditsService.getCreditBalance(req.user.id);
        return res.json(balance);
    } catch (error) {
        console.error('Error fetching credit balance:', error);
        return res.status(500).json({ error: 'Failed to fetch credit balance' });
    }
});

// Preview credit cost for a campaign
router.post('/credit-preview', authMiddleware, async (req, res) => {
    try {
        const { target_count, source_type } = req.body;

        if (source_type === 'apify_hashtag') {
            const balance = await creditsService.getCreditBalance(req.user.id);

            return res.json({
                estimated_cost: target_count,
                available_credits: balance.available,
                sufficient: balance.available >= target_count,
                source: 'apify',
                has_subscription: balance.has_subscription
            });
        }

        // Unipile features are FREE
        return res.json({
            estimated_cost: 0,
            source: 'unipile',
            badge: 'FREE'
        });

    } catch (error) {
        console.error('Error fetching credit preview:', error);
        return res.status(500).json({ error: 'Failed to fetch credit preview' });
    }
});

export default router;