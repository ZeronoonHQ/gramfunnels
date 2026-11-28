-- Migration: AI SDR Account System
-- Created: 2026-02-05
-- Purpose: AI SDR account activation system with pre-warmed LinkedIn accounts

-- =========================================
-- 1. ADD ai_sdr_limit TO SUBSCRIPTIONS
-- =========================================

ALTER TABLE public.subscriptions
ADD COLUMN IF NOT EXISTS ai_sdr_limit INTEGER DEFAULT 0 NOT NULL;

-- =========================================
-- 2. CREATE ai_sdr_accounts TABLE
-- =========================================

CREATE TABLE IF NOT EXISTS public.ai_sdr_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'provisioning', 'active', 'suspended')),

    -- Profile branding fields (all optional)
    avatar_url TEXT,
    headline TEXT,
    about TEXT,
    experience TEXT,
    first_post TEXT,
    skills TEXT,

    -- Admin tracking
    assigned_linkedin_account_id TEXT,
    notes TEXT,

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    activated_at TIMESTAMPTZ
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_ai_sdr_accounts_user_id ON public.ai_sdr_accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_sdr_accounts_status ON public.ai_sdr_accounts(status);

-- =========================================
-- 3. CREATE SUPABASE STORAGE BUCKET
-- =========================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('ai-sdr-avatars', 'ai-sdr-avatars', true)
ON CONFLICT (id) DO NOTHING;

-- =========================================
-- 4. RLS POLICIES FOR ai_sdr_accounts
-- =========================================

ALTER TABLE public.ai_sdr_accounts ENABLE ROW LEVEL SECURITY;

-- Users can read their own accounts
CREATE POLICY "Users can view own ai_sdr_accounts"
ON public.ai_sdr_accounts FOR SELECT
USING (auth.uid() = user_id);

-- Users can insert their own accounts
CREATE POLICY "Users can create own ai_sdr_accounts"
ON public.ai_sdr_accounts FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can update their own accounts
CREATE POLICY "Users can update own ai_sdr_accounts"
ON public.ai_sdr_accounts FOR UPDATE
USING (auth.uid() = user_id);

-- =========================================
-- 5. STORAGE RLS POLICIES FOR AVATAR UPLOADS
-- =========================================

-- Allow authenticated users to upload to their own folder
CREATE POLICY "Users can upload ai-sdr avatars to own folder"
ON storage.objects FOR INSERT
WITH CHECK (
    bucket_id = 'ai-sdr-avatars'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow public read access to avatars
CREATE POLICY "Public read access for ai-sdr avatars"
ON storage.objects FOR SELECT
USING (bucket_id = 'ai-sdr-avatars');

-- Allow users to update their own avatars
CREATE POLICY "Users can update own ai-sdr avatars"
ON storage.objects FOR UPDATE
USING (
    bucket_id = 'ai-sdr-avatars'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow users to delete their own avatars
CREATE POLICY "Users can delete own ai-sdr avatars"
ON storage.objects FOR DELETE
USING (
    bucket_id = 'ai-sdr-avatars'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
);
