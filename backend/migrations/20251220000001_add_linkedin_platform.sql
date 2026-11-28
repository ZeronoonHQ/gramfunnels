-- Migration: Add LinkedIn Platform
-- Description: Add LinkedIn to platforms table with warmup config and lead sources
-- Date: 2025-12-20

-- Add LinkedIn to platforms table
INSERT INTO platforms (name, display_name, is_active, coming_soon)
VALUES ('linkedin', 'LinkedIn', true, false)
ON CONFLICT (name) DO NOTHING;

-- LinkedIn warmup config - Phase 1 (Conservative start)
INSERT INTO platform_warmup_config (
    platform_id,
    phase,
    max_daily_messages_new,
    max_daily_messages_aged,
    min_delay_between_actions_ms,
    max_delay_between_actions_ms,
    phase_duration_days
)
SELECT p.id, 1, 20, 100, 45000, 180000, 7
FROM platforms p
WHERE p.name = 'linkedin'
ON CONFLICT DO NOTHING;

-- LinkedIn warmup config - Phase 2 (Gradual increase)
INSERT INTO platform_warmup_config (
    platform_id,
    phase,
    max_daily_messages_new,
    max_daily_messages_aged,
    min_delay_between_actions_ms,
    max_delay_between_actions_ms,
    phase_duration_days
)
SELECT p.id, 2, 40, 150, 35000, 150000, 7
FROM platforms p
WHERE p.name = 'linkedin'
ON CONFLICT DO NOTHING;

-- LinkedIn warmup config - Phase 3 (Full capacity)
INSERT INTO platform_warmup_config (
    platform_id,
    phase,
    max_daily_messages_new,
    max_daily_messages_aged,
    min_delay_between_actions_ms,
    max_delay_between_actions_ms,
    phase_duration_days
)
SELECT p.id, 3, 80, 200, 30000, 120000, 7
FROM platforms p
WHERE p.name = 'linkedin'
ON CONFLICT DO NOTHING;

-- Lead sources for LinkedIn - Profile Connections
INSERT INTO lead_collection_sources (
    platform_id,
    source_type,
    display_name,
    description,
    is_active
)
SELECT p.id, 'profile_connections', 'Profile Connections', 'Scrape connection list', true
FROM platforms p
WHERE p.name = 'linkedin'
ON CONFLICT DO NOTHING;

-- Lead sources for LinkedIn - Post Engagers
INSERT INTO lead_collection_sources (
    platform_id,
    source_type,
    display_name,
    description,
    is_active
)
SELECT p.id, 'post_engagers', 'Post Engagers', 'Users who engaged with posts', true
FROM platforms p
WHERE p.name = 'linkedin'
ON CONFLICT DO NOTHING;

-- Comments for documentation
COMMENT ON TABLE platforms IS 'Supported social media platforms (Twitter, Instagram, LinkedIn)';
