-- Migration: Add DM Scheduler Fields to campaign_schedule
-- Description: Add routing metadata and index to support DM Scheduler Service routing to Fargate
-- Date: 2025-12-06

-- Add routing metadata to track Fargate task routing information
ALTER TABLE campaign_schedule
ADD COLUMN IF NOT EXISTS routing_metadata JSONB;

-- Add index for efficient polling of pending schedules
-- This partial index only includes pending records, making queries faster
CREATE INDEX IF NOT EXISTS idx_campaign_schedule_pending
ON campaign_schedule(status, scheduled_for)
WHERE status = 'pending';

-- Add skip_reason column for detailed error tracking
ALTER TABLE campaign_schedule
ADD COLUMN IF NOT EXISTS skip_reason TEXT;

-- Status lifecycle: pending → queued → sent/failed/skipped/cancelled
-- - pending: Created, waiting to be picked up by DM Scheduler
-- - queued: Routed through JobRouter to Fargate, waiting to be sent
-- - sent: Successfully sent via Fargate
-- - failed: Failed to send after routing
-- - skipped: Skipped (e.g., user cannot receive DMs)
-- - cancelled: Campaign stopped before sending
