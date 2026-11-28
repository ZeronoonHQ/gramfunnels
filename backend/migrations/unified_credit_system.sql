-- UNIFIED CREDIT SYSTEM MIGRATION
-- This migration transitions from fragmented credit types (lead_credits, AI credits) to a single unified credit pool
-- All features (scraping, AI keyword expansion, AI qualification, infinite outreach) now draw from one pool

-- PHASE 1: Add unified credits columns to subscriptions table
ALTER TABLE subscriptions
ADD COLUMN IF NOT EXISTS credits INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS credits_consumed INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS credits_remaining INTEGER GENERATED ALWAYS AS (credits - credits_consumed) STORED;

-- PHASE 2: Migrate existing lead_credits to unified credits
-- Copy lead_credits → credits, credits_used → credits_consumed
-- Only update rows that haven't been migrated yet (credits = 0)
UPDATE subscriptions
SET
    credits = COALESCE(lead_credits, 0),
    credits_consumed = COALESCE(credits_used, 0)
WHERE credits = 0;

-- PHASE 3: Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_subscriptions_credits_remaining ON subscriptions(credits_remaining);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id_credits ON subscriptions(user_id, credits_remaining);

-- PHASE 4: Update scraping_credit_transactions table comment
-- No schema change needed - transactions already track source_type
-- Add comment for clarity that this table now tracks ALL credit usage
COMMENT ON TABLE scraping_credit_transactions IS
'Tracks credit usage across all features: scraping, AI, infinite outreach. Uses unified credit pool from subscriptions.credits';

-- PHASE 5: Create AI credit tracking table for detailed analytics
CREATE TABLE IF NOT EXISTS ai_credit_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    campaign_id UUID REFERENCES infinite_outreach_campaigns(id) ON DELETE SET NULL,
    feature_type TEXT NOT NULL,  -- 'ai.keyword_expansion', 'ai.lead_qualification'
    credits_used NUMERIC(10,2) NOT NULL,
    quantity INTEGER,             -- Number of keywords generated or leads qualified
    created_at TIMESTAMPTZ DEFAULT now(),
    metadata JSONB
);

-- Add indexes for AI credit transactions
CREATE INDEX IF NOT EXISTS idx_ai_credits_user_id ON ai_credit_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_credits_campaign_id ON ai_credit_transactions(campaign_id);
CREATE INDEX IF NOT EXISTS idx_ai_credits_created_at ON ai_credit_transactions(created_at DESC);

-- PHASE 6: Deprecate old columns (keep for backwards compatibility initially)
COMMENT ON COLUMN subscriptions.lead_credits IS
'DEPRECATED: Use unified "credits" column instead. Kept for backwards compatibility during migration period.';

COMMENT ON COLUMN subscriptions.credits_used IS
'DEPRECATED: Use "credits_consumed" column instead. Kept for backwards compatibility during migration period.';

-- PHASE 7: Add helpful comments to new columns
COMMENT ON COLUMN subscriptions.credits IS
'Unified credit pool for all platform features: scraping (Apify), AI keyword expansion, AI lead qualification, and infinite outreach.';

COMMENT ON COLUMN subscriptions.credits_consumed IS
'Total credits consumed from the unified pool across all features.';

COMMENT ON COLUMN subscriptions.credits_remaining IS
'Computed column: credits - credits_consumed. Shows available credits for user.';

COMMENT ON TABLE ai_credit_transactions IS
'Tracks AI feature credit consumption (keyword expansion, lead qualification). Provides detailed analytics on AI credit usage patterns.';
