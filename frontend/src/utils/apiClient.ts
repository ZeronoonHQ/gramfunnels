// src/utils/apiClient.ts - Shared API client for multi-platform functionality

import { supabase } from '../lib/supabase';
import { authUtils } from './auth';
import { API_BASE_URL, buildApiUrl } from '../config/api';

export interface Platform {
    id: string;
    name: string;
    display_name: string;
    is_active: boolean;
    coming_soon: boolean;
}

export interface SocialAccount {
    id: string;
    username: string;
    platform_name: string;
    platform_display_name: string;
    status: 'pending' | 'active' | 'error';
    error_message?: string;
    last_login?: string;
    created_at: string;
    profile_data?: any;
    warmup?: {
        phase: number;
        phaseName: string;
        trustScore: number;
        dailyLimits: {
            messages: number;
            follows: number;
            likes: number;
        };
        todayActivity: {
            messagesSent: number;
            messagesFailed: number;
        };
        remainingLimits: {
            messages: number;
            canSendMore: boolean;
        };
        isAgedAccount: boolean;
    };
}

export interface Campaign {
    id: string;
    name: string;
    status: string;
    messages_sent: number;
    response_count: number;
    created_at: string;
    updated_at: string;
}

export interface LeadList {
    id: string;
    name: string;
    lead_count: number;
    status: string;
    created_at: string;
}

export interface Notification {
    id: string;
    type: string;
    title: string;
    message: string;
    data: any;
    read: boolean;
    created_at: string;
    read_at?: string;
}

// Multi-Platform API Client
export class MultiPlatformAPIClient {
    private token: string | null = null;

    constructor() {
        this.token = null;
    }

    async getToken(): Promise<string | null> {
        if (!this.token) {
            const { data: { session } } = await supabase.auth.getSession();
            this.token = session?.access_token || null;
        }
        return this.token;
    }

    async request<T = any>(endpoint: string, options: RequestInit = {}, retryCount: number = 0): Promise<T> {
        const url = `${API_BASE_URL}${endpoint}`;
        const token = await this.getToken();

        const config: RequestInit = {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers,
            },
        };

        if (token) {
            config.headers = {
                ...config.headers,
                Authorization: `Bearer ${token}`,
            };
        }

        try {
            const response = await fetch(url, config);

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));

                // If we get a 401 and haven't retried yet, refresh token and retry
                if (response.status === 401 && retryCount === 0) {
                    console.log('Token expired, refreshing and retrying...');
                    this.token = null; // Clear cached token
                    await this.refreshToken(); // Get fresh token
                    return this.request(endpoint, options, retryCount + 1); // Retry once
                }

                throw new Error(errorData.error || `API Error: ${response.statusText}`);
            }

            return await response.json();
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    }

    // Auth methods
    async signInWithPassword(email: string, password: string) {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        this.token = data.session?.access_token || null;
        return data;
    }

    async signUp(email: string, password: string, userData: any = {}) {
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: { data: userData }
        });
        if (error) throw error;
        this.token = data.session?.access_token || null;
        return data;
    }

    async getCurrentUser() {
        return authUtils.getCurrentUser();
    }

    async signOut() {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
        this.token = null;
    }

    // Multi-platform social accounts
    async getPlatforms(): Promise<Platform[]> {
        return this.request('/social-accounts/platforms');
    }

    async getSocialAccounts(): Promise<SocialAccount[]> {
        return this.request('/social-accounts');
    }

    async addSocialAccount(accountData: {
        platform: string;
        username: string;
        authData: any;
        proxyUrl?: string;
    }) {
        return this.request('/social-accounts', {
            method: 'POST',
            body: JSON.stringify(accountData),
        });
    }

    async testSocialAccount(id: string) {
        return this.request(`/social-accounts/${id}/test`, {
            method: 'POST',
        });
    }

    async deleteSocialAccount(id: string) {
        return this.request(`/social-accounts/${id}`, {
            method: 'DELETE',
        });
    }

    async validateTwitterCookies(cookies: string) {
        return this.request('/social-accounts/validate-cookies', {
            method: 'POST',
            body: JSON.stringify({ cookies }),
        });
    }

    async getPlatformLeadSources(platform: string) {
        return this.request(`/social-accounts/platforms/${platform}/lead-sources`);
    }

    async getPlatformCampaignFilters(platform: string) {
        return this.request(`/social-accounts/platforms/${platform}/campaign-filters`);
    }

    // Legacy Instagram endpoints (for backward compatibility)
    async getAccounts() {
        return this.request('/accounts');
    }

    async addAccount(accountData: any) {
        return this.request('/accounts', {
            method: 'POST',
            body: JSON.stringify(accountData),
        });
    }

    async testAccount(id: string) {
        return this.request(`/accounts/${id}/test`, {
            method: 'POST',
        });
    }

    async deleteAccount(id: string) {
        return this.request(`/accounts/${id}`, {
            method: 'DELETE',
        });
    }

    // Campaign methods
    async getCampaigns(): Promise<Campaign[]> {
        return this.request('/campaigns');
    }

    async getCampaign(id: string): Promise<Campaign> {
        return this.request(`/campaigns/${id}`);
    }

    async createCampaign(campaignData: any) {
        return this.request('/campaigns', {
            method: 'POST',
            body: JSON.stringify(campaignData),
        });
    }

    async updateCampaign(id: string, campaignData: any) {
        return this.request(`/campaigns/${id}`, {
            method: 'PUT',
            body: JSON.stringify(campaignData),
        });
    }

    async launchCampaign(id: string) {
        return this.request(`/campaigns/${id}/launch`, {
            method: 'POST',
        });
    }

    async pauseCampaign(id: string) {
        return this.request(`/v2/campaigns/${id}/pause`, {
            method: 'POST',
        });
    }

    async resumeCampaign(id: string) {
        return this.request(`/v2/campaigns/${id}/resume`, {
            method: 'POST',
        });
    }

    async stopCampaign(id: string) {
        return this.request(`/v2/campaigns/${id}/stop`, {
            method: 'POST',
        });
    }

    async deleteCampaign(id: string) {
        return this.request(`/v2/campaigns/${id}`, {
            method: 'DELETE',
        });
    }

    // Lead Lists methods
    async getLeadLists(): Promise<LeadList[]> {
        return this.request('/lead-lists');
    }

    async getLeadList(id: string): Promise<LeadList> {
        return this.request(`/lead-lists/${id}`);
    }

    async createLeadList(listData: any) {
        return this.request('/lead-lists', {
            method: 'POST',
            body: JSON.stringify(listData),
        });
    }

    async deleteLeadList(id: string) {
        return this.request(`/lead-lists/${id}`, {
            method: 'DELETE',
        });
    }

    async getLeadListLeads(id: string, page: number = 1, limit: number = 50) {
        return this.request(`/lead-lists/${id}/leads?page=${page}&limit=${limit}`);
    }

    // Scraping Campaigns methods
    async getScrapingCampaigns() {
        return this.request('/lead-scraping/campaigns');
    }

    async createScrapingCampaign(campaignData: any) {
        return this.request('/lead-scraping/campaigns', {
            method: 'POST',
            body: JSON.stringify(campaignData),
        });
    }

    async pauseScrapingCampaign(id: string) {
        return this.request(`/lead-scraping/campaigns/${id}/pause`, {
            method: 'POST',
        });
    }

    async resumeScrapingCampaign(id: string) {
        return this.request(`/lead-scraping/campaigns/${id}/resume`, {
            method: 'POST',
        });
    }

    async stopScrapingCampaign(id: string) {
        return this.request(`/lead-scraping/campaigns/${id}/stop`, {
            method: 'POST',
        });
    }

    async deleteScrapingCampaign(id: string) {
        return this.request(`/lead-scraping/campaigns/${id}`, {
            method: 'DELETE',
        });
    }

    // User methods
    async getUserCredits() {
        return this.request('/user/credits');
    }

    // Notification methods
    async getNotifications(limit: number = 20, offset: number = 0): Promise<{ notifications: Notification[]; total: number; unread: number }> {
        return this.request(`/notifications?limit=${limit}&offset=${offset}`);
    }

    async markNotificationAsRead(id: string): Promise<void> {
        return this.request(`/notifications/${id}/read`, {
            method: 'POST',
        });
    }

    async markAllNotificationsAsRead(): Promise<void> {
        return this.request('/notifications/read-all', {
            method: 'POST',
        });
    }

    async getUnreadNotificationCount(): Promise<{ count: number }> {
        return this.request('/notifications/unread-count');
    }

    // Inbox/Unibox methods
    async getInboxChats(options?: { unread?: boolean; limit?: number }) {
        const params = new URLSearchParams();
        if (options?.unread !== undefined) {
            params.append('unread', String(options.unread));
        }
        if (options?.limit) {
            params.append('limit', String(options.limit));
        }
        const queryString = params.toString();
        return this.request(`/inbox/chats${queryString ? `?${queryString}` : ''}`);
    }

    async getChatMessages(chatId: string, accountId: string, options?: {
        limit?: number;
        cursor?: string;
        before?: string;
        after?: string;
    }) {
        const params = new URLSearchParams({ account_id: accountId });
        if (options?.limit) {
            params.append('limit', String(options.limit));
        }
        if (options?.cursor) {
            params.append('cursor', options.cursor);
        }
        if (options?.before) {
            params.append('before', options.before);
        }
        if (options?.after) {
            params.append('after', options.after);
        }
        return this.request(`/inbox/chats/${chatId}/messages?${params.toString()}`);
    }

    async sendInboxMessage(chatId: string, accountId: string, text: string, attachments?: any[]) {
        return this.request(`/inbox/chats/${chatId}/messages`, {
            method: 'POST',
            body: JSON.stringify({ account_id: accountId, text, attachments }),
        });
    }

    // Sequence Engine methods
    async getSequenceTemplates(filters?: {
        platform?: 'linkedin' | 'instagram';
        category?: string;
        is_active?: boolean;
    }) {
        const params = new URLSearchParams();
        if (filters?.platform) {
            params.append('platform', filters.platform);
        }
        if (filters?.category) {
            params.append('category', filters.category);
        }
        if (filters?.is_active !== undefined) {
            params.append('is_active', String(filters.is_active));
        }
        const queryString = params.toString();
        return this.request(`/sequences/templates${queryString ? `?${queryString}` : ''}`);
    }

    async getSequenceTemplate(id: string) {
        return this.request(`/sequences/templates/${id}`);
    }

    async createSequenceTemplate(templateData: {
        name: string;
        platform: 'linkedin' | 'instagram';
        category: string;
        description?: string;
        steps: any[];
    }) {
        return this.request('/sequences/templates', {
            method: 'POST',
            body: JSON.stringify(templateData),
        });
    }

    async updateSequenceTemplate(id: string, templateData: {
        name?: string;
        description?: string;
        steps?: any[];
        is_active?: boolean;
    }) {
        return this.request(`/sequences/templates/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(templateData),
        });
    }

    async getSequenceEnrollments(filters?: {
        workflow_id?: string;
        template_id?: string;
        status?: string;
        limit?: number;
        offset?: number;
    }) {
        const params = new URLSearchParams();
        if (filters?.workflow_id) {
            params.append('workflow_id', filters.workflow_id);
        }
        if (filters?.template_id) {
            params.append('template_id', filters.template_id);
        }
        if (filters?.status) {
            params.append('status', filters.status);
        }
        if (filters?.limit) {
            params.append('limit', String(filters.limit));
        }
        if (filters?.offset) {
            params.append('offset', String(filters.offset));
        }
        const queryString = params.toString();
        return this.request(`/sequences/enrollments${queryString ? `?${queryString}` : ''}`);
    }

    async getSequenceEnrollmentStats(workflowId: string) {
        return this.request(`/sequences/enrollments/stats?workflow_id=${workflowId}`);
    }

    async getSequenceEnrollmentDetail(id: string) {
        return this.request(`/sequences/enrollments/${id}`);
    }

    async pauseSequenceEnrollment(id: string) {
        return this.request(`/sequences/enrollments/${id}/pause`, {
            method: 'POST',
        });
    }

    async resumeSequenceEnrollment(id: string) {
        return this.request(`/sequences/enrollments/${id}/resume`, {
            method: 'POST',
        });
    }

    async cancelSequenceEnrollment(id: string) {
        return this.request(`/sequences/enrollments/${id}/cancel`, {
            method: 'POST',
        });
    }

    async getSequenceExecutions(enrollmentId: string) {
        return this.request(`/sequences/executions?enrollment_id=${enrollmentId}`);
    }

    // Workflow Execution & Monitoring
    async getWorkflowLiveStats(workflowId: string) {
        return this.request(`/workflows/${workflowId}/live-stats`);
    }

    async getWorkflowExecutions(workflowId: string, limit: number = 50, offset: number = 0) {
        return this.request(`/workflows/${workflowId}/executions?limit=${limit}&offset=${offset}`);
    }

    async getWorkflowStats(workflowId: string) {
        return this.request(`/workflows/${workflowId}/stats`);
    }

    async getWorkflowPoolStatus(workflowId: string) {
        return this.request(`/workflows/${workflowId}/pool-status`);
    }

    // Workflow Control Actions
    async startWorkflow(workflowId: string) {
        return this.request(`/workflows/${workflowId}/start`, {
            method: 'POST',
        });
    }

    async pauseWorkflow(workflowId: string) {
        return this.request(`/workflows/${workflowId}/pause`, {
            method: 'POST',
        });
    }

    async resumeWorkflow(workflowId: string) {
        return this.request(`/workflows/${workflowId}/resume`, {
            method: 'POST',
        });
    }

    async stopWorkflow(workflowId: string) {
        return this.request(`/workflows/${workflowId}/stop`, {
            method: 'POST',
        });
    }

    // Dashboard API
    async getHeroLead() {
        return this.request('/dashboard/hero-lead');
    }

    /**
     * Create a LinkedIn post
     */
    async createLinkedInPost(
        accountId: string,
        postData: {
            text: string;
            mentions?: Array<{ name: string; profile_id: string; is_company?: boolean }>;
            external_link?: string;
            as_organization?: string;
        },
        files?: File[]
    ) {
        const formData = new FormData();
        formData.append('accountId', accountId);
        formData.append('text', postData.text);

        if (postData.mentions && postData.mentions.length > 0) {
            formData.append('mentions', JSON.stringify(postData.mentions));
        }
        if (postData.external_link) {
            formData.append('external_link', postData.external_link);
        }
        if (postData.as_organization) {
            formData.append('as_organization', postData.as_organization);
        }
        if (files && files.length > 0) {
            files.forEach((file) => formData.append('attachments', file));
        }

        const token = await this.getToken();
        const response = await fetch(`${API_BASE_URL}/linkedin-posts/create`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${token}`,
                // Don't set Content-Type - browser sets it with boundary
            },
            body: formData,
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || 'Failed to create post');
        }

        return await response.json();
    }

    // Helper methods
    async refreshToken() {
        const { data: { session } } = await supabase.auth.getSession();
        this.token = session?.access_token || null;
        return this.token;
    }

    clearToken() {
        this.token = null;
    }
}

// Export singleton instance
export const apiClient = new MultiPlatformAPIClient();

// Export helper functions
export const createApiClient = () => new MultiPlatformAPIClient();

export default apiClient;