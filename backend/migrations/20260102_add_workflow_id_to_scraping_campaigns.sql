-- Migration: Add workflow_id to scraping_campaigns
-- Created: 2026-01-02
-- Purpose: Link scraping campaigns to workflows so AI qualification can find leads

-- Add workflow_id column to scraping_campaigns
ALTER TABLE scraping_campaigns
ADD COLUMN IF NOT EXISTS workflow_id UUID REFERENCES workflows(id) ON DELETE CASCADE;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_scraping_campaigns_workflow_id
ON scraping_campaigns(workflow_id);

-- Add comment for documentation
COMMENT ON COLUMN scraping_campaigns.workflow_id IS
'Links scraping campaign to a workflow. Required for infinite outreach to find leads for AI qualification.';

-- Backfill existing scraping campaigns by finding their workflow_id
-- This matches scraping campaigns to infinite outreach campaigns via user_id and account_id
UPDATE scraping_campaigns sc
SET workflow_id = ioc.workflow_id
FROM infinite_outreach_campaigns ioc
WHERE sc.workflow_id IS NULL
  AND sc.user_id = ioc.user_id
  AND sc.account_id = ioc.account_id
  AND sc.created_at >= ioc.created_at - INTERVAL '1 day'
  AND sc.created_at <= ioc.created_at + INTERVAL '7 days';

-- Log how many were updated
DO $$
DECLARE
    updated_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO updated_count
    FROM scraping_campaigns
    WHERE workflow_id IS NOT NULL;

    RAISE NOTICE 'Backfilled workflow_id for % scraping campaigns', updated_count;
END $$;