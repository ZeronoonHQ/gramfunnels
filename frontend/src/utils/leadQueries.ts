// Lead-related Supabase queries
// Functions to fetch leads from both campaign_leads and scraping_campaign_leads tables

import { supabase } from '../lib/supabase';

export interface CampaignLead {
    id: string;
    campaign_id: string;
    username: string;
    source_type: string | null;
    source_value: string | null;
    profile_data: any;
    is_filtered: boolean;
    filter_reason: string | null;
    priority: number;
    collected_at: string;
    created_at: string;
    status: string | null;
    lead_list_lead_id: string | null;
    // Campaign info
    campaign_name?: string;
    source?: 'campaign' | 'scraping';
}

export interface ScrapingLead {
    id: string;
    scraping_campaign_id: string;
    username: string;
    source_type: string | null;
    source_value: string | null;
    profile_data: any;
    is_filtered: boolean;
    filter_reason: string | null;
    priority: number;
    collected_at: string;
    created_at: string;
    status: string | null;
    // Campaign info
    campaign_name?: string;
    source?: 'campaign' | 'scraping';
}

export type AllLeadsData = (CampaignLead | ScrapingLead) & {
    source: 'campaign' | 'scraping';
    campaign_name: string;
    display_name: string;
    email?: string;
    company?: string;
    title?: string;
    avatar?: string;
    lastActivity?: string;
};

// Fetch all leads for the current user from both tables
export async function fetchAllLeads(): Promise<AllLeadsData[]> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        // First get all campaign IDs for this user
        const { data: userCampaigns, error: campaignsError } = await supabase
            .from('campaigns')
            .select('id, name')
            .eq('user_id', user.id);

        if (campaignsError) {
            console.error('Error fetching user campaigns:', campaignsError);
        }

        const campaignIds = userCampaigns?.map(c => c.id) || [];
        const campaignNameMap = new Map(userCampaigns?.map(c => [c.id, c.name]) || []);

        // Fetch leads from campaign_leads table only for user's campaigns
        const { data: campaignLeads, error: campaignError } = await supabase
            .from('campaign_leads')
            .select('*')
            .in('campaign_id', campaignIds.length > 0 ? campaignIds : ['00000000-0000-0000-0000-000000000000']) // Use dummy UUID if no campaigns
            .order('collected_at', { ascending: false });

        if (campaignError) {
            console.error('Error fetching campaign leads:', campaignError);
        }

        // First get all scraping campaign IDs for this user
        const { data: userScrapingCampaigns, error: scrapingCampaignsError } = await supabase
            .from('scraping_campaigns')
            .select('id, name')
            .eq('user_id', user.id);

        if (scrapingCampaignsError) {
            console.error('Error fetching user scraping campaigns:', scrapingCampaignsError);
        }

        const scrapingCampaignIds = userScrapingCampaigns?.map(c => c.id) || [];
        const scrapingCampaignNameMap = new Map(userScrapingCampaigns?.map(c => [c.id, c.name]) || []);

        // Fetch leads from scraping_campaign_leads table only for user's campaigns
        const { data: scrapingLeads, error: scrapingError } = await supabase
            .from('scraping_campaign_leads')
            .select('*')
            .in('scraping_campaign_id', scrapingCampaignIds.length > 0 ? scrapingCampaignIds : ['00000000-0000-0000-0000-000000000000']) // Use dummy UUID if no campaigns
            .order('collected_at', { ascending: false });

        if (scrapingError) {
            console.error('Error fetching scraping leads:', scrapingError);
        }

        // Fetch LinkedIn Intent campaigns and leads
        const { data: intentCampaigns, error: intentCampaignsError } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id, name')
            .eq('user_id', user.id);

        if (intentCampaignsError) {
            console.error('Error fetching LinkedIn Intent campaigns:', intentCampaignsError);
        }

        const intentCampaignIds = intentCampaigns?.map(c => c.id) || [];
        const intentCampaignNameMap = new Map(intentCampaigns?.map(c => [c.id, c.name]) || []);

        // Fetch leads from linkedin_intent_leads table
        const { data: intentLeads, error: intentError } = await supabase
            .from('linkedin_intent_leads')
            .select('*')
            .in('campaign_id', intentCampaignIds.length > 0 ? intentCampaignIds : ['00000000-0000-0000-0000-000000000000'])
            .order('created_at', { ascending: false });

        if (intentError) {
            console.error('Error fetching LinkedIn Intent leads:', intentError);
        }

        // Combine and format leads
        const allLeads: AllLeadsData[] = [];

        // Process campaign leads
        if (campaignLeads) {
            campaignLeads.forEach(lead => {
                const formattedLead: AllLeadsData = {
                    ...lead,
                    source: 'campaign',
                    campaign_name: campaignNameMap.get(lead.campaign_id) || 'Unknown Campaign',
                    display_name: lead.profile_data?.display_name || lead.profile_data?.full_name || lead.username,
                    email: lead.profile_data?.email || '',
                    company: lead.profile_data?.company || lead.profile_data?.business || '',
                    title: lead.profile_data?.title || lead.profile_data?.job_title || '',
                    avatar: lead.username.charAt(0).toUpperCase(),
                    lastActivity: new Date(lead.collected_at).toLocaleDateString()
                };
                allLeads.push(formattedLead);
            });
        }

        // Process scraping leads
        if (scrapingLeads) {
            scrapingLeads.forEach(lead => {
                const formattedLead: AllLeadsData = {
                    ...lead,
                    source: 'scraping',
                    campaign_id: lead.scraping_campaign_id,
                    campaign_name: scrapingCampaignNameMap.get(lead.scraping_campaign_id) || 'Unknown Scraping Campaign',
                    display_name: lead.profile_data?.display_name || lead.profile_data?.full_name || lead.username,
                    email: lead.profile_data?.email || '',
                    company: lead.profile_data?.company || lead.profile_data?.business || '',
                    title: lead.profile_data?.title || lead.profile_data?.job_title || '',
                    avatar: lead.username.charAt(0).toUpperCase(),
                    lastActivity: new Date(lead.collected_at).toLocaleDateString()
                };
                allLeads.push(formattedLead);
            });
        }

        // Process LinkedIn Intent leads
        if (intentLeads) {
            intentLeads.forEach((lead: any) => {
                // Use profile_picture_url if available, otherwise use first letter
                const avatar = lead.profile_picture_url || lead.name?.charAt(0).toUpperCase() || 'L';

                const formattedLead: AllLeadsData = {
                    id: lead.id,
                    campaign_id: lead.campaign_id,
                    username: lead.linkedin_profile_id,
                    source_type: 'linkedin_intent' as any,
                    source_value: null,
                    profile_data: {
                        display_name: lead.name,
                        headline: lead.headline,
                        profile_url: lead.profile_url,
                        location: lead.location,
                        profile_picture_url: lead.profile_picture_url
                    },
                    is_filtered: false,
                    filter_reason: null,
                    priority: lead.intent_score || 0,
                    collected_at: lead.created_at,
                    created_at: lead.created_at,
                    status: lead.status,
                    lead_list_lead_id: null,
                    source: 'campaign' as const,
                    campaign_name: intentCampaignNameMap.get(lead.campaign_id) || 'Unknown LinkedIn Intent Campaign',
                    display_name: lead.name,
                    email: '',
                    company: '',
                    title: lead.headline || '',
                    avatar: avatar,
                    lastActivity: new Date(lead.last_engagement_at || lead.created_at).toLocaleDateString()
                };
                allLeads.push(formattedLead);
            });
        }

        // Sort all leads by collected_at descending
        allLeads.sort((a, b) => new Date(b.collected_at).getTime() - new Date(a.collected_at).getTime());

        return allLeads;
    } catch (error) {
        console.error('Error in fetchAllLeads:', error);
        throw error;
    }
}

// Fetch leads for a specific campaign
export async function fetchCampaignLeads(campaignId: string): Promise<AllLeadsData[]> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        // First verify the campaign belongs to this user
        const { data: campaign, error: campaignError } = await supabase
            .from('campaigns')
            .select('id, name, user_id')
            .eq('id', campaignId)
            .eq('user_id', user.id)
            .single();

        if (campaignError || !campaign) {
            console.error('Error fetching campaign or unauthorized:', campaignError);
            throw new Error('Campaign not found or unauthorized');
        }

        // Now fetch leads for this campaign
        const { data: leads, error } = await supabase
            .from('campaign_leads')
            .select('*')
            .eq('campaign_id', campaignId)
            .order('collected_at', { ascending: false });

        if (error) {
            console.error('Error fetching campaign leads:', error);
            throw error;
        }

        const formattedLeads: AllLeadsData[] = (leads || []).map(lead => ({
            ...lead,
            source: 'campaign' as const,
            campaign_name: campaign.name,
            display_name: lead.profile_data?.display_name || lead.profile_data?.full_name || lead.username,
            email: lead.profile_data?.email || '',
            company: lead.profile_data?.company || lead.profile_data?.business || '',
            title: lead.profile_data?.title || lead.profile_data?.job_title || '',
            avatar: lead.username.charAt(0).toUpperCase(),
            lastActivity: new Date(lead.collected_at).toLocaleDateString()
        }));

        return formattedLeads;
    } catch (error) {
        console.error('Error in fetchCampaignLeads:', error);
        throw error;
    }
}

// Fetch leads for a specific scraping campaign
export async function fetchScrapingCampaignLeads(campaignId: string): Promise<AllLeadsData[]> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        // First verify the scraping campaign belongs to this user
        const { data: campaign, error: campaignError } = await supabase
            .from('scraping_campaigns')
            .select('id, name, user_id')
            .eq('id', campaignId)
            .eq('user_id', user.id)
            .single();

        if (campaignError || !campaign) {
            console.error('Error fetching scraping campaign or unauthorized:', campaignError);
            throw new Error('Scraping campaign not found or unauthorized');
        }

        // Now fetch leads for this scraping campaign
        const { data: leads, error } = await supabase
            .from('scraping_campaign_leads')
            .select('*')
            .eq('scraping_campaign_id', campaignId)
            .order('collected_at', { ascending: false });

        if (error) {
            console.error('Error fetching scraping campaign leads:', error);
            throw error;
        }

        const formattedLeads: AllLeadsData[] = (leads || []).map(lead => ({
            ...lead,
            source: 'scraping' as const,
            campaign_id: lead.scraping_campaign_id,
            campaign_name: campaign.name,
            display_name: lead.profile_data?.display_name || lead.profile_data?.full_name || lead.username,
            email: lead.profile_data?.email || '',
            company: lead.profile_data?.company || lead.profile_data?.business || '',
            title: lead.profile_data?.title || lead.profile_data?.job_title || '',
            avatar: lead.username.charAt(0).toUpperCase(),
            lastActivity: new Date(lead.collected_at).toLocaleDateString()
        }));

        return formattedLeads;
    } catch (error) {
        console.error('Error in fetchScrapingCampaignLeads:', error);
        throw error;
    }
}

// Get lead statistics
export async function fetchLeadStats() {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        // Get user's campaign IDs
        const { data: userCampaigns } = await supabase
            .from('campaigns')
            .select('id')
            .eq('user_id', user.id);

        const campaignIds = userCampaigns?.map(c => c.id) || [];

        // Get user's scraping campaign IDs
        const { data: userScrapingCampaigns } = await supabase
            .from('scraping_campaigns')
            .select('id')
            .eq('user_id', user.id);

        const scrapingCampaignIds = userScrapingCampaigns?.map(c => c.id) || [];

        // Get campaign leads count
        const { count: campaignLeadsCount, error: campaignError } = await supabase
            .from('campaign_leads')
            .select('*', { count: 'exact', head: true })
            .in('campaign_id', campaignIds.length > 0 ? campaignIds : ['00000000-0000-0000-0000-000000000000']);

        // Get scraping leads count
        const { count: scrapingLeadsCount, error: scrapingError } = await supabase
            .from('scraping_campaign_leads')
            .select('*', { count: 'exact', head: true })
            .in('scraping_campaign_id', scrapingCampaignIds.length > 0 ? scrapingCampaignIds : ['00000000-0000-0000-0000-000000000000']);

        // Get LinkedIn Intent campaign IDs
        const { data: userIntentCampaigns } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id')
            .eq('user_id', user.id);

        const intentCampaignIds = userIntentCampaigns?.map(c => c.id) || [];

        // Get LinkedIn Intent leads count
        const { count: intentLeadsCount, error: intentError } = await supabase
            .from('linkedin_intent_leads')
            .select('*', { count: 'exact', head: true })
            .in('campaign_id', intentCampaignIds.length > 0 ? intentCampaignIds : ['00000000-0000-0000-0000-000000000000']);

        if (campaignError || scrapingError || intentError) {
            console.error('Error fetching lead stats:', campaignError || scrapingError || intentError);
        }

        return {
            totalLeads: (campaignLeadsCount || 0) + (scrapingLeadsCount || 0) + (intentLeadsCount || 0),
            campaignLeads: campaignLeadsCount || 0,
            scrapingLeads: scrapingLeadsCount || 0,
            intentLeads: intentLeadsCount || 0
        };
    } catch (error) {
        console.error('Error in fetchLeadStats:', error);
        return {
            totalLeads: 0,
            campaignLeads: 0,
            scrapingLeads: 0,
            intentLeads: 0
        };
    }
}