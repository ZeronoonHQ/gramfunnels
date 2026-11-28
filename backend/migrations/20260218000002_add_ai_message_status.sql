-- Migration: Add ai_message_status to linkedin_intent_leads
-- Tracks where each lead is in the personalization prep pipeline so
-- the outreach scheduler doesn't block on Claude/Unipile calls.
--
-- Values:
--   pending  → qualified, waiting for prep cron to generate a message
--   ready    → message generated, outreach scheduler can queue this lead
--   skipped  → no message (profile fetch failed, batch parse failed, or
--              AI personalization disabled for the campaign)
-- Date: 2026-02-18

ALTER TABLE linkedin_intent_leads
  ADD COLUMN IF NOT EXISTS ai_message_status VARCHAR(20) DEFAULT 'skipped';

-- Existing leads that already have an ai_message → mark ready
UPDATE linkedin_intent_leads
SET ai_message_status = 'ready'
WHERE ai_message IS NOT NULL AND ai_message <> '' AND ai_message_status = 'skipped';

-- Index: the prep cron queries (campaign_id, 'pending')
CREATE INDEX IF NOT EXISTS idx_intent_leads_ai_message_status_pending
  ON linkedin_intent_leads(campaign_id, ai_message_status)
  WHERE ai_message_status = 'pending';
