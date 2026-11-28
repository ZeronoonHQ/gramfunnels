-- Migration: Add Workflow Lead Pool System
-- Description: Producer-consumer architecture for continuous lead generation and DM sending
-- Date: 2025-01-03
-- Purpose: Enable workflows to maintain a lead buffer pool for uninterrupted DM campaigns

-- =====================================================
-- 1. Create workflow_lead_pool table (the buffer/pool)
-- =====================================================
CREATE TABLE IF NOT EXISTS workflow_lead_pool (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workflow_id uuid NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,

    -- Lead Information (denormalized for performance)
    lead_username text NOT NULL,
    lead_platform_id text NOT NULL,
    lead_display_name text,
    lead_bio text,
    lead_followers_count integer,
    lead_profile_image_url text,
    lead_metadata jsonb DEFAULT '{}', -- Additional platform-specific data

    -- Pool Management
    pool_status text NOT NULL DEFAULT 'pending', -- 'pending' | 'consumed' | 'failed' | 'skipped'
    consumed_at timestamp with time zone,
    consumed_by_campaign_id uuid REFERENCES campaigns(id) ON DELETE SET NULL,

    -- Tracking
    keyword_used text NOT NULL, -- Which keyword scraped this lead
    keyword_id uuid REFERENCES workflow_keywords(id) ON DELETE SET NULL,
    scraping_campaign_id uuid REFERENCES scraping_campaigns(id) ON DELETE SET NULL,

    -- Deduplication
    lead_hash text NOT NULL, -- MD5(workflow_id + platform_id + username) for fast dedup

    -- Timestamps
    added_to_pool_at timestamp with time zone DEFAULT now(),
    created_at timestamp with time zone DEFAULT now(),

    -- Ensure no duplicate leads in pool
    CONSTRAINT unique_lead_in_workflow_pool UNIQUE (workflow_id, lead_hash)
);

-- =====================================================
-- 2. Extend workflows table with pool configuration
-- =====================================================
ALTER TABLE workflows ADD COLUMN IF NOT EXISTS lead_pool_config jsonb DEFAULT jsonb_build_object(
    'min_pool_size', 50,
    'target_pool_size', 150,
    'max_pool_size', 300,
    'refill_threshold', 75
);

ALTER TABLE workflows ADD COLUMN IF NOT EXISTS dm_sending_rate numeric DEFAULT 0;
ALTER TABLE workflows ADD COLUMN IF NOT EXISTS pool_current_size integer DEFAULT 0;
ALTER TABLE workflows ADD COLUMN IF NOT EXISTS pool_last_refilled_at timestamp with time zone;
ALTER TABLE workflows ADD COLUMN IF NOT EXISTS continuous_mode boolean DEFAULT false;

-- =====================================================
-- 3. Create indexes for performance
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_workflow_lead_pool_workflow_id
    ON workflow_lead_pool(workflow_id);

CREATE INDEX IF NOT EXISTS idx_workflow_lead_pool_status
    ON workflow_lead_pool(pool_status)
    WHERE pool_status = 'pending';

CREATE INDEX IF NOT EXISTS idx_workflow_lead_pool_pending_by_workflow
    ON workflow_lead_pool(workflow_id, added_to_pool_at)
    WHERE pool_status = 'pending';

CREATE INDEX IF NOT EXISTS idx_workflow_lead_pool_hash
    ON workflow_lead_pool(lead_hash);

CREATE INDEX IF NOT EXISTS idx_workflow_lead_pool_keyword
    ON workflow_lead_pool(keyword_id);

-- =====================================================
-- 4. Add RLS policies for lead pool
-- =====================================================
ALTER TABLE workflow_lead_pool ENABLE ROW LEVEL SECURITY;

-- Users can view leads in their workflow pools
CREATE POLICY "Users can view leads in their workflow pools"
    ON workflow_lead_pool FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM workflows
            WHERE workflows.id = workflow_lead_pool.workflow_id
            AND workflows.user_id = auth.uid()
        )
    );

-- System can insert leads into pool (backend only)
CREATE POLICY "System can insert leads into pool"
    ON workflow_lead_pool FOR INSERT
    WITH CHECK (true);

-- System can update pool lead status (backend only)
CREATE POLICY "System can update pool lead status"
    ON workflow_lead_pool FOR UPDATE
    USING (true);

-- System can delete old consumed leads (cleanup)
CREATE POLICY "System can delete consumed leads"
    ON workflow_lead_pool FOR DELETE
    USING (true);

-- =====================================================
-- 5. Create helper functions
-- =====================================================

-- Function: Get pending leads count for a workflow
CREATE OR REPLACE FUNCTION get_workflow_pool_size(p_workflow_id uuid)
RETURNS integer
LANGUAGE sql STABLE
AS $$
    SELECT COUNT(*)::integer
    FROM workflow_lead_pool
    WHERE workflow_id = p_workflow_id
    AND pool_status = 'pending';
$$;

-- Function: Check if pool needs refill
CREATE OR REPLACE FUNCTION workflow_pool_needs_refill(p_workflow_id uuid)
RETURNS boolean
LANGUAGE plpgsql STABLE
AS $$
DECLARE
    v_current_size integer;
    v_refill_threshold integer;
    v_pool_config jsonb;
BEGIN
    -- Get workflow pool config
    SELECT lead_pool_config INTO v_pool_config
    FROM workflows
    WHERE id = p_workflow_id;

    -- Get current pool size
    v_current_size := get_workflow_pool_size(p_workflow_id);

    -- Get refill threshold from config (default 75)
    v_refill_threshold := COALESCE((v_pool_config->>'refill_threshold')::integer, 75);

    RETURN v_current_size < v_refill_threshold;
END;
$$;

-- Function: Update workflow pool size cache
CREATE OR REPLACE FUNCTION update_workflow_pool_size_cache()
RETURNS TRIGGER AS $$
BEGIN
    -- Update the cached pool size in workflows table
    IF TG_OP = 'INSERT' AND NEW.pool_status = 'pending' THEN
        UPDATE workflows
        SET pool_current_size = pool_current_size + 1
        WHERE id = NEW.workflow_id;
    ELSIF TG_OP = 'UPDATE' THEN
        IF OLD.pool_status = 'pending' AND NEW.pool_status != 'pending' THEN
            -- Lead consumed/failed - decrease count
            UPDATE workflows
            SET pool_current_size = GREATEST(0, pool_current_size - 1)
            WHERE id = NEW.workflow_id;
        ELSIF OLD.pool_status != 'pending' AND NEW.pool_status = 'pending' THEN
            -- Lead returned to pending - increase count
            UPDATE workflows
            SET pool_current_size = pool_current_size + 1
            WHERE id = NEW.workflow_id;
        END IF;
    ELSIF TG_OP = 'DELETE' AND OLD.pool_status = 'pending' THEN
        -- Pending lead deleted - decrease count
        UPDATE workflows
        SET pool_current_size = GREATEST(0, pool_current_size - 1)
        WHERE id = OLD.workflow_id;
    END IF;

    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update pool size cache
CREATE TRIGGER trigger_update_workflow_pool_size
    AFTER INSERT OR UPDATE OR DELETE ON workflow_lead_pool
    FOR EACH ROW
    EXECUTE FUNCTION update_workflow_pool_size_cache();

-- =====================================================
-- 6. Create view for pool health monitoring
-- =====================================================
CREATE OR REPLACE VIEW workflow_pool_health AS
SELECT
    w.id as workflow_id,
    w.name as workflow_name,
    w.status as workflow_status,
    w.pool_current_size,
    (w.lead_pool_config->>'min_pool_size')::integer as min_pool_size,
    (w.lead_pool_config->>'target_pool_size')::integer as target_pool_size,
    (w.lead_pool_config->>'max_pool_size')::integer as max_pool_size,
    (w.lead_pool_config->>'refill_threshold')::integer as refill_threshold,
    w.pool_last_refilled_at,
    w.dm_sending_rate,
    w.target_leads_min,
    w.target_leads_max,
    w.continuous_mode,

    -- Health indicators
    CASE
        WHEN w.pool_current_size < (w.lead_pool_config->>'refill_threshold')::integer THEN 'low'
        WHEN w.pool_current_size >= (w.lead_pool_config->>'target_pool_size')::integer THEN 'optimal'
        ELSE 'good'
    END as pool_health,

    -- Stats
    (SELECT COUNT(*) FROM workflow_lead_pool WHERE workflow_id = w.id AND pool_status = 'consumed') as total_consumed,
    (SELECT COUNT(*) FROM workflow_lead_pool WHERE workflow_id = w.id AND pool_status = 'failed') as total_failed,
    (SELECT COUNT(*) FROM workflow_lead_pool WHERE workflow_id = w.id AND pool_status = 'skipped') as total_skipped,

    -- Rate calculations (leads per hour)
    CASE
        WHEN w.pool_last_refilled_at IS NOT NULL THEN
            ROUND(
                (SELECT COUNT(*) FROM workflow_lead_pool
                 WHERE workflow_id = w.id
                 AND pool_status = 'pending'
                 AND added_to_pool_at >= w.pool_last_refilled_at)::numeric
                /
                GREATEST(1, EXTRACT(EPOCH FROM (now() - w.pool_last_refilled_at)) / 3600)
            , 2)
        ELSE 0
    END as leads_per_hour_rate

FROM workflows w
WHERE w.continuous_mode = true;

-- =====================================================
-- 7. Documentation comments
-- =====================================================
COMMENT ON TABLE workflow_lead_pool IS 'Buffer pool for continuous lead generation - producer-consumer architecture';
COMMENT ON COLUMN workflow_lead_pool.pool_status IS 'Lead status in pool: pending (available), consumed (used by DM), failed (send error), skipped (filtered out)';
COMMENT ON COLUMN workflow_lead_pool.lead_hash IS 'MD5 hash for deduplication: prevents same lead being added twice to pool';
COMMENT ON COLUMN workflows.lead_pool_config IS 'Pool size thresholds: min (trigger refill), target (optimal), max (stop scraping), refill_threshold (when to add more)';
COMMENT ON COLUMN workflows.dm_sending_rate IS 'Calculated sending rate per hour to achieve daily target (accounts for 20% delivery rate)';
COMMENT ON COLUMN workflows.pool_current_size IS 'Cached count of pending leads in pool (updated by trigger)';
COMMENT ON COLUMN workflows.continuous_mode IS 'Whether this workflow uses continuous producer-consumer model (vs periodic batches)';
COMMENT ON FUNCTION get_workflow_pool_size IS 'Returns count of pending (available) leads in workflow pool';
COMMENT ON FUNCTION workflow_pool_needs_refill IS 'Checks if pool size is below refill threshold';
COMMENT ON VIEW workflow_pool_health IS 'Real-time monitoring view for workflow pool health and performance metrics';

-- =====================================================
-- 8. Grant permissions (if using service role)
-- =====================================================
-- Note: RLS policies handle user access, backend uses service role
-- GRANT SELECT, INSERT, UPDATE, DELETE ON workflow_lead_pool TO service_role;
-- GRANT SELECT ON workflow_pool_health TO service_role;
