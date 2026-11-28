-- Add progress tracking column to scraping_campaigns table
-- This enables real-time progress updates for lead scraping campaigns

ALTER TABLE scraping_campaigns
ADD COLUMN IF NOT EXISTS progress_data JSONB DEFAULT NULL;

-- Add comment to document the structure
COMMENT ON COLUMN scraping_campaigns.progress_data IS
'JSON structure: { phase: string, current: number, total: number, message: string }.
Used for real-time progress tracking during lead collection.
Example: {"phase": "collecting_leads", "current": 100, "total": 500, "message": "Collecting leads from followers..."}';

-- Create index for better query performance when filtering by campaigns with progress
CREATE INDEX IF NOT EXISTS idx_scraping_campaigns_progress
ON scraping_campaigns USING GIN (progress_data)
WHERE progress_data IS NOT NULL;
