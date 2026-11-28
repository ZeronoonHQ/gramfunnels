CREATE TABLE IF NOT EXISTS linkedin_intent_campaign_excluded_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES linkedin_intent_campaigns(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    linkedin_profile_id TEXT NOT NULL,  -- normalized: lowercase username only
    raw_value TEXT,                      -- original CSV cell (for display)
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(campaign_id, linkedin_profile_id)
);

CREATE INDEX idx_excl_profiles_campaign
    ON linkedin_intent_campaign_excluded_profiles(campaign_id);

ALTER TABLE linkedin_intent_campaign_excluded_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own exclusions"
    ON linkedin_intent_campaign_excluded_profiles
    FOR ALL USING (auth.uid() = user_id);
