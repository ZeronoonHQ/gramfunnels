-- Migration: Add profile picture support to LinkedIn Intent
-- Date: 2026-01-28

-- 1. Add engager_picture_url to linkedin_intent_events
ALTER TABLE linkedin_intent_events
ADD COLUMN IF NOT EXISTS engager_picture_url TEXT;

COMMENT ON COLUMN linkedin_intent_events.engager_picture_url IS 'Profile picture URL of the engager from LinkedIn';

-- Note: linkedin_intent_leads table already has profile_picture_url column
