-- Migration: Add Contact List Sources Support to Infinite Outreach
-- Created: 2025-12-28
-- Purpose: Enable contact lists as audience sources for infinite outreach campaigns

-- =========================================
-- 1. ADD contact_list TO source_type ENUM
-- =========================================

-- Drop existing constraint
ALTER TABLE workflow_audience_sources
DROP CONSTRAINT IF EXISTS workflow_audience_sources_source_type_check;

-- Add new constraint with contact_list included
ALTER TABLE workflow_audience_sources
ADD CONSTRAINT workflow_audience_sources_source_type_check
CHECK (source_type IN ('hashtag', 'followers', 'following', 'contact_list'));

-- =========================================
-- 2. ADD contact_list_id COLUMN
-- =========================================

ALTER TABLE workflow_audience_sources
ADD COLUMN IF NOT EXISTS contact_list_id uuid REFERENCES contact_lists(id) ON DELETE SET NULL;

-- Create index for contact list lookups
CREATE INDEX IF NOT EXISTS idx_workflow_audience_sources_contact_list
ON workflow_audience_sources(contact_list_id)
WHERE contact_list_id IS NOT NULL;

-- =========================================
-- 3. UPDATE CHECK CONSTRAINTS
-- =========================================

-- Drop existing target_account constraint
ALTER TABLE workflow_audience_sources
DROP CONSTRAINT IF EXISTS target_account_required_for_followers;

-- Add updated constraint that includes contact_list
ALTER TABLE workflow_audience_sources
ADD CONSTRAINT target_account_required_for_followers CHECK (
(source_type = 'hashtag' AND target_account_username IS NULL) OR
(source_type IN ('followers', 'following') AND target_account_username IS NOT NULL) OR
(source_type = 'contact_list' AND target_account_username IS NULL)
);

-- Add constraint to ensure contact_list sources have a contact_list_id
ALTER TABLE workflow_audience_sources
ADD CONSTRAINT contact_list_id_required CHECK (
(source_type = 'contact_list' AND contact_list_id IS NOT NULL) OR
(source_type != 'contact_list')
);

-- =========================================
-- 4. UPDATE COMMENTS & DOCUMENTATION
-- =========================================

COMMENT ON COLUMN workflow_audience_sources.source_type IS
'Type of audience source: hashtag (Apify), followers (Unipile), following (Unipile), or contact_list (Database).';

COMMENT ON COLUMN workflow_audience_sources.contact_list_id IS
'For contact_list sources: The contact list to pull contacts from. NULL for other source types.';

COMMENT ON COLUMN workflow_audience_sources.source_value IS
'Hashtag keyword, @username for followers/following, or contact list name for contact_list sources.';
