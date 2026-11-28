-- Fix get_campaign_outreach_stats to exclude failed activities
-- Date: 2026-02-18

CREATE OR REPLACE FUNCTION get_campaign_outreach_stats(p_campaign_id UUID)
RETURNS TABLE (
    connections_sent BIGINT,
    connections_pending BIGINT,
    connections_accepted BIGINT,
    connections_rejected BIGINT,
    acceptance_rate NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        -- Only count successfully sent connection requests (exclude failed)
        COUNT(*) FILTER (WHERE activity_type = 'connection_request_sent' AND status != 'failed') AS connections_sent,
        -- Pending invites (successfully sent, waiting for response)
        COUNT(*) FILTER (WHERE activity_type = 'connection_request_sent' AND status = 'pending') AS connections_pending,
        -- Accepted connections
        COUNT(*) FILTER (WHERE activity_type = 'connection_accepted') AS connections_accepted,
        -- Rejected connections
        COUNT(*) FILTER (WHERE activity_type = 'connection_rejected') AS connections_rejected,
        -- Acceptance rate based on successfully sent requests only
        CASE
            WHEN COUNT(*) FILTER (WHERE activity_type = 'connection_request_sent' AND status != 'failed') > 0
            THEN ROUND(
                (COUNT(*) FILTER (WHERE activity_type = 'connection_accepted')::NUMERIC /
                 COUNT(*) FILTER (WHERE activity_type = 'connection_request_sent' AND status != 'failed')::NUMERIC) * 100,
                2
            )
            ELSE 0
        END AS acceptance_rate
    FROM linkedin_intent_outreach_activities
    WHERE campaign_id = p_campaign_id;
END;
$$ LANGUAGE plpgsql;