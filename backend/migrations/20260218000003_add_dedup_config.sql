ALTER TABLE linkedin_intent_campaigns
  ADD COLUMN IF NOT EXISTS dedup_config JSONB DEFAULT '{"mode": "none"}';
