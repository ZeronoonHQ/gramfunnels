/**
 * API Client for Infinite Outreach V1
 * Handles all HTTP requests to the infinite outreach backend API
 */

import { API_BASE_URL } from '../config/api';
import { supabase } from '../lib/supabase';
import type {
    InfiniteOutreachCampaign,
    CampaignCycle,
    QuotaStatus,
    KeywordPerformance,
    CreateCampaignData,
    CampaignStats,
    LeadPoolResponse,
    PoolStats,
    QueuePreview,
    ScoreHistory
} from '../types/infiniteOutreach';

/**
 * Get auth token from Supabase session
 */
const getAuthToken = async (): Promise<string | null> => {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token || null;
};

/**
 * Create headers with auth token
 */
const createHeaders = async (): Promise<HeadersInit> => {
    const token = await getAuthToken();
    return {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
    };
};

export const infiniteOutreachApi = {
    /**
     * Campaign CRUD Operations
     */

    async createCampaign(data: CreateCampaignData): Promise<{ campaign: InfiniteOutreachCampaign }> {
        const headers = await createHeaders();
        const response = await fetch(`${API_BASE_URL}/infinite-outreach/campaigns`, {
            method: 'POST',
            headers,
            body: JSON.stringify(data)
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.message || 'Failed to create campaign');
        }

        return response.json();
    },

    async getCampaigns(): Promise<InfiniteOutreachCampaign[]> {
        const headers = await createHeaders();
        const response = await fetch(`${API_BASE_URL}/infinite-outreach/campaigns`, {
            headers
        });

        if (!response.ok) {
            throw new Error('Failed to fetch campaigns');
        }

        return response.json();
    },

    async getCampaignDetails(id: string): Promise<InfiniteOutreachCampaign> {
        const headers = await createHeaders();
        const response = await fetch(`${API_BASE_URL}/infinite-outreach/campaigns/${id}`, {
            headers
        });

        if (!response.ok) {
            throw new Error('Failed to fetch campaign details');
        }

        return response.json();
    },

    async updateCampaign(id: string, updates: Partial<CreateCampaignData>): Promise<{ campaign: InfiniteOutreachCampaign }> {
        const headers = await createHeaders();
        const response = await fetch(`${API_BASE_URL}/infinite-outreach/campaigns/${id}`, {
            method: 'PATCH',
            headers,
            body: JSON.stringify(updates)
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.message || 'Failed to update campaign');
        }

        return response.json();
    },

    async deleteCampaign(id: string): Promise<{ message: string }> {
        const headers = await createHeaders();
        const response = await fetch(`${API_BASE_URL}/infinite-outreach/campaigns/${id}`, {
            method: 'DELETE',
            headers
        });

        if (!response.ok) {
            throw new Error('Failed to delete campaign');
        }

        return response.json();
    },

    /**
     * Campaign Control Operations
     */

    async pauseCampaign(id: string): Promise<{ message: string; campaign: InfiniteOutreachCampaign }> {
        const headers = await createHeaders();
        const response = await fetch(`${API_BASE_URL}/infinite-outreach/campaigns/${id}/pause`, {
            method: 'POST',
            headers
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.message || 'Failed to pause campaign');
        }

        return response.json();
    },

    async resumeCampaign(id: string): Promise<{ message: string; campaign: InfiniteOutreachCampaign }> {
        const headers = await createHeaders();
        const response = await fetch(`${API_BASE_URL}/infinite-outreach/campaigns/${id}/resume`, {
            method: 'POST',
            headers
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.message || 'Failed to resume campaign');
        }

        return response.json();
    },

    /**
     * Monitoring & Analytics
     */

    async getQuotaStatus(id: string): Promise<QuotaStatus> {
        const headers = await createHeaders();
        const response = await fetch(`${API_BASE_URL}/infinite-outreach/campaigns/${id}/quota`, {
            headers
        });

        if (!response.ok) {
            throw new Error('Failed to fetch quota status');
        }

        return response.json();
    },

    async getCycles(id: string, limit: number = 20, offset: number = 0): Promise<{ cycles: CampaignCycle[]; total: number }> {
        const headers = await createHeaders();
        const response = await fetch(
            `${API_BASE_URL}/infinite-outreach/campaigns/${id}/cycles?limit=${limit}&offset=${offset}`,
            { headers }
        );

        if (!response.ok) {
            throw new Error('Failed to fetch cycles');
        }

        const cycles = await response.json();
        return { cycles, total: cycles.length };
    },

    async getKeywords(id: string): Promise<{ keywords: KeywordPerformance[] }> {
        const headers = await createHeaders();
        const response = await fetch(`${API_BASE_URL}/infinite-outreach/campaigns/${id}/keywords`, {
            headers
        });

        if (!response.ok) {
            throw new Error('Failed to fetch keywords');
        }

        const data = await response.json();
        // Combine seed_keywords and ai_keywords into single array
        const keywords = [...(data.seed_keywords || []), ...(data.ai_keywords || [])];
        return { keywords };
    },

    async getCampaignStats(id: string): Promise<CampaignStats> {
        const headers = await createHeaders();
        const response = await fetch(`${API_BASE_URL}/infinite-outreach/campaigns/${id}/stats`, {
            headers
        });

        if (!response.ok) {
            throw new Error('Failed to fetch campaign stats');
        }

        const data = await response.json();
        return data.stats;
    },

    async getPoolStats(id: string): Promise<PoolStats> {
        const headers = await createHeaders();
        const response = await fetch(`${API_BASE_URL}/infinite-outreach/campaigns/${id}/pool-stats`, {
            headers
        });

        if (!response.ok) {
            throw new Error('Failed to fetch pool stats');
        }

        return response.json();
    },

    async getQueuePreview(id: string, limit: number = 20): Promise<QueuePreview> {
        const headers = await createHeaders();
        const response = await fetch(
            `${API_BASE_URL}/infinite-outreach/campaigns/${id}/queue-preview?limit=${limit}`,
            { headers }
        );

        if (!response.ok) {
            throw new Error('Failed to fetch queue preview');
        }

        return response.json();
    },

    async getScoreHistory(id: string): Promise<ScoreHistory> {
        const headers = await createHeaders();
        const response = await fetch(`${API_BASE_URL}/infinite-outreach/campaigns/${id}/score-history`, {
            headers
        });

        if (!response.ok) {
            throw new Error('Failed to fetch score history');
        }

        return response.json();
    },

    /**
     * Manual Controls
     */

    async expandKeywords(id: string): Promise<{ message: string; keywords_generated: string[] }> {
        const headers = await createHeaders();
        const response = await fetch(
            `${API_BASE_URL}/infinite-outreach/campaigns/${id}/expand-keywords`,
            {
                method: 'POST',
                headers
            }
        );

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.message || 'Failed to expand keywords');
        }

        return response.json();
    },

    async runCycle(id: string): Promise<{ success: boolean; cycle: any; message: string }> {
        const headers = await createHeaders();
        const response = await fetch(
            `${API_BASE_URL}/infinite-outreach/campaigns/${id}/run-cycle`,
            {
                method: 'POST',
                headers
            }
        );

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.message || 'Failed to run cycle');
        }

        return response.json();
    },

    async getLeads(id: string, limit: number = 100, offset: number = 0, status?: string): Promise<LeadPoolResponse> {
        const headers = await createHeaders();
        const params = new URLSearchParams({
            limit: limit.toString(),
            offset: offset.toString()
        });

        if (status) {
            params.append('status', status);
        }

        const response = await fetch(
            `${API_BASE_URL}/infinite-outreach/campaigns/${id}/leads?${params}`,
            { headers }
        );

        if (!response.ok) {
            throw new Error('Failed to fetch leads');
        }

        return response.json();
    },

    /**
     * Helpers
     */

    async getSocialAccounts(): Promise<any[]> {
        const headers = await createHeaders();
        const response = await fetch(`${API_BASE_URL}/social-accounts`, {
            headers
        });

        if (!response.ok) {
            throw new Error('Failed to fetch social accounts');
        }

        const data = await response.json();
        return data.accounts || data;
    }
};

export default infiniteOutreachApi;
