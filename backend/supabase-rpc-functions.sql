-- RPC functions for LinkedIn Intent Campaign counter increments

-- Function to increment posts_discovered for a campaign source
CREATE OR REPLACE FUNCTION increment_posts_discovered(source_id UUID, increment_by INTEGER)
RETURNS VOID AS $$
BEGIN
    UPDATE linkedin_intent_campaign_sources
    SET posts_discovered = COALESCE(posts_discovered, 0) + increment_by
    WHERE id = source_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to increment total_posts_tracked for a campaign
CREATE OR REPLACE FUNCTION increment_posts_tracked(campaign_id UUID, increment_by INTEGER)
RETURNS VOID AS $$
BEGIN
    UPDATE linkedin_intent_campaigns
    SET total_posts_tracked = COALESCE(total_posts_tracked, 0) + increment_by
    WHERE id = campaign_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permissions to authenticated users
GRANT EXECUTE ON FUNCTION increment_posts_discovered(UUID, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION increment_posts_tracked(UUID, INTEGER) TO authenticated;
