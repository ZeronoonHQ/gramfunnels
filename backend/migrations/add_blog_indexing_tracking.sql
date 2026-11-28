-- Blog Indexing Status Tracking
-- Tracks search engine submission status for blog posts

CREATE TABLE IF NOT EXISTS blog_indexing_status (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  blog_post_id UUID NOT NULL REFERENCES blog_posts(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,

  -- Google Indexing API status
  google_submitted BOOLEAN DEFAULT FALSE,
  google_error TEXT,
  google_submitted_at TIMESTAMPTZ,

  -- IndexNow status (Bing, Yandex, etc.)
  indexnow_submitted BOOLEAN DEFAULT FALSE,
  indexnow_error TEXT,
  indexnow_submitted_at TIMESTAMPTZ,

  -- Sitemap ping status
  sitemap_pinged BOOLEAN DEFAULT FALSE,
  sitemap_ping_error TEXT,
  sitemap_pinged_at TIMESTAMPTZ,

  -- Retry tracking
  attempt_count INTEGER DEFAULT 0,
  last_attempt_at TIMESTAMPTZ DEFAULT NOW(),

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  -- Ensure one record per blog post
  UNIQUE(blog_post_id)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_blog_indexing_status_post_id ON blog_indexing_status(blog_post_id);
CREATE INDEX IF NOT EXISTS idx_blog_indexing_status_slug ON blog_indexing_status(slug);
CREATE INDEX IF NOT EXISTS idx_blog_indexing_status_google ON blog_indexing_status(google_submitted);
CREATE INDEX IF NOT EXISTS idx_blog_indexing_status_retry ON blog_indexing_status(attempt_count, last_attempt_at)
  WHERE google_submitted = FALSE OR indexnow_submitted = FALSE OR sitemap_pinged = FALSE;

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_blog_indexing_status_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER blog_indexing_status_updated_at
  BEFORE UPDATE ON blog_indexing_status
  FOR EACH ROW
  EXECUTE FUNCTION update_blog_indexing_status_updated_at();

-- Add updated_at to blog_posts if it doesn't exist
ALTER TABLE blog_posts
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- Auto-update blog_posts updated_at timestamp
CREATE OR REPLACE FUNCTION update_blog_posts_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop trigger if it exists and recreate
DROP TRIGGER IF EXISTS blog_posts_updated_at ON blog_posts;
CREATE TRIGGER blog_posts_updated_at
  BEFORE UPDATE ON blog_posts
  FOR EACH ROW
  EXECUTE FUNCTION update_blog_posts_updated_at();

-- Function to trigger indexing when a post is published
CREATE OR REPLACE FUNCTION trigger_blog_post_indexing()
RETURNS TRIGGER AS $$
BEGIN
  -- Only trigger if status changed to 'published' and published_at is set
  IF NEW.status = 'published' AND NEW.published_at IS NOT NULL AND
     (OLD IS NULL OR OLD.status != 'published' OR OLD.published_at IS NULL) THEN

    -- Insert a notification for the edge function to pick up
    -- This will be handled by a Supabase Edge Function or external service
    PERFORM pg_notify('blog_post_published', json_build_object(
      'id', NEW.id,
      'slug', NEW.slug,
      'title', NEW.title,
      'published_at', NEW.published_at
    )::text);

  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger on blog_posts for publication
DROP TRIGGER IF EXISTS blog_post_publication_trigger ON blog_posts;
CREATE TRIGGER blog_post_publication_trigger
  AFTER INSERT OR UPDATE ON blog_posts
  FOR EACH ROW
  EXECUTE FUNCTION trigger_blog_post_indexing();

-- Grant permissions (adjust role as needed for your setup)
-- GRANT ALL ON blog_indexing_status TO authenticated;
-- GRANT ALL ON blog_indexing_status TO service_role;

COMMENT ON TABLE blog_indexing_status IS 'Tracks search engine indexing submission status for blog posts';
COMMENT ON COLUMN blog_indexing_status.google_submitted IS 'Whether the post was successfully submitted to Google Indexing API';
COMMENT ON COLUMN blog_indexing_status.indexnow_submitted IS 'Whether the post was successfully submitted to IndexNow (Bing, Yandex)';
COMMENT ON COLUMN blog_indexing_status.sitemap_pinged IS 'Whether Google was pinged to re-crawl the sitemap';
COMMENT ON COLUMN blog_indexing_status.attempt_count IS 'Number of indexing attempts made (for retry logic)';
