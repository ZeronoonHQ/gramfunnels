-- Migration: Create Workflows System
-- Description: AI-powered evergreen campaign workflows with keyword generation
-- Date: 2025-01-02

-- Main workflows table
CREATE TABLE IF NOT EXISTS workflows (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name text NOT NULL,
    type text NOT NULL DEFAULT 'scraping', -- 'scraping' | 'dm' (future)
    status text NOT NULL DEFAULT 'draft', -- 'draft' | 'running' | 'paused' | 'completed' | 'stopped'

    -- Core Configuration
    initial_keywords text[] NOT NULL,
    target_leads_min integer NOT NULL,
    target_leads_max integer NOT NULL,
    target_period text NOT NULL, -- 'daily' | 'weekly'

    -- Date Configuration
    start_date timestamp with time zone,
    end_date timestamp with time zone, -- NULL = runs forever

    -- AI Configuration
    ai_enabled boolean DEFAULT true,
    max_keywords integer DEFAULT 20,
    keyword_rotation_strategy text DEFAULT 'performance', -- 'performance' | 'round_robin'

    -- Account & Platform
    account_id uuid REFERENCES social_accounts(id) ON DELETE SET NULL,
    platform_id uuid REFERENCES platforms(id) ON DELETE SET NULL,
    filters jsonb DEFAULT '{}',

    -- Performance Tracking
    total_leads_collected integer DEFAULT 0,
    total_keywords_generated integer DEFAULT 0,
    total_campaigns_created integer DEFAULT 0,
    current_active_keywords text[],

    -- Metadata
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    last_executed_at timestamp with time zone,
    next_execution_at timestamp with time zone
);

-- Keyword performance tracking
CREATE TABLE IF NOT EXISTS workflow_keywords (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workflow_id uuid NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
    keyword text NOT NULL,
    generated_by_ai boolean DEFAULT false,
    parent_keyword text,

    -- Performance Metrics
    leads_collected integer DEFAULT 0,
    campaigns_created integer DEFAULT 0,
    avg_leads_per_campaign numeric DEFAULT 0,
    success_rate numeric DEFAULT 0,

    -- Status
    status text DEFAULT 'active', -- 'active' | 'exhausted' | 'paused'
    exhausted_at timestamp with time zone,
    last_used_at timestamp with time zone,

    created_at timestamp with time zone DEFAULT now(),

    CONSTRAINT unique_workflow_keyword UNIQUE (workflow_id, keyword)
);

-- Execution history
CREATE TABLE IF NOT EXISTS workflow_executions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workflow_id uuid NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
    scraping_campaign_id uuid REFERENCES scraping_campaigns(id) ON DELETE SET NULL,
    keyword_id uuid REFERENCES workflow_keywords(id) ON DELETE SET NULL,

    keyword_used text NOT NULL,
    target_count integer,
    leads_collected integer DEFAULT 0,
    execution_type text DEFAULT 'scheduled', -- 'initial' | 'scheduled' | 'ai_triggered'

    started_at timestamp with time zone DEFAULT now(),
    completed_at timestamp with time zone,
    status text DEFAULT 'running', -- 'running' | 'completed' | 'failed'
    error_message text
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_workflows_user_id ON workflows(user_id);
CREATE INDEX IF NOT EXISTS idx_workflows_status ON workflows(status);
CREATE INDEX IF NOT EXISTS idx_workflows_next_execution ON workflows(next_execution_at) WHERE status = 'running';
CREATE INDEX IF NOT EXISTS idx_workflow_keywords_workflow_id ON workflow_keywords(workflow_id);
CREATE INDEX IF NOT EXISTS idx_workflow_keywords_status ON workflow_keywords(status);
CREATE INDEX IF NOT EXISTS idx_workflow_executions_workflow_id ON workflow_executions(workflow_id);
CREATE INDEX IF NOT EXISTS idx_workflow_executions_scraping_campaign_id ON workflow_executions(scraping_campaign_id);

-- Add RLS policies
ALTER TABLE workflows ENABLE ROW LEVEL SECURITY;
ALTER TABLE workflow_keywords ENABLE ROW LEVEL SECURITY;
ALTER TABLE workflow_executions ENABLE ROW LEVEL SECURITY;

-- Workflows policies
CREATE POLICY "Users can view their own workflows"
    ON workflows FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own workflows"
    ON workflows FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own workflows"
    ON workflows FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own workflows"
    ON workflows FOR DELETE
    USING (auth.uid() = user_id);

-- Workflow keywords policies
CREATE POLICY "Users can view keywords for their workflows"
    ON workflow_keywords FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM workflows
            WHERE workflows.id = workflow_keywords.workflow_id
            AND workflows.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can insert keywords for their workflows"
    ON workflow_keywords FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM workflows
            WHERE workflows.id = workflow_keywords.workflow_id
            AND workflows.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can update keywords for their workflows"
    ON workflow_keywords FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM workflows
            WHERE workflows.id = workflow_keywords.workflow_id
            AND workflows.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can delete keywords for their workflows"
    ON workflow_keywords FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM workflows
            WHERE workflows.id = workflow_keywords.workflow_id
            AND workflows.user_id = auth.uid()
        )
    );

-- Workflow executions policies
CREATE POLICY "Users can view executions for their workflows"
    ON workflow_executions FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM workflows
            WHERE workflows.id = workflow_executions.workflow_id
            AND workflows.user_id = auth.uid()
        )
    );

CREATE POLICY "System can insert workflow executions"
    ON workflow_executions FOR INSERT
    WITH CHECK (true); -- System/backend can insert

CREATE POLICY "System can update workflow executions"
    ON workflow_executions FOR UPDATE
    USING (true); -- System/backend can update

-- Add trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_workflows_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_workflows_updated_at
    BEFORE UPDATE ON workflows
    FOR EACH ROW
    EXECUTE FUNCTION update_workflows_updated_at();

-- Comments for documentation
COMMENT ON TABLE workflows IS 'Stores AI-powered evergreen campaign workflows';
COMMENT ON TABLE workflow_keywords IS 'Tracks performance of keywords used in workflows';
COMMENT ON TABLE workflow_executions IS 'History of workflow executions and scraping campaigns created';

COMMENT ON COLUMN workflows.type IS 'Type of workflow: scraping (lead collection) or dm (messaging)';
COMMENT ON COLUMN workflows.status IS 'Current workflow status: draft, running, paused, completed, stopped';
COMMENT ON COLUMN workflows.target_period IS 'Target collection period: daily or weekly';
COMMENT ON COLUMN workflows.ai_enabled IS 'Whether to use AI for keyword generation';
COMMENT ON COLUMN workflows.keyword_rotation_strategy IS 'How to rotate keywords: performance-based or round-robin';
COMMENT ON COLUMN workflow_keywords.generated_by_ai IS 'Whether this keyword was AI-generated or user-provided';
COMMENT ON COLUMN workflow_keywords.parent_keyword IS 'Original keyword that spawned this AI-generated keyword';
COMMENT ON COLUMN workflow_executions.execution_type IS 'How this execution was triggered: initial, scheduled, or ai_triggered';
