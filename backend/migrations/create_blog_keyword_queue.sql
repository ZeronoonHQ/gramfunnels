-- Migration: Create blog_keyword_queue table for manual blog queue system
-- Run against Supabase SQL editor

-- Create the blog_keyword_queue table
CREATE TABLE IF NOT EXISTS blog_keyword_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  primary_keyword TEXT NOT NULL,
  secondary_keywords TEXT[] DEFAULT '{}',
  outline TEXT,
  questions TEXT,
  instructions TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'generating', 'generated', 'failed')),
  blog_post_id UUID REFERENCES blog_posts(id) ON DELETE SET NULL,
  generation_job_id UUID REFERENCES blog_generation_jobs(id) ON DELETE SET NULL,
  error_message TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add indexes for common queries
CREATE INDEX idx_blog_keyword_queue_status ON blog_keyword_queue(status);
CREATE INDEX idx_blog_keyword_queue_created_at ON blog_keyword_queue(created_at DESC);

-- Add 'claude_queue' to blog_posts.generation_source check constraint
-- First drop the existing constraint, then re-add with new value
ALTER TABLE blog_posts DROP CONSTRAINT IF EXISTS blog_posts_generation_source_check;
ALTER TABLE blog_posts ADD CONSTRAINT blog_posts_generation_source_check
  CHECK (generation_source IN ('manual', 'seed_static', 'claude_auto', 'claude_reviewed', 'claude_queue'));

-- Add updated_at trigger
CREATE OR REPLACE FUNCTION update_blog_keyword_queue_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER blog_keyword_queue_updated_at
  BEFORE UPDATE ON blog_keyword_queue
  FOR EACH ROW
  EXECUTE FUNCTION update_blog_keyword_queue_updated_at();
