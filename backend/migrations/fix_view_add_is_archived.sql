-- Quick Fix: Update view to include is_archived column
-- Run this in Supabase SQL Editor

-- Drop the view first
DROP VIEW IF EXISTS v_linkedin_intent_lead_engagement;

-- Recreate with is_archived column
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
