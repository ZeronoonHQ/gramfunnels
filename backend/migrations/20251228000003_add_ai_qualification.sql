-- Migration: Add AI Qualification Support to Infinite Outreach
-- Created: 2025-12-28
-- Purpose: Enable AI-powered lead filtering before sending DMs

-- =========================================
-- 1. ADD AI QUALIFICATION COLUMNS TO CAMPAIGNS
-- =========================================

ALTER TABLE infinite_outreach_campaigns
ADD COLUMN IF NOT EXISTS enable_ai_qualification BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS ai_target_description TEXT,
ADD COLUMN IF NOT EXISTS ai_qualification_prompt TEXT;

-- Add comments for documentation
COMMENT ON COLUMN infinite_outreach_campaigns.enable_ai_qualification IS
'Whether to use AI filtering before sending DMs. When enabled, leads are qualified against ai_target_description.';

COMMENT ON COLUMN infinite_outreach_campaigns.ai_target_description IS
'User-defined target audience in natural language. Example: "SaaS founders actively selling with booking links in bio."';

COMMENT ON COLUMN infinite_outreach_campaigns.ai_qualification_prompt IS
'System-generated AI prompt including user description + qualification rules. Auto-populated when campaign is created.';

-- =========================================
-- 2. ADD AI QUALIFICATION SCORE TO LEADS
-- =========================================

ALTER TABLE scraping_campaign_leads
ADD COLUMN IF NOT EXISTS ai_qualification_score NUMERIC(5,2);

-- Add index for filtering qualified leads
CREATE INDEX IF NOT EXISTS idx_scraping_campaign_leads_qualification
ON scraping_campaign_leads(scraping_campaign_id, is_filtered, status)
WHERE is_filtered IS NOT NULL;

-- Add index for priority-based queueing
CREATE INDEX IF NOT EXISTS idx_scraping_campaign_leads_priority
ON scraping_campaign_leads(scraping_campaign_id, priority DESC, created_at)
WHERE status = 'new' AND (is_filtered IS NULL OR is_filtered = FALSE);

COMMENT ON COLUMN scraping_campaign_leads.ai_qualification_score IS
'AI confidence score (0-100) for lead quality. Higher = better match to target audience.';

-- =========================================
-- 3. CREATE AI QUALIFICATION STATS TABLE
-- =========================================

CREATE TABLE IF NOT EXISTS ai_qualification_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES infinite_outreach_campaigns(id) ON DELETE CASCADE,

    -- Batch metadata
    batch_size INTEGER NOT NULL,
    leads_processed INTEGER NOT NULL,
    leads_qualified INTEGER NOT NULL,
    leads_rejected INTEGER NOT NULL,

    -- AI usage
    ai_model VARCHAR(100), -- 'claude-3-haiku', 'gpt-4', etc.
    ai_tokens_used INTEGER,
    ai_cost_usd NUMERIC(10,6),

    -- Performance
    processing_time_ms INTEGER,
    started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE,

    -- Error tracking
    status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'processing', 'completed', 'failed'
    error_message TEXT,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_ai_qualification_batches_campaign
ON ai_qualification_batches(campaign_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_qualification_batches_status
ON ai_qualification_batches(status, created_at)
WHERE status IN ('pending', 'processing');

COMMENT ON TABLE ai_qualification_batches IS
'Tracks AI qualification batches for analytics and cost tracking.';

-- =========================================
-- 4. ADD QUALIFICATION STATS TO CAMPAIGN CYCLES
-- =========================================

ALTER TABLE infinite_campaign_cycles
ADD COLUMN IF NOT EXISTS leads_qualified INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS leads_rejected INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS avg_qualification_score NUMERIC(5,2);

COMMENT ON COLUMN infinite_campaign_cycles.leads_qualified IS
'Number of leads that passed AI qualification in this cycle.';

COMMENT ON COLUMN infinite_campaign_cycles.leads_rejected IS
'Number of leads rejected by AI qualification in this cycle.';

COMMENT ON COLUMN infinite_campaign_cycles.avg_qualification_score IS
'Average AI qualification score for qualified leads in this cycle.';

-- =========================================
-- 5. UPDATE EXISTING DATA (SAFE DEFAULTS)
-- =========================================

-- Set default values for existing campaigns (AI disabled by default)
UPDATE infinite_outreach_campaigns
SET enable_ai_qualification = FALSE
WHERE enable_ai_qualification IS NULL;

-- Set default AI score for existing leads (null = not yet qualified)
-- We don't set a default value - null indicates "not yet processed"

-- =========================================
-- 6. CREATE HELPER VIEWS
-- =========================================

-- View: AI Qualification Performance by Campaign
CREATE OR REPLACE VIEW v_ai_qualification_stats AS
SELECT
    c.id AS campaign_id,
    c.name AS campaign_name,
    c.enable_ai_qualification,
    COUNT(DISTINCT b.id) AS total_batches,
    SUM(b.leads_processed) AS total_leads_processed,
    SUM(b.leads_qualified) AS total_leads_qualified,
    SUM(b.leads_rejected) AS total_leads_rejected,
    ROUND(
        (SUM(b.leads_qualified)::NUMERIC / NULLIF(SUM(b.leads_processed), 0) * 100)::NUMERIC,
        2
    ) AS qualification_rate_percent,
    SUM(b.ai_cost_usd) AS total_ai_cost_usd,
    AVG(b.processing_time_ms) AS avg_processing_time_ms
FROM infinite_outreach_campaigns c
LEFT JOIN ai_qualification_batches b ON b.campaign_id = c.id AND b.status = 'completed'
GROUP BY c.id, c.name, c.enable_ai_qualification;

COMMENT ON VIEW v_ai_qualification_stats IS
'Campaign-level AI qualification performance metrics.';

-- =========================================
-- 7. GRANT PERMISSIONS (if using RLS)
-- =========================================

-- Grant access to ai_qualification_batches table
GRANT SELECT, INSERT, UPDATE ON ai_qualification_batches TO authenticated;
GRANT SELECT ON v_ai_qualification_stats TO authenticated;
