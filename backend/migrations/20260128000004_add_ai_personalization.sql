-- Add AI Personalization Support to LinkedIn Intent System
-- Adds columns for AI-generated messages and LinkedIn profile data caching
-- Author: Claude Code
-- Date: 2026-01-28

-- =============================================================================
-- ADD AI PERSONALIZATION FIELDS TO LEADS TABLE
-- =============================================================================

-- Add columns for AI-personalized messages and profile data
ALTER TABLE linkedin_intent_leads
ADD COLUMN IF NOT EXISTS ai_message TEXT,
ADD COLUMN IF NOT EXISTS ai_message_generated_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS linkedin_profile_data JSONB,
ADD COLUMN IF NOT EXISTS linkedin_profile_fetched_at TIMESTAMP WITH TIME ZONE;

-- Add comments to document purpose
COMMENT ON COLUMN linkedin_intent_leads.ai_message IS 'AI-generated personalized connection message (cached)';
COMMENT ON COLUMN linkedin_intent_leads.ai_message_generated_at IS 'Timestamp when AI message was generated';
COMMENT ON COLUMN linkedin_intent_leads.linkedin_profile_data IS 'Full LinkedIn profile data from Unipile (cached for reuse) - includes work experience, skills, education';
COMMENT ON COLUMN linkedin_intent_leads.linkedin_profile_fetched_at IS 'Timestamp when LinkedIn profile was fetched from Unipile';

-- Add index for finding leads with AI messages
CREATE INDEX IF NOT EXISTS idx_leads_ai_message ON linkedin_intent_leads(campaign_id, ai_message_generated_at)
WHERE ai_message IS NOT NULL;

-- Add index for profile data cache invalidation
CREATE INDEX IF NOT EXISTS idx_leads_profile_fetched ON linkedin_intent_leads(linkedin_profile_fetched_at)
WHERE linkedin_profile_data IS NOT NULL;

-- =============================================================================
-- ADD AI PERSONALIZATION CONFIGURATION TO CAMPAIGNS TABLE
-- =============================================================================

-- Add AI personalization configuration to campaigns
ALTER TABLE linkedin_intent_campaigns
ADD COLUMN IF NOT EXISTS ai_personalization_enabled BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS ai_personalization_config JSONB DEFAULT '{
    "enabled": true,
    "model": "claude-haiku-4-5-20251001",
    "batch_size": 10,
    "fallback_template": "Hi {{name}}, I noticed your engagement on LinkedIn. Would love to connect!",
    "tone": "professional",
    "max_tokens": 2000,
    "offer_details": "",
    "value_proposition": "",
    "key_messaging": "",
    "unique_differentiators": ""
}'::jsonb;

-- Add comments to document purpose
COMMENT ON COLUMN linkedin_intent_campaigns.ai_personalization_enabled IS 'Enable AI-powered message personalization (default: true) - fallback to template if disabled or fails';
COMMENT ON COLUMN linkedin_intent_campaigns.ai_personalization_config IS 'AI personalization configuration including model, batch size, fallback template, and campaign context (offer, value prop, messaging, differentiators)';

-- Add index for finding campaigns with AI enabled
CREATE INDEX IF NOT EXISTS idx_campaigns_ai_enabled ON linkedin_intent_campaigns(ai_personalization_enabled, status)
WHERE ai_personalization_enabled = true;

-- =============================================================================
-- MIGRATION COMPLETE
-- =============================================================================

DO $$
BEGIN
    -- Verify linkedin_intent_leads columns exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'linkedin_intent_leads' AND column_name = 'ai_message'
    ) THEN
        RAISE EXCEPTION 'Migration failed: linkedin_intent_leads.ai_message column not created';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'linkedin_intent_leads' AND column_name = 'linkedin_profile_data'
    ) THEN
        RAISE EXCEPTION 'Migration failed: linkedin_intent_leads.linkedin_profile_data column not created';
    END IF;

    -- Verify linkedin_intent_campaigns columns exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'linkedin_intent_campaigns' AND column_name = 'ai_personalization_enabled'
    ) THEN
        RAISE EXCEPTION 'Migration failed: linkedin_intent_campaigns.ai_personalization_enabled column not created';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'linkedin_intent_campaigns' AND column_name = 'ai_personalization_config'
    ) THEN
        RAISE EXCEPTION 'Migration failed: linkedin_intent_campaigns.ai_personalization_config column not created';
    END IF;

    RAISE NOTICE 'AI Personalization migration completed successfully';
    RAISE NOTICE 'Added columns to linkedin_intent_leads: ai_message, ai_message_generated_at, linkedin_profile_data, linkedin_profile_fetched_at';
    RAISE NOTICE 'Added columns to linkedin_intent_campaigns: ai_personalization_enabled, ai_personalization_config';
    RAISE NOTICE 'AI personalization is ENABLED by default for all campaigns with fallback to template-based messages';
END $$;
