-- Migration: Add allowed_platforms column to subscriptions table
-- Date: 2025-12-23
-- Description: Adds platform restrictions functionality and sets all existing subscriptions to Twitter-only

-- Add the allowed_platforms column as JSONB with default value of all platforms
ALTER TABLE public.subscriptions
ADD COLUMN IF NOT EXISTS allowed_platforms jsonb DEFAULT '["twitter", "instagram", "linkedin"]'::jsonb;

-- Add a comment to document the column
COMMENT ON COLUMN public.subscriptions.allowed_platforms IS 'Array of platform names that this subscription has access to. Valid values: "twitter", "instagram", "linkedin"';

-- Update all existing subscriptions to only allow Twitter
UPDATE public.subscriptions
SET allowed_platforms = '["twitter"]'::jsonb
WHERE allowed_platforms IS NULL OR allowed_platforms = '["twitter", "instagram", "linkedin"]'::jsonb;

-- Optional: Create an index for faster queries on allowed_platforms
CREATE INDEX IF NOT EXISTS idx_subscriptions_allowed_platforms ON public.subscriptions USING gin (allowed_platforms);

