-- Migration: Enhanced Workflow Keyword Generation Features
-- Adds support for:
-- 1. Zero-results tracking for fast-fail detection
-- 2. Monitoring interval configuration
-- 3. Parallel testing configuration
-- 4. Fast-fail threshold configuration

-- Add zero_result_campaigns column to workflow_keywords table
ALTER TABLE workflow_keywords
ADD COLUMN IF NOT EXISTS zero_result_campaigns INTEGER DEFAULT 0;

-- Add monitoring and testing configuration columns to workflows table
ALTER TABLE workflows
ADD COLUMN IF NOT EXISTS monitoring_interval_minutes INTEGER DEFAULT 5,
ADD COLUMN IF NOT EXISTS parallel_test_size INTEGER DEFAULT 15,
ADD COLUMN IF NOT EXISTS fast_fail_min_campaigns INTEGER DEFAULT 2,
ADD COLUMN IF NOT EXISTS fast_fail_min_avg_leads INTEGER DEFAULT 10;

-- Create or replace RPC function to increment zero_result_campaigns
CREATE OR REPLACE FUNCTION increment_keyword_zero_results(keyword_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    UPDATE workflow_keywords
    SET zero_result_campaigns = COALESCE(zero_result_campaigns, 0) + 1,
        updated_at = NOW()
    WHERE id = keyword_id;
END;
$$;

-- Add comments for documentation
COMMENT ON COLUMN workflow_keywords.zero_result_campaigns IS
'Tracks how many campaigns returned 0 leads for fast-fail detection';

COMMENT ON COLUMN workflows.monitoring_interval_minutes IS
'Interval in minutes for continuous pool monitoring (default: 5 minutes)';

COMMENT ON COLUMN workflows.parallel_test_size IS
'Number of leads to collect per keyword during parallel testing phase (default: 15)';

COMMENT ON COLUMN workflows.fast_fail_min_campaigns IS
'Minimum campaigns before marking keyword as exhausted (default: 2)';

COMMENT ON COLUMN workflows.fast_fail_min_avg_leads IS
'Minimum average leads per campaign threshold (default: 10)';

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_workflow_keywords_zero_results
ON workflow_keywords(zero_result_campaigns)
WHERE status = 'active';
