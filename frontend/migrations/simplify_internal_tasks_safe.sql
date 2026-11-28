-- ============================================================================
-- Simplify Internal Tasks - Remove Instance Complexity (SAFE VERSION)
-- ============================================================================
-- This migration simplifies the task system to match actual usage:
-- - All tasks stay in one list
-- - Recurring tasks don't create instances - they just track daily completions
-- - One-time tasks are archived when completed
-- ============================================================================

-- Drop instance-related triggers and functions first (safe even if table doesn't exist)
DROP TRIGGER IF EXISTS trigger_archive_completed_instance ON internal_task_instances;
DROP TRIGGER IF EXISTS trigger_update_internal_task_instances_updated_at ON internal_task_instances;
DROP TRIGGER IF EXISTS trigger_update_instance_completed_at ON internal_task_instances;

-- Drop the functions
DROP FUNCTION IF EXISTS archive_completed_instance();
DROP FUNCTION IF EXISTS update_internal_task_instances_updated_at();
DROP FUNCTION IF EXISTS update_instance_completed_at();

-- Drop RLS policies on instances (safe even if table doesn't exist)
DROP POLICY IF EXISTS "Users can view their own task instances" ON internal_task_instances;
DROP POLICY IF EXISTS "Users can create their own task instances" ON internal_task_instances;
DROP POLICY IF EXISTS "Users can update their own task instances" ON internal_task_instances;
DROP POLICY IF EXISTS "Users can delete their own task instances" ON internal_task_instances;

-- Now drop the table itself
DROP TABLE IF EXISTS internal_task_instances;

-- Update internal_tasks table - remove instance tracking fields
ALTER TABLE internal_tasks
DROP COLUMN IF EXISTS last_instance_date,
DROP COLUMN IF EXISTS next_instance_date;

-- Remove old index if it exists
DROP INDEX IF EXISTS idx_internal_tasks_next_instance_date;

-- Update internal_task_completions to include notes and skip reason
ALTER TABLE internal_task_completions
ADD COLUMN IF NOT EXISTS notes TEXT,
ADD COLUMN IF NOT EXISTS was_skipped BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS skip_reason TEXT;

-- Add index for checking today's completions
DROP INDEX IF EXISTS idx_internal_task_completions_user_completed;
CREATE INDEX idx_internal_task_completions_user_completed
ON internal_task_completions(user_id, completed_at);

-- Update task_type enum to use 'recurring_daily' instead of 'recurring_instance'
-- First, update existing data (safe even if no data exists)
UPDATE internal_task_completions
SET task_type = 'recurring_daily'
WHERE task_type = 'recurring_instance';

-- Drop the old constraint
ALTER TABLE internal_task_completions
DROP CONSTRAINT IF EXISTS internal_task_completions_task_type_check;

-- Add new constraint with correct values
ALTER TABLE internal_task_completions
ADD CONSTRAINT internal_task_completions_task_type_check
CHECK (task_type IN ('one_time', 'recurring_daily'));

-- Update the completion trigger to only archive one-time tasks
DROP TRIGGER IF EXISTS trigger_archive_completed_task ON internal_tasks;
DROP FUNCTION IF EXISTS archive_completed_task();

CREATE OR REPLACE FUNCTION archive_completed_task()
RETURNS TRIGGER AS $$
BEGIN
    -- Only archive one-time tasks when marked complete
    -- Recurring tasks stay in the list and never get archived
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
            NULL,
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

-- Add helper function to check if task was completed today
CREATE OR REPLACE FUNCTION is_task_completed_today(task_id_param UUID, user_id_param UUID)
RETURNS BOOLEAN AS $$
DECLARE
    completion_exists BOOLEAN;
BEGIN
    SELECT EXISTS (
        SELECT 1
        FROM internal_task_completions
        WHERE original_task_id = task_id_param
        AND user_id = user_id_param
        AND DATE(completed_at) = CURRENT_DATE
    ) INTO completion_exists;

    RETURN completion_exists;
END;
$$ LANGUAGE plpgsql;

-- Update comments
COMMENT ON TABLE internal_tasks IS 'All tasks (both one-time and recurring) - recurring tasks stay here forever';
COMMENT ON TABLE internal_task_completions IS 'Daily completion records - tracks when tasks were done/skipped with notes';
COMMENT ON COLUMN internal_task_completions.notes IS 'Optional notes about why task was completed or skipped';
COMMENT ON COLUMN internal_task_completions.was_skipped IS 'True if task was explicitly skipped rather than completed';
COMMENT ON COLUMN internal_task_completions.skip_reason IS 'Reason provided when task was skipped';

-- ============================================================================
-- End of Migration
-- ============================================================================
