-- Migration: Add Unipile Support
-- Description: Add columns to social_accounts for Unipile authentication and checkpoint handling
-- Date: 2025-12-20

-- Add Unipile-specific columns to social_accounts table
ALTER TABLE social_accounts
ADD COLUMN IF NOT EXISTS unipile_account_id TEXT UNIQUE,
ADD COLUMN IF NOT EXISTS auth_method TEXT CHECK (auth_method IN ('cookies', 'credentials', 'unipile')),
ADD COLUMN IF NOT EXISTS checkpoint_state JSONB DEFAULT NULL,
ADD COLUMN IF NOT EXISTS checkpoint_started_at TIMESTAMP WITH TIME ZONE;

-- Indexes for performance
-- Index for looking up accounts by Unipile ID
CREATE INDEX IF NOT EXISTS idx_social_accounts_unipile_id
ON social_accounts(unipile_account_id)
WHERE unipile_account_id IS NOT NULL;

-- Index for finding accounts with pending checkpoints
CREATE INDEX IF NOT EXISTS idx_social_accounts_checkpoint_pending
ON social_accounts(checkpoint_started_at)
WHERE checkpoint_state IS NOT NULL;

-- Comments for documentation
COMMENT ON COLUMN social_accounts.unipile_account_id IS 'Unipile API account identifier returned after successful connection';
COMMENT ON COLUMN social_accounts.auth_method IS 'Authentication method: cookies (Twitter), credentials (IG/LI user/pass), unipile (IG/LI via Unipile API)';
COMMENT ON COLUMN social_accounts.checkpoint_state IS 'Current checkpoint state: {type, challenge_data, attempts, expires_at, unipile_account_id}';
COMMENT ON COLUMN social_accounts.checkpoint_started_at IS 'When checkpoint was initiated. Unipile has 5 minute timeout for checkpoint resolution.';
