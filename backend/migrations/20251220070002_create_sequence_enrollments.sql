-- Migration: Create sequence_enrollments table
-- Description: Tracks individual lead journeys through sequences
-- Part of: The Sequence Engine (Multi-Step Workflow Automation System)

CREATE TABLE IF NOT EXISTS public.sequence_enrollments (
    id uuid NOT NULL DEFAULT gen_random_uuid(),

    -- References
    sequence_template_id uuid NOT NULL REFERENCES public.sequence_templates(id) ON DELETE CASCADE,
    workflow_id uuid REFERENCES public.workflows(id) ON DELETE CASCADE,
    lead_pool_id uuid REFERENCES public.workflow_lead_pool(id) ON DELETE SET NULL,
    account_id uuid NOT NULL REFERENCES public.social_accounts(id) ON DELETE CASCADE,

    -- Lead info (denormalized for performance and historical tracking)
    lead_username text NOT NULL,
    lead_display_name text,
    lead_platform_id text NOT NULL,

    -- Execution state
    status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'completed', 'replied', 'failed', 'rate_limited')),
    current_step integer DEFAULT 1 CHECK (current_step >= 1),
    next_action_at timestamptz, -- When to wake up for next step (NULL = execute immediately, past = ready, future = waiting)

    -- Context storage (persists state between steps)
    -- Example context:
    -- {
    --   "connection_status": "accepted",
    --   "last_message_id": "msg_123",
    --   "variables": {
    --     "first_name": "John",
    --     "industry": "Software",
    --     "company": "Acme Inc"
    --   },
    --   "retry_count": 0,
    --   "profile_data": {...}
    -- }
    context jsonb DEFAULT '{}'::jsonb NOT NULL,

    -- Tracking timestamps
    enrolled_at timestamptz DEFAULT now() NOT NULL,
    started_at timestamptz, -- When first step was executed
    completed_at timestamptz, -- When sequence finished (all steps OR reply)
    last_activity_at timestamptz DEFAULT now(),

    -- Error handling
    error_count integer DEFAULT 0 CHECK (error_count >= 0),
    last_error_message text,
    last_error_at timestamptz,

    CONSTRAINT sequence_enrollments_pkey PRIMARY KEY (id),
    -- Prevent duplicate enrollments for same lead in same sequence
    CONSTRAINT unique_enrollment_per_lead UNIQUE(sequence_template_id, lead_pool_id)
);

-- Performance indexes
CREATE INDEX IF NOT EXISTS idx_enrollments_status ON public.sequence_enrollments(status);
CREATE INDEX IF NOT EXISTS idx_enrollments_next_action ON public.sequence_enrollments(next_action_at) WHERE status = 'active'; -- Scheduler query optimization
CREATE INDEX IF NOT EXISTS idx_enrollments_workflow ON public.sequence_enrollments(workflow_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_template ON public.sequence_enrollments(sequence_template_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_account ON public.sequence_enrollments(account_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_lead_pool ON public.sequence_enrollments(lead_pool_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_last_activity ON public.sequence_enrollments(last_activity_at DESC);

-- Composite indexes for common queries
CREATE INDEX IF NOT EXISTS idx_enrollments_workflow_status ON public.sequence_enrollments(workflow_id, status);
CREATE INDEX IF NOT EXISTS idx_enrollments_template_status ON public.sequence_enrollments(sequence_template_id, status);

-- Comments for documentation
COMMENT ON TABLE public.sequence_enrollments IS 'Tracks each lead''s journey through a sequence, including current step, status, and context';
COMMENT ON COLUMN public.sequence_enrollments.status IS 'active=running, paused=waiting for delay, completed=finished all steps, replied=got response (stopped), failed=error occurred, rate_limited=hit daily limit';
COMMENT ON COLUMN public.sequence_enrollments.next_action_at IS 'Timestamp when next step should execute. NULL=immediate, past=ready to run, future=scheduled delay';
COMMENT ON COLUMN public.sequence_enrollments.context IS 'JSONB storage for state persistence between steps (variables, connection status, profile data, etc.)';
COMMENT ON COLUMN public.sequence_enrollments.current_step IS 'Current step number in sequence (1-indexed)';
COMMENT ON COLUMN public.sequence_enrollments.lead_username IS 'Denormalized lead username for quick lookup and historical tracking';
