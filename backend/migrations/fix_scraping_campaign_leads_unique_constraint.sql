-- Migration: Add unique constraint for scraping_campaign_leads
-- Purpose: Fix ON CONFLICT error (42P10) by adding the necessary unique constraint
-- Date: 2025-12-04

-- Step 1: Remove duplicate records, keeping only the most recent one for each (scraping_campaign_id, username) pair
WITH duplicates AS (
    SELECT id,
           scraping_campaign_id,
           username,
           ROW_NUMBER() OVER (
               PARTITION BY scraping_campaign_id, username
               ORDER BY created_at DESC, id DESC
           ) as rn
    FROM public.scraping_campaign_leads
)
DELETE FROM public.scraping_campaign_leads
WHERE id IN (
    SELECT id
    FROM duplicates
    WHERE rn > 1
);

-- Step 2: Add unique constraint on scraping_campaign_id and username combination
-- This allows the upsert operation in scraper.js to work correctly
ALTER TABLE public.scraping_campaign_leads
ADD CONSTRAINT scraping_campaign_leads_campaign_username_unique
UNIQUE (scraping_campaign_id, username);

-- Step 3: Create index for better query performance on this combination
CREATE INDEX IF NOT EXISTS idx_scraping_campaign_leads_campaign_username
ON public.scraping_campaign_leads (scraping_campaign_id, username);
