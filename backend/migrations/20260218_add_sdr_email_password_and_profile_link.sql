-- Migration: Add email password and profile link to ai_sdr_accounts
-- Created: 2026-02-18
-- Purpose: Store email account password and LinkedIn profile URL for each SDR account

ALTER TABLE public.ai_sdr_accounts
ADD COLUMN IF NOT EXISTS email_password TEXT,
ADD COLUMN IF NOT EXISTS profile_link TEXT;
