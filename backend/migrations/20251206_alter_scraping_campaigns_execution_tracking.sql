-- Migration: Add execution tracking fields to scraping_campaigns
-- Phase 1: Database Schema
-- Purpose: Link scraping campaigns to job execution history and track retry state

-- Add execution tracking columns
ALTER TABLE public.scraping_campaigns
    ADD COLUMN IF NOT EXISTS execution_status text DEFAULT 'pending' CHECK (execution_status IN (
        'pending',              -- Created, not started
        'queued',              -- Waiting for Fargate capacity
        'running',             -- Currently scraping
        'completed',           -- Successfully finished
        'failed',              -- Failed after retries
        'cancelled',           -- User cancelled
        'partially_completed'  -- Some leads collected before failure
    )),
    ADD COLUMN IF NOT EXISTS retry_count integer DEFAULT 0 CHECK (retry_count >= 0),
    ADD COLUMN IF NOT EXISTS max_retries integer DEFAULT 5 CHECK (max_retries >= 0),
    ADD COLUMN IF NOT EXISTS last_execution_id uuid REFERENCES fargate_job_executions(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS last_error_type text,
    ADD COLUMN IF NOT EXISTS last_error_message text,
    ADD COLUMN IF NOT EXISTS next_retry_at timestamptz,
    ADD COLUMN IF NOT EXISTS total_execution_time_seconds integer DEFAULT 0 CHECK (total_execution_time_seconds >= 0),
    ADD COLUMN IF NOT EXISTS leads_scraped_last_attempt integer DEFAULT 0 CHECK (leads_scraped_last_attempt >= 0);

-- Index for retry processing (partial index)
CREATE INDEX IF NOT EXISTS idx_scraping_campaigns_retry ON scraping_campaigns(next_retry_at)
    WHERE execution_status = 'failed' AND next_retry_at IS NOT NULL;

-- Index for status filtering
CREATE INDEX IF NOT EXISTS idx_scraping_campaigns_exec_status ON scraping_campaigns(execution_status);

-- Backfill execution_status from existing status column
UPDATE scraping_campaigns
SET execution_status = CASE
    WHEN status = 'queued' THEN 'queued'
    WHEN status = 'processing' THEN 'running'
    WHEN status = 'completed' THEN 'completed'
    WHEN status = 'error' THEN 'failed'
    WHEN status = 'cancelled' THEN 'cancelled'
    ELSE 'pending'
END
WHERE execution_status = 'pending';

-- Add comments for documentation
COMMENT ON COLUMN scraping_campaigns.execution_status IS 'Current execution state of the scraping campaign';
COMMENT ON COLUMN scraping_campaigns.retry_count IS 'Number of times this campaign has been retried';
COMMENT ON COLUMN scraping_campaigns.last_execution_id IS 'Foreign key to most recent execution in fargate_job_executions';
COMMENT ON COLUMN scraping_campaigns.last_error_type IS 'Type of last error encountered (for quick filtering)';
COMMENT ON COLUMN scraping_campaigns.next_retry_at IS 'Timestamp when this campaign should be retried';
COMMENT ON COLUMN scraping_campaigns.total_execution_time_seconds IS 'Cumulative execution time across all attempts';
