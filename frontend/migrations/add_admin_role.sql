-- Migration: Add admin role functionality to user_profiles
-- Description: The user_profiles table already has a 'role' column with default 'user'.
--              This migration adds a sample admin user and creates helper functions.

-- Step 1: Update a specific user to be an admin (replace with your actual email)
-- IMPORTANT: Replace 'your-email@example.com' with the actual admin email address
UPDATE user_profiles
SET role = 'admin'
WHERE email = 'your-email@example.com';

-- Step 2: Create an index on the role column for faster admin checks
CREATE INDEX IF NOT EXISTS idx_user_profiles_role ON user_profiles(role);

-- Step 3: Create a function to check if a user is an admin
CREATE OR REPLACE FUNCTION is_admin(user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM user_profiles
    WHERE id = user_id AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Step 4: Create RLS (Row Level Security) policies for admin access
-- Enable RLS on admin_activity_logs if not already enabled
ALTER TABLE admin_activity_logs ENABLE ROW LEVEL SECURITY;

-- Policy: Only admins can view admin activity logs
CREATE POLICY admin_activity_logs_select_policy ON admin_activity_logs
  FOR SELECT
  USING (is_admin(auth.uid()));

-- Policy: Only admins can insert admin activity logs
CREATE POLICY admin_activity_logs_insert_policy ON admin_activity_logs
  FOR INSERT
  WITH CHECK (is_admin(auth.uid()));

-- Step 5: Create a function to log admin activities
CREATE OR REPLACE FUNCTION log_admin_activity(
  p_action TEXT,
  p_details JSONB DEFAULT '{}'::jsonb,
  p_ip_address TEXT DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  v_admin_id UUID;
  v_admin_email TEXT;
  v_log_id UUID;
BEGIN
  -- Get current user
  v_admin_id := auth.uid();

  -- Verify user is admin
  IF NOT is_admin(v_admin_id) THEN
    RAISE EXCEPTION 'Access denied: User is not an admin';
  END IF;

  -- Get admin email
  SELECT email INTO v_admin_email FROM user_profiles WHERE id = v_admin_id;

  -- Insert log entry
  INSERT INTO admin_activity_logs (
    admin_id,
    admin_email,
    action,
    details,
    ip_address,
    user_agent
  ) VALUES (
    v_admin_id,
    v_admin_email,
    p_action,
    p_details,
    p_ip_address,
    p_user_agent
  ) RETURNING id INTO v_log_id;

  RETURN v_log_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Step 6: Grant necessary permissions
GRANT EXECUTE ON FUNCTION is_admin(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION log_admin_activity(TEXT, JSONB, TEXT, TEXT) TO authenticated;

-- Verification Query (run this to check if migration was successful)
-- SELECT email, role FROM user_profiles WHERE role = 'admin';
