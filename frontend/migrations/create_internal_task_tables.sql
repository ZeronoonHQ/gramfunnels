-- ============================================================================
-- Internal Daily Task Management System - Database Schema
-- ============================================================================
-- Version: 1.0
-- Created: 2026-02-22
-- Purpose: Internal tool for team daily task tracking with AI parsing and recurrence
-- ============================================================================

-- ============================================================================
-- Table 1: internal_tasks
-- Main tasks table supporting both one-time and recurring task templates
-- ============================================================================

CREATE TABLE IF NOT EXISTS internal_tasks (
    -- Primary Key
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- User Reference
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

    -- Core Fields
    title TEXT NOT NULL,
    notes TEXT,

    -- Status & Priority
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
    priority INTEGER NOT NULL DEFAULT 0 CHECK (priority >= 0 AND priority <= 5),

    -- Recurrence Configuration
    is_recurring BOOLEAN NOT NULL DEFAULT false,
    recurrence_type TEXT CHECK (recurrence_type IN ('daily', 'every_x_days', 'weekdays') OR recurrence_type IS NULL),
    recurrence_interval INTEGER CHECK (recurrence_interval > 0 OR recurrence_interval IS NULL), -- For every_x_days
    recurrence_weekdays INTEGER[] CHECK (
        recurrence_weekdays IS NULL OR
        (array_length(recurrence_weekdays, 1) > 0 AND
         recurrence_weekdays <@ ARRAY[0,1,2,3,4,5,6])
    ), -- For weekdays: 0=Sunday, 6=Saturday
    recurrence_end_date DATE,

    -- Recurring Task Tracking
    last_instance_date DATE, -- Last date an instance was generated
    next_instance_date DATE, -- Next date to generate instance

    -- AI Metadata
    ai_parsed BOOLEAN NOT NULL DEFAULT false,
    ai_original_input TEXT,
    ai_confidence_score NUMERIC(3,2) CHECK (ai_confidence_score >= 0 AND ai_confidence_score <= 1),
    ai_parsing_metadata JSONB,

    -- Completion Tracking
    completed_at TIMESTAMPTZ,

    -- Audit Fields
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- Indexes for internal_tasks
CREATE INDEX idx_internal_tasks_user_id ON internal_tasks(user_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_internal_tasks_status ON internal_tasks(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_internal_tasks_is_recurring ON internal_tasks(is_recurring) WHERE deleted_at IS NULL;
CREATE INDEX idx_internal_tasks_next_instance_date ON internal_tasks(next_instance_date) WHERE is_recurring = true AND deleted_at IS NULL;
CREATE INDEX idx_internal_tasks_created_at ON internal_tasks(created_at DESC);

-- ============================================================================
-- Table 2: internal_task_subtasks
-- Subtasks for breaking down main tasks
-- ============================================================================

CREATE TABLE IF NOT EXISTS internal_task_subtasks (
    -- Primary Key
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Parent Task Reference
    task_id UUID NOT NULL REFERENCES internal_tasks(id) ON DELETE CASCADE,

    -- Core Fields
    title TEXT NOT NULL,
    notes TEXT,

    -- Status
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed')),

    -- Display Order (for manual reordering)
    display_order INTEGER NOT NULL DEFAULT 0,

    -- Completion Tracking
    completed_at TIMESTAMPTZ,

    -- Audit Fields
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for internal_task_subtasks
CREATE INDEX idx_internal_task_subtasks_task_id ON internal_task_subtasks(task_id);
CREATE INDEX idx_internal_task_subtasks_status ON internal_task_subtasks(status);
CREATE INDEX idx_internal_task_subtasks_display_order ON internal_task_subtasks(task_id, display_order);

-- ============================================================================
-- Table 3: internal_task_instances
-- Individual occurrences of recurring tasks
-- ============================================================================

CREATE TABLE IF NOT EXISTS internal_task_instances (
    -- Primary Key
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- User Reference
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

    -- Template Task Reference
    template_task_id UUID NOT NULL REFERENCES internal_tasks(id) ON DELETE CASCADE,

    -- Instance Metadata (snapshot from template at creation time)
    title TEXT NOT NULL,
    notes TEXT,

    -- Scheduled Date (KEY FIELD for daily queries)
    scheduled_date DATE NOT NULL,

    -- Status
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'skipped')),

    -- Subtasks Snapshot (JSONB array of subtask objects from template)
    subtasks JSONB NOT NULL DEFAULT '[]'::jsonb,

    -- Completion Tracking
    completed_at TIMESTAMPTZ,

    -- Audit Fields
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for internal_task_instances
CREATE INDEX idx_internal_task_instances_user_id ON internal_task_instances(user_id);
CREATE INDEX idx_internal_task_instances_template_task_id ON internal_task_instances(template_task_id);
CREATE INDEX idx_internal_task_instances_scheduled_date ON internal_task_instances(scheduled_date);
CREATE INDEX idx_internal_task_instances_status ON internal_task_instances(status);
CREATE INDEX idx_internal_task_instances_user_date ON internal_task_instances(user_id, scheduled_date);

-- ============================================================================
-- Table 4: internal_task_completions
-- Historical archive of all completed tasks
-- ============================================================================

CREATE TABLE IF NOT EXISTS internal_task_completions (
    -- Primary Key
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- User Reference
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

    -- Original Task/Instance Reference
    original_task_id UUID NOT NULL, -- ID of the task or instance
    task_type TEXT NOT NULL CHECK (task_type IN ('one_time', 'recurring_instance')),

    -- Snapshot of Task State at Completion Time
    title TEXT NOT NULL,
    notes TEXT,

    -- Subtasks Completion State (JSONB)
    subtasks JSONB NOT NULL DEFAULT '[]'::jsonb,

    -- Completion Metadata
    completed_at TIMESTAMPTZ NOT NULL,
    scheduled_date DATE, -- For recurring instances

    -- Analytics Metadata
    metadata JSONB DEFAULT '{}'::jsonb,

    -- Audit Fields
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for internal_task_completions
CREATE INDEX idx_internal_task_completions_user_id ON internal_task_completions(user_id);
CREATE INDEX idx_internal_task_completions_completed_at ON internal_task_completions(completed_at DESC);
CREATE INDEX idx_internal_task_completions_task_type ON internal_task_completions(task_type);
CREATE INDEX idx_internal_task_completions_original_task_id ON internal_task_completions(original_task_id);
CREATE INDEX idx_internal_task_completions_scheduled_date ON internal_task_completions(scheduled_date);

-- ============================================================================
-- Row Level Security (RLS) Policies
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE internal_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE internal_task_subtasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE internal_task_instances ENABLE ROW LEVEL SECURITY;
ALTER TABLE internal_task_completions ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- RLS Policies for internal_tasks
-- ============================================================================

-- SELECT: Users can view their own tasks
CREATE POLICY "Users can view their own tasks"
ON internal_tasks FOR SELECT
USING (auth.uid() = user_id);

-- INSERT: Users can create their own tasks
CREATE POLICY "Users can create their own tasks"
ON internal_tasks FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- UPDATE: Users can update their own tasks
CREATE POLICY "Users can update their own tasks"
ON internal_tasks FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- DELETE: Users can delete their own tasks
CREATE POLICY "Users can delete their own tasks"
ON internal_tasks FOR DELETE
USING (auth.uid() = user_id);

-- ============================================================================
-- RLS Policies for internal_task_subtasks
-- ============================================================================

-- SELECT: Users can view subtasks of their own tasks
CREATE POLICY "Users can view subtasks of their own tasks"
ON internal_task_subtasks FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM internal_tasks
        WHERE internal_tasks.id = internal_task_subtasks.task_id
        AND internal_tasks.user_id = auth.uid()
    )
);

-- INSERT: Users can create subtasks for their own tasks
CREATE POLICY "Users can create subtasks for their own tasks"
ON internal_task_subtasks FOR INSERT
WITH CHECK (
    EXISTS (
        SELECT 1 FROM internal_tasks
        WHERE internal_tasks.id = internal_task_subtasks.task_id
        AND internal_tasks.user_id = auth.uid()
    )
);

-- UPDATE: Users can update subtasks of their own tasks
CREATE POLICY "Users can update subtasks of their own tasks"
ON internal_task_subtasks FOR UPDATE
USING (
    EXISTS (
        SELECT 1 FROM internal_tasks
        WHERE internal_tasks.id = internal_task_subtasks.task_id
        AND internal_tasks.user_id = auth.uid()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM internal_tasks
        WHERE internal_tasks.id = internal_task_subtasks.task_id
        AND internal_tasks.user_id = auth.uid()
    )
);

-- DELETE: Users can delete subtasks of their own tasks
CREATE POLICY "Users can delete subtasks of their own tasks"
ON internal_task_subtasks FOR DELETE
USING (
    EXISTS (
        SELECT 1 FROM internal_tasks
        WHERE internal_tasks.id = internal_task_subtasks.task_id
        AND internal_tasks.user_id = auth.uid()
    )
);

-- ============================================================================
-- RLS Policies for internal_task_instances
-- ============================================================================

-- SELECT: Users can view their own instances
CREATE POLICY "Users can view their own task instances"
ON internal_task_instances FOR SELECT
USING (auth.uid() = user_id);

-- INSERT: Users can create their own instances (via cron job or manual)
CREATE POLICY "Users can create their own task instances"
ON internal_task_instances FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- UPDATE: Users can update their own instances
CREATE POLICY "Users can update their own task instances"
ON internal_task_instances FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- DELETE: Users can delete their own instances
CREATE POLICY "Users can delete their own task instances"
ON internal_task_instances FOR DELETE
USING (auth.uid() = user_id);

-- ============================================================================
-- RLS Policies for internal_task_completions
-- ============================================================================

-- SELECT: Users can view their own completion history
CREATE POLICY "Users can view their own completion history"
ON internal_task_completions FOR SELECT
USING (auth.uid() = user_id);

-- INSERT: Users can create their own completion records (via trigger)
CREATE POLICY "Users can create their own completion records"
ON internal_task_completions FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- UPDATE: No updates allowed (immutable history)
-- DELETE: No deletes allowed (immutable history)

-- ============================================================================
-- Triggers for Automatic Operations
-- ============================================================================

-- Trigger 1: Auto-update updated_at timestamp on internal_tasks
CREATE OR REPLACE FUNCTION update_internal_tasks_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_internal_tasks_updated_at
BEFORE UPDATE ON internal_tasks
FOR EACH ROW
EXECUTE FUNCTION update_internal_tasks_updated_at();

-- Trigger 2: Auto-update updated_at timestamp on internal_task_subtasks
CREATE OR REPLACE FUNCTION update_internal_task_subtasks_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_internal_task_subtasks_updated_at
BEFORE UPDATE ON internal_task_subtasks
FOR EACH ROW
EXECUTE FUNCTION update_internal_task_subtasks_updated_at();

-- Trigger 3: Auto-update updated_at timestamp on internal_task_instances
CREATE OR REPLACE FUNCTION update_internal_task_instances_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_internal_task_instances_updated_at
BEFORE UPDATE ON internal_task_instances
FOR EACH ROW
EXECUTE FUNCTION update_internal_task_instances_updated_at();

-- Trigger 4: Archive completed one-time tasks to completions table
CREATE OR REPLACE FUNCTION archive_completed_task()
RETURNS TRIGGER AS $$
BEGIN
    -- Only archive if status changed to 'completed' and task is not recurring
    IF NEW.status = 'completed' AND OLD.status != 'completed' AND NEW.is_recurring = false THEN
        INSERT INTO internal_task_completions (
            user_id,
            original_task_id,
            task_type,
            title,
            notes,
            subtasks,
            completed_at,
            scheduled_date,
            metadata
        )
        SELECT
            NEW.user_id,
            NEW.id,
            'one_time',
            NEW.title,
            NEW.notes,
            COALESCE(
                (
                    SELECT jsonb_agg(
                        jsonb_build_object(
                            'id', s.id,
                            'title', s.title,
                            'notes', s.notes,
                            'status', s.status,
                            'completed_at', s.completed_at
                        ) ORDER BY s.display_order
                    )
                    FROM internal_task_subtasks s
                    WHERE s.task_id = NEW.id
                ),
                '[]'::jsonb
            ),
            NOW(),
            NULL, -- No scheduled_date for one-time tasks
            jsonb_build_object(
                'ai_parsed', NEW.ai_parsed,
                'ai_confidence_score', NEW.ai_confidence_score,
                'priority', NEW.priority
            );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_archive_completed_task
AFTER UPDATE ON internal_tasks
FOR EACH ROW
EXECUTE FUNCTION archive_completed_task();

-- Trigger 5: Archive completed recurring instances to completions table
CREATE OR REPLACE FUNCTION archive_completed_instance()
RETURNS TRIGGER AS $$
BEGIN
    -- Only archive if status changed to 'completed'
    IF NEW.status = 'completed' AND OLD.status != 'completed' THEN
        INSERT INTO internal_task_completions (
            user_id,
            original_task_id,
            task_type,
            title,
            notes,
            subtasks,
            completed_at,
            scheduled_date,
            metadata
        )
        VALUES (
            NEW.user_id,
            NEW.id,
            'recurring_instance',
            NEW.title,
            NEW.notes,
            NEW.subtasks,
            NOW(),
            NEW.scheduled_date,
            jsonb_build_object(
                'template_task_id', NEW.template_task_id
            )
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_archive_completed_instance
AFTER UPDATE ON internal_task_instances
FOR EACH ROW
EXECUTE FUNCTION archive_completed_instance();

-- Trigger 6: Auto-update completed_at timestamp when task status changes to completed
CREATE OR REPLACE FUNCTION update_task_completed_at()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'completed' AND OLD.status != 'completed' THEN
        NEW.completed_at = NOW();
    ELSIF NEW.status != 'completed' THEN
        NEW.completed_at = NULL;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_task_completed_at
BEFORE UPDATE ON internal_tasks
FOR EACH ROW
EXECUTE FUNCTION update_task_completed_at();

-- Trigger 7: Auto-update completed_at timestamp when subtask status changes to completed
CREATE OR REPLACE FUNCTION update_subtask_completed_at()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'completed' AND OLD.status != 'completed' THEN
        NEW.completed_at = NOW();
    ELSIF NEW.status != 'completed' THEN
        NEW.completed_at = NULL;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_subtask_completed_at
BEFORE UPDATE ON internal_task_subtasks
FOR EACH ROW
EXECUTE FUNCTION update_subtask_completed_at();

-- Trigger 8: Auto-update completed_at timestamp when instance status changes to completed
CREATE OR REPLACE FUNCTION update_instance_completed_at()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status != 'completed') THEN
        NEW.completed_at = NOW();
    ELSIF NEW.status != 'completed' THEN
        NEW.completed_at = NULL;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_instance_completed_at
BEFORE UPDATE ON internal_task_instances
FOR EACH ROW
EXECUTE FUNCTION update_instance_completed_at();

-- ============================================================================
-- Comments for Documentation
-- ============================================================================

COMMENT ON TABLE internal_tasks IS 'Main tasks table supporting both one-time and recurring task templates';
COMMENT ON TABLE internal_task_subtasks IS 'Subtasks for breaking down main tasks into smaller actionable items';
COMMENT ON TABLE internal_task_instances IS 'Individual occurrences of recurring tasks, generated from templates';
COMMENT ON TABLE internal_task_completions IS 'Historical archive of all completed tasks for accountability and progress tracking';

COMMENT ON COLUMN internal_tasks.is_recurring IS 'Flag indicating if this is a recurring task template';
COMMENT ON COLUMN internal_tasks.recurrence_type IS 'Type of recurrence: daily, every_x_days, or weekdays';
COMMENT ON COLUMN internal_tasks.recurrence_interval IS 'Interval for every_x_days recurrence (e.g., 3 for every 3 days)';
COMMENT ON COLUMN internal_tasks.recurrence_weekdays IS 'Array of weekday numbers (0=Sunday, 6=Saturday) for weekdays recurrence';
COMMENT ON COLUMN internal_tasks.ai_parsed IS 'Flag indicating if this task was created via AI natural language parsing';
COMMENT ON COLUMN internal_tasks.ai_original_input IS 'Original natural language input provided by user';
COMMENT ON COLUMN internal_tasks.ai_confidence_score IS 'AI parsing confidence score (0.0 to 1.0)';

COMMENT ON COLUMN internal_task_instances.scheduled_date IS 'Date this recurring task instance is scheduled for - KEY FIELD for daily queries';
COMMENT ON COLUMN internal_task_instances.subtasks IS 'JSONB snapshot of subtasks from template at instance creation time';

COMMENT ON COLUMN internal_task_completions.task_type IS 'Type of completed task: one_time or recurring_instance';
COMMENT ON COLUMN internal_task_completions.subtasks IS 'JSONB snapshot of subtasks state at completion time';

-- ============================================================================
-- End of Migration
-- ============================================================================
