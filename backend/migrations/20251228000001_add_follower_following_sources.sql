-- Migration: Add Followers/Following Sources Support to Infinite Outreach
-- Created: 2025-12-28
-- Purpose: Enable followers/following as audience sources alongside hashtag keywords

-- =========================================
-- 1. CREATE workflow_audience_sources TABLE
-- =========================================

CREATE TABLE IF NOT EXISTS workflow_audience_sources (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workflow_id uuid NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,

    -- Source Configuration
    source_type text NOT NULL CHECK (source_type IN ('hashtag', 'followers', 'following')),
    source_value text NOT NULL, -- hashtag keyword OR @username for followers/following

    -- For followers/following: Track target account
    target_account_username text, -- e.g., '@nike' (NULL for hashtags)
    target_account_id text, -- Unipile user ID if available (optional)

    -- Seed vs AI-generated (for hashtags only)
    is_seed_source boolean DEFAULT false,
    ai_can_modify boolean DEFAULT true,
    generated_by_ai boolean DEFAULT false,
    parent_source_id uuid REFERENCES workflow_audience_sources(id) ON DELETE SET NULL,

    -- Performance Metrics
    leads_collected integer DEFAULT 0,
    campaigns_created integer DEFAULT 0,
    avg_leads_per_campaign numeric DEFAULT 0,
    success_rate numeric DEFAULT 0,
    total_campaigns_run integer DEFAULT 0,
    zero_result_campaigns integer DEFAULT 0,

    -- Status
    status text DEFAULT 'active' CHECK (status IN ('active', 'exhausted', 'paused')),
    exhausted_at timestamp with time zone,
    last_used_at timestamp with time zone,

    -- Metadata
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),

    -- Constraints
    CONSTRAINT unique_workflow_source UNIQUE (workflow_id, source_type, source_value, target_account_username),
    CONSTRAINT target_account_required_for_followers CHECK (
        (source_type = 'hashtag' AND target_account_username IS NULL) OR
        (source_type IN ('followers', 'following') AND target_account_username IS NOT NULL) OR
        (source_type = 'contact_list' AND target_account_username IS NULL)
    ),
    CONSTRAINT contact_list_id_required CHECK (
        (source_type = 'contact_list' AND contact_list_id IS NOT NULL) OR
        (source_type != 'contact_list' AND contact_list_id IS NULL)
    )
);

-- Indexes
CREATE INDEX idx_workflow_audience_sources_workflow ON workflow_audience_sources(workflow_id);
CREATE INDEX idx_workflow_audience_sources_type ON workflow_audience_sources(source_type);
CREATE INDEX idx_workflow_audience_sources_status ON workflow_audience_sources(status);
CREATE INDEX idx_workflow_audience_sources_last_used ON workflow_audience_sources(last_used_at NULLS FIRST);
CREATE INDEX idx_workflow_audience_sources_seed ON workflow_audience_sources(workflow_id, is_seed_source) WHERE is_seed_source = true;

-- RLS Policies
ALTER TABLE workflow_audience_sources ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their workflow sources"
    ON workflow_audience_sources FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM workflows w
            WHERE w.id = workflow_audience_sources.workflow_id
            AND w.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can manage their workflow sources"
    ON workflow_audience_sources FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM workflows w
            WHERE w.id = workflow_audience_sources.workflow_id
            AND w.user_id = auth.uid()
        )
    );

-- Trigger for updated_at
CREATE OR REPLACE FUNCTION update_workflow_audience_sources_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER workflow_audience_sources_update_timestamp
    BEFORE UPDATE ON workflow_audience_sources
    FOR EACH ROW
    EXECUTE FUNCTION update_workflow_audience_sources_timestamp();


-- =========================================
-- 2. CREATE follower_scraping_history TABLE (Deduplication)
-- =========================================

CREATE TABLE IF NOT EXISTS follower_scraping_history (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workflow_id uuid NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
    source_id uuid NOT NULL REFERENCES workflow_audience_sources(id) ON DELETE CASCADE,

    -- Target tracking
    target_account_username text NOT NULL, -- e.g., '@nike'
    source_type text NOT NULL CHECK (source_type IN ('followers', 'following')),

    -- Follower details
    follower_username text NOT NULL,
    follower_platform_id text, -- Instagram/Unipile user ID

    -- Tracking
    first_seen_at timestamp with time zone DEFAULT now(),
    last_seen_at timestamp with time zone DEFAULT now(),
    times_scraped integer DEFAULT 1,

    -- Metadata
    created_at timestamp with time zone DEFAULT now(),

    -- Constraints
    CONSTRAINT unique_follower_per_target UNIQUE (workflow_id, source_id, target_account_username, follower_username)
);

-- Indexes
CREATE INDEX idx_follower_history_workflow ON follower_scraping_history(workflow_id);
CREATE INDEX idx_follower_history_source ON follower_scraping_history(source_id);
CREATE INDEX idx_follower_history_target ON follower_scraping_history(target_account_username, follower_username);
CREATE INDEX idx_follower_history_lookup ON follower_scraping_history(workflow_id, source_id, follower_username);

-- RLS
ALTER TABLE follower_scraping_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their follower history"
    ON follower_scraping_history FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM workflows w
            WHERE w.id = follower_scraping_history.workflow_id
            AND w.user_id = auth.uid()
        )
    );

CREATE POLICY "Service role can manage follower history"
    ON follower_scraping_history FOR ALL
    USING (true);


-- =========================================
-- 3. EXTEND infinite_campaign_cycles TABLE
-- =========================================

ALTER TABLE infinite_campaign_cycles
ADD COLUMN IF NOT EXISTS source_id uuid REFERENCES workflow_audience_sources(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS source_type text, -- 'hashtag' | 'followers' | 'following'
ADD COLUMN IF NOT EXISTS source_value text, -- Hashtag or '@username'
ADD COLUMN IF NOT EXISTS target_account_username text; -- For followers/following

-- Update existing records to use 'hashtag' type
UPDATE infinite_campaign_cycles
SET source_type = 'hashtag',
    source_value = keyword_used
WHERE source_type IS NULL AND keyword_used IS NOT NULL;

-- Create index
CREATE INDEX IF NOT EXISTS idx_infinite_cycles_source_id
    ON infinite_campaign_cycles(source_id)
    WHERE source_id IS NOT NULL;


-- =========================================
-- 4. EXTEND infinite_outreach_campaigns TABLE
-- =========================================

ALTER TABLE infinite_outreach_campaigns
ADD COLUMN IF NOT EXISTS seed_sources jsonb DEFAULT '[]'::jsonb;

COMMENT ON COLUMN infinite_outreach_campaigns.seed_sources IS
    'Unified seed sources (hashtags AND follower targets). Replaces seed_keywords for new campaigns.';


-- =========================================
-- 5. MIGRATION: Migrate existing workflow_keywords
-- =========================================

-- Copy existing hashtag keywords to workflow_audience_sources
INSERT INTO workflow_audience_sources (
    workflow_id,
    source_type,
    source_value,
    target_account_username,
    is_seed_source,
    ai_can_modify,
    generated_by_ai,
    leads_collected,
    campaigns_created,
    avg_leads_per_campaign,
    success_rate,
    total_campaigns_run,
    zero_result_campaigns,
    status,
    exhausted_at,
    last_used_at,
    created_at
)
SELECT
    workflow_id,
    'hashtag' as source_type,
    keyword as source_value,
    NULL as target_account_username,
    COALESCE(is_seed_keyword, false) as is_seed_source,
    COALESCE(ai_can_modify, true) as ai_can_modify,
    COALESCE(generated_by_ai, false) as generated_by_ai,
    COALESCE(leads_collected, 0) as leads_collected,
    COALESCE(campaigns_created, 0) as campaigns_created,
    COALESCE(avg_leads_per_campaign, 0) as avg_leads_per_campaign,
    COALESCE(success_rate, 0) as success_rate,
    COALESCE(campaigns_created, 0) as total_campaigns_run,  -- Use campaigns_created as fallback
    COALESCE(zero_result_campaigns, 0) as zero_result_campaigns,
    COALESCE(status, 'active') as status,
    exhausted_at,
    last_used_at,
    COALESCE(created_at, now()) as created_at
FROM workflow_keywords
ON CONFLICT (workflow_id, source_type, source_value, target_account_username) DO NOTHING;

-- Keep workflow_keywords for backward compatibility, but mark as deprecated
COMMENT ON TABLE workflow_keywords IS 'DEPRECATED: Use workflow_audience_sources instead. Kept for backward compatibility only.';


-- =========================================
-- 6. COMMENTS & DOCUMENTATION
-- =========================================

COMMENT ON TABLE workflow_audience_sources IS
    'Unified audience sources for workflows: hashtag keywords, followers of target accounts, and following lists.';

COMMENT ON TABLE follower_scraping_history IS
    'Tracks which followers have been scraped from target accounts to enable per-target deduplication.';

COMMENT ON COLUMN workflow_audience_sources.source_type IS
    'Type of audience source: hashtag (Apify), followers (Unipile), or following (Unipile).';

COMMENT ON COLUMN workflow_audience_sources.target_account_username IS
    'For followers/following: The target account to scrape from (e.g., @nike). NULL for hashtags.';

COMMENT ON COLUMN follower_scraping_history.follower_username IS
    'Username of the follower that was scraped. Used for deduplication within a target account pool.';
