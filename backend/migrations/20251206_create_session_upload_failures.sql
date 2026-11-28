-- Migration: Create session_upload_failures table
-- Purpose: Track failed S3 session uploads for monitoring and manual recovery
-- Optional: Only needed if you want to monitor upload failures

CREATE TABLE IF NOT EXISTS public.session_upload_failures (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Session identification
    account_id uuid NOT NULL REFERENCES social_accounts(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

    -- Failure details
    error_message text,
    session_path text,

    -- Timestamps
    failed_at timestamptz DEFAULT now(),
    created_at timestamptz DEFAULT now()
);

-- Indexes for querying
CREATE INDEX IF NOT EXISTS idx_session_upload_failures_account ON session_upload_failures(account_id);
CREATE INDEX IF NOT EXISTS idx_session_upload_failures_user ON session_upload_failures(user_id);
CREATE INDEX IF NOT EXISTS idx_session_upload_failures_failed_at ON session_upload_failures(failed_at DESC);

-- Comments
COMMENT ON TABLE session_upload_failures IS 'Track failed S3 session uploads for monitoring and manual recovery';
COMMENT ON COLUMN session_upload_failures.error_message IS 'Error message from S3 upload failure';
COMMENT ON COLUMN session_upload_failures.session_path IS 'Local path to session that failed to upload';

-- Enable Row Level Security
ALTER TABLE session_upload_failures ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can only see their own upload failures
CREATE POLICY session_upload_failures_user_isolation ON session_upload_failures
    FOR SELECT
    USING (auth.uid() = user_id);

-- RLS Policy: Service role can do anything
CREATE POLICY session_upload_failures_service_full_access ON session_upload_failures
    FOR ALL
    USING (auth.role() = 'service_role');

-- Automatic cleanup recommendation (run monthly):
-- DELETE FROM session_upload_failures WHERE failed_at < NOW() - INTERVAL '30 days';
