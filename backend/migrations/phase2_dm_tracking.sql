-- Phase 2: Enhanced Infinite Loop Logic - DM Tracking
-- Creates dm_logs table for complete DM lifecycle tracking

-- DM logs table for complete lifecycle tracking
-- Tracks: queued → sending → sent → delivered → failed → replied
CREATE TABLE IF NOT EXISTS dm_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    -- References
    campaign_id uuid,
    workflow_id uuid,
    account_id uuid NOT NULL,

    -- Target information
    target_username text NOT NULL,
    target_platform_id text NOT NULL,
    lead_pool_id uuid,

    -- Message details
    message_sent text NOT NULL,
    message_template_id text,  -- For A/B testing (Phase 4)

    -- Lifecycle tracking
    status text NOT NULL CHECK (status IN ('queued', 'sending', 'sent', 'delivered', 'failed', 'blocked', 'replied')),
    sent_at timestamp with time zone,
    delivered_at timestamp with time zone,
    failed_at timestamp with time zone,
    error_message text,

    -- Reply detection (Phase 4)
    reply_detected boolean DEFAULT false,
    reply_received_at timestamp with time zone,
    reply_text text,

    -- Rate limiting context
    hourly_count integer,
    daily_count integer,

    -- Job tracking
    worker_id text,
    job_id text,

    -- Metadata
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),

    -- Foreign keys
    CONSTRAINT fk_dm_logs_campaign FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
    CONSTRAINT fk_dm_logs_workflow FOREIGN KEY (workflow_id) REFERENCES workflows(id) ON DELETE SET NULL,
    CONSTRAINT fk_dm_logs_account FOREIGN KEY (account_id) REFERENCES social_accounts(id) ON DELETE CASCADE,
    CONSTRAINT fk_dm_logs_lead_pool FOREIGN KEY (lead_pool_id) REFERENCES workflow_lead_pool(id) ON DELETE SET NULL
);

-- Indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_dm_logs_campaign_id ON dm_logs(campaign_id);
CREATE INDEX IF NOT EXISTS idx_dm_logs_workflow_id ON dm_logs(workflow_id);
CREATE INDEX IF NOT EXISTS idx_dm_logs_account_id ON dm_logs(account_id);
CREATE INDEX IF NOT EXISTS idx_dm_logs_status ON dm_logs(status);
CREATE INDEX IF NOT EXISTS idx_dm_logs_created_at ON dm_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_dm_logs_sent_at ON dm_logs(sent_at DESC) WHERE sent_at IS NOT NULL;

-- Index for rate limiting queries (hourly/daily counts)
CREATE INDEX IF NOT EXISTS idx_dm_logs_account_sent_at ON dm_logs(account_id, sent_at) WHERE sent_at IS NOT NULL;

-- Index for reply detection
CREATE INDEX IF NOT EXISTS idx_dm_logs_reply_detected ON dm_logs(reply_detected) WHERE reply_detected = true;

-- Composite index for workflow analytics
CREATE INDEX IF NOT EXISTS idx_dm_logs_workflow_status_created ON dm_logs(workflow_id, status, created_at DESC);

-- Trigger to update updated_at
CREATE TRIGGER update_dm_logs_updated_at BEFORE UPDATE ON dm_logs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Comments for documentation
COMMENT ON TABLE dm_logs IS 'Complete DM lifecycle tracking from queued to replied';
COMMENT ON COLUMN dm_logs.status IS 'DM status: queued, sending, sent, delivered, failed, blocked, replied';
COMMENT ON COLUMN dm_logs.hourly_count IS 'Number of DMs sent in the hour when this DM was queued';
COMMENT ON COLUMN dm_logs.daily_count IS 'Number of DMs sent in the day when this DM was queued';
COMMENT ON COLUMN dm_logs.message_template_id IS 'Template ID for A/B testing (Phase 4)';

-- Helper function to get hourly DM count for an account
CREATE OR REPLACE FUNCTION get_hourly_dm_count(p_account_id uuid)
RETURNS integer AS $$
BEGIN
    RETURN (
        SELECT COUNT(*)
        FROM dm_logs
        WHERE account_id = p_account_id
        AND status IN ('sent', 'delivered')
        AND sent_at >= NOW() - INTERVAL '1 hour'
    );
END;
$$ LANGUAGE plpgsql;

-- Helper function to get daily DM count for an account
CREATE OR REPLACE FUNCTION get_daily_dm_count(p_account_id uuid)
RETURNS integer AS $$
BEGIN
    RETURN (
        SELECT COUNT(*)
        FROM dm_logs
        WHERE account_id = p_account_id
        AND status IN ('sent', 'delivered')
        AND sent_at >= NOW() - INTERVAL '24 hours'
    );
END;
$$ LANGUAGE plpgsql;

-- View for quick DM analytics
CREATE OR REPLACE VIEW dm_analytics_summary AS
SELECT
    workflow_id,
    account_id,
    COUNT(*) as total_dms,
    COUNT(*) FILTER (WHERE status = 'queued') as queued,
    COUNT(*) FILTER (WHERE status = 'sending') as sending,
    COUNT(*) FILTER (WHERE status = 'sent') as sent,
    COUNT(*) FILTER (WHERE status = 'delivered') as delivered,
    COUNT(*) FILTER (WHERE status = 'failed') as failed,
    COUNT(*) FILTER (WHERE status = 'blocked') as blocked,
    COUNT(*) FILTER (WHERE status = 'replied') as replied,
    ROUND(
        COUNT(*) FILTER (WHERE status IN ('sent', 'delivered'))::numeric /
        NULLIF(COUNT(*) FILTER (WHERE status IN ('sent', 'delivered', 'failed', 'blocked')), 0) * 100,
        2
    ) as delivery_rate_pct,
    ROUND(
        COUNT(*) FILTER (WHERE status = 'replied')::numeric /
        NULLIF(COUNT(*) FILTER (WHERE status IN ('sent', 'delivered')), 0) * 100,
        2
    ) as reply_rate_pct,
    MIN(sent_at) as first_dm_at,
    MAX(sent_at) as last_dm_at
FROM dm_logs
GROUP BY workflow_id, account_id;

COMMENT ON VIEW dm_analytics_summary IS 'Quick analytics summary for DMs by workflow and account';
