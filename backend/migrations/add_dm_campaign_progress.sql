-- Add progress tracking columns to campaigns table
-- This enables real-time progress updates for DM campaigns

ALTER TABLE campaigns
ADD COLUMN IF NOT EXISTS progress_data JSONB DEFAULT NULL,
ADD COLUMN IF NOT EXISTS total_leads INTEGER DEFAULT 0;

-- Add comment to document the structure
COMMENT ON COLUMN campaigns.progress_data IS
'JSON structure: { phase: string, sent: number, failed: number, skipped: number, total: number, message: string }.
Used for real-time progress tracking during DM campaign execution.
Example: {"phase": "sending_messages", "sent": 45, "failed": 2, "skipped": 3, "total": 100, "message": "Sending DMs... 45/100 sent"}';

COMMENT ON COLUMN campaigns.total_leads IS
'Total number of leads copied to this campaign. Used for progress calculation.
Updated after copyLeadsFromScrapingCampaign() completes.';

-- Create index for better query performance when filtering by campaigns with progress
CREATE INDEX IF NOT EXISTS idx_campaigns_progress
ON campaigns USING GIN (progress_data)
WHERE progress_data IS NOT NULL;

-- Create index for status queries (used in polling)
CREATE INDEX IF NOT EXISTS idx_campaigns_status
ON campaigns (status)
WHERE status IN ('running', 'queued');
