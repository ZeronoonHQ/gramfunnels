-- Migration: Update lessons table to use video_config JSONB
-- This migration adds video_config and migrates existing video_url data

-- Step 1: Add new video_config column
ALTER TABLE public.lessons
ADD COLUMN IF NOT EXISTS video_config JSONB DEFAULT '{}'::jsonb;

-- Step 2: Migrate existing data from video_url to video_config
-- This preserves any existing video data in the new format
UPDATE public.lessons
SET video_config = jsonb_build_object(
    'provider', CASE
        WHEN video_url LIKE '%bunny%' OR video_url LIKE '%mediadelivery%' THEN 'bunny'
        WHEN video_url LIKE '%youtube%' OR video_url LIKE '%youtu.be%' THEN 'youtube'
        WHEN video_url LIKE '%vimeo%' THEN 'vimeo'
        ELSE 'custom'
    END,
    'directUrl', video_url,
    'posterUrl', video_thumbnail_url,
    'duration', video_duration_seconds,
    'settings', jsonb_build_object(
        'autoplay', false,
        'controls', true,
        'responsive', true
    )
)
WHERE video_url IS NOT NULL AND video_url != '';

-- Step 3: Drop old columns (commented out for safety - uncomment after verification)
-- After you verify the migration worked correctly, you can uncomment these lines:

-- ALTER TABLE public.lessons DROP COLUMN IF EXISTS video_url;
-- ALTER TABLE public.lessons DROP COLUMN IF EXISTS video_thumbnail_url;

-- Note: We're keeping video_duration_seconds for now as it's useful for quick queries
-- You can drop it later if you prefer to only use video_config.duration

-- Step 4: Add comment to document the new structure
COMMENT ON COLUMN public.lessons.video_config IS
'JSONB configuration for video content. Structure:
{
  "provider": "bunny" | "youtube" | "vimeo" | "custom",
  "videoId": "string (optional)",
  "libraryId": "string (optional, for Bunny.net)",
  "embedCode": "string (optional)",
  "directUrl": "string (direct video URL)",
  "posterUrl": "string (thumbnail/poster image)",
  "duration": number (seconds),
  "qualities": ["360p", "720p", "1080p"] (optional),
  "subtitles": [{"lang": "en", "url": "https://..."}] (optional),
  "settings": {
    "autoplay": boolean,
    "controls": boolean,
    "responsive": boolean
  }
}';

-- Step 5: Create index for provider lookups (performance optimization)
CREATE INDEX IF NOT EXISTS idx_lessons_video_provider
ON public.lessons ((video_config->>'provider'))
WHERE video_config IS NOT NULL AND video_config != '{}'::jsonb;

-- Step 6: Add check constraint to ensure valid provider values
ALTER TABLE public.lessons
ADD CONSTRAINT check_video_provider
CHECK (
    video_config IS NULL
    OR video_config = '{}'::jsonb
    OR video_config->>'provider' IN ('bunny', 'youtube', 'vimeo', 'custom')
);

-- Verification Query (run this after migration to check results)
-- SELECT
--     id,
--     title,
--     video_config,
--     video_url,  -- Will still show if columns not dropped yet
--     video_duration_seconds
-- FROM public.lessons
-- WHERE video_config IS NOT NULL AND video_config != '{}'::jsonb
-- LIMIT 5;