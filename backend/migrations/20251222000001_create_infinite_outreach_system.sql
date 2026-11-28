-- =========================================
-- Infinite Outreach V1 System
-- Migration created: 2025-12-22
-- =========================================

-- =========================================
-- 1. CREATE NEW TABLES
-- =========================================

-- 1.1 Main infinite outreach campaigns table
CREATE TABLE IF NOT EXISTS infinite_outreach_campaigns (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    workflow_id uuid NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
    account_id uuid NOT NULL REFERENCES social_accounts(id) ON DELETE CASCADE,

    -- Campaign Configuration
    name text NOT NULL,
    daily_dm_target integer NOT NULL CHECK (daily_dm_target > 0),
    seed_keywords text[] NOT NULL CHECK (array_length(seed_keywords, 1) >= 1),
    dm_template text NOT NULL,
    loop_interval_hours integer DEFAULT 4 CHECK (loop_interval_hours > 0),
    max_ai_keywords integer DEFAULT 20 CHECK (max_ai_keywords >= 0),

    -- Daily Quota Tracking
    daily_quota_remaining integer NOT NULL CHECK (daily_quota_remaining >= 0),
    quota_reset_at timestamp with time zone NOT NULL,
    total_dms_sent_today integer DEFAULT 0 CHECK (total_dms_sent_today >= 0),

    -- Lifecycle State
    status text NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'paused', 'stopped', 'quota_reached')),
    started_at timestamp with time zone DEFAULT now(),
    stopped_at timestamp with time zone,
    last_cycle_at timestamp with time zone,
    next_cycle_at timestamp with time zone,

    -- AI Expansion Tracking
    ai_keywords_generated integer DEFAULT 0 CHECK (ai_keywords_generated >= 0),
    last_ai_expansion_at timestamp with time zone,

    -- Metadata
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),

    -- Constraints
    CONSTRAINT infinite_campaigns_quota_reset_after_start CHECK (quota_reset_at >= started_at)
);

-- 1.2 Campaign cycle tracking (each scrape → send iteration)
CREATE TABLE IF NOT EXISTS infinite_campaign_cycles (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id uuid NOT NULL REFERENCES infinite_outreach_campaigns(id) ON DELETE CASCADE,
    cycle_number integer NOT NULL CHECK (cycle_number > 0),

    -- Cycle Execution
    started_at timestamp with time zone DEFAULT now(),
    completed_at timestamp with time zone,
    status text NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'failed')),

    -- Scraping Phase
    keyword_used text NOT NULL,
    keyword_id uuid REFERENCES workflow_keywords(id) ON DELETE SET NULL,
    scraping_campaign_id uuid REFERENCES scraping_campaigns(id) ON DELETE SET NULL,
    leads_scraped integer DEFAULT 0 CHECK (leads_scraped >= 0),

    -- DM Phase
    dms_queued integer DEFAULT 0 CHECK (dms_queued >= 0),
    dms_sent integer DEFAULT 0 CHECK (dms_sent >= 0),
    dms_failed integer DEFAULT 0 CHECK (dms_failed >= 0),

    -- Quota Tracking
    quota_before integer NOT NULL CHECK (quota_before >= 0),
    quota_after integer NOT NULL CHECK (quota_after >= 0),
    quota_met boolean DEFAULT false,

    -- AI Expansion (if triggered this cycle)
    ai_expansion_triggered boolean DEFAULT false,
    new_keywords_generated text[],

    -- Error Handling
    error_message text,

    -- Constraints
    CONSTRAINT infinite_cycles_unique_campaign_cycle UNIQUE (campaign_id, cycle_number),
    CONSTRAINT infinite_cycles_completion_after_start CHECK (
        completed_at IS NULL OR completed_at >= started_at
    )
);

-- 1.3 Daily DM quota log (historical tracking)
CREATE TABLE IF NOT EXISTS daily_dm_quota_log (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id uuid NOT NULL REFERENCES social_accounts(id) ON DELETE CASCADE,
    campaign_id uuid REFERENCES infinite_outreach_campaigns(id) ON DELETE SET NULL,

    -- Quota Date and Metrics
    date date NOT NULL,
    daily_target integer NOT NULL CHECK (daily_target > 0),
    dms_sent integer DEFAULT 0 CHECK (dms_sent >= 0),
    quota_met boolean DEFAULT false,
    quota_met_at timestamp with time zone,

    -- Reset Tracking
    reset_at timestamp with time zone NOT NULL,

    -- Metadata
    created_at timestamp with time zone DEFAULT now(),

    -- Constraints
    CONSTRAINT quota_log_unique_account_date UNIQUE (account_id, date),
    CONSTRAINT quota_log_quota_met_time_if_met CHECK (
        (quota_met = false AND quota_met_at IS NULL) OR
        (quota_met = true AND quota_met_at IS NOT NULL)
    )
);

-- =========================================
-- 2. EXTEND EXISTING TABLES
-- =========================================

-- 2.1 Extend workflow_keywords: Protect seed keywords from AI deletion
ALTER TABLE workflow_keywords
ADD COLUMN IF NOT EXISTS is_seed_keyword boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS ai_can_modify boolean DEFAULT true;

COMMENT ON COLUMN workflow_keywords.is_seed_keyword IS
    'True for original user-provided keywords in infinite campaigns. Seed keywords are never deleted by AI.';
COMMENT ON COLUMN workflow_keywords.ai_can_modify IS
    'Controls whether AI can modify this keyword. Set to false to lock keywords.';

-- 2.2 Extend dm_logs: Track infinite campaign association
ALTER TABLE dm_logs
ADD COLUMN IF NOT EXISTS infinite_campaign_id uuid REFERENCES infinite_outreach_campaigns(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS cycle_id uuid REFERENCES infinite_campaign_cycles(id) ON DELETE SET NULL;

-- =========================================
-- 3. CREATE INDEXES
-- =========================================

-- Indexes for infinite_outreach_campaigns
CREATE INDEX IF NOT EXISTS idx_infinite_campaigns_user_id
    ON infinite_outreach_campaigns(user_id);

CREATE INDEX IF NOT EXISTS idx_infinite_campaigns_workflow_id
    ON infinite_outreach_campaigns(workflow_id);

CREATE INDEX IF NOT EXISTS idx_infinite_campaigns_account_id
    ON infinite_outreach_campaigns(account_id);

-- Partial unique index: Only one running campaign per account
CREATE UNIQUE INDEX IF NOT EXISTS idx_infinite_campaigns_unique_active_per_account
    ON infinite_outreach_campaigns(account_id)
    WHERE status = 'running';

CREATE INDEX IF NOT EXISTS idx_infinite_campaigns_status
    ON infinite_outreach_campaigns(status);

CREATE INDEX IF NOT EXISTS idx_infinite_campaigns_next_cycle
    ON infinite_outreach_campaigns(next_cycle_at)
    WHERE status = 'running';

CREATE INDEX IF NOT EXISTS idx_infinite_campaigns_quota_reset
    ON infinite_outreach_campaigns(quota_reset_at);

CREATE INDEX IF NOT EXISTS idx_infinite_campaigns_created_at
    ON infinite_outreach_campaigns(created_at DESC);

-- Indexes for infinite_campaign_cycles
CREATE INDEX IF NOT EXISTS idx_infinite_cycles_campaign_id
    ON infinite_campaign_cycles(campaign_id);

CREATE INDEX IF NOT EXISTS idx_infinite_cycles_started_at
    ON infinite_campaign_cycles(started_at DESC);

CREATE INDEX IF NOT EXISTS idx_infinite_cycles_status
    ON infinite_campaign_cycles(status);

CREATE INDEX IF NOT EXISTS idx_infinite_cycles_keyword_id
    ON infinite_campaign_cycles(keyword_id)
    WHERE keyword_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_infinite_cycles_scraping_campaign_id
    ON infinite_campaign_cycles(scraping_campaign_id)
    WHERE scraping_campaign_id IS NOT NULL;

-- Indexes for daily_dm_quota_log
CREATE INDEX IF NOT EXISTS idx_quota_log_account_date
    ON daily_dm_quota_log(account_id, date DESC);

CREATE INDEX IF NOT EXISTS idx_quota_log_campaign
    ON daily_dm_quota_log(campaign_id)
    WHERE campaign_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_quota_log_date
    ON daily_dm_quota_log(date DESC);

-- Indexes for dm_logs (new columns)
CREATE INDEX IF NOT EXISTS idx_dm_logs_infinite_campaign
    ON dm_logs(infinite_campaign_id)
    WHERE infinite_campaign_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_dm_logs_cycle
    ON dm_logs(cycle_id)
    WHERE cycle_id IS NOT NULL;

-- Indexes for workflow_keywords (new columns)
CREATE INDEX IF NOT EXISTS idx_workflow_keywords_seed
    ON workflow_keywords(workflow_id, is_seed_keyword)
    WHERE is_seed_keyword = true;

-- =========================================
-- 4. ROW LEVEL SECURITY (RLS) POLICIES
-- =========================================

-- Enable RLS on new tables
ALTER TABLE infinite_outreach_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE infinite_campaign_cycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_dm_quota_log ENABLE ROW LEVEL SECURITY;

-- Policies for infinite_outreach_campaigns
CREATE POLICY "Users can view their own infinite campaigns"
    ON infinite_outreach_campaigns FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own infinite campaigns"
    ON infinite_outreach_campaigns FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own infinite campaigns"
    ON infinite_outreach_campaigns FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own infinite campaigns"
    ON infinite_outreach_campaigns FOR DELETE
    USING (auth.uid() = user_id);

-- Policies for infinite_campaign_cycles
CREATE POLICY "Users can view cycles for their own campaigns"
    ON infinite_campaign_cycles FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM infinite_outreach_campaigns ioc
            WHERE ioc.id = infinite_campaign_cycles.campaign_id
            AND ioc.user_id = auth.uid()
        )
    );

CREATE POLICY "Service role can insert cycles"
    ON infinite_campaign_cycles FOR INSERT
    WITH CHECK (true); -- Service role only

CREATE POLICY "Service role can update cycles"
    ON infinite_campaign_cycles FOR UPDATE
    USING (true); -- Service role only

-- Policies for daily_dm_quota_log
CREATE POLICY "Users can view quota logs for their accounts"
    ON daily_dm_quota_log FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM social_accounts sa
            WHERE sa.id = daily_dm_quota_log.account_id
            AND sa.user_id = auth.uid()
        )
    );

CREATE POLICY "Service role can insert quota logs"
    ON daily_dm_quota_log FOR INSERT
    WITH CHECK (true); -- Service role only

CREATE POLICY "Service role can update quota logs"
    ON daily_dm_quota_log FOR UPDATE
    USING (true); -- Service role only

-- =========================================
-- 5. FUNCTIONS & TRIGGERS
-- =========================================

-- 5.1 Update updated_at timestamp on infinite_outreach_campaigns
CREATE OR REPLACE FUNCTION update_infinite_campaign_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER infinite_campaigns_update_timestamp
    BEFORE UPDATE ON infinite_outreach_campaigns
    FOR EACH ROW
    EXECUTE FUNCTION update_infinite_campaign_updated_at();

-- 5.2 Validate quota_remaining never exceeds daily_dm_target
CREATE OR REPLACE FUNCTION validate_quota_remaining()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.daily_quota_remaining > NEW.daily_dm_target THEN
        RAISE EXCEPTION 'daily_quota_remaining (%) cannot exceed daily_dm_target (%)',
            NEW.daily_quota_remaining, NEW.daily_dm_target;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER infinite_campaigns_validate_quota
    BEFORE INSERT OR UPDATE ON infinite_outreach_campaigns
    FOR EACH ROW
    EXECUTE FUNCTION validate_quota_remaining();

-- 5.3 Auto-update quota_met flag in daily_dm_quota_log
CREATE OR REPLACE FUNCTION update_quota_met_flag()
RETURNS TRIGGER AS $$
BEGIN
    -- If dms_sent >= daily_target and quota_met is still false, set it to true
    IF NEW.dms_sent >= NEW.daily_target AND NEW.quota_met = false THEN
        NEW.quota_met = true;
        IF NEW.quota_met_at IS NULL THEN
            NEW.quota_met_at = now();
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER quota_log_update_met_flag
    BEFORE UPDATE ON daily_dm_quota_log
    FOR EACH ROW
    EXECUTE FUNCTION update_quota_met_flag();

-- =========================================
-- 6. COMMENTS FOR DOCUMENTATION
-- =========================================

COMMENT ON TABLE infinite_outreach_campaigns IS
    'Infinite Outreach V1: Self-renewing Instagram DM campaigns that run continuously until daily quota met.';

COMMENT ON TABLE infinite_campaign_cycles IS
    'Tracks each scrape → send iteration of an infinite outreach campaign.';

COMMENT ON TABLE daily_dm_quota_log IS
    'Historical log of daily DM quotas per account for analytics and auditing.';

COMMENT ON COLUMN infinite_outreach_campaigns.seed_keywords IS
    'Original 5-10 hashtags provided by user. These are NEVER deleted by AI expansion.';

COMMENT ON COLUMN infinite_outreach_campaigns.daily_dm_target IS
    'Hard daily DM quota. Campaign stops when this limit is reached.';

COMMENT ON COLUMN infinite_outreach_campaigns.loop_interval_hours IS
    'How often to run scrape → send cycles (default: 4 hours = 6 cycles/day).';

COMMENT ON COLUMN infinite_outreach_campaigns.max_ai_keywords IS
    'Maximum total keywords (seed + AI-generated). Hard limit to prevent unlimited expansion.';

COMMENT ON COLUMN infinite_campaign_cycles.ai_expansion_triggered IS
    'True if AI keyword expansion was triggered during this cycle (every 3 cycles).';

-- =========================================
-- 7. GRANT PERMISSIONS
-- =========================================

-- Grant permissions to service role (backend)
GRANT ALL ON infinite_outreach_campaigns TO service_role;
GRANT ALL ON infinite_campaign_cycles TO service_role;
GRANT ALL ON daily_dm_quota_log TO service_role;

-- Grant usage on sequences if they exist
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- =========================================
-- 8. MIGRATION COMPLETE
-- =========================================

DO $$
BEGIN
    RAISE NOTICE 'Infinite Outreach V1 System migration completed successfully!';
    RAISE NOTICE '- Created 3 new tables: infinite_outreach_campaigns, infinite_campaign_cycles, daily_dm_quota_log';
    RAISE NOTICE '- Extended 2 existing tables: workflow_keywords, dm_logs';
    RAISE NOTICE '- Created indexes and RLS policies';
    RAISE NOTICE '- Added validation triggers and functions';
END $$;


