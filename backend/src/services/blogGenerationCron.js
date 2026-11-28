/**
 * Automated Blog Post Generation Cron Service
 *
 * Generates SEO-optimized blog posts using Claude API and publishes them
 * automatically on an hourly schedule.
 *
 * Environment variables required:
 *   - ANTHROPIC_API_KEY: Your Claude API key
 *   - SUPABASE_URL: Supabase project URL
 *   - SUPABASE_SERVICE_ROLE_KEY: Supabase service role key
 */

import cron from 'node-cron';
import { createClient } from '@supabase/supabase-js';
import { submitBlogPostToGoogle } from './googleSearchConsole.js';
import { processBlogHtml } from '../lib/linkValidator.js';
import { factCheckBlogPost } from '../lib/aiFactChecker.js';
import { submitToAllSearchEngines } from './indexingMonitor.js';
import { createClaudeClient } from '../lib/bedrockClient.js';

// Topics cache - refreshed periodically
let TOPICS_CACHE = [];
let TOPICS_LAST_FETCHED = null;
const TOPICS_CACHE_TTL = 1000 * 60 * 60; // 1 hour

/**
 * Fetch all topics from database
 */
async function fetchTopicsFromDatabase() {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('blog_topics')
    .select('id, slug, name, description, keywords')
    .order('name', { ascending: true });

  if (error) {
    console.error('[Blog Cron] Failed to fetch topics:', error.message);
    // Return fallback topics if database fails
    return [
      {
        id: 'social-automation',
        slug: 'social-automation',
        name: 'Social Media Automation',
        description: 'Automation tools and strategies for social media marketing',
        keywords: ['social media automation tools', 'automated social posting', 'social media scheduling']
      }
    ];
  }

  return data || [];
}

/**
 * Get topics with caching
 */
async function getTopics() {
  const now = Date.now();

  // Check if cache is valid
  if (TOPICS_CACHE.length > 0 && TOPICS_LAST_FETCHED && (now - TOPICS_LAST_FETCHED) < TOPICS_CACHE_TTL) {
    return TOPICS_CACHE;
  }

  // Fetch fresh topics
  console.log('[Blog Cron] Fetching topics from database...');
  TOPICS_CACHE = await fetchTopicsFromDatabase();
  TOPICS_LAST_FETCHED = now;
  console.log(`[Blog Cron] Loaded ${TOPICS_CACHE.length} topics from database`);

  return TOPICS_CACHE;
}

/**
 * Fetch recent blog posts to avoid duplicates
 */
async function getRecentPosts(days = 30) {
  const supabase = getSupabaseClient();

  const since = new Date();
  since.setDate(since.getDate() - days);

  const { data, error } = await supabase
    .from('blog_posts')
    .select('title, slug, target_keywords, created_at, primary_topic_id')
    .gte('created_at', since.toISOString())
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[Blog Cron] Failed to fetch recent posts:', error.message);
    return [];
  }

  return data || [];
}

// Cache for published slugs (refreshed every hour)
let PUBLISHED_SLUGS_CACHE = [];
let SLUGS_CACHE_TIMESTAMP = null;
const SLUGS_CACHE_TTL = 1000 * 60 * 60; // 1 hour

/**
 * Get all published post slugs (cached for performance at scale)
 */
async function getAllPublishedSlugs() {
  const now = Date.now();

  // Return cached slugs if valid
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
    console.warn('[Blog Cron] Failed to fetch published slugs:', error.message);
    return PUBLISHED_SLUGS_CACHE; // Return stale cache on error
  }

  PUBLISHED_SLUGS_CACHE = (data || []).map(p => p.slug);
  SLUGS_CACHE_TIMESTAMP = now;
  console.log(`[Blog Cron] Updated slug cache: ${PUBLISHED_SLUGS_CACHE.length} posts`);

  return PUBLISHED_SLUGS_CACHE;
}

/**
 * Get relevant published posts for Claude prompt (smart sampling for 5K+ post scale)
 * Returns only ~50 most relevant posts to keep prompt size small
 * But validates against ALL published posts
 */
async function getRelevantPublishedPosts(topicId, limit = 50) {
  const supabase = getSupabaseClient();

  // Get recent posts from same topic (more relevant for internal linking)
  const { data: topicPosts, error: topicError } = await supabase
    .from('blog_posts')
    .select('slug, title, primary_topic_id')
    .eq('status', 'published')
    .eq('primary_topic_id', topicId)
    .lte('published_at', new Date().toISOString())
    .order('published_at', { ascending: false })
    .limit(25); // Top 25 from same topic

  if (topicError) {
    console.warn('[Blog Cron] Failed to fetch topic posts:', topicError.message);
  }

  // Get overall recent posts
  const { data: recentPosts, error: recentError } = await supabase
    .from('blog_posts')
    .select('slug, title')
    .eq('status', 'published')
    .lte('published_at', new Date().toISOString())
    .order('published_at', { ascending: false })
    .limit(35); // Top 35 overall

  if (recentError) {
    console.warn('[Blog Cron] Failed to fetch recent posts:', recentError.message);
  }

  // Combine and dedupe
  const combined = [...(topicPosts || []), ...(recentPosts || [])];
  const uniqueMap = new Map();
  combined.forEach(post => {
    if (!uniqueMap.has(post.slug)) {
      uniqueMap.set(post.slug, { slug: post.slug, title: post.title });
    }
  });

  const uniquePosts = Array.from(uniqueMap.values()).slice(0, limit);

  // Get ALL slugs for validation (cached)
  const allSlugs = await getAllPublishedSlugs();

  return {
    slugs: allSlugs, // Validate against ALL posts
    posts: uniquePosts // But only send ~50 to Claude
  };
}

/**
 * Build dynamic keyword pool from all topics
 */
async function buildKeywordPool() {
  const topics = await getTopics();
  const allKeywords = new Set();

  // Extract keywords from each topic
  topics.forEach(topic => {
    if (topic.keywords && Array.isArray(topic.keywords)) {
      topic.keywords.forEach(kw => allKeywords.add(kw));
    }
  });

  // Also add high-value keywords
  HIGH_VALUE_KEYWORDS.forEach(kw => allKeywords.add(kw));

  const keywordArray = Array.from(allKeywords);
  console.log(`[Blog Cron] Built keyword pool with ${keywordArray.length} unique keywords`);

  return keywordArray;
}

/**
 * Use AI to check if proposed topic/keyword is too similar to recent posts
 */
async function checkUniqueness(proposedKeyword, proposedTopic, recentPosts) {
  if (recentPosts.length === 0) {
    return { isUnique: true, reason: 'No recent posts to compare' };
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey && process.env.USE_AWS_BEDROCK !== 'true') {
    console.warn('[Blog Cron] No API key for uniqueness check, skipping');
    return { isUnique: true, reason: 'No API key' };
  }

  const anthropic = await createClaudeClient();

  // Prepare recent posts summary
  const recentTitles = recentPosts.slice(0, 20).map(p => p.title).join('\n- ');

  const prompt = `You are a content uniqueness checker. I'm about to write a blog post with this keyword: "${proposedKeyword}" for topic category: "${proposedTopic.name}".

Recent posts published in last 30 days:
- ${recentTitles}

Question: Would this new post be too similar to any recent post?

Reply with ONLY valid JSON:
{
  "isUnique": true/false,
  "reason": "brief explanation"
}`;

  try {
    const message = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 200,
      messages: [{ role: 'user', content: prompt }]
    });

    const responseText = message.content[0].text.trim();
    const result = JSON.parse(responseText);

    console.log(`[Blog Cron] Uniqueness check: ${result.isUnique ? 'UNIQUE' : 'DUPLICATE'} - ${result.reason}`);
    return result;
  } catch (error) {
    console.error('[Blog Cron] Uniqueness check failed:', error.message);
    return { isUnique: true, reason: 'Check failed, proceeding anyway' };
  }
}

const HIGH_VALUE_KEYWORDS = [
  'marketing automation best practices 2025',
  'how to automate social media outreach',
  'ai tools for social media marketing',
  'automated lead generation strategies',
  'twitter automation tools that work',
  'linkedin outreach automation guide',
  'best social media automation tools 2025',
  'cold outreach that actually works',
  'increase social media engagement automatically',
  'automate sales without losing personalization'
];

const TREND_PROMPTS = [
  'Latest changes to Twitter/X API policies and how they affect automation',
  'New AI features in social media marketing tools',
  'Recent case studies of successful cold outreach campaigns',
  'Emerging social platforms for B2B lead generation',
  'Latest compliance updates for social media automation'
];

const SYSTEM_PROMPT = `You are an expert content writer for Gramfunnels, a social media automation and outreach platform. Your task is to write SEO-optimized blog posts that:

1. **Brand Voice**: Professional yet approachable, data-driven, focused on actionable insights
2. **Target Audience**: B2B marketers, sales teams, social media managers, entrepreneurs
3. **Tone**: Authoritative but conversational, helpful, and practical
4. **Style**: Clear, scannable (use headers, lists, short paragraphs), evidence-based

**CRITICAL: Factual Accuracy Requirements**:
⚠️ YOU WILL BE FACT-CHECKED AFTER GENERATION. Posts with factual errors will be rejected.

**Platform Accuracy**:
- GramFunnels is a TWITTER/X outreach automation tool (NOT Instagram, Facebook, LinkedIn, or TikTok)
- NEVER describe GramFunnels as an "Instagram tool" or "Instagram automation"
- ONLY compare GramFunnels to other Twitter/X tools (e.g., Drippi is also for Twitter/X)
- Do NOT compare GramFunnels to Instagram tools (Later, Buffer, Hootsuite) - they are different platforms
- You may mention "expanding to other platforms soon" but do NOT claim we support platforms we don't

**Pricing & Features**:
- AVOID specific pricing (it changes frequently) - prefer: "free trial available", "flexible pricing", "multiple pricing tiers"
- IF you must mention pricing: ONLY use "$49/account" - NEVER "$49/month", "$49/user/month", "$99/month", or "$99/user/month"
- Common errors to avoid: "$99/user/month" (WRONG!), "$49/month" (WRONG format - missing /account)
- ONLY claim features GramFunnels actually has: Twitter/X DM automation, lead generation with keyword targeting, automated DM sending, AI-powered features, done-for-you service, proxy infrastructure, rate limiting
- Do NOT claim features we don't have or make up capabilities

**Competitor Mentions**:
- ONLY compare to same-platform competitors (Twitter/X automation tools)
- Drippi: Twitter/X tool (valid comparison)
- Later, Buffer, Hootsuite: Multi-platform/Instagram tools (INVALID comparisons - different category)
- Never present GramFunnels as an "alternative" to Instagram-focused tools

**Why This Matters**:
Factual errors destroy credibility and trust. Quality > Quantity. We are not a joke.

**SEO Requirements**:
- Primary keyword should appear in title, first paragraph, and naturally throughout
- Use semantic keywords and LSI variations
- Headers (H2, H3) should include relevant keywords
- Include actionable tips, statistics, and examples
- Aim for 1500-2500 words for comprehensive coverage
- Internal links to related Gramfunnels blog topics
- External links to authoritative sources
- Meta descriptions should be compelling (150-160 chars)

**Title Guidelines**:
- Do NOT use em dashes (—) in titles - use colons (:) or simple phrasing instead
- Titles should sound natural and human-written, not AI-generated
- Avoid overly formulaic patterns like "Topic: Subtitle" or "Topic — Subtitle"
- Examples of good titles: "How to Automate Sales Without Losing Personalization" or "Social Media Automation Best Practices for 2025"

**Output Format**: Return a valid JSON object with this exact structure:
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
 * Get Supabase client
 */
function getSupabaseClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;

  if (!url || !key) {
    console.error('[Blog Cron] Missing credentials:', {
      hasUrl: !!url,
      hasServiceRoleKey: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
      hasServiceKey: !!process.env.SUPABASE_SERVICE_KEY
    });
    throw new Error(`Supabase credentials not configured. URL: ${!!url}, Key: ${!!key}`);
  }

  return createClient(url, key);
}

/**
 * Get content strategy based on current hour and randomization
 * WITH duplicate detection and retry logic
 */
async function getContentStrategy() {
  const now = new Date();
  const hour = now.getHours();
  const cyclePosition = hour % 10;

  // Fetch topics from database
  const topics = await getTopics();

  if (topics.length === 0) {
    throw new Error('No topics found in database. Please add topics to blog_topics table.');
  }

  // Fetch recent posts for duplicate detection
  const recentPosts = await getRecentPosts(30);
  console.log(`[Blog Cron] Checking against ${recentPosts.length} recent posts for duplicates`);

  // Build dynamic keyword pool from all topics
  const keywordPool = await buildKeywordPool();
  console.log(`[Blog Cron] Using keyword pool with ${keywordPool.length} keywords`);

  // Retry up to 3 times to find unique content strategy
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    console.log(`[Blog Cron] Content strategy attempt ${attempt}/${maxAttempts}`);

    let strategy;

    // 40% keyword-driven
    if (cyclePosition <= 3) {
      const keywordIndex = Math.floor(Math.random() * keywordPool.length);
      const keyword = keywordPool[keywordIndex];
      // Rotate through topics based on keyword index to ensure variety
      const topic = topics[keywordIndex % topics.length];
      strategy = { type: 'keyword', topic, keywords: [keyword] };
    }
    // 40% topic rotation
    else if (cyclePosition <= 7) {
      // Use hour to cycle through topics sequentially
      const topicIndex = (hour + attempt - 1) % topics.length; // Add attempt offset for variety
      const topic = topics[topicIndex];
      const keywords = topic.keywords?.slice(0, 2) || [];
      strategy = { type: 'topic', topic, keywords };
    }
    // 20% trend-based
    else {
      const trendIndex = hour % TREND_PROMPTS.length;
      const trendPrompt = TREND_PROMPTS[trendIndex];
      // Use different rotation for trend topics
      const topic = topics[(hour + 3 + attempt - 1) % topics.length]; // Offset by 3 for variety
      strategy = { type: 'trend', topic, trendPrompt };
    }

    // Check uniqueness with AI
    const primaryKeyword = strategy.keywords?.[0] || strategy.trendPrompt || strategy.topic.name;
    const uniquenessCheck = await checkUniqueness(primaryKeyword, strategy.topic, recentPosts);

    if (uniquenessCheck.isUnique) {
      console.log(`[Blog Cron] ✓ Strategy approved: ${primaryKeyword} (${uniquenessCheck.reason})`);
      return strategy;
    }

    console.warn(`[Blog Cron] ✗ Strategy rejected: ${primaryKeyword} (${uniquenessCheck.reason})`);

    // If we've exhausted attempts, use the last strategy anyway with warning
    if (attempt === maxAttempts) {
      console.warn('[Blog Cron] ⚠ Max attempts reached, proceeding with last strategy despite similarity');
      return strategy;
    }
  }
}

/**
 * Generate user prompt based on strategy
 */
function generateUserPrompt(strategy, publishedPosts = []) {
  const { type, topic, keywords, trendPrompt } = strategy;

  let prompt = '';

  if (type === 'keyword') {
    prompt = `Write a comprehensive blog post optimized for the keyword: "${keywords[0]}"

**Primary Keyword**: ${keywords[0]}
**Topic Category**: ${topic.name}
**Topic Description**: ${topic.description}

The post should target the primary keyword naturally, answer common questions, provide actionable strategies, include 2-3 internal links to related topics, cite 3-5 external authoritative sources, and use real-world examples with statistics.`;
  } else if (type === 'topic') {
    prompt = `Write an in-depth blog post about ${topic.name}.

**Topic**: ${topic.name}
**Description**: ${topic.description}
**Target Keywords**: ${keywords.join(', ')}

Provide a complete guide with specific tactics, 2-3 internal links, 4-6 external sources, data and statistics, and practical examples.`;
  } else {
    prompt = `Write a timely blog post about: ${trendPrompt}

**Trending Topic**: ${trendPrompt}
**Related Category**: ${topic.name}

Explain the trend, analyze implications, provide actionable recommendations, include 2-3 internal links and 5-7 external sources.`;
  }

  prompt += `\n\n**Internal Linking Instructions**:
${publishedPosts.length > 0 ? `ONLY link to the following existing blog posts (use format: /blog/{slug}):
${publishedPosts.map(p => `- /blog/${p.slug} - "${p.title}"`).join('\n')}

Do NOT create links to posts that are not in this list.` : 'No existing posts available for internal linking yet.'}

IMPORTANT: Return ONLY valid JSON. No markdown code blocks.
- Properly escape all quotes and special characters in JSON strings
- Use \\\" for quotes inside string values
- Use \\\\ for backslashes
- Ensure all HTML is properly formatted
- Aim for 1800-2200 words
- Use semantic HTML tags
- Include at least 5 H2 sections`;

  return prompt;
}

/**
 * Generate blog post with Claude API
 */
async function generateWithClaude(strategy, publishedPosts = []) {
  const anthropic = await createClaudeClient();

  const userPrompt = generateUserPrompt(strategy, publishedPosts);

  console.log('[Blog Cron] Generating blog post...');
  console.log('[Blog Cron] Strategy:', strategy.type);
  console.log('[Blog Cron] Topic:', strategy.topic.name);

  const message = await anthropic.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 8000, // Increased for longer blog posts (1800-2200 words)
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: userPrompt
      }
    ]
  });

  const responseText = message.content[0].text;

  // Parse and validate response
  let cleaned = responseText.trim();
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
  }

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (parseError) {
    console.error('[Blog Cron] JSON parse error:', parseError.message);
    console.error('[Blog Cron] Response length:', cleaned.length);
    console.error('[Blog Cron] Response preview:', cleaned.substring(0, 500));

    // Try to fix common JSON issues
    let fixed = cleaned
      // Fix unescaped quotes in content (common issue)
      .replace(/([^\\])"/g, (match, p1) => {
        // This is a simple heuristic - might need refinement
        return match;
      });

    try {
      parsed = JSON.parse(fixed);
      console.log('[Blog Cron] Successfully parsed after attempted fix');
    } catch (secondError) {
      throw new Error(`Failed to parse JSON response: ${parseError.message}. Response preview: ${cleaned.substring(0, 200)}`);
    }
  }

  // Replace em dashes with regular dashes throughout all text content
  const cleanEmDashes = (text) => {
    if (!text) return text;
    return text.replace(/—/g, '-').replace(/–/g, '-'); // Replace em dash and en dash with regular dash
  };

  // Clean em dashes from all text fields
  parsed.title = cleanEmDashes(parsed.title);
  parsed.metaTitle = cleanEmDashes(parsed.metaTitle);
  parsed.metaDescription = cleanEmDashes(parsed.metaDescription);
  parsed.excerpt = cleanEmDashes(parsed.excerpt);
  parsed.bodyHtml = cleanEmDashes(parsed.bodyHtml);

  // Calculate word count
  const textContent = parsed.bodyHtml.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  const wordCount = textContent.trim().split(/\s+/).length;

  return {
    ...parsed,
    wordCount,
    targetKeywords: parsed.targetKeywords || [],
    internalLinks: parsed.internalLinks || [],
    externalLinks: parsed.externalLinks || []
  };
}

/**
 * Get primary topic ID from slug
 */
async function getTopicId(supabase, topicSlug) {
  const { data, error } = await supabase
    .from('blog_topics')
    .select('id')
    .eq('slug', topicSlug)
    .single();

  if (error || !data) {
    console.warn(`[Blog Cron] Topic not found: ${topicSlug}`);
    return null;
  }

  return data.id;
}

/**
 * Check if slug already exists
 */
async function ensureUniqueSlug(supabase, baseSlug) {
  let slug = baseSlug;
  let counter = 1;

  while (true) {
    const { data, error } = await supabase
      .from('blog_posts')
      .select('slug')
      .eq('slug', slug)
      .single();

    if (error || !data) {
      // Slug is available
      return slug;
    }

    // Slug exists, try with counter
    slug = `${baseSlug}-${counter}`;
    counter++;
  }
}

/**
 * Save blog post to database
 */
async function saveBlogPost(blogPost, strategy, jobId, status = 'published', factCheckNotes = null) {
  const supabase = getSupabaseClient();

  // Get topic ID
  const primaryTopicId = await getTopicId(supabase, strategy.topic.slug);

  // Ensure unique slug
  const uniqueSlug = await ensureUniqueSlug(supabase, blogPost.slug);

  // Calculate reading time (225 words per minute)
  const readingTime = Math.ceil(blogPost.wordCount / 225);

  // Prepare insert data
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
    status: status, // Use provided status (published or needs_review)
    generation_source: 'claude_auto',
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

  // Only set published_at if actually publishing
  if (status === 'published') {
    insertData.published_at = new Date().toISOString();
  }

  // Add fact-check notes if provided (stored in metadata or notes field if exists)
  if (factCheckNotes) {
    // Store in internal_links field as metadata (or create separate field in migration)
    insertData.validation_notes = factCheckNotes;
  }

  // Insert blog post
  const { data: post, error: postError } = await supabase
    .from('blog_posts')
    .insert(insertData)
    .select()
    .single();

  if (postError) {
    throw new Error(`Failed to save blog post: ${postError.message}`);
  }

  console.log(`[Blog Cron] Blog post saved with status: ${status}`, post.slug);

  return { ...post, uniqueSlug };
}

/**
 * Create generation job record
 */
async function createGenerationJob(strategy) {
  const supabase = getSupabaseClient();

  const { data: job, error } = await supabase
    .from('blog_generation_jobs')
    .insert({
      prompt: {
        strategy: strategy.type,
        topic: strategy.topic.slug,
        keywords: strategy.keywords || [],
        trendPrompt: strategy.trendPrompt || null
      },
      model: 'claude-haiku-4-5-20251001',
      status: 'running',
      started_at: new Date().toISOString(),
      metadata: { hour: new Date().getHours() }
    })
    .select()
    .single();

  if (error) {
    console.warn('[Blog Cron] Failed to create job record:', error.message);
    return null;
  }

  return job;
}

/**
 * Update generation job status
 */
async function updateGenerationJob(jobId, status, errorMessage = null) {
  if (!jobId) return;

  const supabase = getSupabaseClient();

  const updates = {
    status,
    completed_at: new Date().toISOString()
  };

  if (errorMessage) {
    updates.error_message = errorMessage;
  }

  await supabase
    .from('blog_generation_jobs')
    .update(updates)
    .eq('id', jobId);
}

/**
 * Main blog generation function
 */
async function generateBlogPost() {
  console.log('[Blog Cron] Starting automated blog post generation...');

  let job = null;

  try {
    // Get content strategy
    const strategy = await getContentStrategy();
    console.log('[Blog Cron] Strategy:', strategy);

    // Fetch relevant published posts for internal linking (smart sampling for 5K+ scale)
    const primaryTopicId = await getTopicId(getSupabaseClient(), strategy.topic.slug);
    const { slugs: validSlugs, posts: publishedPosts } = await getRelevantPublishedPosts(primaryTopicId);
    console.log(`[Blog Cron] Fetched ${validSlugs.length} total posts, sending ${publishedPosts.length} relevant posts to Claude`);

    // Create job record
    job = await createGenerationJob(strategy);

    // Generate content with Claude (providing list of valid posts)
    const blogPost = await generateWithClaude(strategy, publishedPosts);
    console.log('[Blog Cron] Generation successful:', blogPost.title);

    // Validate and fix links in generated HTML
    console.log('[Blog Cron] Checking links in generated content...');
    const { html: validatedHtml, report } = await processBlogHtml(
      blogPost.bodyHtml,
      validSlugs,
      false // Skip external validation during generation (too slow at scale - run separately)
    );

    // Log validation results
    if (report.brokenInternal.length > 0 || report.brokenExternal.length > 0) {
      console.warn('[Blog Cron] Found broken links:');
      if (report.brokenInternal.length > 0) {
        console.warn('  - Internal:', report.brokenInternal.length);
        report.brokenInternal.forEach(link => {
          console.warn(`    ✗ ${link.href} ("${link.text}")`);
        });
      }
      if (report.brokenExternal.length > 0) {
        console.warn('  - External:', report.brokenExternal.length);
        report.brokenExternal.forEach(link => {
          console.warn(`    ✗ ${link.href} [${link.error}]`);
        });
      }
      console.log('[Blog Cron] Broken links removed from content');
    } else {
      console.log('[Blog Cron] ✓ All links valid');
    }

    // Use validated HTML
    blogPost.bodyHtml = validatedHtml;

    // Fact-check blog content for accuracy
    console.log('[Blog Cron] Fact-checking content for accuracy...');
    const factCheckResult = await factCheckBlogPost(
      blogPost.title,
      blogPost.bodyHtml
    );

    // Determine if we should publish based on fact-check
    let postStatus = 'published';
    let factCheckNotes = null;

    if (!factCheckResult.valid) {
      if (factCheckResult.action === 'reject') {
        console.error('[Blog Cron] ❌ REJECTED: Too many factual errors');
        factCheckResult.errors.forEach((error, i) => {
          console.error(`  ${i + 1}. [${error.severity}] ${error.claim}`);
          console.error(`     → ${error.issue}`);
        });

        // Mark as needs review instead of publishing
        postStatus = 'needs_review';
        factCheckNotes = {
          reason: 'Failed fact-check validation',
          errors: factCheckResult.errors,
          totalErrors: factCheckResult.totalErrors
        };

        console.log('[Blog Cron] Post will be saved as needs_review for human review');

      } else if (factCheckResult.action === 'needs_review') {
        console.warn('[Blog Cron] ⚠️  Minor factual issues detected:');
        factCheckResult.errors.forEach((error, i) => {
          console.warn(`  ${i + 1}. [${error.severity}] ${error.claim}`);
          console.warn(`     → ${error.issue}`);
        });

        // Mark for review
        postStatus = 'needs_review';
        factCheckNotes = {
          reason: 'Minor factual issues need review',
          errors: factCheckResult.errors,
          totalErrors: factCheckResult.totalErrors
        };

        console.log('[Blog Cron] Post will be saved as needs_review');
      }
    } else {
      console.log('[Blog Cron] ✓ Fact-check passed - all claims accurate');
    }

    // Save to database (with appropriate status)
    const savedPost = await saveBlogPost(blogPost, strategy, job?.id, postStatus, factCheckNotes);
    console.log('[Blog Cron] Post published:', savedPost.uniqueSlug);
    console.log('[Blog Cron] URL: https://gramfunnels.com/blog/' + savedPost.uniqueSlug);

    // Submit to all search engines (Google Indexing API, IndexNow, Sitemap Ping)
    // Only submit if status is 'published', skip if needs_review
    if (postStatus === 'published') {
      try {
        console.log('[Blog Cron] Submitting to all search engines...');
        const indexingResults = await submitToAllSearchEngines(savedPost.uniqueSlug, savedPost.id);

        const successCount = [
          indexingResults.google.success,
          indexingResults.indexNow.success,
          indexingResults.sitemapPing.success
        ].filter(Boolean).length;

        console.log(`[Blog Cron] ✓ Indexing complete: ${successCount}/3 services succeeded`);

        if (!indexingResults.google.success) {
          console.warn('[Blog Cron] ⚠ Google Indexing API failed:', indexingResults.google.error);
        }
        if (!indexingResults.indexNow.success) {
          console.warn('[Blog Cron] ⚠ IndexNow failed:', indexingResults.indexNow.error);
        }
        if (!indexingResults.sitemapPing.success) {
          console.warn('[Blog Cron] ⚠ Sitemap ping failed:', indexingResults.sitemapPing.error);
        }
      } catch (indexingError) {
        console.warn('[Blog Cron] ⚠ Indexing error (non-critical):', indexingError.message);
      }
    } else {
      console.log('[Blog Cron] Skipping search engine submission - post status is', postStatus);
    }

    // Update job status
    await updateGenerationJob(job?.id, 'succeeded');

    console.log('[Blog Cron] ✓ Blog post generation completed successfully');
  } catch (error) {
    console.error('[Blog Cron] Error:', error.message);

    // Update job status
    await updateGenerationJob(job?.id, 'failed', error.message);
  }
}

/**
 * Initialize and start the cron job
 */
export function startBlogGenerationCron() {
  // Run every hour at the top of the hour (0 * * * *)
  const cronSchedule = '0 * * * *';

  console.log('[Blog Cron] Initializing hourly blog generation cron...');
  console.log('[Blog Cron] Schedule:', cronSchedule, '(every hour)');

  const task = cron.schedule(cronSchedule, async () => {
    await generateBlogPost();
  }, {
    scheduled: true,
    timezone: "America/New_York" // Adjust to your preferred timezone
  });

  console.log('[Blog Cron] ✓ Cron job started successfully');

  return task;
}

/**
 * Manual trigger function (for API endpoint or testing)
 */
export async function manualTriggerBlogGeneration() {
  console.log('[Blog Cron] Manual trigger requested');
  await generateBlogPost();
}