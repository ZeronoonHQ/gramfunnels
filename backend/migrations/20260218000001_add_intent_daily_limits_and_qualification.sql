-- Migration: Add daily limits tracking and AI qualification to LinkedIn Intent system
-- Date: 2026-02-18

-- ============================================================
-- 1. New table: linkedin_intent_daily_campaign_limits
-- ============================================================

CREATE TABLE IF NOT EXISTS linkedin_intent_daily_campaign_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES linkedin_intent_campaigns(id) ON DELETE CASCADE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  posts_checked_today INTEGER DEFAULT 0,
  events_collected_today INTEGER DEFAULT 0,
  leads_scored_today INTEGER DEFAULT 0,
  leads_sent_to_ai_today INTEGER DEFAULT 0,
  leads_qualified_today INTEGER DEFAULT 0,
  success_limit_reached BOOLEAN DEFAULT FALSE,
  collection_limit_reached BOOLEAN DEFAULT FALSE,
  ai_limit_reached BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(campaign_id, date)
);

CREATE INDEX IF NOT EXISTS idx_intent_daily_limits_campaign_date
  ON linkedin_intent_daily_campaign_limits(campaign_id, date);

-- ============================================================
-- 2. Atomic increment RPC
-- ============================================================

CREATE OR REPLACE FUNCTION increment_daily_campaign_counter(
  p_campaign_id UUID,
  p_field TEXT,
  p_delta INTEGER DEFAULT 1
) RETURNS INTEGER AS $$
DECLARE
  v_result INTEGER;
BEGIN
  -- Ensure today's row exists
  INSERT INTO linkedin_intent_daily_campaign_limits (campaign_id, date)
  VALUES (p_campaign_id, CURRENT_DATE)
  ON CONFLICT (campaign_id, date) DO NOTHING;

  -- Atomic increment
  EXECUTE format(
    'UPDATE linkedin_intent_daily_campaign_limits
     SET %I = %I + $1, updated_at = NOW()
     WHERE campaign_id = $2 AND date = CURRENT_DATE
     RETURNING %I',
    p_field, p_field, p_field
  )
  INTO v_result
  USING p_delta, p_campaign_id;

  RETURN COALESCE(v_result, 0);
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- 3. Reset function (purges rows older than 7 days)
-- ============================================================

CREATE OR REPLACE FUNCTION reset_daily_campaign_limits() RETURNS INTEGER AS $$
DECLARE
  v_deleted INTEGER;
BEGIN
  DELETE FROM linkedin_intent_daily_campaign_limits
  WHERE date < CURRENT_DATE - INTERVAL '7 days';

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- 4. New columns on linkedin_intent_campaigns
-- ============================================================

ALTER TABLE linkedin_intent_campaigns
  ADD COLUMN IF NOT EXISTS qualification_mode VARCHAR(20) DEFAULT 'volume',
  ADD COLUMN IF NOT EXISTS daily_max_posts_checked INTEGER DEFAULT 200,
  ADD COLUMN IF NOT EXISTS daily_max_events_checked INTEGER DEFAULT 2000,
  ADD COLUMN IF NOT EXISTS daily_ai_qualification_limit INTEGER DEFAULT 100,
  ADD COLUMN IF NOT EXISTS ai_qualification_batch_size INTEGER DEFAULT 15,
  ADD COLUMN IF NOT EXISTS ai_qualification_prompt TEXT,
  ADD COLUMN IF NOT EXISTS qualification_context JSONB,
  ADD COLUMN IF NOT EXISTS qualification_context_source VARCHAR(20) DEFAULT 'account';

-- ============================================================
-- 5. New columns on linkedin_intent_leads
-- ============================================================

ALTER TABLE linkedin_intent_leads
  ADD COLUMN IF NOT EXISTS ai_qualification_status VARCHAR(20) DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS ai_qualification_reason TEXT,
  ADD COLUMN IF NOT EXISTS ai_qualification_at TIMESTAMPTZ;

-- ============================================================
-- 6. Backfill: existing leads → skipped (not re-processed by AI)
-- ============================================================

UPDATE linkedin_intent_leads
SET ai_qualification_status = 'skipped'
WHERE ai_qualification_status = 'pending';

-- ============================================================
-- 7. Add indexes for AI qualification queue queries
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_intent_leads_ai_qualification_status
  ON linkedin_intent_leads(campaign_id, ai_qualification_status)
  WHERE ai_qualification_status = 'pending';
