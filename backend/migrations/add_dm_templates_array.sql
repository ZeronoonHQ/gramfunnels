-- Migration: Add dm_templates array support for multiple DM templates with random selection
-- Features:
--   1. Multiple templates (1-5 per campaign) stored in JSONB array
--   2. Backward compatible - keeps dm_template field
--   3. Validation: 1-5 templates, each min 10 characters

-- Step 1: Add new dm_templates JSONB column
ALTER TABLE infinite_outreach_campaigns
ADD COLUMN dm_templates JSONB DEFAULT '[]'::jsonb;

-- Step 2: Migrate existing dm_template data to dm_templates array
-- Only migrate non-null, non-empty templates
UPDATE infinite_outreach_campaigns
SET dm_templates = jsonb_build_array(dm_template)
WHERE dm_template IS NOT NULL AND dm_template != '';

-- Step 3: Add check constraint to ensure 1-5 templates
ALTER TABLE infinite_outreach_campaigns
ADD CONSTRAINT dm_templates_count CHECK (
    jsonb_array_length(dm_templates) >= 1
    AND jsonb_array_length(dm_templates) <= 5
);

-- Step 4: Create validation function for minimum template length
CREATE OR REPLACE FUNCTION validate_dm_templates()
RETURNS TRIGGER AS $$
DECLARE
    template TEXT;
BEGIN
    -- Check each template in the array
    FOR template IN SELECT jsonb_array_elements_text(NEW.dm_templates)
    LOOP
        IF length(trim(template)) < 10 THEN
            RAISE EXCEPTION 'Each DM template must be at least 10 characters (excluding whitespace)';
        END IF;
    END LOOP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Step 5: Create trigger to validate templates on insert/update
DROP TRIGGER IF EXISTS validate_dm_templates_trigger ON infinite_outreach_campaigns;
CREATE TRIGGER validate_dm_templates_trigger
    BEFORE INSERT OR UPDATE ON infinite_outreach_campaigns
    FOR EACH ROW
    EXECUTE FUNCTION validate_dm_templates();

-- Step 6: Mark dm_template column as deprecated (keep for backward compatibility)
COMMENT ON COLUMN infinite_outreach_campaigns.dm_template IS
    'DEPRECATED: Use dm_templates array instead. Kept for backward compatibility with older clients.';

COMMENT ON COLUMN infinite_outreach_campaigns.dm_templates IS
    'Array of 1-5 DM message templates. One template is randomly selected for each DM sent. Supports variable fallbacks: {firstname:fallback}, {displayname:fallback}, {username:fallback}';
