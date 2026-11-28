-- Add per-source, per-run limit columns to linkedin_intent_campaigns table
-- These limits prevent system overload and prioritize newest content

ALTER TABLE linkedin_intent_campaigns
ADD COLUMN max_posts_per_source_per_run INTEGER DEFAULT 50
    CHECK (max_posts_per_source_per_run >= 10 AND max_posts_per_source_per_run <= 200),
ADD COLUMN max_comments_per_post INTEGER DEFAULT 100
    CHECK (max_comments_per_post >= 10 AND max_comments_per_post <= 500),
ADD COLUMN max_reactions_per_post INTEGER DEFAULT 100
    CHECK (max_reactions_per_post >= 10 AND max_reactions_per_post <= 500);

-- Add helpful comments
COMMENT ON COLUMN linkedin_intent_campaigns.max_posts_per_source_per_run IS 'Maximum posts to fetch per source (keyword/influencer/company) per run. Newest posts prioritized.';
COMMENT ON COLUMN linkedin_intent_campaigns.max_comments_per_post IS 'Maximum comments to collect per post. Newest comments prioritized.';
COMMENT ON COLUMN linkedin_intent_campaigns.max_reactions_per_post IS 'Maximum reactions to collect per post. Newest reactions prioritized.';
