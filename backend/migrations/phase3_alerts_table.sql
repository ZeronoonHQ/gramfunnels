-- Phase 3: Monitoring Dashboard - Alerts Table
-- Creates workflow_alerts table for tracking health-based alerts and notifications

-- Workflow alerts table
CREATE TABLE IF NOT EXISTS workflow_alerts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workflow_id uuid NOT NULL,

    -- Alert details
    alert_type text NOT NULL CHECK (alert_type IN ('critical', 'warning', 'info')),
    health_status text NOT NULL CHECK (health_status IN ('stable', 'slow', 'dead', 'stale')),
    reason text NOT NULL,
    details jsonb,

    -- Notification tracking
    notified_at timestamp with time zone,
    notification_method text, -- 'email', 'slack', 'webhook', etc.

    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),

    -- Foreign keys
    CONSTRAINT fk_workflow_alerts_workflow FOREIGN KEY (workflow_id) REFERENCES workflows(id) ON DELETE CASCADE
);

-- Indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_workflow_alerts_workflow_id ON workflow_alerts(workflow_id);
CREATE INDEX IF NOT EXISTS idx_workflow_alerts_created_at ON workflow_alerts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_workflow_alerts_alert_type ON workflow_alerts(alert_type);
CREATE INDEX IF NOT EXISTS idx_workflow_alerts_health_status ON workflow_alerts(health_status);

-- Composite index for workflow alert history
CREATE INDEX IF NOT EXISTS idx_workflow_alerts_workflow_created ON workflow_alerts(workflow_id, created_at DESC);

-- Trigger for updated_at
CREATE TRIGGER update_workflow_alerts_updated_at BEFORE UPDATE ON workflow_alerts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- View for recent critical alerts (last 24 hours)
CREATE OR REPLACE VIEW workflow_alerts_critical_24h AS
SELECT
    wa.*,
    w.name as workflow_name,
    w.status as workflow_status,
    sa.username as account_username,
    sa.platform_id as account_platform
FROM workflow_alerts wa
JOIN workflows w ON wa.workflow_id = w.id
LEFT JOIN social_accounts sa ON w.account_id = sa.id
WHERE wa.alert_type = 'critical'
AND wa.created_at >= NOW() - INTERVAL '24 hours'
ORDER BY wa.created_at DESC;

-- View for unnotified alerts
CREATE OR REPLACE VIEW workflow_alerts_pending_notification AS
SELECT
    wa.*,
    w.name as workflow_name,
    w.user_id,
    sa.username as account_username
FROM workflow_alerts wa
JOIN workflows w ON wa.workflow_id = w.id
LEFT JOIN social_accounts sa ON w.account_id = sa.id
WHERE wa.notified_at IS NULL
ORDER BY wa.created_at ASC;

-- Function to get alert count by workflow
CREATE OR REPLACE FUNCTION get_workflow_alert_count(p_workflow_id uuid, p_hours integer DEFAULT 24)
RETURNS TABLE (
    total bigint,
    critical bigint,
    warning bigint,
    info bigint
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE alert_type = 'critical') as critical,
        COUNT(*) FILTER (WHERE alert_type = 'warning') as warning,
        COUNT(*) FILTER (WHERE alert_type = 'info') as info
    FROM workflow_alerts
    WHERE workflow_id = p_workflow_id
    AND created_at >= NOW() - (p_hours || ' hours')::INTERVAL;
END;
$$ LANGUAGE plpgsql;

-- Function to get user alert statistics
CREATE OR REPLACE FUNCTION get_user_alert_stats(p_user_id uuid, p_hours integer DEFAULT 24)
RETURNS TABLE (
    total_alerts bigint,
    critical_alerts bigint,
    warning_alerts bigint,
    info_alerts bigint,
    workflows_with_alerts bigint,
    unnotified_alerts bigint
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        COUNT(*) as total_alerts,
        COUNT(*) FILTER (WHERE wa.alert_type = 'critical') as critical_alerts,
        COUNT(*) FILTER (WHERE wa.alert_type = 'warning') as warning_alerts,
        COUNT(*) FILTER (WHERE wa.alert_type = 'info') as info_alerts,
        COUNT(DISTINCT wa.workflow_id) as workflows_with_alerts,
        COUNT(*) FILTER (WHERE wa.notified_at IS NULL) as unnotified_alerts
    FROM workflow_alerts wa
    JOIN workflows w ON wa.workflow_id = w.id
    WHERE w.user_id = p_user_id
    AND wa.created_at >= NOW() - (p_hours || ' hours')::INTERVAL;
END;
$$ LANGUAGE plpgsql;

-- Comments for documentation
COMMENT ON TABLE workflow_alerts IS 'Health-based alerts and notifications for workflow monitoring';
COMMENT ON COLUMN workflow_alerts.alert_type IS 'critical (dead/stale), warning (slow), info (recovery)';
COMMENT ON COLUMN workflow_alerts.health_status IS 'stable, slow, dead, or stale';
COMMENT ON COLUMN workflow_alerts.notified_at IS 'Timestamp when notification was sent (NULL if pending)';

COMMENT ON VIEW workflow_alerts_critical_24h IS 'Critical alerts from last 24 hours with workflow details';
COMMENT ON VIEW workflow_alerts_pending_notification IS 'Alerts waiting to be sent to users';

COMMENT ON FUNCTION get_workflow_alert_count IS 'Get alert count breakdown for a workflow';
COMMENT ON FUNCTION get_user_alert_stats IS 'Get alert statistics for all user workflows';
