-- Migration: Add archive and block functionality to LinkedIn Intent
-- Date: 2026-01-28

-- 1. Add is_archived column to linkedin_intent_leads
ALTER TABLE linkedin_intent_leads
ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT FALSE;

-- Add archived_at timestamp
ALTER TABLE linkedin_intent_leads
ADD COLUMN IF NOT EXISTS archived_at TIMESTAMP WITH TIME ZONE;

-- Add archived_reason text field
ALTER TABLE linkedin_intent_leads
ADD COLUMN IF NOT EXISTS archived_reason TEXT;

-- Create index for filtering archived leads
CREATE INDEX IF NOT EXISTS idx_linkedin_intent_leads_archived
ON linkedin_intent_leads(campaign_id, is_archived);

-- 2. Create linkedin_intent_blocked_profiles table
CREATE TABLE IF NOT EXISTS linkedin_intent_blocked_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    linkedin_profile_id TEXT NOT NULL,
    profile_url TEXT,
    name TEXT,
    blocked_reason TEXT,
    blocked_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- Ensure unique blocked profile per user
    UNIQUE(user_id, linkedin_profile_id)
);

-- Create index for fast blocklist lookup
CREATE INDEX IF NOT EXISTS idx_blocked_profiles_user_profile
ON linkedin_intent_blocked_profiles(user_id, linkedin_profile_id);

-- Enable RLS
ALTER TABLE linkedin_intent_blocked_profiles ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can only see their own blocked profiles
CREATE POLICY "Users can view own blocked profiles"
ON linkedin_intent_blocked_profiles
FOR SELECT
USING (auth.uid() = user_id);

-- RLS Policy: Users can insert their own blocked profiles
CREATE POLICY "Users can insert own blocked profiles"
ON linkedin_intent_blocked_profiles
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- RLS Policy: Users can delete their own blocked profiles
CREATE POLICY "Users can delete own blocked profiles"
ON linkedin_intent_blocked_profiles
FOR DELETE
USING (auth.uid() = user_id);

COMMENT ON TABLE linkedin_intent_blocked_profiles IS 'Blocked LinkedIn profiles that should never become leads';
COMMENT ON COLUMN linkedin_intent_leads.is_archived IS 'Soft delete flag - hides lead but can be restored';
COMMENT ON COLUMN linkedin_intent_leads.archived_at IS 'When the lead was archived';
COMMENT ON COLUMN linkedin_intent_leads.archived_reason IS 'Optional reason for archiving';

-- 3. Update the view to include is_archived column
DROP VIEW IF EXISTS v_linkedin_intent_lead_engagement;

CREATE VIEW v_linkedin_intent_lead_engagement AS
SELECT
    l.id AS lead_id,
    l.campaign_id,
    l.linkedin_profile_id,
    l.name,
    l.intent_score,
    l.is_qualified,
    l.is_archived,

    -- Engagement breakdown
    COUNT(e.id) AS total_engagements,
    COUNT(e.id) FILTER (WHERE e.event_type = 'comment') AS comment_count,
    COUNT(e.id) FILTER (WHERE e.event_type = 'reaction') AS reaction_count,
    COUNT(DISTINCT e.tracked_post_id) AS unique_posts,

    -- Recent activity
    MAX(e.event_timestamp) AS last_engagement,
    MIN(e.event_timestamp) AS first_engagement,
    EXTRACT(DAYS FROM MAX(e.event_timestamp) - MIN(e.event_timestamp)) AS engagement_span_days,

    -- Reaction type breakdown
    COUNT(e.id) FILTER (WHERE e.reaction_type = 'like') AS likes,
    COUNT(e.id) FILTER (WHERE e.reaction_type = 'celebrate') AS celebrates,
    COUNT(e.id) FILTER (WHERE e.reaction_type = 'support') AS supports,
    COUNT(e.id) FILTER (WHERE e.reaction_type = 'love') AS loves,
    COUNT(e.id) FILTER (WHERE e.reaction_type = 'insightful') AS insightfuls,
    COUNT(e.id) FILTER (WHERE e.reaction_type = 'funny') AS funnys
FROM linkedin_intent_leads l
LEFT JOIN linkedin_intent_events e ON e.campaign_id = l.campaign_id
    AND e.engager_linkedin_id = l.linkedin_profile_id
GROUP BY l.id, l.campaign_id, l.linkedin_profile_id, l.name, l.intent_score, l.is_qualified, l.is_archived;
