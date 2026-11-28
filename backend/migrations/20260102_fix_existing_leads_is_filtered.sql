-- Migration: Fix existing leads with is_filtered=false but never qualified
-- Created: 2026-01-02
-- Purpose: Reset leads that were saved with wrong is_filtered value so AI can qualify them

-- Update leads that have is_filtered=false but were never actually qualified
-- (they have no score, meaning they never went through AI qualification)
UPDATE scraping_campaign_leads
SET
    is_filtered = NULL,
    ai_qualification_score = NULL,
    priority = NULL
WHERE is_filtered = false
  AND ai_qualification_score IS NULL
  AND status = 'new';

-- Log how many were fixed
DO $$
DECLARE
    updated_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO updated_count
    FROM scraping_campaign_leads
    WHERE is_filtered IS NULL
      AND ai_qualification_score IS NULL
      AND status = 'new';

    RAISE NOTICE 'Fixed % leads that can now be qualified by AI', updated_count;
END $$;
