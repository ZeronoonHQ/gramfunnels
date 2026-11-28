-- Migration: Add S3 session tracking to social_accounts table
-- Tracks where sessions are stored in S3 and their metadata

ALTER TABLE social_accounts
ADD COLUMN IF NOT EXISTS session_s3_key text,
ADD COLUMN IF NOT EXISTS session_last_uploaded_at timestamptz,
ADD COLUMN IF NOT EXISTS session_size_bytes bigint;

-- Index for S3 key lookups
CREATE INDEX IF NOT EXISTS idx_social_accounts_session_s3_key
  ON social_accounts(session_s3_key)
  WHERE session_s3_key IS NOT NULL;

-- Comments for documentation
COMMENT ON COLUMN social_accounts.session_s3_key IS 'S3 key where session is stored (e.g., sessions/{userId}/{accountId}/{platform}/chrome-profile.tar.gz)';
COMMENT ON COLUMN social_accounts.session_last_uploaded_at IS 'Timestamp of last session upload to S3';
COMMENT ON COLUMN social_accounts.session_size_bytes IS 'Size of compressed session in bytes';
