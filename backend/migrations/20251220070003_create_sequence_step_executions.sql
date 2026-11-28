-- Migration: Create sequence_step_executions table
-- Description: Audit trail for every step execution in sequences
-- Part of: The Sequence Engine (Multi-Step Workflow Automation System)

CREATE TABLE IF NOT EXISTS public.sequence_step_executions (
    id uuid NOT NULL DEFAULT gen_random_uuid(),

    -- References
    enrollment_id uuid NOT NULL REFERENCES public.sequence_enrollments(id) ON DELETE CASCADE,

    -- Step info (denormalized from template for historical accuracy)
    step_number integer NOT NULL CHECK (step_number >= 1),
    step_type text NOT NULL, -- send_connection_request, wait, check_connection_status, send_message, view_profile
    step_config jsonb, -- Full step configuration from template at execution time

    -- Execution details
    status text NOT NULL CHECK (status IN ('pending', 'running', 'completed', 'failed', 'skipped')) DEFAULT 'pending',
    started_at timestamptz DEFAULT now(),
    completed_at timestamptz,
    duration_ms integer, -- Execution duration in milliseconds

    -- Results storage
    -- Example result_data:
    -- {
    --   "action": "send_connection_request",
    --   "unipile_response": {...},
    --   "rate_limit_remaining": 45,
    --   "rendered_message": "Hi John, I noticed we both work in Software..."
    -- }
    result_data jsonb DEFAULT '{}'::jsonb,

    -- For message/connection steps (link to Unipile resources)
    unipile_message_id text,
    unipile_chat_id text,

    -- Error handling
    error_message text,
    error_type text, -- transient, permanent, conditional, rate_limit
    retry_count integer DEFAULT 0 CHECK (retry_count >= 0),

    created_at timestamptz DEFAULT now() NOT NULL,

    CONSTRAINT sequence_step_executions_pkey PRIMARY KEY (id)
);

-- Performance indexes
CREATE INDEX IF NOT EXISTS idx_step_executions_enrollment ON public.sequence_step_executions(enrollment_id);
CREATE INDEX IF NOT EXISTS idx_step_executions_status ON public.sequence_step_executions(status);
CREATE INDEX IF NOT EXISTS idx_step_executions_step_type ON public.sequence_step_executions(step_type);
CREATE INDEX IF NOT EXISTS idx_step_executions_created_at ON public.sequence_step_executions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_step_executions_unipile_message ON public.sequence_step_executions(unipile_message_id) WHERE unipile_message_id IS NOT NULL;

-- Composite indexes for common queries
CREATE INDEX IF NOT EXISTS idx_step_executions_enrollment_step ON public.sequence_step_executions(enrollment_id, step_number);
CREATE INDEX IF NOT EXISTS idx_step_executions_enrollment_created ON public.sequence_step_executions(enrollment_id, created_at DESC);

-- Comments for documentation
COMMENT ON TABLE public.sequence_step_executions IS 'Complete audit trail of every step execution in sequences. Enables debugging, analytics, and replay';
COMMENT ON COLUMN public.sequence_step_executions.step_type IS 'Type of step executed: send_connection_request, wait, check_connection_status, send_message, view_profile';
COMMENT ON COLUMN public.sequence_step_executions.status IS 'pending=queued, running=in progress, completed=success, failed=error, skipped=conditional skip';
COMMENT ON COLUMN public.sequence_step_executions.result_data IS 'JSONB storage for execution results, Unipile API responses, rendered templates, etc.';
COMMENT ON COLUMN public.sequence_step_executions.error_type IS 'Categorization: transient (retry), permanent (fail fast), conditional (branch), rate_limit (pause)';
COMMENT ON COLUMN public.sequence_step_executions.duration_ms IS 'Step execution duration in milliseconds for performance monitoring';
