-- Migration: Add fargate_tasks table for tracking Fargate task execution
-- This table replaces Bull job tracking when running in Fargate mode

CREATE TABLE IF NOT EXISTS fargate_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_arn text UNIQUE NOT NULL,
  task_id text UNIQUE NOT NULL,

  -- Job details
  job_type text NOT NULL CHECK (job_type IN ('dm', 'scraping')),
  account_id uuid NOT NULL,
  user_id uuid NOT NULL,
  campaign_id uuid,
  workflow_id uuid,
  job_payload jsonb NOT NULL,

  -- Status tracking
  status text NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'RUNNING', 'STOPPED', 'FAILED')),
  exit_code integer,
  stop_reason text,

  -- Timing
  started_at timestamptz DEFAULT now(),
  stopped_at timestamptz,
  duration_seconds integer GENERATED ALWAYS AS (
    EXTRACT(EPOCH FROM (stopped_at - started_at))
  ) STORED,

  -- Retry tracking
  retry_count integer DEFAULT 0,
  max_retries integer DEFAULT 3,

  -- Metadata
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),

  -- Foreign keys
  CONSTRAINT fk_fargate_task_account
    FOREIGN KEY (account_id)
    REFERENCES social_accounts(id)
    ON DELETE CASCADE,

  CONSTRAINT fk_fargate_task_user
    FOREIGN KEY (user_id)
    REFERENCES users(id)
    ON DELETE CASCADE
);

-- Indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_fargate_tasks_status
  ON fargate_tasks(status);

CREATE INDEX IF NOT EXISTS idx_fargate_tasks_account_id
  ON fargate_tasks(account_id);

CREATE INDEX IF NOT EXISTS idx_fargate_tasks_user_id
  ON fargate_tasks(user_id);

CREATE INDEX IF NOT EXISTS idx_fargate_tasks_started_at
  ON fargate_tasks(started_at DESC);

CREATE INDEX IF NOT EXISTS idx_fargate_tasks_job_type
  ON fargate_tasks(job_type);

CREATE INDEX IF NOT EXISTS idx_fargate_tasks_campaign_id
  ON fargate_tasks(campaign_id)
  WHERE campaign_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_fargate_tasks_workflow_id
  ON fargate_tasks(workflow_id)
  WHERE workflow_id IS NOT NULL;

-- Composite index for status monitoring
CREATE INDEX IF NOT EXISTS idx_fargate_tasks_status_started
  ON fargate_tasks(status, started_at DESC)
  WHERE status IN ('PENDING', 'RUNNING');

-- Comments for documentation
COMMENT ON TABLE fargate_tasks IS 'Tracks AWS Fargate task execution for browser automation jobs';
COMMENT ON COLUMN fargate_tasks.task_arn IS 'Full AWS ECS task ARN';
COMMENT ON COLUMN fargate_tasks.task_id IS 'Short task ID extracted from ARN';
COMMENT ON COLUMN fargate_tasks.job_type IS 'Type of job: dm or scraping';
COMMENT ON COLUMN fargate_tasks.job_payload IS 'Full job payload passed to Fargate task';
COMMENT ON COLUMN fargate_tasks.exit_code IS 'Container exit code: 0=success, 1=fatal, 2=retriable';
COMMENT ON COLUMN fargate_tasks.retry_count IS 'Number of times this job has been retried';
