-- Migration: Extend workflows table for sequence support
-- Description: Add sequence-related columns to existing workflows table
-- Part of: The Sequence Engine (Multi-Step Workflow Automation System)

-- Add sequence template reference
ALTER TABLE public.workflows
ADD COLUMN IF NOT EXISTS sequence_template_id uuid REFERENCES public.sequence_templates(id) ON DELETE SET NULL;

-- Add sequence enabled flag (controls whether workflow uses sequences or traditional DM engine)
ALTER TABLE public.workflows
ADD COLUMN IF NOT EXISTS sequence_enabled boolean DEFAULT false NOT NULL;

-- Add auto-enrollment flag (controls whether leads from pool are automatically enrolled in sequences)
ALTER TABLE public.workflows
ADD COLUMN IF NOT EXISTS auto_enroll_enabled boolean DEFAULT true NOT NULL;

-- Add index for efficient querying
CREATE INDEX IF NOT EXISTS idx_workflows_sequence_template ON public.workflows(sequence_template_id) WHERE sequence_template_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_workflows_sequence_enabled ON public.workflows(sequence_enabled) WHERE sequence_enabled = true;

-- Comments for documentation
COMMENT ON COLUMN public.workflows.sequence_template_id IS 'Reference to sequence template used by this workflow (NULL = traditional DM campaign)';
COMMENT ON COLUMN public.workflows.sequence_enabled IS 'If true, workflow uses Sequence Engine instead of traditional DM engine';
COMMENT ON COLUMN public.workflows.auto_enroll_enabled IS 'If true, leads from workflow_lead_pool are automatically enrolled in sequence';

-- Note: This migration is backward compatible
-- Existing workflows without sequence_template_id will continue using the traditional DM engine
-- The orchestrator checks sequence_enabled flag to determine execution mode
