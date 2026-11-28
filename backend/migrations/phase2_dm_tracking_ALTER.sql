-- Phase 2: Enhanced Infinite Loop Logic - DM Tracking (ALTER VERSION)
-- Updates existing dm_logs table to support complete DM lifecycle tracking

-- First, check if dm_logs exists and add missing columns
DO $$
BEGIN
    -- Add workflow_id if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'dm_logs' AND column_name = 'workflow_id') THEN
        ALTER TABLE dm_logs ADD COLUMN workflow_id uuid;
    END IF;

    -- Add target_platform_id if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'dm_logs' AND column_name = 'target_platform_id') THEN
        ALTER TABLE dm_logs ADD COLUMN target_platform_id text;
    END IF;

    -- Add lead_pool_id if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'dm_logs' AND column_name = 'lead_pool_id') THEN
        ALTER TABLE dm_logs ADD COLUMN lead_pool_id uuid;
    END IF;

    -- Add message_template_id if it doesn't exist (for A/B testing Phase 4)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'dm_logs' AND column_name = 'message_template_id') THEN
        ALTER TABLE dm_logs ADD COLUMN message_template_id text;
    END IF;

    -- Add delivered_at if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'dm_logs' AND column_name = 'delivered_at') THEN
        ALTER TABLE dm_logs ADD COLUMN delivered_at timestamp with time zone;
    END IF;

    -- Add failed_at if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'dm_logs' AND column_name = 'failed_at') THEN
        ALTER TABLE dm_logs ADD COLUMN failed_at timestamp with time zone;
    END IF;

    -- Add reply_detected if it doesn't exist (Phase 4)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'dm_logs' AND column_name = 'reply_detected') THEN
        ALTER TABLE dm_logs ADD COLUMN reply_detected boolean DEFAULT false;
    END IF;

    -- Add reply_received_at if it doesn't exist (Phase 4)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'dm_logs' AND column_name = 'reply_received_at') THEN
        ALTER TABLE dm_logs ADD COLUMN reply_received_at timestamp with time zone;
    END IF;

    -- Add reply_text if it doesn't exist (Phase 4)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'dm_logs' AND column_name = 'reply_text') THEN
        ALTER TABLE dm_logs ADD COLUMN reply_text text;
    END IF;

    -- Add hourly_count if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'dm_logs' AND column_name = 'hourly_count') THEN
        ALTER TABLE dm_logs ADD COLUMN hourly_count integer;
    END IF;

    -- Add daily_count if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'dm_logs' AND column_name = 'daily_count') THEN
        ALTER TABLE dm_logs ADD COLUMN daily_count integer;
    END IF;

    -- Add worker_id if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'dm_logs' AND column_name = 'worker_id') THEN
        ALTER TABLE dm_logs ADD COLUMN worker_id text;
    END IF;

    -- Add job_id if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'dm_logs' AND column_name = 'job_id') THEN
        ALTER TABLE dm_logs ADD COLUMN job_id text;
    END IF;

    -- Add created_at if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'dm_logs' AND column_name = 'created_at') THEN
        ALTER TABLE dm_logs ADD COLUMN created_at timestamp with time zone DEFAULT now();
    END IF;

    -- Add updated_at if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'dm_logs' AND column_name = 'updated_at') THEN
        ALTER TABLE dm_logs ADD COLUMN updated_at timestamp with time zone DEFAULT now();
    END IF;
END$$;

-- Make account_id NOT NULL if it's nullable
ALTER TABLE dm_logs ALTER COLUMN account_id SET NOT NULL;

-- Make target_username NOT NULL if it's nullable (should already be NOT NULL)
ALTER TABLE dm_logs ALTER COLUMN target_username SET NOT NULL;

-- Update status column to use CHECK constraint with all statuses
-- First drop existing constraint if it exists
ALTER TABLE dm_logs DROP CONSTRAINT IF EXISTS dm_logs_status_check;

-- Add new constraint with all status values
ALTER TABLE dm_logs ADD CONSTRAINT dm_logs_status_check
    CHECK (status IN ('queued', 'sending', 'sent', 'delivered', 'failed', 'blocked', 'replied'));

-- Add foreign key constraints if they don't exist
DO $$
BEGIN
    -- Workflow foreign key
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_dm_logs_workflow') THEN
        ALTER TABLE dm_logs
        ADD CONSTRAINT fk_dm_logs_workflow
        FOREIGN KEY (workflow_id) REFERENCES workflows(id) ON DELETE SET NULL;
    END IF;

    -- Lead pool foreign key
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_dm_logs_lead_pool') THEN
        ALTER TABLE dm_logs
        ADD CONSTRAINT fk_dm_logs_lead_pool
        FOREIGN KEY (lead_pool_id) REFERENCES workflow_lead_pool(id) ON DELETE SET NULL;
    END IF;
END$$;

-- Create indexes if they don't exist
CREATE INDEX IF NOT EXISTS idx_dm_logs_workflow_id ON dm_logs(workflow_id);
CREATE INDEX IF NOT EXISTS idx_dm_logs_status ON dm_logs(status);
CREATE INDEX IF NOT EXISTS idx_dm_logs_created_at ON dm_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_dm_logs_sent_at ON dm_logs(sent_at DESC) WHERE sent_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_dm_logs_account_sent_at ON dm_logs(account_id, sent_at) WHERE sent_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_dm_logs_reply_detected ON dm_logs(reply_detected) WHERE reply_detected = true;
CREATE INDEX IF NOT EXISTS idx_dm_logs_workflow_status_created ON dm_logs(workflow_id, status, created_at DESC);

-- Create or replace trigger for updated_at
DROP TRIGGER IF EXISTS update_dm_logs_updated_at ON dm_logs;
CREATE TRIGGER update_dm_logs_updated_at
    BEFORE UPDATE ON dm_logs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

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

-- Success message
DO $$
BEGIN
    RAISE NOTICE 'Phase 2 DM tracking migration completed successfully!';
    RAISE NOTICE 'Added columns: workflow_id, target_platform_id, lead_pool_id, and more';
    RAISE NOTICE 'Created indexes for performance';
    RAISE NOTICE 'Created helper functions: get_hourly_dm_count(), get_daily_dm_count()';
    RAISE NOTICE 'Created view: dm_analytics_summary';
END$$;
