-- Migration: Add ai_personalization_prompt column to linkedin_intent_campaigns
-- Run this in Supabase SQL editor

ALTER TABLE linkedin_intent_campaigns
ADD COLUMN IF NOT EXISTS ai_personalization_prompt TEXT;
