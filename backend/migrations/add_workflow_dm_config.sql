-- Migration: Add DM configuration to workflows and link campaigns to workflows
-- Date: 2025-01-XX
-- Description: Enable workflows to auto-create DM campaigns with stored configuration

-- Add DM configuration to workflows table
ALTER TABLE workflows ADD COLUMN IF NOT EXISTS dm_config JSONB DEFAULT '{
  "enabled": true,
  "start_after_leads": 50,
  "message_templates": [],
  "schedule": {
    "timezone": "UTC",
    "timeFrom": "09:00",
    "timeTo": "17:00",
    "activeDays": ["monday", "tuesday", "wednesday", "thursday", "friday"]
  },
  "daily_limit": 50,
  "exclude_previously_messaged": true,
  "exclude_scope": "account"
}'::jsonb;

-- Add workflow reference to campaigns table (allows tracking which workflow created a campaign)
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS workflow_id UUID REFERENCES workflows(id);

-- Add index for better query performance
CREATE INDEX IF NOT EXISTS idx_campaigns_workflow_id ON campaigns(workflow_id);

-- Add index on workflow status for scheduler queries
CREATE INDEX IF NOT EXISTS idx_workflows_status ON workflows(status) WHERE status = 'running';

-- Add comment for documentation
COMMENT ON COLUMN workflows.dm_config IS 'Configuration for automatic DM campaign creation including message templates, scheduling, and deduplication settings';
COMMENT ON COLUMN campaigns.workflow_id IS 'Reference to the workflow that created this campaign (null for manually created campaigns)';
