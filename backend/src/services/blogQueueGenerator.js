/**
 * Blog Queue Generator Service
 *
 * Generates high-quality blog posts from the keyword queue using Claude Sonnet 4.5.
 * Runs on a cron schedule to process pending queue items.
 * Admin pastes keywords into the queue, cron generates posts, admin reviews later.
 */

import cron from 'node-cron';
import {
  getSupabaseClient,
  ensureUniqueSlug,
  getAllPublishedSlugs,
  createGenerationJob,
  updateGenerationJob,
  saveBlogPost,
  SYSTEM_PROMPT
} from './blogUtils.js';
import { processBlogHtml } from '../lib/linkValidator.js';
import { factCheckBlogPost } from '../lib/aiFactChecker.js';
import { submitToAllSearchEngines } from './indexingMonitor.js';
import { createClaudeClient } from '../lib/bedrockClient.js';
import { generateFeaturedImage } from '../lib/imageGenerator.js';
import { calculateClaudeCost, calculateImageCost, formatCost } from '../lib/costTracker.js';

/**
 * Find semantically similar posts for internal linking
 * Uses keyword-relevance matching instead of topic-ID-based approach
 */
export async function findSemanticallySimilarPosts(primaryKeyword, secondaryKeywords = []) {
  const supabase = getSupabaseClient();
  const allKeywords = [primaryKeyword, ...secondaryKeywords].filter(Boolean);

  // Search blog_posts where title matches any keywords (ilike)
  const titleMatchPromises = allKeywords.map(keyword =>
    supabase
      .from('blog_posts')
      .select('slug, title, target_keywords')
      .eq('status', 'published')
      .ilike('title', `%${keyword}%`)
      .limit(20)
  );

  // Also get recent published posts
  const recentPromise = supabase
    .from('blog_posts')
    .select('slug, title, target_keywords')
    .eq('status', 'published')
    .lte('published_at', new Date().toISOString())
    .order('published_at', { ascending: false })
    .limit(30);

  const results = await Promise.all([...titleMatchPromises, recentPromise]);

  // Combine all posts and deduplicate
  const postMap = new Map();

  results.forEach(({ data }) => {
    (data || []).forEach(post => {
      if (!postMap.has(post.slug)) {
        postMap.set(post.slug, { ...post, score: 0 });
      }
    });
  });

  // Score by keyword relevance
  for (const [slug, post] of postMap) {
    for (const keyword of allKeywords) {
      const kw = keyword.toLowerCase();

      // Title match = 3 points
      if (post.title && post.title.toLowerCase().includes(kw)) {
        post.score += 3;
      }

      // target_keywords match = 2 points
      if (post.target_keywords && Array.isArray(post.target_keywords)) {
        for (const tk of post.target_keywords) {
          if (tk.toLowerCase().includes(kw) || kw.includes(tk.toLowerCase())) {
            post.score += 2;
            break;
          }
        }
      }
    }
  }

  // Sort by relevance score descending, return top 50
  const sorted = Array.from(postMap.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 50)
    .map(({ slug, title }) => ({ slug, title }));

  console.log(`[BlogQueue] Found ${sorted.length} relevant posts for internal linking`);
  return sorted;
}

/**
 * Build the user prompt from structured queue item input
 */
function buildQueuePrompt(queueItem, internalLinkPosts) {
  const { primary_keyword, secondary_keywords, outline, questions, instructions } = queueItem;

  let prompt = `Write a comprehensive, high-quality blog post optimized for the keyword: "${primary_keyword}"

**Primary Keyword**: ${primary_keyword}`;

  if (secondary_keywords && secondary_keywords.length > 0) {
    prompt += `\n**Secondary Keywords**: ${secondary_keywords.join(', ')}`;
  }

  if (outline) {
    prompt += `\n\n**Outline / Heading Structure**:\n${outline}`;
  }

  if (questions) {
    prompt += `\n\n**Questions This Post Should Answer**:\n${questions}`;
  }

  if (instructions) {
    prompt += `\n\n**Additional Instructions**:\n${instructions}`;
  }

  prompt += `\n\n**Internal Linking Instructions**:
${internalLinkPosts.length > 0 ? `ONLY link to the following existing blog posts (use format: /blog/{slug}):
${internalLinkPosts.map(p => `- /blog/${p.slug} - "${p.title}"`).join('\n')}

Do NOT create links to posts that are not in this list.` : 'No existing posts available for internal linking yet.'}

IMPORTANT: Return ONLY valid JSON. No markdown code blocks.
- Properly escape all quotes and special characters in JSON strings
- Ensure all HTML is properly formatted
- Aim for 1800-2500 words
- Use semantic HTML tags
- Include at least 5 H2 sections
- Make every section substantive and actionable`;

  return prompt;
}

/**
 * Main function: generate a blog post from a queue item
 */
export async function generateFromQueue(queueItem) {
  const supabase = getSupabaseClient();
  const queueId = queueItem.id;

  console.log(`[BlogQueue] Starting generation for: "${queueItem.primary_keyword}"`);

  try {
    // Step 1: Update queue item status to 'generating'
    await supabase
      .from('blog_keyword_queue')
      .update({ status: 'generating', updated_at: new Date().toISOString() })
      .eq('id', queueId);

    // Step 2: Create generation job record
    const job = await createGenerationJob(
      {
        source: 'keyword_queue',
        queueId,
        primaryKeyword: queueItem.primary_keyword,
        secondaryKeywords: queueItem.secondary_keywords || []
      },
      'claude-sonnet-4-5-20250929'
    );

    // Step 3: Find semantically relevant posts for internal linking
    const internalLinkPosts = await findSemanticallySimilarPosts(
      queueItem.primary_keyword,
      queueItem.secondary_keywords || []
    );

    // Get all slugs for link validation
    const allSlugs = await getAllPublishedSlugs();

    // Step 4: Build prompt and call Claude Sonnet 4.5
    const claude = await createClaudeClient();
    const userPrompt = buildQueuePrompt(queueItem, internalLinkPosts);

    console.log('[BlogQueue] Calling Claude Sonnet 4.5...');
    const message = await claude.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 16000,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userPrompt }]
    });

    const responseText = message.content[0].text;

    // Track costs for main generation
    const mainGenerationCost = calculateClaudeCost(
      'claude-sonnet-4-5-20250929',
      message.usage.input_tokens,
      message.usage.output_tokens
    );
    console.log(`[BlogQueue] Main generation cost: ${formatCost(mainGenerationCost)} (${message.usage.input_tokens} in, ${message.usage.output_tokens} out)`);

    let totalCost = mainGenerationCost;
    const costBreakdown = [{
      step: 'main_generation',
      model: 'claude-sonnet-4-5-20250929',
      inputTokens: message.usage.input_tokens,
      outputTokens: message.usage.output_tokens,
      cost: mainGenerationCost
    }];

    // Step 5: Parse JSON response
    let cleaned = responseText.trim();
    if (cleaned.startsWith('```json')) {
      cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    } else if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }

    let blogPost;
    try {
      blogPost = JSON.parse(cleaned);
    } catch (parseError) {
      throw new Error(`Failed to parse JSON response: ${parseError.message}. Preview: ${cleaned.substring(0, 200)}`);
    }

    // Clean em dashes
    const cleanEmDashes = (text) => {
      if (!text) return text;
      return text.replace(/—/g, '-').replace(/–/g, '-');
    };

    blogPost.title = cleanEmDashes(blogPost.title);
    blogPost.metaTitle = cleanEmDashes(blogPost.metaTitle);
    blogPost.metaDescription = cleanEmDashes(blogPost.metaDescription);
    blogPost.excerpt = cleanEmDashes(blogPost.excerpt);
    blogPost.bodyHtml = cleanEmDashes(blogPost.bodyHtml);

    // Calculate word count
    const textContent = blogPost.bodyHtml.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
    blogPost.wordCount = textContent.trim().split(/\s+/).length;
    blogPost.targetKeywords = blogPost.targetKeywords || [queueItem.primary_keyword, ...(queueItem.secondary_keywords || [])];
    blogPost.internalLinks = blogPost.internalLinks || [];
    blogPost.externalLinks = blogPost.externalLinks || [];

    // Step 6: Validate links
    console.log('[BlogQueue] Validating links...');
    const { html: validatedHtml, report } = await processBlogHtml(
      blogPost.bodyHtml,
      allSlugs,
      false
    );

    if (report.brokenInternal.length > 0) {
      console.warn(`[BlogQueue] Removed ${report.brokenInternal.length} broken internal links`);
    }
    blogPost.bodyHtml = validatedHtml;

    // Step 7: Fact-check content
    console.log('[BlogQueue] Fact-checking content...');
    const factCheckResult = await factCheckBlogPost(
      blogPost.title,
      blogPost.bodyHtml
    );

    let factCheckNotes = null;
    if (!factCheckResult.valid) {
      factCheckNotes = {
        reason: factCheckResult.action === 'reject' ? 'Failed fact-check validation' : 'Minor factual issues need review',
        errors: factCheckResult.errors,
        totalErrors: factCheckResult.totalErrors
      };
      console.warn(`[BlogQueue] Fact-check: ${factCheckResult.totalErrors} issues found`);
    } else {
      console.log('[BlogQueue] Fact-check passed');
    }

    // Track fact-checking costs (uses Haiku - 2 API calls: extract + verify)
    if (factCheckResult.usage) {
      const factCheckCost = calculateClaudeCost(
        'claude-haiku-4-5-20251001',
        factCheckResult.usage.inputTokens,
        factCheckResult.usage.outputTokens
      );
      totalCost += factCheckCost;
      costBreakdown.push({
        step: 'fact_check',
        model: 'claude-haiku-4-5-20251001',
        inputTokens: factCheckResult.usage.inputTokens,
        outputTokens: factCheckResult.usage.outputTokens,
        cost: factCheckCost
      });
      console.log(`[BlogQueue] Fact-check cost: ${formatCost(factCheckCost)}`);
    }

    // Step 7.5: Generate featured image (if enabled)
    let imageCost = 0;
    if (process.env.ENABLE_IMAGE_GENERATION === 'true') {
      console.log('[BlogQueue] Generating featured image...');
      blogPost = await generateFeaturedImage(blogPost);
      if (blogPost.featuredImage) {
        imageCost = calculateImageCost('amazon.titan-image-generator-v2:0', 1);
        totalCost += imageCost;
        costBreakdown.push({
          step: 'image_generation',
          model: 'amazon.titan-image-generator-v2:0',
          imageCount: 1,
          cost: imageCost
        });
        console.log(`[BlogQueue] Image generation cost: ${formatCost(imageCost)}`);
      }
    }

    // Step 8: Save to blog_posts with status 'needs_review'
    const savedPost = await saveBlogPost(blogPost, {
      jobId: job?.id,
      status: 'needs_review',
      factCheckNotes: factCheckNotes ? JSON.stringify(factCheckNotes) : null,
      generationSource: 'claude_queue'
    });

    // Step 9: Update queue item to 'generated' and link to blog post
    await supabase
      .from('blog_keyword_queue')
      .update({
        status: 'generated',
        blog_post_id: savedPost.id,
        generation_job_id: job?.id,
        updated_at: new Date().toISOString()
      })
      .eq('id', queueId);

    // Update generation job with cost data
    console.log(`[BlogQueue] Total cost: ${formatCost(totalCost)}`);
    await updateGenerationJob(job?.id, 'succeeded', {
      totalCost,
      costBreakdown
    });

    console.log(`[BlogQueue] Generation complete: "${blogPost.title}" (${blogPost.wordCount} words, ${formatCost(totalCost)})`);
    return { success: true, postId: savedPost.id, slug: savedPost.uniqueSlug };

  } catch (error) {
    console.error(`[BlogQueue] Generation failed for queue ${queueId}:`, error.message);

    // Update queue item to 'failed' with error message
    await supabase
      .from('blog_keyword_queue')
      .update({
        status: 'failed',
        error_message: error.message,
        updated_at: new Date().toISOString()
      })
      .eq('id', queueId);

    throw error;
  }
}

/**
 * Process all pending queue items (called by cron)
 * Processes one at a time to avoid API rate limits
 */
async function processQueue() {
  const supabase = getSupabaseClient();

  const { data: pendingItems, error } = await supabase
    .from('blog_keyword_queue')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: true });

  if (error) {
    console.error('[BlogQueue] Failed to fetch pending items:', error.message);
    return;
  }

  if (!pendingItems || pendingItems.length === 0) {
    return; // Nothing to process, stay quiet
  }

  console.log(`[BlogQueue] Processing ${pendingItems.length} pending queue item(s)...`);

  for (const item of pendingItems) {
    try {
      await generateFromQueue(item);
    } catch (err) {
      // Error already logged and status updated inside generateFromQueue
      // Continue to next item
      console.error(`[BlogQueue] Skipping failed item "${item.primary_keyword}", continuing...`);
    }
  }

  console.log('[BlogQueue] Queue processing complete');
}

/**
 * Start the blog queue cron job
 * Runs every 15 minutes to check for pending items
 */
export function startBlogQueueCron() {
  const cronSchedule = '*/15 * * * *'; // Every 15 minutes

  console.log('[BlogQueue] Starting blog queue cron...');
  console.log('[BlogQueue] Schedule:', cronSchedule, '(every 15 minutes)');

  const task = cron.schedule(cronSchedule, async () => {
    await processQueue();
  }, {
    scheduled: true,
    timezone: 'America/New_York'
  });

  console.log('[BlogQueue] Cron started successfully');
  return task;
}
