-- Workflow Rules System Migration
-- Creates tables for self-healing workflow rules engine

-- Rule violations log (track when rules are triggered)
CREATE TABLE IF NOT EXISTS workflow_rule_violations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workflow_id uuid NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
    rule_name text NOT NULL,
    rule_category text NOT NULL,  -- 'pool', 'keyword', 'health', 'rate_limit', 'delivery'
    severity text NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
    condition_met jsonb NOT NULL,  -- What condition triggered the rule
    action_taken text,             -- What action was executed
    details jsonb DEFAULT '{}',
    resolved_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rule_violations_workflow ON workflow_rule_violations(workflow_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rule_violations_severity ON workflow_rule_violations(severity, created_at DESC) WHERE resolved_at IS NULL;

-- Rule execution tracking (performance monitoring)
CREATE TABLE IF NOT EXISTS workflow_rule_executions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workflow_id uuid NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
    rule_name text NOT NULL,
    condition_met boolean NOT NULL,
    action_executed text,
    execution_time_ms integer,
    error_message text,
    created_at timestamp with time zone DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rule_executions_workflow ON workflow_rule_executions(workflow_id, created_at DESC);

-- Workflow state history (for "3 consecutive checks" type rules)
CREATE TABLE IF NOT EXISTS workflow_state_history (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workflow_id uuid NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
    state_key text NOT NULL,        -- e.g., 'pool_below_threshold_count', 'dead_status_duration'
    state_value jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_state_history_workflow ON workflow_state_history(workflow_id, state_key, created_at DESC);

-- Cleanup old executions (keep last 7 days) - useful for maintenance
CREATE INDEX IF NOT EXISTS idx_rule_executions_created ON workflow_rule_executions(created_at);

-- Add comments for documentation
COMMENT ON TABLE workflow_rule_violations IS 'Tracks workflow rule violations and automatic actions taken';
COMMENT ON TABLE workflow_rule_executions IS 'Performance monitoring for rule engine execution times';
COMMENT ON TABLE workflow_state_history IS 'Tracks workflow state over time for consecutive-check rules';

-- Grant permissions (if using role-based access)
-- GRANT SELECT, INSERT, UPDATE ON workflow_rule_violations TO authenticated;
-- GRANT SELECT, INSERT, UPDATE ON workflow_rule_executions TO authenticated;
-- GRANT SELECT, INSERT, UPDATE ON workflow_state_history TO authenticated;
