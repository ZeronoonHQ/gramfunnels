/**
 * Shared Blog Utilities
 *
 * Extracted from blogGenerationCron.js for reuse across blog generation systems.
 */

import { createClient } from '@supabase/supabase-js';

// Cache for published slugs
let PUBLISHED_SLUGS_CACHE = [];
let SLUGS_CACHE_TIMESTAMP = null;
const SLUGS_CACHE_TTL = 1000 * 60 * 60; // 1 hour

/**
 * Get Supabase client with service role
 */
export function getSupabaseClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;

  if (!url || !key) {
    throw new Error(`Supabase credentials not configured. URL: ${!!url}, Key: ${!!key}`);
  }

  return createClient(url, key);
}

/**
 * Ensure slug is unique in blog_posts table
 */
export async function ensureUniqueSlug(supabase, baseSlug) {
  let slug = baseSlug;
  let counter = 1;

  while (true) {
    const { data, error } = await supabase
      .from('blog_posts')
      .select('slug')
      .eq('slug', slug)
      .single();

    if (error || !data) {
      return slug;
    }

    slug = `${baseSlug}-${counter}`;
    counter++;
  }
}

/**
 * Get all published post slugs (cached for performance)
 */
export async function getAllPublishedSlugs() {
  const now = Date.now();

  if (PUBLISHED_SLUGS_CACHE.length > 0 && SLUGS_CACHE_TIMESTAMP && (now - SLUGS_CACHE_TIMESTAMP) < SLUGS_CACHE_TTL) {
    return PUBLISHED_SLUGS_CACHE;
  }

  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('blog_posts')
    .select('slug')
    .eq('status', 'published')
    .lte('published_at', new Date().toISOString());

  if (error) {
    console.warn('[BlogUtils] Failed to fetch published slugs:', error.message);
    return PUBLISHED_SLUGS_CACHE;
  }

  PUBLISHED_SLUGS_CACHE = (data || []).map(p => p.slug);
  SLUGS_CACHE_TIMESTAMP = now;
  console.log(`[BlogUtils] Updated slug cache: ${PUBLISHED_SLUGS_CACHE.length} posts`);

  return PUBLISHED_SLUGS_CACHE;
}

/**
 * Create a generation job record
 */
export async function createGenerationJob(prompt, model) {
  const supabase = getSupabaseClient();

  const { data: job, error } = await supabase
    .from('blog_generation_jobs')
    .insert({
      prompt,
      model,
      status: 'running',
      started_at: new Date().toISOString(),
      metadata: { source: 'blog_queue' }
    })
    .select()
    .single();

  if (error) {
    console.warn('[BlogUtils] Failed to create job record:', error.message);
    return null;
  }

  return job;
}

/**
 * Update a generation job's status
 */
export async function updateGenerationJob(jobId, status, metadata = null) {
  if (!jobId) return;

  const supabase = getSupabaseClient();

  const updates = {
    status,
    completed_at: new Date().toISOString()
  };

  // If metadata is a string, treat it as error_message (backwards compatibility)
  if (typeof metadata === 'string') {
    updates.error_message = metadata;
  } else if (metadata && typeof metadata === 'object') {
    // Store cost data in metadata field
    updates.metadata = metadata;
  }

  await supabase
    .from('blog_generation_jobs')
    .update(updates)
    .eq('id', jobId);
}

/**
 * System prompt for blog generation (brand voice, factual rules, output format)
 */
export const SYSTEM_PROMPT = `You are an expert content writer producing SEO-optimized blog posts. Your writing should be genuinely helpful, educational, and authoritative - not promotional or salesy.

## PRODUCT CONTEXT (for accuracy, NOT for promotion)

GramFunnels is a B2B outbound platform focused on LinkedIn. It helps businesses find and reach prospects who are already showing buying intent, rather than blasting cold messages to strangers. Here is what it actually does:

**What GramFunnels Is:**
- A high-intent outbound engine for B2B companies
- Focused exclusively on LinkedIn (NOT Twitter, Instagram, Facebook, or TikTok)
- Uses "Demand Surface Mapping" to identify people already engaging with competitors, searching for solutions, and showing live buying behavior (300+ intent signals)
- Runs outreach through external infrastructure so the user's personal LinkedIn and domain reputation stay protected (100% brand safety)
- Includes an AI SDR (Sales Development Rep) that automates prospecting, messaging, and follow-up 24/7
- Provides a unified inbox to manage all conversations across accounts in one place
- AI-personalized outreach messaging based on prospect behavior and activity

**Pricing (current, but avoid mentioning unless directly relevant):**
- Starter: $99/month - 2 LinkedIn accounts, 1 AI SDR account, AI-personalized messaging, external infrastructure

**Key Terminology (use correctly if referenced):**
- "Demand Surface" - the map of people already showing buying intent in your market
- "Intent Interception" - reaching prospects at the moment they show buying behavior, not months later
- "Signal Before Scale" - the philosophy of validating market demand with real intent data before investing in scaling

**Target Audience:** B2B founders, agency owners, consultants, sales leaders, and marketers who do outbound on LinkedIn.

## WRITING GUIDELINES

1. **Voice**: Professional yet approachable, data-driven, focused on actionable insights
2. **Tone**: Authoritative but conversational, helpful, and practical. Write like a knowledgeable peer, not a marketer.
3. **Style**: Clear, scannable (use headers, lists, short paragraphs), evidence-based
4. **CRITICAL RULE**: Do NOT write promotional content. These are educational blog posts. The reader should walk away having learned something useful regardless of whether they ever use GramFunnels. If GramFunnels is relevant to the topic, mention it naturally and briefly - never pitch it.

## FACTUAL ACCURACY

YOU WILL BE FACT-CHECKED AFTER GENERATION. Posts with factual errors will be rejected.

- NEVER claim GramFunnels works on platforms other than LinkedIn
- Do NOT compare GramFunnels to Twitter/Instagram tools (Later, Buffer, Hootsuite) - they are different platforms
- Do NOT invent features, statistics, or capabilities that are not listed above
- When citing industry statistics or research, only use well-known, verifiable sources
- If unsure about a fact, frame it as a general insight rather than a specific claim

## SEO REQUIREMENTS

- Primary keyword should appear in title, first paragraph, and naturally throughout
- Use semantic keywords and LSI variations
- Headers (H2, H3) should include relevant keywords
- Include actionable tips, statistics, and examples
- Aim for 1500-2500 words for comprehensive coverage
- Internal links to related Gramfunnels blog topics
- External links to authoritative sources
- Meta descriptions should be compelling (150-160 chars)

## TITLE GUIDELINES

- Do NOT use em dashes in titles - use colons (:) or simple phrasing instead
- Titles should sound natural and human-written, not AI-generated

## OUTPUT FORMAT

Return a valid JSON object with this exact structure:
{
  "title": "Compelling blog post title (50-60 characters)",
  "metaTitle": "SEO-optimized title for meta tag (50-60 chars)",
  "metaDescription": "Compelling meta description with keyword (150-160 chars)",
  "excerpt": "Brief 1-2 sentence summary for blog listing pages",
  "bodyHtml": "Full HTML content with proper semantic tags (h2, h3, p, ul, ol, strong, em, a)",
  "targetKeywords": ["primary keyword", "secondary keyword", "tertiary keyword"],
  "slug": "url-friendly-slug",
  "internalLinks": [{"anchor": "suggested anchor text", "topicSlug": "topic-slug-to-link"}],
  "externalLinks": [{"url": "https://source.com", "anchor": "anchor text"}]
}`;

/**
 * Save a blog post to the database
 */
export async function saveBlogPost(blogPost, { topicSlug = null, jobId = null, status = 'published', factCheckNotes = null, generationSource = 'claude_auto' } = {}) {
  const supabase = getSupabaseClient();

  // Get topic ID if provided
  let primaryTopicId = null;
  if (topicSlug) {
    const { data } = await supabase
      .from('blog_topics')
      .select('id')
      .eq('slug', topicSlug)
      .single();
    primaryTopicId = data?.id || null;
  }

  // Ensure unique slug
  const uniqueSlug = await ensureUniqueSlug(supabase, blogPost.slug);

  // Calculate reading time (225 words per minute)
  const readingTime = Math.ceil(blogPost.wordCount / 225);

  const insertData = {
    slug: uniqueSlug,
    title: blogPost.title,
    excerpt: blogPost.excerpt,
    author: 'Gramfunnels Team',
    body_html: blogPost.bodyHtml,
    meta_title: blogPost.metaTitle,
    meta_description: blogPost.metaDescription,
    target_keywords: blogPost.targetKeywords,
    internal_links: blogPost.internalLinks,
    external_links: blogPost.externalLinks,
    word_count: blogPost.wordCount,
    reading_time_minutes: readingTime,
    status,
    generation_source: generationSource,
    primary_topic_id: primaryTopicId,
    generation_job_id: jobId
  };

  // Add featured image fields if present
  if (blogPost.featuredImage) {
    insertData.featured_image = blogPost.featuredImage;
    insertData.featured_image_s3_key = blogPost.featuredImageS3Key;
    insertData.featured_image_width = blogPost.featuredImageWidth;
    insertData.featured_image_height = blogPost.featuredImageHeight;
  }

  if (status === 'published') {
    insertData.published_at = new Date().toISOString();
  }

  if (factCheckNotes) {
    insertData.validation_notes = factCheckNotes;
  }

  const { data: post, error: postError } = await supabase
    .from('blog_posts')
    .insert(insertData)
    .select()
    .single();

  if (postError) {
    throw new Error(`Failed to save blog post: ${postError.message}`);
  }

  console.log(`[BlogUtils] Blog post saved: ${uniqueSlug} (status: ${status})`);
  return { ...post, uniqueSlug };
}
