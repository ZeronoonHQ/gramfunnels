-- Migration: Create fargate_job_executions table for comprehensive job tracking
-- Phase 1: Database Schema
-- Purpose: Track all Fargate job execution attempts with full retry history and error classification

-- Create fargate_job_executions table
CREATE TABLE IF NOT EXISTS public.fargate_job_executions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Job identification
    job_id text NOT NULL,
    job_type text NOT NULL CHECK (job_type IN ('scraping', 'dm', 'send-twitter-dm', 'scrape-twitter-leads')),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    account_id uuid NOT NULL REFERENCES social_accounts(id) ON DELETE CASCADE,

    -- Campaign linkage
    scraping_campaign_id uuid REFERENCES scraping_campaigns(id) ON DELETE SET NULL,
    dm_campaign_id uuid REFERENCES campaigns(id) ON DELETE SET NULL,

    -- Execution tracking
    attempt_number integer NOT NULL DEFAULT 1,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN (
        'pending',          -- Queued, waiting to start
        'running',          -- Currently executing
        'succeeded',        -- Completed successfully
        'failed_retryable', -- Failed but will retry
        'failed_permanent', -- Failed, no retry
        'timed_out',        -- Exceeded max execution time
        'cancelled'         -- User cancelled or SIGTERM
    )),

    -- Error classification
    error_type text CHECK (error_type IN (
        'LOCK_TIMEOUT',         -- Could not acquire DynamoDB lock
        'LOCK_CONTENTION',      -- Lock held by another task
        'RATE_LIMIT',           -- Platform rate limiting
        'BROWSER_CRASH',        -- Playwright browser crashed
        'AUTH_FAILED',          -- Login/authentication failed
        'NETWORK_ERROR',        -- Connection timeout, DNS issues
        'RESOURCE_EXHAUSTED',   -- Out of memory, CPU throttled
        'VALIDATION_ERROR',     -- Invalid job parameters
        'ACCOUNT_SUSPENDED',    -- Social account banned/suspended
        'UNKNOWN'               -- Unclassified error
    )),
    error_message text,
    error_stack text,

    -- AWS Fargate tracking
    task_arn text,
    task_id text NOT NULL,
    container_exit_code integer,

    -- Timing
    scheduled_at timestamptz DEFAULT now(),
    started_at timestamptz,
    completed_at timestamptz,
    duration_seconds integer GENERATED ALWAYS AS (
        EXTRACT(EPOCH FROM (completed_at - started_at))::integer
    ) STORED,

    -- Retry metadata
    retry_count integer DEFAULT 0 CHECK (retry_count >= 0),
    next_retry_at timestamptz,
    max_retries integer DEFAULT 5 CHECK (max_retries >= 0),

    -- Job payload (for retry)
    job_payload jsonb NOT NULL DEFAULT '{}'::jsonb,

    -- Metadata
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_fargate_exec_job_id ON fargate_job_executions(job_id);
CREATE INDEX IF NOT EXISTS idx_fargate_exec_status ON fargate_job_executions(status);
CREATE INDEX IF NOT EXISTS idx_fargate_exec_user_status ON fargate_job_executions(user_id, status);
CREATE INDEX IF NOT EXISTS idx_fargate_exec_account ON fargate_job_executions(account_id);
CREATE INDEX IF NOT EXISTS idx_fargate_exec_task_id ON fargate_job_executions(task_id);
CREATE INDEX IF NOT EXISTS idx_fargate_exec_created_at ON fargate_job_executions(created_at DESC);

-- Index for retry processing (partial index for efficiency)
CREATE INDEX IF NOT EXISTS idx_fargate_exec_retry ON fargate_job_executions(next_retry_at)
    WHERE status = 'failed_retryable' AND next_retry_at IS NOT NULL;

-- Index for campaign lookups
CREATE INDEX IF NOT EXISTS idx_fargate_exec_scraping_campaign ON fargate_job_executions(scraping_campaign_id)
    WHERE scraping_campaign_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_fargate_exec_dm_campaign ON fargate_job_executions(dm_campaign_id)
    WHERE dm_campaign_id IS NOT NULL;

-- Composite index for user dashboard queries
CREATE INDEX IF NOT EXISTS idx_fargate_exec_user_created ON fargate_job_executions(user_id, created_at DESC);

-- Add comment for documentation
COMMENT ON TABLE fargate_job_executions IS 'Tracks all Fargate job execution attempts with retry history, error classification, and execution metadata for production monitoring and debugging';
COMMENT ON COLUMN fargate_job_executions.job_id IS 'Unique identifier for the logical job (same across retry attempts)';
COMMENT ON COLUMN fargate_job_executions.attempt_number IS 'Sequential attempt number for this job (1, 2, 3...)';
COMMENT ON COLUMN fargate_job_executions.retry_count IS 'Number of times this job has been retried (0 for first attempt)';
COMMENT ON COLUMN fargate_job_executions.error_type IS 'Classified error type for intelligent retry strategies';
COMMENT ON COLUMN fargate_job_executions.next_retry_at IS 'Timestamp when this job should be retried (NULL if not retryable)';
COMMENT ON COLUMN fargate_job_executions.job_payload IS 'Original job parameters (JSON) for retry execution';

-- Enable Row Level Security (RLS)
ALTER TABLE fargate_job_executions ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can only see their own job executions
CREATE POLICY fargate_exec_user_isolation ON fargate_job_executions
    FOR SELECT
    USING (auth.uid() = user_id);

-- RLS Policy: Service role can do anything (for Fargate workers)
CREATE POLICY fargate_exec_service_full_access ON fargate_job_executions
    FOR ALL
    USING (auth.role() = 'service_role');

-- Updated_at trigger
CREATE OR REPLACE FUNCTION update_fargate_exec_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_fargate_exec_updated_at
    BEFORE UPDATE ON fargate_job_executions
    FOR EACH ROW
    EXECUTE FUNCTION update_fargate_exec_updated_at();
