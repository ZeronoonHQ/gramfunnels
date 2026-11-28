-- Migration: Activate Instagram Platform
-- Description: Remove Instagram from coming_soon status, set as active, and configure warmup
-- Date: 2025-12-20

-- Ensure Instagram platform exists and is active
DO $$
BEGIN
    -- Check if Instagram exists
    IF EXISTS (SELECT 1 FROM platforms WHERE name = 'instagram') THEN
        -- Update existing Instagram platform
        UPDATE platforms
        SET
            is_active = true,
            coming_soon = false,
            display_name = 'Instagram'
        WHERE name = 'instagram';
    ELSE
        -- Insert new Instagram platform
        INSERT INTO platforms (name, display_name, is_active, coming_soon)
        VALUES ('instagram', 'Instagram', true, false);
    END IF;
END $$;

-- Add Instagram warmup configuration (3 phases, conservative DM limits)
-- Phase 1
INSERT INTO platform_warmup_config (platform_id, phase, max_daily_messages_new, max_daily_messages_aged, min_delay_between_actions_ms, max_delay_between_actions_ms, phase_duration_days)
SELECT p.id, 1, 20, 100, 45000, 180000, 7
FROM platforms p
WHERE p.name = 'instagram'
AND NOT EXISTS (
    SELECT 1 FROM platform_warmup_config pwc
    WHERE pwc.platform_id = p.id AND pwc.phase = 1
);

-- Phase 2
INSERT INTO platform_warmup_config (platform_id, phase, max_daily_messages_new, max_daily_messages_aged, min_delay_between_actions_ms, max_delay_between_actions_ms, phase_duration_days)
SELECT p.id, 2, 40, 150, 35000, 150000, 7
FROM platforms p
WHERE p.name = 'instagram'
AND NOT EXISTS (
    SELECT 1 FROM platform_warmup_config pwc
    WHERE pwc.platform_id = p.id AND pwc.phase = 2
);

-- Phase 3
INSERT INTO platform_warmup_config (platform_id, phase, max_daily_messages_new, max_daily_messages_aged, min_delay_between_actions_ms, max_delay_between_actions_ms, phase_duration_days)
SELECT p.id, 3, 80, 200, 30000, 120000, 7
FROM platforms p
WHERE p.name = 'instagram'
AND NOT EXISTS (
    SELECT 1 FROM platform_warmup_config pwc
    WHERE pwc.platform_id = p.id AND pwc.phase = 3
);

-- Add Instagram lead collection sources
-- Post Likers
INSERT INTO lead_collection_sources (platform_id, source_type, display_name, description, is_active)
SELECT p.id, 'post_likers', 'Post Likers', 'Users who liked specific posts', true
FROM platforms p
WHERE p.name = 'instagram'
AND NOT EXISTS (
    SELECT 1 FROM lead_collection_sources lcs
    WHERE lcs.platform_id = p.id AND lcs.source_type = 'post_likers'
);

-- Post Commenters
INSERT INTO lead_collection_sources (platform_id, source_type, display_name, description, is_active)
SELECT p.id, 'post_commenters', 'Post Commenters', 'Users who commented on posts', true
FROM platforms p
WHERE p.name = 'instagram'
AND NOT EXISTS (
    SELECT 1 FROM lead_collection_sources lcs
    WHERE lcs.platform_id = p.id AND lcs.source_type = 'post_commenters'
);

-- Followers
INSERT INTO lead_collection_sources (platform_id, source_type, display_name, description, is_active)
SELECT p.id, 'followers', 'Followers', 'Account followers list', true
FROM platforms p
WHERE p.name = 'instagram'
AND NOT EXISTS (
    SELECT 1 FROM lead_collection_sources lcs
    WHERE lcs.platform_id = p.id AND lcs.source_type = 'followers'
);

-- Hashtag Posts
INSERT INTO lead_collection_sources (platform_id, source_type, display_name, description, is_active)
SELECT p.id, 'hashtag_posts', 'Hashtag Posts', 'Users posting with specific hashtags', true
FROM platforms p
WHERE p.name = 'instagram'
AND NOT EXISTS (
    SELECT 1 FROM lead_collection_sources lcs
    WHERE lcs.platform_id = p.id AND lcs.source_type = 'hashtag_posts'
);
