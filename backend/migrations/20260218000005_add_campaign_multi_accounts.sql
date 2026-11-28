-- Multi-Account Campaign Outreach System
-- Junction table for many-to-many relationship between campaigns and sender accounts

-- Junction table for many-to-many relationship
CREATE TABLE IF NOT EXISTS linkedin_intent_campaign_sender_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES linkedin_intent_campaigns(id) ON DELETE CASCADE,
    sender_account_id UUID NOT NULL REFERENCES social_accounts(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

    -- Per-campaign settings for this account
    daily_connection_limit INTEGER NOT NULL DEFAULT 20 CHECK (daily_connection_limit >= 5 AND daily_connection_limit <= 100),
    is_active BOOLEAN NOT NULL DEFAULT true,

    -- Round-robin tracking
    round_robin_position INTEGER NOT NULL DEFAULT 0,
    last_used_at TIMESTAMPTZ,

    -- Daily usage tracking (per account per campaign)
    sent_today_count INTEGER DEFAULT 0,
    usage_reset_at TIMESTAMPTZ DEFAULT date_trunc('day', NOW() + INTERVAL '1 day'),

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE(campaign_id, sender_account_id)
);

CREATE INDEX idx_campaign_sender_accounts_campaign
    ON linkedin_intent_campaign_sender_accounts(campaign_id);

CREATE INDEX idx_campaign_sender_accounts_active
    ON linkedin_intent_campaign_sender_accounts(campaign_id, is_active);

-- Row Level Security
ALTER TABLE linkedin_intent_campaign_sender_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own campaign accounts"
    ON linkedin_intent_campaign_sender_accounts
    FOR ALL USING (auth.uid() = user_id);

-- Migration: Move existing single sender_account_id to junction table
INSERT INTO linkedin_intent_campaign_sender_accounts
    (campaign_id, sender_account_id, user_id, daily_connection_limit, is_active)
SELECT
    id as campaign_id,
    sender_account_id,
    user_id,
    COALESCE((outreach_config->>'daily_connection_limit')::integer, 20) as daily_connection_limit,
    true as is_active
FROM linkedin_intent_campaigns
WHERE sender_account_id IS NOT NULL
ON CONFLICT (campaign_id, sender_account_id) DO NOTHING;

-- Note: Keep sender_account_id column for backward compatibility initially
-- Can be removed in future migration after full transition
