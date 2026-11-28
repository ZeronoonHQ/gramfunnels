-- Migration: Add Bull queue job tracking to scraping_campaigns
-- Created: 2025-01-09
-- Purpose: Add columns to track Bull queue jobs for pause/stop functionality

-- Add columns to track Bull job information
ALTER TABLE public.scraping_campaigns
ADD COLUMN IF NOT EXISTS bull_job_id text,
ADD COLUMN IF NOT EXISTS bull_queue_name text;

-- Add index for faster job lookups
CREATE INDEX IF NOT EXISTS idx_scraping_campaigns_bull_job
ON public.scraping_campaigns(bull_job_id)
WHERE bull_job_id IS NOT NULL;

-- Add comment for documentation
COMMENT ON COLUMN public.scraping_campaigns.bull_job_id IS 'Bull queue job ID for tracking and controlling the scraping job';
COMMENT ON COLUMN public.scraping_campaigns.bull_queue_name IS 'Name of the Bull queue where the job is running (e.g., twitterScraping)';
