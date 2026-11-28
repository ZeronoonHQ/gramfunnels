-- Phase 1: Distributed Architecture Foundation
-- Creates tables for worker node registry, session distribution, and dead letter queue

-- Worker node registry
-- Tracks all worker nodes (brain and worker EC2s) with health metrics
CREATE TABLE IF NOT EXISTS worker_nodes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    worker_id text UNIQUE NOT NULL,
    node_type text NOT NULL CHECK (node_type IN ('brain', 'worker')),
    hostname text NOT NULL,
    ip_address inet,

    -- Capabilities
    capabilities jsonb DEFAULT '{"scraping": true, "dm": true, "platforms": ["twitter"]}'::jsonb,
    max_concurrent_jobs integer DEFAULT 3,

    -- Health tracking
    status text DEFAULT 'active' CHECK (status IN ('active', 'degraded', 'offline')),
    last_heartbeat_at timestamp with time zone DEFAULT now(),
    cpu_usage numeric,
    memory_usage_mb integer,
    active_jobs integer DEFAULT 0,

    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

-- Index for quick worker lookups
CREATE INDEX IF NOT EXISTS idx_worker_nodes_status ON worker_nodes(status);
CREATE INDEX IF NOT EXISTS idx_worker_nodes_node_type ON worker_nodes(node_type);
CREATE INDEX IF NOT EXISTS idx_worker_nodes_last_heartbeat ON worker_nodes(last_heartbeat_at);

-- Session distribution (which worker owns which browser session)
-- Ensures session affinity: same account always routes to same worker
CREATE TABLE IF NOT EXISTS worker_sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    worker_id text NOT NULL,
    account_id uuid NOT NULL,

    session_dir text NOT NULL,
    platform_id text NOT NULL,

    is_active boolean DEFAULT true,
    last_used_at timestamp with time zone DEFAULT now(),

    -- Locking (prevent concurrent use)
    locked_by_job_id text,
    locked_at timestamp with time zone,

    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),

    -- Constraints
    CONSTRAINT unique_worker_account_session UNIQUE (worker_id, account_id, platform_id),
    CONSTRAINT fk_worker_sessions_worker FOREIGN KEY (worker_id) REFERENCES worker_nodes(worker_id) ON DELETE CASCADE,
    CONSTRAINT fk_worker_sessions_account FOREIGN KEY (account_id) REFERENCES social_accounts(id) ON DELETE CASCADE
);

-- Indexes for session lookups
CREATE INDEX IF NOT EXISTS idx_worker_sessions_worker_id ON worker_sessions(worker_id);
CREATE INDEX IF NOT EXISTS idx_worker_sessions_account_id ON worker_sessions(account_id);
CREATE INDEX IF NOT EXISTS idx_worker_sessions_is_active ON worker_sessions(is_active);
CREATE INDEX IF NOT EXISTS idx_worker_sessions_locked ON worker_sessions(locked_by_job_id) WHERE locked_by_job_id IS NOT NULL;

-- Dead letter queue for failed jobs
-- Stores jobs that failed after max retries for manual intervention
CREATE TABLE IF NOT EXISTS job_dead_letter_queue (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    original_job_id text NOT NULL,
    queue_name text NOT NULL,
    job_type text NOT NULL,
    job_data jsonb NOT NULL,

    failure_count integer DEFAULT 1,
    first_failed_at timestamp with time zone DEFAULT now(),
    last_failed_at timestamp with time zone DEFAULT now(),
    error_messages jsonb DEFAULT '[]'::jsonb,

    retry_strategy text DEFAULT 'manual' CHECK (retry_strategy IN ('manual', 'exponential', 'immediate')),
    status text DEFAULT 'pending' CHECK (status IN ('pending', 'retrying', 'resolved', 'abandoned')),

    -- Metadata
    workflow_id uuid,
    campaign_id uuid,
    account_id uuid,

    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),

    CONSTRAINT fk_dlq_workflow FOREIGN KEY (workflow_id) REFERENCES workflows(id) ON DELETE SET NULL,
    CONSTRAINT fk_dlq_campaign FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE SET NULL,
    CONSTRAINT fk_dlq_account FOREIGN KEY (account_id) REFERENCES social_accounts(id) ON DELETE SET NULL
);

-- Indexes for DLQ queries
CREATE INDEX IF NOT EXISTS idx_dlq_status ON job_dead_letter_queue(status);
CREATE INDEX IF NOT EXISTS idx_dlq_workflow_id ON job_dead_letter_queue(workflow_id);
CREATE INDEX IF NOT EXISTS idx_dlq_campaign_id ON job_dead_letter_queue(campaign_id);
CREATE INDEX IF NOT EXISTS idx_dlq_queue_name ON job_dead_letter_queue(queue_name);
CREATE INDEX IF NOT EXISTS idx_dlq_first_failed_at ON job_dead_letter_queue(first_failed_at);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for updated_at
CREATE TRIGGER update_worker_nodes_updated_at BEFORE UPDATE ON worker_nodes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_worker_sessions_updated_at BEFORE UPDATE ON worker_sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_dlq_updated_at BEFORE UPDATE ON job_dead_letter_queue
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Comments for documentation
COMMENT ON TABLE worker_nodes IS 'Registry of all worker nodes (Brain EC2 + Worker EC2s) with health tracking';
COMMENT ON TABLE worker_sessions IS 'Tracks which worker owns which browser session for session affinity';
COMMENT ON TABLE job_dead_letter_queue IS 'Failed jobs after max retries, awaiting manual intervention';

COMMENT ON COLUMN worker_nodes.capabilities IS 'JSON object defining worker capabilities: {"scraping": bool, "dm": bool, "platforms": []}';
COMMENT ON COLUMN worker_sessions.locked_by_job_id IS 'Job ID that currently holds the session lock';
COMMENT ON COLUMN job_dead_letter_queue.error_messages IS 'Array of error messages from each retry attempt';
