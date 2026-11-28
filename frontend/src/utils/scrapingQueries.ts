// Scraping Campaign and Lead List related Supabase queries
// Direct database queries to replace slow API calls

import { supabase } from '../lib/supabase';

export interface ScrapingCampaign {
    id: string;
    user_id: string;
    account_id: string;
    name: string;
    status: string;
    target_count: number;
    leads_collected: number;
    sources: any;
    filters: any;
    lead_list_id: string | null;
    error_message: string | null;
    started_at: string | null;
    completed_at: string | null;
    created_at: string;
    updated_at: string;
    // Joined data
    social_account?: {
        username: string;
        platform_id: string;
        status: string;
    };
    lead_list?: {
        name: string;
        lead_count: number;
    };
}

export interface ScrapingCampaignLead {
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
}

export interface LeadList {
    id: string;
    user_id: string;
    name: string;
    source_type: string;
    lead_count: number;
    status: string;
    scraping_campaign_id: string | null;
    created_at: string;
    updated_at: string;
}

export interface ScrapingStats {
    totalCampaigns: number;
    activeCampaigns: number;
    completedCampaigns: number;
    totalLeadsCollected: number;
    averageLeadsPerCampaign: number;
    successRate: number;
}

export interface LeadStats {
    totalLeads: number;
    filteredLeads: number;
    validLeads: number;
    uniqueProfiles: number;
    averageProfileData: number;
}

// Fetch scraping campaigns for the current user
export async function fetchUserScrapingCampaigns(): Promise<ScrapingCampaign[]> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        const { data, error } = await supabase
            .from('scraping_campaigns')
            .select(`
                *,
                social_accounts!scraping_campaigns_account_id_fkey (
                    username,
                    platform_id,
                    status
                )
            `)
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Error fetching scraping campaigns:', error);
            throw error;
        }

        return data || [];
    } catch (error) {
        console.error('Error in fetchUserScrapingCampaigns:', error);
        throw error;
    }
}

// Fetch scraping campaign leads
export async function fetchScrapingCampaignLeads(campaignId?: string): Promise<ScrapingCampaignLead[]> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        let query = supabase
            .from('scraping_campaign_leads')
            .select(`
                *,
                scraping_campaigns!scraping_campaign_leads_scraping_campaign_id_fkey (
                    user_id
                )
            `)
            .eq('scraping_campaigns.user_id', user.id)
            .order('collected_at', { ascending: false });

        if (campaignId) {
            query = query.eq('scraping_campaign_id', campaignId);
        }

        const { data, error } = await query;

        if (error) {
            console.error('Error fetching scraping campaign leads:', error);
            throw error;
        }

        return data || [];
    } catch (error) {
        console.error('Error in fetchScrapingCampaignLeads:', error);
        throw error;
    }
}

// Fetch scraping campaign statistics
export async function fetchScrapingStats(): Promise<ScrapingStats> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        const { data: campaigns, error } = await supabase
            .from('scraping_campaigns')
            .select('status, leads_collected')
            .eq('user_id', user.id);

        if (error) {
            console.error('Error fetching scraping stats:', error);
            throw error;
        }

        if (!campaigns) {
            return {
                totalCampaigns: 0,
                activeCampaigns: 0,
                completedCampaigns: 0,
                totalLeadsCollected: 0,
                averageLeadsPerCampaign: 0,
                successRate: 0
            };
        }

        const totalCampaigns = campaigns.length;
        const activeCampaigns = campaigns.filter(c => c.status === 'active' || c.status === 'running').length;
        const completedCampaigns = campaigns.filter(c => c.status === 'completed').length;
        const totalLeadsCollected = campaigns.reduce((sum, c) => sum + (c.leads_collected || 0), 0);
        const averageLeadsPerCampaign = totalCampaigns > 0 ? totalLeadsCollected / totalCampaigns : 0;
        const successRate = totalCampaigns > 0 ? (completedCampaigns / totalCampaigns) * 100 : 0;

        return {
            totalCampaigns,
            activeCampaigns,
            completedCampaigns,
            totalLeadsCollected,
            averageLeadsPerCampaign,
            successRate
        };
    } catch (error) {
        console.error('Error in fetchScrapingStats:', error);
        throw error;
    }
}

// Create a new scraping campaign
export async function createScrapingCampaign(campaignData: Partial<ScrapingCampaign>): Promise<ScrapingCampaign> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        const { data, error } = await supabase
            .from('scraping_campaigns')
            .insert({
                ...campaignData,
                user_id: user.id,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            })
            .select()
            .single();

        if (error) {
            console.error('Error creating scraping campaign:', error);
            throw error;
        }

        return data;
    } catch (error) {
        console.error('Error in createScrapingCampaign:', error);
        throw error;
    }
}

// Update scraping campaign status
export async function updateScrapingCampaignStatus(campaignId: string, status: string): Promise<void> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        const { error } = await supabase
            .from('scraping_campaigns')
            .update({
                status,
                updated_at: new Date().toISOString(),
                ...(status === 'active' && { started_at: new Date().toISOString() }),
                ...(status === 'completed' && { completed_at: new Date().toISOString() })
            })
            .eq('id', campaignId)
            .eq('user_id', user.id);

        if (error) {
            console.error('Error updating scraping campaign status:', error);
            throw error;
        }
    } catch (error) {
        console.error('Error in updateScrapingCampaignStatus:', error);
        throw error;
    }
}

// Delete scraping campaign
export async function deleteScrapingCampaign(campaignId: string): Promise<void> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        const { error } = await supabase
            .from('scraping_campaigns')
            .delete()
            .eq('id', campaignId)
            .eq('user_id', user.id);

        if (error) {
            console.error('Error deleting scraping campaign:', error);
            throw error;
        }
    } catch (error) {
        console.error('Error in deleteScrapingCampaign:', error);
        throw error;
    }
}

// Export scraping campaign data
export async function exportScrapingCampaignData(campaignId: string): Promise<any> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        const { data: campaign, error: campaignError } = await supabase
            .from('scraping_campaigns')
            .select(`
                *,
                scraping_campaign_leads (*)
            `)
            .eq('id', campaignId)
            .eq('user_id', user.id)
            .single();

        if (campaignError) {
            console.error('Error fetching scraping campaign for export:', campaignError);
            throw campaignError;
        }

        return campaign;
    } catch (error) {
        console.error('Error in exportScrapingCampaignData:', error);
        throw error;
    }
}

// Export all leads data
export async function exportAllLeadsData(): Promise<any[]> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        const { data, error } = await supabase
            .from('scraping_campaign_leads')
            .select(`
                *,
                scraping_campaigns!scraping_campaign_leads_scraping_campaign_id_fkey (
                    name,
                    user_id
                )
            `)
            .eq('scraping_campaigns.user_id', user.id)
            .order('collected_at', { ascending: false });

        if (error) {
            console.error('Error fetching all leads for export:', error);
            throw error;
        }

        return data || [];
    } catch (error) {
        console.error('Error in exportAllLeadsData:', error);
        throw error;
    }
}

// Fetch lead lists for the current user
export async function fetchUserLeadLists(): Promise<LeadList[]> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        const { data, error } = await supabase
            .from('lead_lists')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Error fetching lead lists:', error);
            throw error;
        }

        return data || [];
    } catch (error) {
        console.error('Error in fetchUserLeadLists:', error);
        throw error;
    }
}

// Create a new lead list
export async function createLeadList(leadListData: Partial<LeadList>): Promise<LeadList> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        const { data, error } = await supabase
            .from('lead_lists')
            .insert({
                ...leadListData,
                user_id: user.id,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            })
            .select()
            .single();

        if (error) {
            console.error('Error creating lead list:', error);
            throw error;
        }

        return data;
    } catch (error) {
        console.error('Error in createLeadList:', error);
        throw error;
    }
}

// Fetch lead statistics
export async function fetchLeadStats(): Promise<LeadStats> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        const { data: leads, error } = await supabase
            .from('scraping_campaign_leads')
            .select(`
                is_filtered,
                profile_data,
                scraping_campaigns!scraping_campaign_leads_scraping_campaign_id_fkey (
                    user_id
                )
            `)
            .eq('scraping_campaigns.user_id', user.id);

        if (error) {
            console.error('Error fetching lead stats:', error);
            throw error;
        }

        if (!leads) {
            return {
                totalLeads: 0,
                filteredLeads: 0,
                validLeads: 0,
                uniqueProfiles: 0,
                averageProfileData: 0
            };
        }

        const totalLeads = leads.length;
        const filteredLeads = leads.filter(l => l.is_filtered).length;
        const validLeads = totalLeads - filteredLeads;
        const uniqueProfiles = new Set(leads.map(l => l.profile_data?.username)).size;
        const averageProfileData = leads.reduce((sum, l) => {
            return sum + (l.profile_data ? Object.keys(l.profile_data).length : 0);
        }, 0) / totalLeads;

        return {
            totalLeads,
            filteredLeads,
            validLeads,
            uniqueProfiles,
            averageProfileData
        };
    } catch (error) {
        console.error('Error in fetchLeadStats:', error);
        throw error;
    }
}

// Start scraping campaign (placeholder - in real implementation would trigger background job)
export async function startScrapingCampaign(campaignId: string): Promise<void> {
    try {
        await updateScrapingCampaignStatus(campaignId, 'active');
        // In a real implementation, this would trigger a background job to start scraping
        console.log(`Scraping campaign ${campaignId} started`);
    } catch (error) {
        console.error('Error in startScrapingCampaign:', error);
        throw error;
    }
}

// Stop scraping campaign
export async function stopScrapingCampaign(campaignId: string): Promise<void> {
    try {
        await updateScrapingCampaignStatus(campaignId, 'stopped');
        console.log(`Scraping campaign ${campaignId} stopped`);
    } catch (error) {
        console.error('Error in stopScrapingCampaign:', error);
        throw error;
    }
}