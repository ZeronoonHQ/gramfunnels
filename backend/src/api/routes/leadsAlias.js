// src/api/routes/leadsAlias.js - Simple wrapper for leads API compatibility

import express from 'express';
import { supabase } from '../../config/supabase.js';
import { authMiddleware } from '../middleware/auth.js';

const router = express.Router();

// Get collected leads from scraping campaigns
router.get('/', authMiddleware, async (req, res) => {
    try {
        const { platform, campaign_id, limit = 50, offset = 0 } = req.query;

        // Get leads from scraping campaigns first, then from lead lists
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
            tags: [],
            notes: '',
            source_type: lead.source_type,
            source_value: lead.source_value,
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

        // Get actual lead counts from scraping_campaign_leads
        const { data: actualLeads, error: leadsError } = await supabase
            .from('scraping_campaign_leads')
            .select(`
                id,
                status,
                scraping_campaign_id,
                created_at,
                scraping_campaigns!inner (
                    user_id,
                    social_accounts (
                        platforms (
                            name
                        )
                    )
                )
            `)
            .eq('scraping_campaigns.user_id', req.user.id)
            .gte('created_at', startDate.toISOString());

        if (leadsError) {
            console.error('Error fetching actual leads:', leadsError);
        }

        // Calculate statistics from actual leads
        const totalLeads = actualLeads?.length || 0;
        const totalCampaigns = campaigns?.length || 0;
        const activeCampaigns = campaigns?.filter(c => ['running', 'queued'].includes(c.status)).length || 0;
        
        // Calculate lead status breakdown
        const newLeads = actualLeads?.filter(l => !l.status || l.status === 'new').length || 0;
        const contactedLeads = actualLeads?.filter(l => l.status === 'contacted').length || 0;
        const repliedLeads = actualLeads?.filter(l => l.status === 'replied').length || 0;
        const convertedLeads = actualLeads?.filter(l => l.status === 'converted').length || 0;
        
        const stats = {
            total_leads: totalLeads,
            new_leads: newLeads,
            contacted_leads: contactedLeads,
            replied_leads: repliedLeads,
            converted_leads: convertedLeads,
            avg_follower_count: 0, // Would need to aggregate from profile_data
            reply_rate: contactedLeads > 0 ? (repliedLeads / contactedLeads) * 100 : 0,
            platforms: {},
            // Legacy campaign stats for backward compatibility
            total_campaigns: totalCampaigns,
            active_campaigns: activeCampaigns,
            completed_campaigns: campaigns?.filter(c => c.status === 'completed').length || 0,
            running_campaigns: campaigns?.filter(c => c.status === 'running').length || 0,
            failed_campaigns: campaigns?.filter(c => c.status === 'error').length || 0,
            success_rate: totalCampaigns > 0 ? 
                ((campaigns?.filter(c => c.status === 'completed').length || 0) / totalCampaigns) * 100 : 0,
            avg_leads_per_campaign: totalCampaigns > 0 ? 
                Math.round(totalLeads / totalCampaigns) : 0
        };

        // Platform breakdown from actual leads
        if (actualLeads) {
            actualLeads.forEach(lead => {
                const platform = lead.scraping_campaigns?.social_accounts?.platforms?.name || 'unknown';
                if (!stats.platforms[platform]) {
                    stats.platforms[platform] = 0;
                }
                stats.platforms[platform]++;
            });
        }

        res.json(stats);

    } catch (error) {
        console.error('Error fetching scraping statistics:', error);
        res.status(500).json({ error: 'Failed to fetch scraping statistics' });
    }
});

export default router;