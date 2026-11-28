// Campaign-related Supabase queries
// Direct database queries to replace slow API calls

import { supabase } from '../lib/supabase';

export interface Campaign {
    id: string;
    user_id: string;
    account_id: string;
    name: string;
    status: string;
    target_count: number;
    messages_sent: number;
    response_count: number;
    message_template: string;
    filters: any;
    created_at: string;
    started_at: string | null;
    completed_at: string | null;
    is_draft: boolean;
    targeting_description: string | null;
    lead_sources: any;
    sequences: any;
    schedule: any;
    updated_at: string;
    lead_source_type: string | null;
    lead_list_id: string | null;
    custom_leads: string | null;
    run_immediately: string | null;
    platform_id: string | null;
    // Joined data
    social_account?: {
        username: string;
        platform_id: string;
        status: string;
    };
    platform?: {
        name: string;
        display_name: string;
    };
}

export interface CampaignStats {
    totalCampaigns: number;
    activeCampaigns: number;
    completedCampaigns: number;
    totalMessagesSent: number;
    totalResponses: number;
    responseRate: number;
    averageResponseRate: number;
}

// Fetch campaigns for the current user
export async function fetchUserCampaigns(): Promise<Campaign[]> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        const { data, error } = await supabase
            .from('campaigns')
            .select(`
                *,
                social_accounts!campaigns_account_id_fkey (
                    username,
                    platform_id,
                    status
                ),
                platforms!campaigns_platform_id_fkey (
                    name,
                    display_name
                )
            `)
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Error fetching campaigns:', error);
            throw error;
        }

        return data || [];
    } catch (error) {
        console.error('Error in fetchUserCampaigns:', error);
        throw error;
    }
}

// Fetch campaign statistics for the current user
export async function fetchCampaignStats(): Promise<CampaignStats> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        // Get all campaigns for stats calculation
        const { data: campaigns, error } = await supabase
            .from('campaigns')
            .select('status, messages_sent, response_count')
            .eq('user_id', user.id);

        if (error) {
            console.error('Error fetching campaign stats:', error);
            throw error;
        }

        if (!campaigns) {
            return {
                totalCampaigns: 0,
                activeCampaigns: 0,
                completedCampaigns: 0,
                totalMessagesSent: 0,
                totalResponses: 0,
                responseRate: 0,
                averageResponseRate: 0
            };
        }

        // Calculate stats
        const totalCampaigns = campaigns.length;
        const activeCampaigns = campaigns.filter(c => c.status === 'active' || c.status === 'running').length;
        const completedCampaigns = campaigns.filter(c => c.status === 'completed').length;
        const totalMessagesSent = campaigns.reduce((sum, c) => sum + (c.messages_sent || 0), 0);
        const totalResponses = campaigns.reduce((sum, c) => sum + (c.response_count || 0), 0);
        const responseRate = totalMessagesSent > 0 ? (totalResponses / totalMessagesSent) * 100 : 0;
        
        // Calculate average response rate across campaigns
        const campaignsWithMessages = campaigns.filter(c => (c.messages_sent || 0) > 0);
        const averageResponseRate = campaignsWithMessages.length > 0 
            ? campaignsWithMessages.reduce((sum, c) => {
                const rate = c.messages_sent > 0 ? (c.response_count / c.messages_sent) * 100 : 0;
                return sum + rate;
            }, 0) / campaignsWithMessages.length
            : 0;

        return {
            totalCampaigns,
            activeCampaigns,
            completedCampaigns,
            totalMessagesSent,
            totalResponses,
            responseRate,
            averageResponseRate
        };
    } catch (error) {
        console.error('Error in fetchCampaignStats:', error);
        throw error;
    }
}

// Create a new campaign
export async function createCampaign(campaignData: Partial<Campaign>): Promise<Campaign> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        // Get platform_id from the selected social account if not provided
        let platformId = campaignData.platform_id;
        if (!platformId && campaignData.account_id) {
            const { data: account } = await supabase
                .from('social_accounts')
                .select('platform_id')
                .eq('id', campaignData.account_id)
                .eq('user_id', user.id)
                .single();
            
            platformId = account?.platform_id;
        }

        // Prepare the campaign data for insertion - filter out empty strings for UUID fields
        const insertData: any = {
            user_id: user.id,
            name: campaignData.name || 'Untitled Campaign',
            sequences: campaignData.sequences || {},
            schedule: campaignData.schedule || {},
            run_immediately: campaignData.run_immediately || 'false',
            daily_message_limit: campaignData.daily_message_limit || 50,
            status: 'queued',
            target_count: campaignData.target_count || 100,
            messages_sent: 0,
            response_count: 0,
            is_draft: false,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        };

        // Only add UUID fields if they have valid values
        if (campaignData.account_id && campaignData.account_id.trim() !== '') {
            insertData.account_id = campaignData.account_id;
        }
        
        if (campaignData.lead_list_id && campaignData.lead_list_id.trim() !== '') {
            insertData.lead_list_id = campaignData.lead_list_id;
        }
        
        if (platformId && platformId.trim() !== '') {
            insertData.platform_id = platformId;
        }

        const { data, error } = await supabase
            .from('campaigns')
            .insert(insertData)
            .select()
            .single();

        if (error) {
            console.error('Error creating campaign:', error);
            console.error('Insert data:', insertData);
            throw error;
        }

        return data;
    } catch (error) {
        console.error('Error in createCampaign:', error);
        throw error;
    }
}

// Update campaign status
export async function updateCampaignStatus(campaignId: string, status: string): Promise<void> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        const { error } = await supabase
            .from('campaigns')
            .update({ 
                status, 
                updated_at: new Date().toISOString(),
                ...(status === 'active' && { started_at: new Date().toISOString() }),
                ...(status === 'completed' && { completed_at: new Date().toISOString() })
            })
            .eq('id', campaignId)
            .eq('user_id', user.id);

        if (error) {
            console.error('Error updating campaign status:', error);
            throw error;
        }
    } catch (error) {
        console.error('Error in updateCampaignStatus:', error);
        throw error;
    }
}

// Delete campaign
export async function deleteCampaign(campaignId: string): Promise<void> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        const { error } = await supabase
            .from('campaigns')
            .delete()
            .eq('id', campaignId)
            .eq('user_id', user.id);

        if (error) {
            console.error('Error deleting campaign:', error);
            throw error;
        }
    } catch (error) {
        console.error('Error in deleteCampaign:', error);
        throw error;
    }
}

// Get campaign by ID
export async function fetchCampaignById(campaignId: string): Promise<Campaign | null> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        const { data, error } = await supabase
            .from('campaigns')
            .select(`
                *,
                social_accounts!campaigns_account_id_fkey (
                    username,
                    platform_id,
                    status
                ),
                platforms!campaigns_platform_id_fkey (
                    name,
                    display_name
                )
            `)
            .eq('id', campaignId)
            .eq('user_id', user.id)
            .single();

        if (error) {
            console.error('Error fetching campaign by ID:', error);
            throw error;
        }

        return data;
    } catch (error) {
        console.error('Error in fetchCampaignById:', error);
        throw error;
    }
}

// Export campaign data (for export functionality)
export async function exportCampaignData(campaignId: string): Promise<any> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            throw new Error('User not authenticated');
        }

        // Get campaign with leads and DM logs
        const { data: campaign, error: campaignError } = await supabase
            .from('campaigns')
            .select(`
                *,
                campaign_leads (*),
                dm_logs (*)
            `)
            .eq('id', campaignId)
            .eq('user_id', user.id)
            .single();

        if (campaignError) {
            console.error('Error fetching campaign for export:', campaignError);
            throw campaignError;
        }

        return campaign;
    } catch (error) {
        console.error('Error in exportCampaignData:', error);
        throw error;
    }
}