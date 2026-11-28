-- Migration: Extend dm_logs table for sequence reply tracking
-- Description: Add columns to track replies and link messages to sequence enrollments
-- Part of: The Sequence Engine (Multi-Step Workflow Automation System)

-- Link DM logs to sequence enrollments
ALTER TABLE public.dm_logs
ADD COLUMN IF NOT EXISTS enrollment_id uuid REFERENCES public.sequence_enrollments(id) ON DELETE SET NULL;

-- Track whether this message is a reply from a lead
ALTER TABLE public.dm_logs
ADD COLUMN IF NOT EXISTS is_reply boolean DEFAULT false NOT NULL;

-- Track when reply was detected by ReplyDetector service
ALTER TABLE public.dm_logs
ADD COLUMN IF NOT EXISTS reply_detected_at timestamptz;

-- Indexes for efficient reply detection queries
CREATE INDEX IF NOT EXISTS idx_dm_logs_enrollment ON public.dm_logs(enrollment_id) WHERE enrollment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_dm_logs_is_reply ON public.dm_logs(is_reply) WHERE is_reply = true;
CREATE INDEX IF NOT EXISTS idx_dm_logs_reply_detected ON public.dm_logs(reply_detected_at DESC) WHERE reply_detected_at IS NOT NULL;

-- Composite index for ReplyDetector queries
CREATE INDEX IF NOT EXISTS idx_dm_logs_enrollment_reply ON public.dm_logs(enrollment_id, is_reply, reply_detected_at);

-- Comments for documentation
COMMENT ON COLUMN public.dm_logs.enrollment_id IS 'Links message to sequence enrollment (NULL for non-sequence messages)';
COMMENT ON COLUMN public.dm_logs.is_reply IS 'True if this is a reply from the lead (not sent by our account)';
COMMENT ON COLUMN public.dm_logs.reply_detected_at IS 'Timestamp when ReplyDetector service detected this reply';

-- Note: This migration enhances dm_logs for sequence support while remaining backward compatible
-- Existing DM logs without enrollment_id will continue to work for traditional campaigns
-- ReplyDetector service polls for new messages and flags replies with is_reply = true
