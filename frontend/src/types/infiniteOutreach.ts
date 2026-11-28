/**
 * Type definitions for Infinite Outreach V1
 * Matches backend API structure for Instagram infinite campaigns
 */

export interface AudienceSource {
    type: 'hashtag' | 'followers' | 'following' | 'contact_list';
    value: string;
    targetAccount?: string;
    contactListId?: string; // For contact_list type
}

export interface InfiniteOutreachCampaign {
    id: string;
    user_id: string;
    workflow_id: string;
    account_id: string; // Legacy: primary account
    account_ids?: string[]; // NEW: Array of 1-5 account UUIDs
    multi_account_enabled?: boolean; // NEW: True if multiple accounts
    current_account_index?: number; // NEW: Round-robin rotation index

    // Config
    name: string;
    daily_dm_target: number;
    seed_keywords: string[]; // Legacy field
    seed_sources: AudienceSource[]; // New unified field
    dm_template: string; // Legacy field (first template for backward compat)
    dm_templates?: string[]; // NEW: Array of 1-5 message templates
    loop_interval_hours: number;
    max_ai_keywords: number;

    // Quota
    daily_quota_remaining: number;
    quota_reset_at: string;
    total_dms_sent_today: number;

    // State
    status: 'running' | 'paused' | 'stopped' | 'quota_reached';
    started_at: string;
    stopped_at?: string;
    last_cycle_at?: string;
    next_cycle_at?: string;

    // AI
    ai_keywords_generated: number;
    last_ai_expansion_at?: string;

    // AI Qualification
    enable_ai_qualification?: boolean;
    ai_target_description?: string;
    ai_qualification_prompt?: string;

    created_at: string;
    updated_at: string;
}

export interface CampaignCycle {
    id: string;
    campaign_id: string;
    cycle_number: number;
    started_at: string;
    completed_at?: string;
    status: 'running' | 'completed' | 'failed';

    keyword_used: string;
    leads_scraped: number;
    dms_sent: number;
    dms_failed: number;

    quota_before: number;
    quota_after: number;
    quota_met: boolean;

    ai_expansion_triggered: boolean;
    new_keywords_generated?: string[];
    error_message?: string;

    // AI Qualification Stats
    leads_qualified?: number;
    leads_rejected?: number;
    avg_qualification_score?: number;

    created_at: string;
}

export interface QuotaStatus {
    target: number;
    remaining: number;
    sent_today: number;
    reset_at: string;
    status: string;
    percentage_used: number;
}

export interface KeywordPerformance {
    id: string;
    keyword: string;
    is_seed_keyword: boolean;
    status: 'active' | 'exhausted';
    avg_leads_per_campaign: number;
    total_campaigns_run: number;
    last_used_at?: string;
}

export interface CreateCampaignData {
    name: string;
    account_id?: string; // Legacy: single account
    account_ids?: string[]; // NEW: Array of 1-5 account UUIDs (primary field)
    daily_dm_target: number;
    seed_sources: AudienceSource[];
    dm_template?: string; // Legacy support for single template
    dm_templates?: string[]; // NEW: Primary field (1-5 templates)
    max_ai_keywords?: number;
    enable_ai_qualification?: boolean;
    ai_target_description?: string;
}

export interface CampaignStats {
    total_cycles: number;
    total_leads_scraped: number;
    total_dms_sent: number;
    total_dms_failed: number;
    avg_leads_per_cycle: number;
    avg_dms_per_cycle: number;
    success_rate: number;
    ai_expansions_count: number;
}

export interface CampaignLead {
    id: string;
    scraping_campaign_id: string;
    username: string;
    profile_data?: {
        full_name?: string;
        biography?: string;
        followers_count?: number;
        following_count?: number;
        posts_count?: number;
        profile_pic_url?: string;
        is_verified?: boolean;
        is_private?: boolean;
    };
    status: 'new' | 'queued_for_dm' | 'sent' | 'failed';
    ai_qualification_score?: number; // 0-100 score from AI
    priority?: number; // Same as score, used for ordering
    is_filtered?: boolean; // true = below soft floor (score < 30)
    filter_reason?: string; // Explanation why lead was filtered
    created_at: string;
    updated_at?: string;
}

export interface LeadPoolResponse {
    leads: CampaignLead[];
    total: number;
    by_status: {
        new: number;
        queued_for_dm: number;
        sent: number;
        failed: number;
    };
}

export interface PoolStats {
    total_pool_size: number;
    qualified_leads: number;
    below_soft_floor: number;
    unscored_leads: number;
    avg_score: number;
    score_distribution: {
        '0-29': number;
        '30-39': number;
        '40-49': number;
        '50-59': number;
        '60-69': number;
        '70-79': number;
        '80-89': number;
        '90-100': number;
    };
    by_status: {
        new: number;
        queued_for_dm: number;
        sent: number;
        failed: number;
    };
}

export interface QueuePreview {
    queue: CampaignLead[];
    count: number;
}

export interface ScoreHistoryPoint {
    timestamp: string;
    qualified: number;
    rejected: number;
    total_processed: number;
    avg_score: number;
    qualification_rate: number;
}

export interface ScoreHistory {
    history: ScoreHistoryPoint[];
    total_batches: number;
}
