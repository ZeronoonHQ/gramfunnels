-- Add Personalization Fields to LinkedIn Intent Leads
-- Adds company, title, and context columns to support message template variables
-- Author: Claude Code
-- Date: 2026-01-28

-- =============================================================================
-- ADD PERSONALIZATION FIELDS TO LEADS TABLE
-- =============================================================================

-- Add company, title, and context for message personalization
ALTER TABLE linkedin_intent_leads
ADD COLUMN IF NOT EXISTS company VARCHAR(255),
ADD COLUMN IF NOT EXISTS title VARCHAR(255),
ADD COLUMN IF NOT EXISTS context TEXT;

-- Add index for company lookups (useful for filtering/segmentation)
CREATE INDEX IF NOT EXISTS idx_leads_company ON linkedin_intent_leads(company);

-- Add comment to document purpose
COMMENT ON COLUMN linkedin_intent_leads.company IS 'Company name extracted from LinkedIn profile - used for {{company}} template variable';
COMMENT ON COLUMN linkedin_intent_leads.title IS 'Job title extracted from LinkedIn profile - used for {{title}} template variable';
COMMENT ON COLUMN linkedin_intent_leads.context IS 'Engagement context (e.g., post topic, comment content) - used for {{topic}} template variable';

-- =============================================================================
-- MIGRATION COMPLETE
-- =============================================================================

DO $$
BEGIN
    -- Verify columns exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'linkedin_intent_leads' AND column_name = 'company'
    ) THEN
        RAISE EXCEPTION 'Migration failed: linkedin_intent_leads.company column not created';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'linkedin_intent_leads' AND column_name = 'title'
    ) THEN
        RAISE EXCEPTION 'Migration failed: linkedin_intent_leads.title column not created';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'linkedin_intent_leads' AND column_name = 'context'
    ) THEN
        RAISE EXCEPTION 'Migration failed: linkedin_intent_leads.context column not created';
    END IF;

    RAISE NOTICE 'Lead personalization fields migration completed successfully';
    RAISE NOTICE 'Added columns: company, title, context to linkedin_intent_leads';
END $$;
