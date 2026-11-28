/**
 * Migration: Add Multi-Account Support to Infinite Outreach Campaigns
 * Date: 2025-12-29
 *
 * Summary:
 * - Transforms single-account campaigns into multi-account campaigns (1-5 accounts per campaign)
 * - Adds round-robin DM distribution across accounts
 * - Removes unique constraint to allow multiple campaigns per account
 * - Maintains backward compatibility with existing campaigns
 *
 * Changes:
 * 1. Add account_ids JSONB array column
 * 2. Add rotation tracking columns
 * 3. Migrate existing single account_id to account_ids array
 * 4. Create junction table for campaign-account tracking
 * 5. Create database function for atomic round-robin rotation
 * 6. Create trigger for account deletion handling
 * 7. Remove old unique constraint
 */

-- ============================================================================
-- STEP 1: Add new columns to infinite_outreach_campaigns
-- ============================================================================

ALTER TABLE infinite_outreach_campaigns
  ADD COLUMN IF NOT EXISTS account_ids JSONB DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS current_account_index INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS multi_account_enabled BOOLEAN DEFAULT false;

COMMENT ON COLUMN infinite_outreach_campaigns.account_ids IS 'Array of 1-5 account UUIDs for multi-account campaigns';
COMMENT ON COLUMN infinite_outreach_campaigns.current_account_index IS 'Current position in round-robin rotation (0-based index)';
COMMENT ON COLUMN infinite_outreach_campaigns.multi_account_enabled IS 'True if campaign uses multiple accounts (account_ids.length > 1)';

-- ============================================================================
-- STEP 2: Migrate existing single account_id to account_ids array
-- ============================================================================

UPDATE infinite_outreach_campaigns
SET
  account_ids = jsonb_build_array(account_id::text),
  multi_account_enabled = false,
  current_account_index = 0
WHERE account_ids IS NULL AND account_id IS NOT NULL;

-- ============================================================================
-- STEP 3: Add validation constraints
-- ============================================================================

-- Ensure account_ids has 1-5 accounts
ALTER TABLE infinite_outreach_campaigns
  ADD CONSTRAINT check_account_ids_length
  CHECK (
    account_ids IS NULL OR
    (jsonb_array_length(account_ids) >= 1 AND jsonb_array_length(account_ids) <= 5)
  );

-- Ensure current_account_index is within bounds
ALTER TABLE infinite_outreach_campaigns
  ADD CONSTRAINT check_account_index_bounds
  CHECK (
    current_account_index >= 0 AND
    (account_ids IS NULL OR current_account_index < jsonb_array_length(account_ids))
  );

-- ============================================================================
-- STEP 4: Remove old unique constraint (allow multiple campaigns per account)
-- ============================================================================

-- Drop the index that enforces one campaign per account
DROP INDEX IF EXISTS idx_infinite_campaigns_unique_active_per_account;

-- Note: We intentionally allow multiple campaigns on the same account now
-- This is a requirement for users who want to test different strategies

-- ============================================================================
-- STEP 5: Create junction table for campaign-account tracking
-- ============================================================================

CREATE TABLE IF NOT EXISTS infinite_campaign_accounts (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  campaign_id uuid NOT NULL REFERENCES infinite_outreach_campaigns(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES social_accounts(id) ON DELETE CASCADE,
  position integer NOT NULL CHECK (position >= 0 AND position < 5),
  total_dms_sent integer DEFAULT 0,
  last_used_at timestamp,
  created_at timestamp DEFAULT now(),
  updated_at timestamp DEFAULT now(),

  -- Ensure each account appears only once per campaign
  CONSTRAINT unique_campaign_account UNIQUE (campaign_id, account_id),

  -- Ensure each position is unique within a campaign
  CONSTRAINT unique_campaign_position UNIQUE (campaign_id, position)
);

CREATE INDEX IF NOT EXISTS idx_campaign_accounts_campaign_id ON infinite_campaign_accounts(campaign_id);
CREATE INDEX IF NOT EXISTS idx_campaign_accounts_account_id ON infinite_campaign_accounts(account_id);
CREATE INDEX IF NOT EXISTS idx_campaign_accounts_last_used ON infinite_campaign_accounts(last_used_at DESC);

COMMENT ON TABLE infinite_campaign_accounts IS 'Junction table tracking which accounts are used in which campaigns and rotation stats';
COMMENT ON COLUMN infinite_campaign_accounts.position IS 'Position in round-robin rotation (0-based, 0-4)';
COMMENT ON COLUMN infinite_campaign_accounts.total_dms_sent IS 'Total DMs sent by this account for this campaign';
COMMENT ON COLUMN infinite_campaign_accounts.last_used_at IS 'When this account last sent a DM for this campaign';

-- ============================================================================
-- STEP 6: Populate junction table with existing campaigns
-- ============================================================================

INSERT INTO infinite_campaign_accounts (campaign_id, account_id, position, total_dms_sent, last_used_at)
SELECT
  id as campaign_id,
  account_id,
  0 as position,
  0 as total_dms_sent,
  NULL as last_used_at
FROM infinite_outreach_campaigns
WHERE account_id IS NOT NULL
ON CONFLICT (campaign_id, account_id) DO NOTHING;

-- ============================================================================
-- STEP 7: Create database function for atomic round-robin rotation
-- ============================================================================

CREATE OR REPLACE FUNCTION get_next_rotation_account(p_campaign_id uuid)
RETURNS uuid
LANGUAGE plpgsql
AS $$
DECLARE
  v_account_ids jsonb;
  v_current_index integer;
  v_account_count integer;
  v_next_account_id text;
BEGIN
  -- Get current campaign state
  SELECT account_ids, current_account_index
  INTO v_account_ids, v_current_index
  FROM infinite_outreach_campaigns
  WHERE id = p_campaign_id
  FOR UPDATE; -- Lock row for atomic update

  -- Handle null or empty account_ids
  IF v_account_ids IS NULL THEN
    RAISE EXCEPTION 'Campaign % has no accounts configured', p_campaign_id;
  END IF;

  v_account_count := jsonb_array_length(v_account_ids);

  IF v_account_count = 0 THEN
    RAISE EXCEPTION 'Campaign % has empty account_ids array', p_campaign_id;
  END IF;

  -- Ensure index is within bounds
  IF v_current_index >= v_account_count THEN
    v_current_index := 0;
  END IF;

  -- Get next account ID from array
  v_next_account_id := v_account_ids->v_current_index;

  -- Update rotation index (wrap around using modulo)
  UPDATE infinite_outreach_campaigns
  SET current_account_index = (v_current_index + 1) % v_account_count
  WHERE id = p_campaign_id;

  -- Return the UUID (strip quotes from JSON string)
  RETURN v_next_account_id::uuid;
END;
$$;

COMMENT ON FUNCTION get_next_rotation_account IS 'Atomically gets next account in round-robin rotation and advances the index';

-- ============================================================================
-- STEP 8: Create trigger for handling account deletion
-- ============================================================================

CREATE OR REPLACE FUNCTION handle_account_deletion_from_campaigns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_campaign_record RECORD;
  v_new_account_ids jsonb;
  v_new_count integer;
BEGIN
  -- Loop through all campaigns that use this account
  FOR v_campaign_record IN
    SELECT id, account_ids, current_account_index, account_id
    FROM infinite_outreach_campaigns
    WHERE account_ids ? OLD.id::text
  LOOP
    -- Remove deleted account from account_ids array
    SELECT jsonb_agg(elem)
    INTO v_new_account_ids
    FROM jsonb_array_elements_text(v_campaign_record.account_ids) elem
    WHERE elem::uuid != OLD.id;

    -- Get new count
    v_new_count := COALESCE(jsonb_array_length(v_new_account_ids), 0);

    IF v_new_count = 0 THEN
      -- Last account was deleted - stop campaign
      UPDATE infinite_outreach_campaigns
      SET
        status = 'stopped',
        stopped_at = now(),
        account_ids = '[]'::jsonb,
        current_account_index = 0,
        multi_account_enabled = false
      WHERE id = v_campaign_record.id;

      RAISE NOTICE 'Campaign % stopped - all accounts removed', v_campaign_record.id;
    ELSE
      -- Update account_ids and rebalance rotation index
      UPDATE infinite_outreach_campaigns
      SET
        account_ids = v_new_account_ids,
        account_id = (v_new_account_ids->0)::uuid, -- Update legacy field to first remaining account
        current_account_index = LEAST(v_campaign_record.current_account_index, v_new_count - 1),
        multi_account_enabled = (v_new_count > 1)
      WHERE id = v_campaign_record.id;

      RAISE NOTICE 'Campaign % updated - removed account %, % accounts remaining',
        v_campaign_record.id, OLD.id, v_new_count;
    END IF;
  END LOOP;

  -- Junction table deletion handled by CASCADE

  RETURN OLD;
END;
$$;

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS trigger_account_deletion_cleanup ON social_accounts;

-- Create trigger
CREATE TRIGGER trigger_account_deletion_cleanup
  BEFORE DELETE ON social_accounts
  FOR EACH ROW
  EXECUTE FUNCTION handle_account_deletion_from_campaigns();

COMMENT ON FUNCTION handle_account_deletion_from_campaigns IS 'Removes deleted accounts from campaigns and stops campaigns with no accounts remaining';

-- ============================================================================
-- STEP 9: Create helper function to get campaign accounts (with fallback)
-- ============================================================================

CREATE OR REPLACE FUNCTION get_campaign_account_ids(p_campaign_id uuid)
RETURNS uuid[]
LANGUAGE plpgsql
AS $$
DECLARE
  v_account_ids jsonb;
  v_legacy_account_id uuid;
  v_result uuid[];
BEGIN
  SELECT account_ids, account_id
  INTO v_account_ids, v_legacy_account_id
  FROM infinite_outreach_campaigns
  WHERE id = p_campaign_id;

  -- Use account_ids if available, otherwise fall back to legacy account_id
  IF v_account_ids IS NOT NULL AND jsonb_array_length(v_account_ids) > 0 THEN
    SELECT ARRAY(SELECT jsonb_array_elements_text(v_account_ids)::uuid)
    INTO v_result;
    RETURN v_result;
  ELSIF v_legacy_account_id IS NOT NULL THEN
    RETURN ARRAY[v_legacy_account_id];
  ELSE
    RETURN ARRAY[]::uuid[];
  END IF;
END;
$$;

COMMENT ON FUNCTION get_campaign_account_ids IS 'Gets array of account UUIDs for a campaign (handles both new and legacy formats)';

-- ============================================================================
-- STEP 10: Update updated_at trigger for junction table
-- ============================================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_updated_at ON infinite_campaign_accounts;

CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON infinite_campaign_accounts
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- STEP 11: Create view for multi-account campaign stats
-- ============================================================================

CREATE OR REPLACE VIEW v_campaign_account_stats AS
SELECT
  c.id as campaign_id,
  c.name as campaign_name,
  c.status as campaign_status,
  c.multi_account_enabled,
  jsonb_array_length(c.account_ids) as account_count,
  c.current_account_index,
  json_agg(
    json_build_object(
      'account_id', ca.account_id,
      'username', sa.username,
      'position', ca.position,
      'total_dms_sent', ca.total_dms_sent,
      'last_used_at', ca.last_used_at,
      'is_next', ca.position = c.current_account_index
    ) ORDER BY ca.position
  ) as accounts
FROM infinite_outreach_campaigns c
LEFT JOIN infinite_campaign_accounts ca ON c.id = ca.campaign_id
LEFT JOIN social_accounts sa ON ca.account_id = sa.id
GROUP BY c.id, c.name, c.status, c.multi_account_enabled, c.current_account_index;

COMMENT ON VIEW v_campaign_account_stats IS 'Aggregated view of campaign accounts with rotation stats';

-- ============================================================================
-- Migration Complete
-- ============================================================================

-- Verify migration
DO $$
DECLARE
  v_campaign_count integer;
  v_migrated_count integer;
  v_junction_count integer;
BEGIN
  SELECT COUNT(*) INTO v_campaign_count FROM infinite_outreach_campaigns;
  SELECT COUNT(*) INTO v_migrated_count FROM infinite_outreach_campaigns WHERE account_ids IS NOT NULL;
  SELECT COUNT(*) INTO v_junction_count FROM infinite_campaign_accounts;

  RAISE NOTICE '✓ Migration complete:';
  RAISE NOTICE '  - Total campaigns: %', v_campaign_count;
  RAISE NOTICE '  - Migrated campaigns: %', v_migrated_count;
  RAISE NOTICE '  - Junction table entries: %', v_junction_count;
  RAISE NOTICE '✓ Multi-account support enabled';
  RAISE NOTICE '✓ Backward compatibility maintained';
END $$;
