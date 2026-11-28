-- LinkedIn Intent Outreach Automation System Migration
-- Extends social_accounts for outreach tracking and creates outreach activities table
-- Author: Claude Code
-- Date: 2026-01-28

-- =============================================================================
-- 1. EXTEND SOCIAL_ACCOUNTS FOR OUTREACH
-- =============================================================================
-- Note: We use existing social_accounts table instead of creating a new sender accounts table
-- This allows seamless integration with the existing account management system

-- Add outreach-specific columns to social_accounts
ALTER TABLE social_accounts
ADD COLUMN IF NOT EXISTS daily_connection_limit INTEGER DEFAULT 20 CHECK (daily_connection_limit >= 5 AND daily_connection_limit <= 100),
ADD COLUMN IF NOT EXISTS daily_message_limit INTEGER DEFAULT 50 CHECK (daily_message_limit >= 10 AND daily_message_limit <= 200),
ADD COLUMN IF NOT EXISTS connection_count_today INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS message_count_today INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS usage_reset_at TIMESTAMP WITH TIME ZONE DEFAULT date_trunc('day', NOW() + INTERVAL '1 day'),
ADD COLUMN IF NOT EXISTS outreach_health_score INTEGER DEFAULT 100 CHECK (outreach_health_score >= 0 AND outreach_health_score <= 100),
ADD COLUMN IF NOT EXISTS consecutive_errors INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_error_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS last_used_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS next_available_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
ADD COLUMN IF NOT EXISTS cooldown_until TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS send_window_start TIME DEFAULT '09:00:00',
ADD COLUMN IF NOT EXISTS send_window_end TIME DEFAULT '18:00:00',
ADD COLUMN IF NOT EXISTS outreach_timezone VARCHAR(50) DEFAULT 'UTC';

-- Indexes for outreach on social_accounts
CREATE INDEX IF NOT EXISTS idx_social_accounts_outreach_health
    ON social_accounts(outreach_health_score)
    WHERE status = 'active' AND auth_method = 'unipile';

CREATE INDEX IF NOT EXISTS idx_social_accounts_cooldown
    ON social_accounts(cooldown_until)
    WHERE cooldown_until IS NOT NULL;

-- =============================================================================
-- 2. OUTREACH ACTIVITIES TABLE
-- =============================================================================

CREATE TABLE IF NOT EXISTS linkedin_intent_outreach_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES linkedin_intent_campaigns(id) ON DELETE CASCADE,
    lead_id UUID NOT NULL REFERENCES linkedin_intent_leads(id) ON DELETE CASCADE,
    sender_account_id UUID NOT NULL REFERENCES social_accounts(id) ON DELETE CASCADE,

    -- Activity type
    activity_type VARCHAR(50) NOT NULL CHECK (activity_type IN (
        'connection_request_sent',
        'connection_accepted',
        'connection_rejected',
        'message_sent',
        'message_replied',
        'profile_viewed'
    )),

    -- Request details
    message_text TEXT,
    invitation_id VARCHAR(255),
    tracking_id VARCHAR(255),

    -- Status
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN (
        'pending',
        'completed',
        'failed',
        'withdrawn',
        'expired'
    )),

    -- Timing
    scheduled_at TIMESTAMP WITH TIME ZONE,
    sent_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,

    -- Error tracking
    error_message TEXT,
    retry_count INTEGER DEFAULT 0,
    max_retries INTEGER DEFAULT 3,

    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- Idempotency constraint: prevent duplicate activities for same campaign/lead/type
    CONSTRAINT unique_campaign_lead_activity UNIQUE(campaign_id, lead_id, activity_type)
);

-- Indexes for outreach activities
CREATE INDEX IF NOT EXISTS idx_outreach_activities_campaign ON linkedin_intent_outreach_activities(campaign_id);
CREATE INDEX IF NOT EXISTS idx_outreach_activities_lead ON linkedin_intent_outreach_activities(lead_id);
CREATE INDEX IF NOT EXISTS idx_outreach_activities_sender ON linkedin_intent_outreach_activities(sender_account_id);
CREATE INDEX IF NOT EXISTS idx_outreach_activities_status ON linkedin_intent_outreach_activities(status);
CREATE INDEX IF NOT EXISTS idx_outreach_activities_scheduled ON linkedin_intent_outreach_activities(scheduled_at)
    WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_outreach_activities_sent_at ON linkedin_intent_outreach_activities(sent_at DESC);

-- RLS Policies for outreach activities (inherit from campaign)
ALTER TABLE linkedin_intent_outreach_activities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS outreach_activities_user_isolation ON linkedin_intent_outreach_activities;
CREATE POLICY outreach_activities_user_isolation ON linkedin_intent_outreach_activities
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM linkedin_intent_campaigns c
            WHERE c.id = linkedin_intent_outreach_activities.campaign_id
            AND c.user_id = auth.uid()
        )
    );

-- =============================================================================
-- 3. UPDATE CAMPAIGNS TABLE
-- =============================================================================

-- Add outreach configuration columns to campaigns
ALTER TABLE linkedin_intent_campaigns
ADD COLUMN IF NOT EXISTS enable_outreach BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS sender_account_id UUID REFERENCES social_accounts(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS outreach_config JSONB DEFAULT '{
    "connection_message_template": "Hi {{name}}, I noticed your engagement on {{topic}}. Would love to connect!",
    "message_variables": ["name", "topic", "company"],
    "auto_send_followup": false,
    "followup_delay_days": 3,
    "max_pending_invites": 100
}'::jsonb;

-- Index for outreach-enabled campaigns
CREATE INDEX IF NOT EXISTS idx_campaigns_outreach_enabled
    ON linkedin_intent_campaigns(enable_outreach, status)
    WHERE enable_outreach = true AND status = 'active';

CREATE INDEX IF NOT EXISTS idx_campaigns_sender_account
    ON linkedin_intent_campaigns(sender_account_id)
    WHERE sender_account_id IS NOT NULL;

-- Backfill existing campaigns with enable_outreach = false (non-breaking change)
UPDATE linkedin_intent_campaigns
SET enable_outreach = false
WHERE enable_outreach IS NULL;

-- =============================================================================
-- 4. UPDATE LEADS TABLE
-- =============================================================================

-- Add outreach status tracking to leads
ALTER TABLE linkedin_intent_leads
ADD COLUMN IF NOT EXISTS outreach_status VARCHAR(50) DEFAULT 'not_contacted' CHECK (outreach_status IN (
    'not_contacted',
    'invite_pending',
    'connected',
    'messaged',
    'replied',
    'bounced',
    'opted_out'
)),
ADD COLUMN IF NOT EXISTS last_outreach_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS connection_accepted_at TIMESTAMP WITH TIME ZONE;

-- Index for outreach-ready leads (used by scheduler to find leads to contact)
CREATE INDEX IF NOT EXISTS idx_leads_outreach_ready
    ON linkedin_intent_leads(campaign_id, is_qualified, outreach_status, intent_score DESC)
    WHERE is_qualified = true AND outreach_status = 'not_contacted';

CREATE INDEX IF NOT EXISTS idx_leads_outreach_status
    ON linkedin_intent_leads(outreach_status);

-- Backfill existing leads with 'not_contacted' status
UPDATE linkedin_intent_leads
SET outreach_status = 'not_contacted'
WHERE outreach_status IS NULL;

-- =============================================================================
-- 5. HELPER FUNCTIONS
-- =============================================================================

-- Function to reset daily usage counters for sender accounts (called by maintenance cron)
CREATE OR REPLACE FUNCTION reset_sender_account_daily_usage()
RETURNS INTEGER AS $$
DECLARE
    reset_count INTEGER;
BEGIN
    UPDATE social_accounts
    SET
        connection_count_today = 0,
        message_count_today = 0,
        usage_reset_at = date_trunc('day', NOW() + INTERVAL '1 day'),
        updated_at = NOW()
    WHERE usage_reset_at < NOW()
      AND auth_method = 'unipile';

    GET DIAGNOSTICS reset_count = ROW_COUNT;
    RETURN reset_count;
END;
$$ LANGUAGE plpgsql;

-- Function to clear expired cooldowns (called by maintenance cron)
CREATE OR REPLACE FUNCTION clear_expired_cooldowns()
RETURNS INTEGER AS $$
DECLARE
    cleared_count INTEGER;
BEGIN
    UPDATE social_accounts
    SET
        cooldown_until = NULL,
        updated_at = NOW()
    WHERE cooldown_until IS NOT NULL
      AND cooldown_until < NOW()
      AND auth_method = 'unipile';

    GET DIAGNOSTICS cleared_count = ROW_COUNT;
    RETURN cleared_count;
END;
$$ LANGUAGE plpgsql;

-- Function to get outreach stats for a campaign
CREATE OR REPLACE FUNCTION get_campaign_outreach_stats(p_campaign_id UUID)
RETURNS TABLE (
    connections_sent BIGINT,
    connections_pending BIGINT,
    connections_accepted BIGINT,
    connections_rejected BIGINT,
    acceptance_rate NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        COUNT(*) FILTER (WHERE activity_type = 'connection_request_sent') AS connections_sent,
        COUNT(*) FILTER (WHERE activity_type = 'connection_request_sent' AND status = 'pending') AS connections_pending,
        COUNT(*) FILTER (WHERE activity_type = 'connection_accepted') AS connections_accepted,
        COUNT(*) FILTER (WHERE activity_type = 'connection_rejected') AS connections_rejected,
        CASE
            WHEN COUNT(*) FILTER (WHERE activity_type = 'connection_request_sent') > 0
            THEN ROUND(
                (COUNT(*) FILTER (WHERE activity_type = 'connection_accepted')::NUMERIC /
                 COUNT(*) FILTER (WHERE activity_type = 'connection_request_sent')::NUMERIC) * 100,
                2
            )
            ELSE 0
        END AS acceptance_rate
    FROM linkedin_intent_outreach_activities
    WHERE campaign_id = p_campaign_id;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- 6. UPDATED_AT TRIGGERS
-- =============================================================================

-- Note: social_accounts already has an updated_at trigger, so we only add one for outreach_activities

-- Trigger to auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_outreach_activities_updated_at ON linkedin_intent_outreach_activities;
CREATE TRIGGER update_outreach_activities_updated_at
    BEFORE UPDATE ON linkedin_intent_outreach_activities
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- =============================================================================
-- MIGRATION COMPLETE
-- =============================================================================

-- Verify tables and columns exist
DO $$
BEGIN
    -- Verify social_accounts has outreach columns
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'social_accounts' AND column_name = 'outreach_health_score'
    ) THEN
        RAISE EXCEPTION 'Migration failed: social_accounts.outreach_health_score column not created';
    END IF;

    -- Verify outreach_activities table exists
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'linkedin_intent_outreach_activities') THEN
        RAISE EXCEPTION 'Migration failed: linkedin_intent_outreach_activities table not created';
    END IF;

    -- Verify campaigns has outreach columns
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'linkedin_intent_campaigns' AND column_name = 'enable_outreach'
    ) THEN
        RAISE EXCEPTION 'Migration failed: linkedin_intent_campaigns.enable_outreach column not created';
    END IF;

    -- Verify leads has outreach columns
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'linkedin_intent_leads' AND column_name = 'outreach_status'
    ) THEN
        RAISE EXCEPTION 'Migration failed: linkedin_intent_leads.outreach_status column not created';
    END IF;

    RAISE NOTICE 'LinkedIn Intent Outreach System migration completed successfully';
    RAISE NOTICE 'Using existing social_accounts table for sender account management';
END $$;
