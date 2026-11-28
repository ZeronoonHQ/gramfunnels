-- Phase 3: Monitoring Dashboard - Analytics Tables
-- Creates workflow_analytics table for real-time monitoring and health tracking

-- Workflow analytics aggregation table
-- Updated every 5 minutes with real-time metrics
CREATE TABLE IF NOT EXISTS workflow_analytics (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workflow_id uuid NOT NULL,

    -- Time window
    window_start timestamp with time zone NOT NULL,
    window_end timestamp with time zone NOT NULL,
    window_type text NOT NULL CHECK (window_type IN ('realtime', 'hourly', 'daily')),

    -- Scraping metrics
    leads_scraped integer DEFAULT 0,
    scraping_errors integer DEFAULT 0,
    avg_scraping_speed numeric,
    active_scrapers integer DEFAULT 0,

    -- DM metrics
    dms_queued integer DEFAULT 0,
    dms_sent integer DEFAULT 0,
    dms_delivered integer DEFAULT 0,
    dms_failed integer DEFAULT 0,
    dms_replied integer DEFAULT 0,
    avg_dm_speed numeric,

    -- Pool metrics
    pool_size_start integer,
    pool_size_end integer,
    pool_refills integer DEFAULT 0,
    pool_consumptions integer DEFAULT 0,

    -- Keyword metrics
    keywords_active integer DEFAULT 0,
    keywords_generated integer DEFAULT 0,
    keywords_exhausted integer DEFAULT 0,

    -- Health score (0-100)
    health_score integer CHECK (health_score >= 0 AND health_score <= 100),
    health_status text CHECK (health_status IN ('stable', 'slow', 'dead', 'stale')),

    -- Worker metrics
    worker_id text,
    worker_status text,

    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),

    -- Foreign keys
    CONSTRAINT fk_workflow_analytics_workflow FOREIGN KEY (workflow_id) REFERENCES workflows(id) ON DELETE CASCADE
);

-- Indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_workflow_analytics_workflow_id ON workflow_analytics(workflow_id);
CREATE INDEX IF NOT EXISTS idx_workflow_analytics_window_type ON workflow_analytics(window_type);
CREATE INDEX IF NOT EXISTS idx_workflow_analytics_created_at ON workflow_analytics(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_workflow_analytics_window_start ON workflow_analytics(window_start DESC);

-- Composite index for time-series queries
CREATE INDEX IF NOT EXISTS idx_workflow_analytics_workflow_window ON workflow_analytics(workflow_id, window_start DESC);

-- Trigger for updated_at
CREATE TRIGGER update_workflow_analytics_updated_at BEFORE UPDATE ON workflow_analytics
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- View for latest analytics per workflow
CREATE OR REPLACE VIEW workflow_analytics_latest AS
SELECT DISTINCT ON (workflow_id)
    *
FROM workflow_analytics
WHERE window_type = 'realtime'
ORDER BY workflow_id, created_at DESC;

-- View for hourly aggregations (last 24 hours)
CREATE OR REPLACE VIEW workflow_analytics_hourly_24h AS
SELECT
    workflow_id,
    window_start,
    SUM(leads_scraped) as leads_scraped,
    SUM(dms_sent) as dms_sent,
    SUM(dms_failed) as dms_failed,
    AVG(pool_size_end) as avg_pool_size,
    AVG(health_score) as avg_health_score
FROM workflow_analytics
WHERE window_type = 'hourly'
AND window_start >= NOW() - INTERVAL '24 hours'
GROUP BY workflow_id, window_start
ORDER BY window_start DESC;

-- Function to calculate delivery rate
CREATE OR REPLACE FUNCTION calculate_delivery_rate(p_workflow_id uuid, p_hours integer DEFAULT 24)
RETURNS numeric AS $$
BEGIN
    RETURN (
        SELECT
            CASE
                WHEN COUNT(*) FILTER (WHERE status IN ('sent', 'delivered', 'failed', 'blocked')) > 0
                THEN ROUND(
                    COUNT(*) FILTER (WHERE status IN ('sent', 'delivered'))::numeric /
                    COUNT(*) FILTER (WHERE status IN ('sent', 'delivered', 'failed', 'blocked')) * 100,
                    2
                )
                ELSE 0
            END
        FROM dm_logs
        WHERE workflow_id = p_workflow_id
        AND created_at >= NOW() - (p_hours || ' hours')::INTERVAL
    );
END;
$$ LANGUAGE plpgsql;

-- Function to calculate reply rate
CREATE OR REPLACE FUNCTION calculate_reply_rate(p_workflow_id uuid, p_hours integer DEFAULT 24)
RETURNS numeric AS $$
BEGIN
    RETURN (
        SELECT
            CASE
                WHEN COUNT(*) FILTER (WHERE status IN ('sent', 'delivered')) > 0
                THEN ROUND(
                    COUNT(*) FILTER (WHERE status = 'replied')::numeric /
                    COUNT(*) FILTER (WHERE status IN ('sent', 'delivered')) * 100,
                    2
                )
                ELSE 0
            END
        FROM dm_logs
        WHERE workflow_id = p_workflow_id
        AND created_at >= NOW() - (p_hours || ' hours')::INTERVAL
    );
END;
$$ LANGUAGE plpgsql;

-- Function to get workflow health summary
CREATE OR REPLACE FUNCTION get_workflow_health_summary(p_workflow_id uuid)
RETURNS TABLE (
    workflow_id uuid,
    pool_size integer,
    dms_sent_24h bigint,
    delivery_rate numeric,
    reply_rate numeric,
    health_score integer,
    health_status text,
    last_activity timestamp with time zone
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        w.id as workflow_id,
        COALESCE((
            SELECT current_size
            FROM workflow_lead_pool
            WHERE workflow_lead_pool.workflow_id = w.id
            ORDER BY created_at DESC
            LIMIT 1
        ), 0)::integer as pool_size,
        (
            SELECT COUNT(*)
            FROM dm_logs
            WHERE dm_logs.workflow_id = w.id
            AND status IN ('sent', 'delivered')
            AND sent_at >= NOW() - INTERVAL '24 hours'
        ) as dms_sent_24h,
        calculate_delivery_rate(w.id, 24) as delivery_rate,
        calculate_reply_rate(w.id, 24) as reply_rate,
        COALESCE((
            SELECT health_score
            FROM workflow_analytics
            WHERE workflow_analytics.workflow_id = w.id
            ORDER BY created_at DESC
            LIMIT 1
        ), 0)::integer as health_score,
        COALESCE((
            SELECT health_status
            FROM workflow_analytics
            WHERE workflow_analytics.workflow_id = w.id
            ORDER BY created_at DESC
            LIMIT 1
        ), 'unknown')::text as health_status,
        GREATEST(
            w.updated_at,
            COALESCE(w.last_activity_at, w.created_at)
        ) as last_activity
    FROM workflows w
    WHERE w.id = p_workflow_id;
END;
$$ LANGUAGE plpgsql;

-- Comments for documentation
COMMENT ON TABLE workflow_analytics IS 'Real-time workflow metrics captured every 5 minutes';
COMMENT ON COLUMN workflow_analytics.window_type IS 'realtime (5min), hourly (1hr aggregates), or daily (24hr aggregates)';
COMMENT ON COLUMN workflow_analytics.health_score IS 'Overall health score 0-100 based on pool, DM success, keyword health, and error rate';
COMMENT ON COLUMN workflow_analytics.health_status IS 'Visual indicator: stable (🟢), slow (🟡), dead (🔴), stale (⚫)';

COMMENT ON VIEW workflow_analytics_latest IS 'Latest real-time analytics snapshot per workflow';
COMMENT ON VIEW workflow_analytics_hourly_24h IS 'Hourly aggregations for the last 24 hours';

COMMENT ON FUNCTION calculate_delivery_rate IS 'Calculate DM delivery rate (sent/(sent+failed)) as percentage';
COMMENT ON FUNCTION calculate_reply_rate IS 'Calculate reply rate (replied/sent) as percentage';
COMMENT ON FUNCTION get_workflow_health_summary IS 'Get complete health summary for a workflow';
