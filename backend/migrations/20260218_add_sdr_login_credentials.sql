-- Migration: Add login credentials to ai_sdr_accounts
-- Created: 2026-02-18
-- Purpose: Allow admins to store LinkedIn account login details for delivery to customers

ALTER TABLE public.ai_sdr_accounts
ADD COLUMN IF NOT EXISTS login_email TEXT,
ADD COLUMN IF NOT EXISTS login_password TEXT;
