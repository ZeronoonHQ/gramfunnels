-- Migration: Create lock_audit_log table for debugging lock issues
-- Phase 1: Database Schema
-- Purpose: Audit all DynamoDB lock operations for debugging and monitoring

-- Create lock_audit_log table
CREATE TABLE IF NOT EXISTS public.lock_audit_log (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Lock identification
    account_id uuid NOT NULL,
    task_id text NOT NULL,

    -- Operation tracking
    operation text NOT NULL CHECK (operation IN (
        'acquire_attempt',   -- Attempted to acquire lock
        'acquire_success',   -- Successfully acquired lock
        'acquire_failure',   -- Failed to acquire lock (contention)
        'release',          -- Released lock normally
        'force_release',    -- Admin forced release
        'extend',           -- Extended lock timeout
        'stale_detected'    -- Cleanup job found stale lock
    )),

    -- Lock metadata
    lock_age_seconds integer,
    previous_owner_task_id text,
    error_message text,

    -- Metadata
    created_at timestamptz DEFAULT now()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_lock_audit_account ON lock_audit_log(account_id);
CREATE INDEX IF NOT EXISTS idx_lock_audit_task ON lock_audit_log(task_id);
CREATE INDEX IF NOT EXISTS idx_lock_audit_operation ON lock_audit_log(operation);
CREATE INDEX IF NOT EXISTS idx_lock_audit_created_at ON lock_audit_log(created_at DESC);

-- Composite index for account timeline queries
CREATE INDEX IF NOT EXISTS idx_lock_audit_account_time ON lock_audit_log(account_id, created_at DESC);

-- Add comments for documentation
COMMENT ON TABLE lock_audit_log IS 'Audit trail of all DynamoDB lock operations for debugging lock contention and stale locks';
COMMENT ON COLUMN lock_audit_log.operation IS 'Type of lock operation performed';
COMMENT ON COLUMN lock_audit_log.lock_age_seconds IS 'Age of lock at time of operation (for stale detection)';
COMMENT ON COLUMN lock_audit_log.previous_owner_task_id IS 'Task ID that held the lock before this operation';

-- Enable Row Level Security (RLS)
ALTER TABLE lock_audit_log ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Service role can do anything (for Fargate workers and cleanup jobs)
CREATE POLICY lock_audit_service_full_access ON lock_audit_log
    FOR ALL
    USING (auth.role() = 'service_role');

-- RLS Policy: Users can view audit logs for their accounts
CREATE POLICY lock_audit_user_read ON lock_audit_log
    FOR SELECT
    USING (
        account_id IN (
            SELECT id FROM social_accounts WHERE user_id = auth.uid()
        )
    );

-- Automatic cleanup: Delete audit logs older than 30 days (run as scheduled job)
-- This keeps the table size manageable while retaining recent debugging data
-- Run this as a cron job or scheduled function:
--
-- DELETE FROM lock_audit_log
-- WHERE created_at < NOW() - INTERVAL '30 days';
