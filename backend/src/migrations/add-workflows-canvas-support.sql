-- Migration: Add Workflows Canvas Support
-- Date: 2025-01-03
-- Description: Add fields to support visual canvas workflow builder and DM auto-creation

-- Add canvas_data to store visual workflow structure (for editing)
ALTER TABLE workflows
ADD COLUMN IF NOT EXISTS canvas_data jsonb DEFAULT NULL;

-- Add DM tracking
ALTER TABLE workflows
ADD COLUMN IF NOT EXISTS dm_campaigns_created integer DEFAULT 0;

-- Add lead buffer tracking (for hybrid approach)
ALTER TABLE workflows
ADD COLUMN IF NOT EXISTS lead_buffer_count integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_buffer_check_at timestamp with time zone DEFAULT NULL;

-- Add auto-adjust tracking
ALTER TABLE workflows
ADD COLUMN IF NOT EXISTS consecutive_failures integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS target_auto_adjusted_count integer DEFAULT 0;

-- Add dm_config if it doesn't exist (some workflows might not have it)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name='workflows' AND column_name='dm_config'
    ) THEN
        ALTER TABLE workflows ADD COLUMN dm_config jsonb DEFAULT NULL;
    END IF;
END $$;

-- Link campaigns back to workflows (for tracking auto-created DM campaigns)
ALTER TABLE campaigns
ADD COLUMN IF NOT EXISTS workflow_id uuid REFERENCES workflows(id) ON DELETE SET NULL;

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_workflows_canvas_data
ON workflows USING GIN (canvas_data)
WHERE canvas_data IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_workflows_status_next_execution
ON workflows(status, next_execution_at)
WHERE status = 'running';

CREATE INDEX IF NOT EXISTS idx_campaigns_workflow_id
ON campaigns(workflow_id)
WHERE workflow_id IS NOT NULL;

-- Add comments for documentation
COMMENT ON COLUMN workflows.canvas_data IS 'Stores visual canvas structure (nodes + edges) for editing';
COMMENT ON COLUMN workflows.dm_config IS 'DM campaign auto-creation configuration';
COMMENT ON COLUMN workflows.dm_campaigns_created IS 'Counter for auto-created DM campaigns';
COMMENT ON COLUMN workflows.lead_buffer_count IS 'Current count of uncontacted leads in buffer';
COMMENT ON COLUMN workflows.consecutive_failures IS 'Track failures to trigger auto-adjust';
COMMENT ON COLUMN campaigns.workflow_id IS 'Links DM campaigns back to parent workflow';

-- Create view for workflow health monitoring
CREATE OR REPLACE VIEW workflow_health AS
SELECT
    w.id,
    w.name,
    w.status,
    w.user_id,
    w.target_leads_min,
    w.target_leads_max,
    w.target_period,
    w.total_leads_collected,
    w.total_campaigns_created,
    w.dm_campaigns_created,
    w.last_executed_at,
    w.next_execution_at,
    w.consecutive_failures,
    w.lead_buffer_count,

    -- Calculate health score
    CASE
        WHEN w.status != 'running' THEN 'paused'
        WHEN w.consecutive_failures >= 3 THEN 'unhealthy'
        WHEN w.lead_buffer_count < (w.target_leads_min * 2) THEN 'low_buffer'
        WHEN w.last_executed_at < NOW() - INTERVAL '48 hours' THEN 'stale'
        ELSE 'healthy'
    END as health_status,

    -- Count active keywords
    (SELECT COUNT(*) FROM workflow_keywords WHERE workflow_id = w.id AND status = 'active') as active_keywords_count,

    -- Recent execution count
    (SELECT COUNT(*) FROM workflow_executions WHERE workflow_id = w.id AND started_at > NOW() - INTERVAL '7 days') as executions_last_7_days

FROM workflows w;

COMMENT ON VIEW workflow_health IS 'Monitoring view for workflow health and performance metrics';
