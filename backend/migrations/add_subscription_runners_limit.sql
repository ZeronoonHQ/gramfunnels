-- Migration: Add runners column to subscriptions table
-- Description: Add a runners limit to control how many workflows a user can create
-- Date: 2025-01-XX

-- Add runners column to subscriptions table
ALTER TABLE public.subscriptions
ADD COLUMN IF NOT EXISTS runners integer DEFAULT 1 NOT NULL;

-- Add comment to explain the column
COMMENT ON COLUMN public.subscriptions.runners IS 'Maximum number of concurrent workflows (runners) allowed for this subscription';

-- Set existing subscriptions to have 1 runner by default
UPDATE public.subscriptions
SET runners = 1
WHERE runners IS NULL;

-- Create index for faster lookups when checking runner limits
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_runners
ON public.subscriptions(user_id, runners);
