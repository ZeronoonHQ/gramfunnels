// src/types/monitoring.ts - Monitoring Dashboard Types

export type HealthStatus = 'stable' | 'slow' | 'dead' | 'stale' | 'unknown';
export type HealthEmoji = '🟢' | '🟡' | '🔴' | '⚫' | '⚪';
export type AlertType = 'critical' | 'warning' | 'info';
export type AlertSeverity = 'critical' | 'warning' | 'info' | 'error';

export interface HealthIndicator {
    indicator: HealthEmoji;
    emoji: HealthEmoji;
    status: HealthStatus;
    reason: string;
    details: {
        pool_size?: number;
        scraper_running?: boolean;
        dm_engine_running?: boolean;
        health_score?: number;
        minutes_since_activity?: number;
        last_activity_at?: string;
        error_rate?: number;
        total_operations?: number;
        total_errors?: number;
        yield_rate?: number;
        dm_rate?: number;
    };
    severity: AlertSeverity;
}

export interface WorkflowSummary {
    id: string;
    name: string;
    status: 'draft' | 'running' | 'paused' | 'completed' | 'error';
    account: {
        id: string;
        username: string;
        platform: string;
        status: string;
    };
    health_indicator: HealthIndicator;
    pool_size: number;
    analytics: {
        dms_sent_24h: number;
        leads_scraped_24h: number;
        health_score: number;
        avg_dm_speed: number;
    } | null;
    last_activity_at: string;
    created_at: string;
}

export interface HealthSummary {
    total: number;
    stable: number;
    slow: number;
    dead: number;
    stale: number;
    unknown: number;
}

export interface MonitoringOverview {
    summary: HealthSummary;
    workflows: WorkflowSummary[];
}

export interface TimeseriesDataPoint {
    window_start: string;
    window_end: string;
    leads_scraped: number;
    dms_sent: number;
    dms_delivered: number;
    dms_failed: number;
    pool_size_end: number;
    health_score: number;
    health_status: HealthStatus;
    avg_dm_speed: number;
    avg_scraping_speed: number;
}

export interface RecentDM {
    id: string;
    target_username: string;
    status: 'queued' | 'sending' | 'sent' | 'delivered' | 'failed' | 'blocked' | 'replied';
    created_at: string;
    sent_at: string | null;
    message_sent: string;
}

export interface KeywordPerformance {
    id: string;
    keyword: string;
    status: 'active' | 'exhausted' | 'paused';
    ai_generated: boolean;
    total_leads_generated: number;
    last_scraped_at: string | null;
    created_at: string;
}

export interface PoolHistoryPoint {
    created_at: string;
    current_size: number;
    refill_rate_per_hour: number | null;
    consumption_rate_per_hour: number | null;
}

export interface WorkerInfo {
    worker_id: string;
    node_type: 'brain' | 'worker';
    status: 'active' | 'degraded' | 'offline';
    active_jobs: number;
    max_concurrent_jobs: number;
    cpu_usage: number | null;
    memory_usage_mb: number | null;
    last_heartbeat_at: string;
}

export interface DMAnalytics {
    total_dms: number;
    queued: number;
    sent: number;
    failed: number;
    delivery_rate_pct: number;
    reply_rate_pct: number;
}

export interface WorkflowDetail {
    workflow: WorkflowSummary & {
        user_id: string;
        social_accounts: {
            id: string;
            username: string;
            platform: string;
            status: string;
            warmup_settings: any;
        };
    };
    timeseries: TimeseriesDataPoint[];
    recent_dms: RecentDM[];
    keyword_performance: KeywordPerformance[];
    pool_history: PoolHistoryPoint[];
    worker_info: WorkerInfo | null;
    dm_analytics: DMAnalytics;
}

export interface HealthHistoryPoint {
    timestamp: string;
    health_status: HealthStatus;
    health_emoji: HealthEmoji;
    health_score: number;
    window_start: string;
    window_end: string;
}

export interface HealthHistory {
    history: HealthHistoryPoint[];
}

export interface DLQJob {
    id: string;
    job_type: 'scraping' | 'dm' | 'other';
    workflow_id: string;
    failure_count: number;
    last_error: string;
    retry_strategy: string;
    retry_status: 'pending' | 'retried' | 'failed';
    created_at: string;
    updated_at: string;
    job_data: any;
}

export interface DLQResponse {
    total: number;
    jobs: DLQJob[];
}

export interface RetryResponse {
    retried: number;
    total: number;
    jobs: Array<{
        dlq_id: string;
        job_id?: string;
        status: 'retried' | 'failed';
        error?: string;
        job_type?: string;
    }>;
}

export interface WorkerNode {
    worker_id: string;
    node_type: 'brain' | 'worker';
    hostname: string;
    ip_address: string | null;
    capabilities: {
        scraping?: boolean;
        dm?: boolean;
        platforms?: string[];
        orchestration?: boolean;
        api?: boolean;
    };
    max_concurrent_jobs: number;
    status: 'active' | 'degraded' | 'offline';
    active_jobs: number;
    cpu_usage: number | null;
    memory_usage_mb: number | null;
    last_heartbeat_at: string;
    created_at: string;
    is_stale: boolean;
    seconds_since_heartbeat: number;
    capacity_used_pct: number;
}

export interface WorkersResponse {
    total: number;
    brain: WorkerNode[];
    workers: WorkerNode[];
    all_workers: WorkerNode[];
}

export interface WorkflowAlert {
    id: string;
    workflow_id: string;
    workflow_name?: string;
    account_username?: string;
    alert_type: AlertType;
    health_status: HealthStatus;
    health_emoji: HealthEmoji;
    reason: string;
    details: any;
    notified_at: string | null;
    notification_method: string | null;
    created_at: string;
    updated_at: string;
}
