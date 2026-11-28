-- Migration: LinkedIn Intent Tracking System
-- Created: 2026-01-27
-- Purpose: Complete backend system for tracking LinkedIn engagement to identify intent signals

-- =========================================
-- 1. WATCHER ACCOUNTS TABLE
-- =========================================

CREATE TABLE IF NOT EXISTS linkedin_intent_watcher_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Account identification
    account_name VARCHAR(255) NOT NULL,
    unipile_account_id VARCHAR(255) NOT NULL UNIQUE,

    -- Rate limiting (daily limits)
    daily_search_limit INTEGER DEFAULT 50,
    daily_profile_view_limit INTEGER DEFAULT 100,
    daily_post_fetch_limit INTEGER DEFAULT 200,

    -- Current usage counters (reset daily at UTC midnight)
    search_count_today INTEGER DEFAULT 0,
    profile_view_count_today INTEGER DEFAULT 0,
    post_fetch_count_today INTEGER DEFAULT 0,
    last_counter_reset_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- Account health and availability
    health_score INTEGER DEFAULT 100 CHECK (health_score >= 0 AND health_score <= 100),
    status VARCHAR(50) DEFAULT 'active', -- 'active', 'paused', 'suspended', 'error'

    -- Account rotation and cooldown
    last_used_at TIMESTAMP WITH TIME ZONE,
    next_available_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    cooldown_until TIMESTAMP WITH TIME ZONE,

    -- Error tracking
    consecutive_errors INTEGER DEFAULT 0,
    last_error_message TEXT,
    last_error_at TIMESTAMP WITH TIME ZONE,

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for account selection
CREATE INDEX IF NOT EXISTS idx_watcher_accounts_selection
ON linkedin_intent_watcher_accounts(status, health_score DESC, last_used_at)
WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_watcher_accounts_health
ON linkedin_intent_watcher_accounts(health_score, status);

COMMENT ON TABLE linkedin_intent_watcher_accounts IS
'Shared backend LinkedIn accounts for monitoring posts and engagement (NOT user accounts)';

-- =========================================
-- 2. CAMPAIGNS TABLE
-- =========================================

CREATE TABLE IF NOT EXISTS linkedin_intent_campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

    -- Campaign configuration
    name VARCHAR(255) NOT NULL,
    description TEXT,
    status VARCHAR(50) DEFAULT 'draft', -- 'draft', 'active', 'paused', 'completed'

    -- Check frequency (in minutes)
    check_frequency_minutes INTEGER DEFAULT 60 CHECK (check_frequency_minutes BETWEEN 15 AND 240),
    next_check_at TIMESTAMP WITH TIME ZONE,

    -- Post monitoring duration
    max_post_age_days INTEGER DEFAULT 7,

    -- Scoring configuration
    scoring_threshold INTEGER DEFAULT 50 CHECK (scoring_threshold >= 0 AND scoring_threshold <= 100),
    scoring_weights JSONB DEFAULT '{
        "comment": 10,
        "reaction_like": 2,
        "reaction_celebrate": 3,
        "reaction_support": 3,
        "reaction_love": 4,
        "reaction_insightful": 5,
        "reaction_funny": 2,
        "long_comment_bonus": 5,
        "frequency_multiplier": 1.5,
        "recency_decay_rate": 0.9
    }'::jsonb,

    -- Lead list integration
    auto_add_to_lead_list BOOLEAN DEFAULT FALSE,
    target_lead_list_id UUID REFERENCES lead_lists(id) ON DELETE SET NULL,

    -- Stats
    total_posts_tracked INTEGER DEFAULT 0,
    total_events_collected INTEGER DEFAULT 0,
    total_leads_generated INTEGER DEFAULT 0,
    last_run_at TIMESTAMP WITH TIME ZONE,

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_intent_campaigns_user
ON linkedin_intent_campaigns(user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_intent_campaigns_next_check
ON linkedin_intent_campaigns(next_check_at)
WHERE status = 'active' AND next_check_at IS NOT NULL;

COMMENT ON TABLE linkedin_intent_campaigns IS
'User-created monitoring campaigns for tracking LinkedIn engagement';

-- =========================================
-- 3. CAMPAIGN SOURCES TABLE
-- =========================================

CREATE TABLE IF NOT EXISTS linkedin_intent_campaign_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES linkedin_intent_campaigns(id) ON DELETE CASCADE,

    -- Source configuration
    source_type VARCHAR(50) NOT NULL, -- 'keyword', 'influencer_profile', 'company_page'
    source_value TEXT NOT NULL, -- keyword text, profile URL, or company page slug

    -- Source-specific config (optional)
    config JSONB DEFAULT '{}'::jsonb,

    -- Status
    is_active BOOLEAN DEFAULT TRUE,

    -- Stats
    posts_discovered INTEGER DEFAULT 0,
    last_fetched_at TIMESTAMP WITH TIME ZONE,

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- Ensure no duplicate sources per campaign
    UNIQUE(campaign_id, source_type, source_value)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_intent_sources_campaign
ON linkedin_intent_campaign_sources(campaign_id, is_active);

CREATE INDEX IF NOT EXISTS idx_intent_sources_type
ON linkedin_intent_campaign_sources(source_type, is_active);

COMMENT ON TABLE linkedin_intent_campaign_sources IS
'What to monitor: keywords, influencer profiles, or company pages';

-- =========================================
-- 4. TRACKED POSTS TABLE
-- =========================================

CREATE TABLE IF NOT EXISTS linkedin_intent_tracked_posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES linkedin_intent_campaigns(id) ON DELETE CASCADE,
    source_id UUID NOT NULL REFERENCES linkedin_intent_campaign_sources(id) ON DELETE CASCADE,

    -- LinkedIn post identification
    linkedin_post_id VARCHAR(255) NOT NULL,
    post_url TEXT,

    -- Post metadata
    author_name VARCHAR(255),
    author_profile_url TEXT,
    author_linkedin_id VARCHAR(255),
    post_text TEXT,
    posted_at TIMESTAMP WITH TIME ZONE,

    -- Engagement tracking
    comment_count INTEGER DEFAULT 0,
    reaction_count INTEGER DEFAULT 0,
    unique_engagers_count INTEGER DEFAULT 0,

    -- Check scheduling
    next_check_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_checked_at TIMESTAMP WITH TIME ZONE,
    check_count INTEGER DEFAULT 0,

    -- Stop checking old posts
    is_active BOOLEAN DEFAULT TRUE,

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- Ensure no duplicate posts per campaign
    UNIQUE(campaign_id, linkedin_post_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_tracked_posts_campaign
ON linkedin_intent_tracked_posts(campaign_id, is_active, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_tracked_posts_next_check
ON linkedin_intent_tracked_posts(next_check_at)
WHERE is_active = TRUE AND next_check_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_tracked_posts_linkedin_id
ON linkedin_intent_tracked_posts(linkedin_post_id);

COMMENT ON TABLE linkedin_intent_tracked_posts IS
'Posts being monitored for engagement activity';

-- =========================================
-- 5. EVENTS TABLE (Normalized Engagement)
-- =========================================

CREATE TABLE IF NOT EXISTS linkedin_intent_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES linkedin_intent_campaigns(id) ON DELETE CASCADE,
    tracked_post_id UUID NOT NULL REFERENCES linkedin_intent_tracked_posts(id) ON DELETE CASCADE,

    -- Event identification
    event_id VARCHAR(255) NOT NULL, -- LinkedIn comment/reaction ID
    event_type VARCHAR(50) NOT NULL, -- 'comment', 'reaction'

    -- Reaction subtype (if event_type = 'reaction')
    reaction_type VARCHAR(50), -- 'like', 'celebrate', 'support', 'love', 'insightful', 'funny'

    -- Comment details (if event_type = 'comment')
    comment_text TEXT,
    comment_length INTEGER,

    -- Engager profile data
    engager_name VARCHAR(255),
    engager_profile_url TEXT,
    engager_linkedin_id VARCHAR(255),
    engager_headline TEXT,
    engager_location VARCHAR(255),

    -- Event timing
    event_timestamp TIMESTAMP WITH TIME ZONE,

    -- Processing status
    is_processed BOOLEAN DEFAULT FALSE,
    processed_at TIMESTAMP WITH TIME ZONE,

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- Ensure no duplicate events per campaign
    UNIQUE(campaign_id, event_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_intent_events_campaign
ON linkedin_intent_events(campaign_id, is_processed, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_intent_events_post
ON linkedin_intent_events(tracked_post_id, event_type);

CREATE INDEX IF NOT EXISTS idx_intent_events_engager
ON linkedin_intent_events(campaign_id, engager_linkedin_id, event_timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_intent_events_unprocessed
ON linkedin_intent_events(campaign_id, is_processed)
WHERE is_processed = FALSE;

COMMENT ON TABLE linkedin_intent_events IS
'Normalized engagement events (comments and reactions) from tracked posts';

-- =========================================
-- 6. LEADS TABLE
-- =========================================

CREATE TABLE IF NOT EXISTS linkedin_intent_leads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES linkedin_intent_campaigns(id) ON DELETE CASCADE,

    -- Lead identification
    linkedin_profile_id VARCHAR(255) NOT NULL,
    profile_url TEXT,

    -- Profile data
    name VARCHAR(255),
    headline TEXT,
    location VARCHAR(255),
    profile_picture_url TEXT,

    -- Intent scoring
    intent_score INTEGER DEFAULT 0 CHECK (intent_score >= 0 AND intent_score <= 100),
    score_breakdown JSONB, -- Detailed score calculation

    -- Engagement summary
    total_comments INTEGER DEFAULT 0,
    total_reactions INTEGER DEFAULT 0,
    unique_posts_engaged INTEGER DEFAULT 0,
    first_engagement_at TIMESTAMP WITH TIME ZONE,
    last_engagement_at TIMESTAMP WITH TIME ZONE,
    engagement_frequency_days NUMERIC(10,2),

    -- Lead status
    status VARCHAR(50) DEFAULT 'new', -- 'new', 'qualified', 'contacted', 'converted', 'disqualified'
    is_qualified BOOLEAN DEFAULT FALSE,
    qualified_at TIMESTAMP WITH TIME ZONE,

    -- Lead list integration
    added_to_lead_list BOOLEAN DEFAULT FALSE,
    lead_list_id UUID REFERENCES lead_lists(id) ON DELETE SET NULL,
    added_to_list_at TIMESTAMP WITH TIME ZONE,

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- Ensure no duplicate leads per campaign
    UNIQUE(campaign_id, linkedin_profile_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_intent_leads_campaign
ON linkedin_intent_leads(campaign_id, is_qualified, intent_score DESC);

CREATE INDEX IF NOT EXISTS idx_intent_leads_status
ON linkedin_intent_leads(campaign_id, status);

CREATE INDEX IF NOT EXISTS idx_intent_leads_qualified
ON linkedin_intent_leads(campaign_id, is_qualified, qualified_at DESC)
WHERE is_qualified = TRUE;

CREATE INDEX IF NOT EXISTS idx_intent_leads_linkedin_id
ON linkedin_intent_leads(linkedin_profile_id);

COMMENT ON TABLE linkedin_intent_leads IS
'Qualified leads identified from engagement patterns';

-- =========================================
-- 7. SCORE HISTORY TABLE
-- =========================================

CREATE TABLE IF NOT EXISTS linkedin_intent_score_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lead_id UUID NOT NULL REFERENCES linkedin_intent_leads(id) ON DELETE CASCADE,
    campaign_id UUID NOT NULL REFERENCES linkedin_intent_campaigns(id) ON DELETE CASCADE,

    -- Score change
    previous_score INTEGER,
    new_score INTEGER NOT NULL,
    score_delta INTEGER,

    -- What triggered the change
    trigger_event_id UUID REFERENCES linkedin_intent_events(id) ON DELETE SET NULL,
    trigger_event_type VARCHAR(50),

    -- Score breakdown at this point
    score_breakdown JSONB,

    -- Timestamp
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_score_history_lead
ON linkedin_intent_score_history(lead_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_score_history_campaign
ON linkedin_intent_score_history(campaign_id, created_at DESC);

COMMENT ON TABLE linkedin_intent_score_history IS
'Historical record of score changes for analytics';

-- =========================================
-- 8. JOB EXECUTIONS TABLE
-- =========================================

CREATE TABLE IF NOT EXISTS linkedin_intent_job_executions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Task identification
    task_type VARCHAR(100) NOT NULL, -- 'post_discovery', 'engagement_collection', 'intent_scoring'
    campaign_id UUID REFERENCES linkedin_intent_campaigns(id) ON DELETE CASCADE,
    source_id UUID REFERENCES linkedin_intent_campaign_sources(id) ON DELETE SET NULL,
    tracked_post_id UUID REFERENCES linkedin_intent_tracked_posts(id) ON DELETE SET NULL,

    -- Task payload (for debugging and retry)
    task_payload JSONB,

    -- Execution status
    status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'processing', 'completed', 'failed'

    -- Performance metrics
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    processing_time_ms INTEGER,

    -- Results
    items_processed INTEGER DEFAULT 0,
    items_created INTEGER DEFAULT 0,
    items_updated INTEGER DEFAULT 0,

    -- Error handling
    retry_count INTEGER DEFAULT 0,
    max_retries INTEGER DEFAULT 3,
    error_message TEXT,
    error_stack TEXT,

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_job_executions_status
ON linkedin_intent_job_executions(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_job_executions_campaign
ON linkedin_intent_job_executions(campaign_id, task_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_job_executions_pending_retry
ON linkedin_intent_job_executions(status, retry_count, created_at)
WHERE status = 'failed' AND retry_count < max_retries;

COMMENT ON TABLE linkedin_intent_job_executions IS
'Background task execution tracking with retry logic and performance metrics';

-- =========================================
-- 9. HELPER VIEWS
-- =========================================

-- View: Campaign Analytics
CREATE OR REPLACE VIEW v_linkedin_intent_campaign_analytics AS
SELECT
    c.id AS campaign_id,
    c.name AS campaign_name,
    c.status,
    c.user_id,

    -- Source counts
    COUNT(DISTINCT s.id) AS total_sources,
    COUNT(DISTINCT s.id) FILTER (WHERE s.is_active = TRUE) AS active_sources,

    -- Post tracking
    c.total_posts_tracked,
    COUNT(DISTINCT p.id) FILTER (WHERE p.is_active = TRUE) AS active_posts,

    -- Event counts
    c.total_events_collected,
    COUNT(DISTINCT e.id) FILTER (WHERE e.is_processed = FALSE) AS unprocessed_events,

    -- Lead counts
    c.total_leads_generated,
    COUNT(DISTINCT l.id) FILTER (WHERE l.is_qualified = TRUE) AS qualified_leads,
    COUNT(DISTINCT l.id) FILTER (WHERE l.added_to_lead_list = TRUE) AS leads_added_to_list,

    -- Score distribution
    AVG(l.intent_score) FILTER (WHERE l.is_qualified = TRUE) AS avg_qualified_score,
    MAX(l.intent_score) AS max_score,

    -- Timestamps
    c.last_run_at,
    c.next_check_at,
    c.created_at
FROM linkedin_intent_campaigns c
LEFT JOIN linkedin_intent_campaign_sources s ON s.campaign_id = c.id
LEFT JOIN linkedin_intent_tracked_posts p ON p.campaign_id = c.id
LEFT JOIN linkedin_intent_events e ON e.campaign_id = c.id
LEFT JOIN linkedin_intent_leads l ON l.campaign_id = c.id
GROUP BY c.id, c.name, c.status, c.user_id, c.total_posts_tracked,
         c.total_events_collected, c.total_leads_generated, c.last_run_at,
         c.next_check_at, c.created_at;

COMMENT ON VIEW v_linkedin_intent_campaign_analytics IS
'Campaign-level analytics and performance metrics';

-- View: Lead Engagement Summary
CREATE OR REPLACE VIEW v_linkedin_intent_lead_engagement AS
SELECT
    l.id AS lead_id,
    l.campaign_id,
    l.linkedin_profile_id,
    l.name,
    l.intent_score,
    l.is_qualified,

    -- Engagement breakdown
    COUNT(e.id) AS total_engagements,
    COUNT(e.id) FILTER (WHERE e.event_type = 'comment') AS comment_count,
    COUNT(e.id) FILTER (WHERE e.event_type = 'reaction') AS reaction_count,
    COUNT(DISTINCT e.tracked_post_id) AS unique_posts,

    -- Recent activity
    MAX(e.event_timestamp) AS last_engagement,
    MIN(e.event_timestamp) AS first_engagement,
    EXTRACT(DAYS FROM MAX(e.event_timestamp) - MIN(e.event_timestamp)) AS engagement_span_days,

    -- Reaction type breakdown
    COUNT(e.id) FILTER (WHERE e.reaction_type = 'like') AS likes,
    COUNT(e.id) FILTER (WHERE e.reaction_type = 'celebrate') AS celebrates,
    COUNT(e.id) FILTER (WHERE e.reaction_type = 'support') AS supports,
    COUNT(e.id) FILTER (WHERE e.reaction_type = 'love') AS loves,
    COUNT(e.id) FILTER (WHERE e.reaction_type = 'insightful') AS insightfuls,
    COUNT(e.id) FILTER (WHERE e.reaction_type = 'funny') AS funnys
FROM linkedin_intent_leads l
LEFT JOIN linkedin_intent_events e ON e.campaign_id = l.campaign_id
    AND e.engager_linkedin_id = l.linkedin_profile_id
GROUP BY l.id, l.campaign_id, l.linkedin_profile_id, l.name, l.intent_score, l.is_qualified;

COMMENT ON VIEW v_linkedin_intent_lead_engagement IS
'Detailed engagement breakdown for each lead';

-- =========================================
-- 10. GRANT PERMISSIONS
-- =========================================

-- Grant access to authenticated users
GRANT SELECT, INSERT, UPDATE, DELETE ON linkedin_intent_campaigns TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON linkedin_intent_campaign_sources TO authenticated;
GRANT SELECT ON linkedin_intent_tracked_posts TO authenticated;
GRANT SELECT ON linkedin_intent_events TO authenticated;
GRANT SELECT, UPDATE ON linkedin_intent_leads TO authenticated;
GRANT SELECT ON linkedin_intent_score_history TO authenticated;
GRANT SELECT ON v_linkedin_intent_campaign_analytics TO authenticated;
GRANT SELECT ON v_linkedin_intent_lead_engagement TO authenticated;

-- Admin-only access for watcher accounts and job executions
GRANT SELECT ON linkedin_intent_watcher_accounts TO authenticated;
GRANT SELECT ON linkedin_intent_job_executions TO authenticated;

-- =========================================
-- RELOAD SCHEMA CACHE
-- =========================================

-- Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';

-- =========================================
-- MIGRATION COMPLETE
-- =========================================
