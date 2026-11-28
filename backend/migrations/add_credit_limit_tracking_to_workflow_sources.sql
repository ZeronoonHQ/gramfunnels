-- Add credit limit tracking to workflow_audience_sources table
-- This allows infinite outreach campaigns to track when hashtag sources are temporarily disabled due to insufficient credits

-- Add column for tracking when credit check last failed
ALTER TABLE workflow_audience_sources
ADD COLUMN IF NOT EXISTS last_credit_check_failed_at TIMESTAMPTZ;

-- Add comment explaining the column
COMMENT ON COLUMN workflow_audience_sources.last_credit_check_failed_at IS
'Timestamp when source was last skipped due to insufficient credits. Used to track credit-limited sources.';

-- Note: The status column already supports 'credit_limited' status value
-- No schema change needed for status column
