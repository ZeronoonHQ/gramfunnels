-- Migration: Create API Tokens Table
-- Purpose: Enable external agents (like OpenClaw) to authenticate and publish LinkedIn posts
-- Date: 2026-02-24

-- Create api_tokens table
CREATE TABLE IF NOT EXISTS public.api_tokens (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

    -- Token Info
    token_hash text NOT NULL UNIQUE,  -- SHA-256 hash of the token
    token_prefix text NOT NULL,  -- First 11 chars for display (e.g., "gf_12345678")
    name text NOT NULL,  -- User-friendly name (e.g., "OpenClaw Agent", "Home Automation")

    -- Permissions
    scopes jsonb DEFAULT '["linkedin:publish"]'::jsonb,  -- ["linkedin:publish", "linkedin:schedule"]

    -- Usage Tracking
    last_used_at timestamp with time zone,
    usage_count integer DEFAULT 0,

    -- Security
    expires_at timestamp with time zone,  -- NULL = never expires
    is_active boolean DEFAULT true,

    -- Timestamps
    created_at timestamp with time zone DEFAULT NOW(),
    updated_at timestamp with time zone DEFAULT NOW(),

    -- Constraints
    CONSTRAINT valid_token_prefix CHECK (char_length(token_prefix) >= 11),
    CONSTRAINT valid_scopes CHECK (jsonb_typeof(scopes) = 'array')
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_api_tokens_user_id ON api_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_api_tokens_token_hash ON api_tokens(token_hash);
CREATE INDEX IF NOT EXISTS idx_api_tokens_active ON api_tokens(is_active) WHERE is_active = true;

-- Enable Row Level Security
ALTER TABLE api_tokens ENABLE ROW LEVEL SECURITY;

-- RLS Policies
DROP POLICY IF EXISTS "Users can view their own API tokens" ON api_tokens;
CREATE POLICY "Users can view their own API tokens"
    ON api_tokens FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create their own API tokens" ON api_tokens;
CREATE POLICY "Users can create their own API tokens"
    ON api_tokens FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own API tokens" ON api_tokens;
CREATE POLICY "Users can update their own API tokens"
    ON api_tokens FOR UPDATE
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own API tokens" ON api_tokens;
CREATE POLICY "Users can delete their own API tokens"
    ON api_tokens FOR DELETE
    USING (auth.uid() = user_id);

-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_api_tokens_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to update updated_at on UPDATE
DROP TRIGGER IF EXISTS api_tokens_updated_at ON api_tokens;
CREATE TRIGGER api_tokens_updated_at
    BEFORE UPDATE ON api_tokens
    FOR EACH ROW
    EXECUTE FUNCTION update_api_tokens_updated_at();

-- Comments for documentation
COMMENT ON TABLE api_tokens IS 'API tokens for external agents (OpenClaw, automation tools) to access GramFunnels APIs';
COMMENT ON COLUMN api_tokens.token_hash IS 'SHA-256 hash of the token (never store plaintext)';
COMMENT ON COLUMN api_tokens.token_prefix IS 'First 11 chars of token for display (e.g., gf_12345678)';
COMMENT ON COLUMN api_tokens.name IS 'User-friendly name for the token';
COMMENT ON COLUMN api_tokens.scopes IS 'Array of permission scopes (e.g., ["linkedin:publish"])';
COMMENT ON COLUMN api_tokens.usage_count IS 'Number of times this token has been used';
COMMENT ON COLUMN api_tokens.expires_at IS 'Token expiration date (NULL = never expires)';
COMMENT ON COLUMN api_tokens.is_active IS 'Whether the token is active (can be revoked)';
