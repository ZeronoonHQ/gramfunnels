-- Migration: Create sequence_templates table
-- Description: Stores reusable sequence definitions with JSONB step arrays
-- Part of: The Sequence Engine (Multi-Step Workflow Automation System)

CREATE TABLE IF NOT EXISTS public.sequence_templates (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    name text NOT NULL,
    description text,
    platform text NOT NULL CHECK (platform IN ('linkedin', 'instagram')),
    category text NOT NULL CHECK (category IN ('connection_request', 'warm_outreach', 'content_engagement')),

    -- JSONB array of step definitions
    -- Example structure:
    -- [
    --   {
    --     "step_number": 1,
    --     "type": "send_connection_request",
    --     "config": {
    --       "message_template": "Hi {{first_name}}, I noticed we both work in {{industry}}..."
    --     }
    --   },
    --   {
    --     "step_number": 2,
    --     "type": "wait",
    --     "config": {
    --       "duration_hours": 48
    --     }
    --   },
    --   {
    --     "step_number": 3,
    --     "type": "check_connection_status",
    --     "config": {
    --       "on_accepted": 4,
    --       "on_pending": 5,
    --       "on_rejected": "END"
    --     }
    --   },
    --   {
    --     "step_number": 4,
    --     "type": "send_message",
    --     "config": {
    --       "message_template": "Thanks for connecting! I wanted to share..."
    --     }
    --   }
    -- ]
    steps jsonb NOT NULL,

    -- Metadata
    is_active boolean DEFAULT true,
    estimated_duration_days integer,
    created_by uuid REFERENCES auth.users(id),
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),

    -- Stats (updated periodically by analytics jobs)
    total_enrollments integer DEFAULT 0,
    completion_rate numeric(5,2) DEFAULT 0.00 CHECK (completion_rate >= 0 AND completion_rate <= 100),
    reply_rate numeric(5,2) DEFAULT 0.00 CHECK (reply_rate >= 0 AND reply_rate <= 100),

    CONSTRAINT sequence_templates_pkey PRIMARY KEY (id)
);

-- Indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_sequence_templates_platform ON public.sequence_templates(platform);
CREATE INDEX IF NOT EXISTS idx_sequence_templates_category ON public.sequence_templates(category);
CREATE INDEX IF NOT EXISTS idx_sequence_templates_is_active ON public.sequence_templates(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_sequence_templates_created_by ON public.sequence_templates(created_by);

-- Comments for documentation
COMMENT ON TABLE public.sequence_templates IS 'Stores reusable multi-step outreach sequence definitions for LinkedIn and Instagram automation';
COMMENT ON COLUMN public.sequence_templates.steps IS 'JSONB array of step definitions with type and config. Supports: send_connection_request, wait, check_connection_status, send_message, view_profile';
COMMENT ON COLUMN public.sequence_templates.platform IS 'Platform this sequence is designed for: linkedin or instagram';
COMMENT ON COLUMN public.sequence_templates.category IS 'Categorization for template selection UI: connection_request, warm_outreach, content_engagement';
COMMENT ON COLUMN public.sequence_templates.completion_rate IS 'Percentage of enrollments that complete all steps (updated by analytics job)';
COMMENT ON COLUMN public.sequence_templates.reply_rate IS 'Percentage of enrollments that receive a reply (updated by analytics job)';
