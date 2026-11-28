/**
 * Automated Blog Post Generation API
 *
 * Generates SEO-optimized blog posts using Claude API and publishes them
 * automatically. Integrates with content strategy for mixed approach:
 * - 40% keyword-driven
 * - 40% topic rotation
 * - 20% trend-based
 *
 * Triggered by Vercel Cron (hourly) or manual API call
 *
 * Environment variables required:
 *   - ANTHROPIC_API_KEY: Your Claude API key
 *   - SUPABASE_URL: Supabase project URL
 *   - SUPABASE_SERVICE_ROLE_KEY: Supabase service role key
 *   - GOOGLE_SERVICE_ACCOUNT_JSON (optional): For automatic GSC submission
 */

import Anthropic from '@anthropic-ai/sdk';
import { createClient } from '@supabase/supabase-js';
import { processBlogHtml } from './lib/linkValidator.js';

// Import content strategy (note: these are TypeScript modules, need to be compiled or use dynamic import)
// For now, we'll inline the essential logic

const TOPICS = [
  {
    id: 'x-outreach',
    slug: 'x-outreach',
    name: 'X/Twitter Outreach',
    description: 'Cold outreach and lead generation on X (Twitter)',
    keywords: ['twitter cold dm', 'x outreach automation', 'twitter lead generation', 'x dm automation']
  },
  {
    id: 'social-automation',
    slug: 'social-automation',
    name: 'Social Media Automation',
    description: 'Automation tools and strategies for social media marketing',
    keywords: ['social media automation tools', 'automated social posting', 'social media scheduling']
  },
  {
    id: 'social-marketing',
    slug: 'social-marketing',
    name: 'Social Media Marketing',
    description: 'Marketing strategies and best practices for social platforms',
    keywords: ['social media marketing strategy', 'social media roi', 'content marketing social']
  },
  {
    id: 'sales-automation',
    slug: 'sales-automation',
    name: 'Sales Automation',
    description: 'Automating sales processes and workflows',
    keywords: ['sales automation software', 'automated sales funnel', 'crm automation']
  },
  {
    id: 'team-operations',
    slug: 'team-operations',
    name: 'Team Operations',
    description: 'Managing and optimizing team workflows',
    keywords: ['team workflow automation', 'remote team management', 'team collaboration tools']
  },
  {
    id: 'growth-strategy',
    slug: 'growth-strategy',
    name: 'Growth Strategy',
    description: 'Business growth tactics and scaling strategies',
    keywords: ['growth hacking strategies', 'saas growth tactics', 'customer acquisition']
  }
];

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

**SEO Requirements**:
- Primary keyword should appear in title, first paragraph, and naturally throughout
- Use semantic keywords and LSI variations
- Headers (H2, H3) should include relevant keywords
- Include actionable tips, statistics, and examples
- Aim for 1500-2500 words for comprehensive coverage
- Internal links to related Gramfunnels blog topics
- External links to authoritative sources
- Meta descriptions should be compelling (150-160 chars)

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
 * Get all published post slugs and titles for internal linking
 */
async function getPublishedPosts() {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('blog_posts')
    .select('slug, title')
    .eq('status', 'published')
    .lte('published_at', new Date().toISOString())
    .order('published_at', { ascending: false });

  if (error) {
    console.warn('[DB] Failed to fetch published posts for linking:', error.message);
    return { slugs: [], posts: [] };
  }

  return {
    slugs: data.map(p => p.slug),
    posts: data.map(p => ({ slug: p.slug, title: p.title }))
  };
}

/**
 * Get content strategy based on current hour
 */
function getContentStrategy() {
  const hour = new Date().getHours();
  const cyclePosition = hour % 10;

  // 40% keyword-driven
  if (cyclePosition <= 3) {
    const keywordIndex = Math.floor(Math.random() * HIGH_VALUE_KEYWORDS.length);
    const keyword = HIGH_VALUE_KEYWORDS[keywordIndex];
    const topic = TOPICS[hour % TOPICS.length];
    return { type: 'keyword', topic, keywords: [keyword] };
  }

  // 40% topic rotation
  if (cyclePosition <= 7) {
    const topicIndex = Math.floor(hour / 10) % TOPICS.length;
    const topic = TOPICS[topicIndex];
    const keywords = topic.keywords.slice(0, 2);
    return { type: 'topic', topic, keywords };
  }

  // 20% trend-based
  const trendIndex = hour % TREND_PROMPTS.length;
  const trendPrompt = TREND_PROMPTS[trendIndex];
  const topic = TOPICS[hour % TOPICS.length];
  return { type: 'trend', topic, trendPrompt };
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

Return ONLY valid JSON. No markdown code blocks. Ensure all HTML is properly escaped. Aim for 1800-2200 words. Use semantic HTML tags. Include at least 5 H2 sections.`;

  return prompt;
}

/**
 * Generate blog post with Claude API
 */
async function generateWithClaude(strategy, publishedPosts = []) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY not configured');
  }

  const anthropic = new Anthropic({ apiKey });

  const userPrompt = generateUserPrompt(strategy, publishedPosts);

  console.log('[Claude] Generating blog post...');
  console.log('[Claude] Strategy:', strategy.type);
  console.log('[Claude] Topic:', strategy.topic.name);

  const message = await anthropic.messages.create({
    model: 'claude-3-5-sonnet-20241022',
    max_tokens: 4096,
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

  const parsed = JSON.parse(cleaned);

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
 * Get Supabase client
 */
function getSupabaseClient() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error('Supabase credentials not configured');
  }

  return createClient(url, key);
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
    console.warn(`Topic not found: ${topicSlug}`);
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
async function saveBlogPost(blogPost, strategy, jobId) {
  const supabase = getSupabaseClient();

  // Get topic ID
  const primaryTopicId = await getTopicId(supabase, strategy.topic.slug);

  // Ensure unique slug
  const uniqueSlug = await ensureUniqueSlug(supabase, blogPost.slug);

  // Calculate reading time (225 words per minute)
  const readingTime = Math.ceil(blogPost.wordCount / 225);

  // Insert blog post
  const { data: post, error: postError } = await supabase
    .from('blog_posts')
    .insert({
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
      status: 'published',
      generation_source: 'claude_auto',
      published_at: new Date().toISOString(),
      primary_topic_id: primaryTopicId,
      generation_job_id: jobId
    })
    .select()
    .single();

  if (postError) {
    throw new Error(`Failed to save blog post: ${postError.message}`);
  }

  console.log('[DB] Blog post saved:', post.slug);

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
      model: 'claude-3-5-sonnet-20241022',
      status: 'running',
      started_at: new Date().toISOString(),
      metadata: { hour: new Date().getHours() }
    })
    .select()
    .single();

  if (error) {
    console.warn('[DB] Failed to create job record:', error.message);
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
 * Submit to Google Search Console
 */
async function submitToGSC(slug) {
  try {
    // Get the base URL for API calls
    const baseUrl = process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : 'http://localhost:3000';

    const response = await fetch(`${baseUrl}/api/submit-to-gsc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug })
    });

    if (response.ok) {
      console.log('[GSC] URL submitted successfully');
    } else {
      console.warn('[GSC] Submission failed:', await response.text());
    }
  } catch (error) {
    console.warn('[GSC] Non-blocking error:', error.message);
  }
}

/**
 * Main handler
 */
export default async function handler(req, res) {
  console.log('[Generation] Starting automated blog post generation...');

  let job = null;

  try {
    // Get content strategy
    const strategy = getContentStrategy();
    console.log('[Strategy]', strategy);

    // Fetch published posts for internal linking validation
    const { slugs: validSlugs, posts: publishedPosts } = await getPublishedPosts();
    console.log('[Validation] Fetched', validSlugs.length, 'published posts for linking');

    // Create job record
    job = await createGenerationJob(strategy);

    // Generate content with Claude (providing list of valid posts)
    const blogPost = await generateWithClaude(strategy, publishedPosts);
    console.log('[Claude] Generation successful:', blogPost.title);

    // Validate and fix links in generated HTML
    console.log('[Validation] Checking links in generated content...');
    const { html: validatedHtml, report } = await processBlogHtml(
      blogPost.bodyHtml,
      validSlugs,
      true // Validate external links
    );

    // Log validation results
    if (report.brokenInternal.length > 0 || report.brokenExternal.length > 0) {
      console.warn('[Validation] Found broken links:');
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
      console.log('[Validation] Broken links removed from content');
    } else {
      console.log('[Validation] ✓ All links valid');
    }

    // Use validated HTML
    blogPost.bodyHtml = validatedHtml;

    // Save to database
    const savedPost = await saveBlogPost(blogPost, strategy, job?.id);
    console.log('[DB] Post published:', savedPost.uniqueSlug);

    // Update job status
    await updateGenerationJob(job?.id, 'succeeded');

    // Submit to Google Search Console (non-blocking)
    submitToGSC(savedPost.uniqueSlug).catch(err =>
      console.warn('[GSC] Background submission error:', err)
    );

    // Return success
    return res.status(200).json({
      success: true,
      post: {
        slug: savedPost.uniqueSlug,
        title: blogPost.title,
        url: `https://gramfunnels.com/blog/${savedPost.uniqueSlug}`,
        wordCount: blogPost.wordCount,
        strategy: strategy.type
      }
    });

  } catch (error) {
    console.error('[Generation] Error:', error);

    // Update job status
    await updateGenerationJob(job?.id, 'failed', error.message);

    return res.status(500).json({
      success: false,
      error: error.message
    });
  }
}
