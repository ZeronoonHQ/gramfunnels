#!/usr/bin/env node
/**
 * Publish Markdown Blog Post to Database
 *
 * This script takes a markdown blog post and publishes it to the database.
 *
 * Usage: node scripts/publish-markdown-blog.js <path-to-markdown-file>
 */

import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';
import { marked } from 'marked';

// Configure marked for better HTML output
marked.setOptions({
  gfm: true, // GitHub Flavored Markdown
  breaks: false,
  headerIds: true,
  mangle: false
});

/**
 * Get Supabase client
 */
function getSupabaseClient() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error('Supabase credentials not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
  }

  return createClient(url, key);
}

/**
 * Parse markdown content and extract metadata
 */
function parseMarkdown(content) {
  const lines = content.split('\n');

  // Extract title (first line after any frontmatter)
  let title = '';
  let excerpt = '';
  let bodyStart = 0;

  // Find the introduction section (typically after "## Introduction")
  const introMatch = content.match(/## Introduction[:\s]*([^\n]+(?:\n(?!##)[^\n]+)*)/i);
  if (introMatch) {
    excerpt = introMatch[1].trim().split('\n')[0].substring(0, 300);
  }

  // Find title from first H1 or first paragraph
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!title && !line.startsWith('#') && line.length > 10) {
      title = line.substring(0, 100);
      bodyStart = i;
      break;
    }
  }

  // If no title found, use first 60 chars
  if (!title) {
    title = content.substring(0, 60).replace(/[#*_]/g, '').trim();
  }

  // Extract the full body (skip title line)
  const bodyContent = lines.slice(bodyStart).join('\n');

  return {
    title,
    excerpt,
    bodyMarkdown: bodyContent
  };
}

/**
 * Convert markdown to HTML
 */
function convertToHtml(markdown) {
  return marked.parse(markdown);
}

/**
 * Extract keywords from content
 */
function extractKeywords(content) {
  const keywords = new Set();

  // Common keywords to look for
  const keywordPatterns = [
    /cold dm/gi,
    /twitter/gi,
    /x outreach/gi,
    /automation/gi,
    /saas/gi,
    /social media/gi,
    /lead generation/gi,
    /dm tools/gi,
    /outreach/gi
  ];

  keywordPatterns.forEach(pattern => {
    const matches = content.match(pattern);
    if (matches && matches.length > 0) {
      keywords.add(matches[0].toLowerCase());
    }
  });

  return Array.from(keywords).slice(0, 5);
}

/**
 * Extract links from HTML
 */
function extractLinks(html) {
  const internalLinks = [];
  const externalLinks = [];

  const linkRegex = /<a[^>]+href=["']([^"']+)["'][^>]*>([^<]+)<\/a>/gi;
  let match;

  while ((match = linkRegex.exec(html)) !== null) {
    const url = match[1];
    const anchor = match[2];

    if (url.startsWith('/blog/') || url.includes('gramfunnels.com/blog/')) {
      const slug = url.replace(/.*\/blog\//, '').replace(/\/$/, '');
      internalLinks.push({ anchor, topicSlug: slug });
    } else if (url.startsWith('http')) {
      externalLinks.push({ url, anchor });
    }
  }

  return { internalLinks, externalLinks };
}

/**
 * Generate slug from title
 */
function generateSlug(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .substring(0, 100);
}

/**
 * Ensure slug is unique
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
      return slug;
    }

    slug = `${baseSlug}-${counter}`;
    counter++;
  }
}

/**
 * Get default topic ID (x-outreach)
 */
async function getDefaultTopicId(supabase) {
  const { data, error } = await supabase
    .from('blog_topics')
    .select('id')
    .eq('slug', 'x-outreach')
    .single();

  if (error || !data) {
    console.warn('Default topic (x-outreach) not found. Will publish without topic.');
    return null;
  }

  return data.id;
}

/**
 * Calculate word count from HTML
 */
function calculateWordCount(html) {
  const text = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  return text.trim().split(/\s+/).length;
}

/**
 * Main publish function
 */
async function publishBlogPost(filePath, customTitle = null, customMetaDescription = null) {
  console.log(`\n📝 Publishing blog post: ${filePath}\n`);

  // Read markdown file
  const content = fs.readFileSync(filePath, 'utf-8');
  console.log('✓ Markdown file read');

  // Parse markdown
  const { title: extractedTitle, excerpt, bodyMarkdown } = parseMarkdown(content);

  // Use custom title if provided, otherwise use extracted
  const title = customTitle || extractedTitle;
  console.log(`✓ Title: "${title}"`);
  console.log(`✓ Extracted excerpt: "${excerpt.substring(0, 100)}..."`);

  // Convert to HTML
  const bodyHtml = convertToHtml(bodyMarkdown);
  console.log('✓ Converted to HTML');

  // Extract metadata
  const keywords = extractKeywords(content);
  const { internalLinks, externalLinks } = extractLinks(bodyHtml);
  const wordCount = calculateWordCount(bodyHtml);
  const readingTime = Math.ceil(wordCount / 225);

  console.log(`✓ Word count: ${wordCount} (${readingTime} min read)`);
  console.log(`✓ Keywords: ${keywords.join(', ')}`);
  console.log(`✓ Internal links: ${internalLinks.length}`);
  console.log(`✓ External links: ${externalLinks.length}`);

  // Generate slug
  const baseSlug = generateSlug(title);
  console.log(`✓ Generated slug: ${baseSlug}`);

  // Connect to database
  const supabase = getSupabaseClient();
  console.log('✓ Connected to Supabase');

  // Ensure unique slug
  const uniqueSlug = await ensureUniqueSlug(supabase, baseSlug);
  if (uniqueSlug !== baseSlug) {
    console.log(`⚠ Slug collision detected. Using: ${uniqueSlug}`);
  }

  // Get default topic
  const primaryTopicId = await getDefaultTopicId(supabase);

  // Create meta title and description
  const metaTitle = customTitle || title.substring(0, 60);
  const metaDescription = customMetaDescription || excerpt.substring(0, 160);

  // Insert blog post
  console.log('\n📤 Inserting into database...');
  const { data: post, error: postError } = await supabase
    .from('blog_posts')
    .insert({
      slug: uniqueSlug,
      title: title,
      excerpt: excerpt || metaDescription,
      author: 'Gramfunnels Team',
      body_html: bodyHtml,
      meta_title: metaTitle,
      meta_description: metaDescription,
      target_keywords: keywords,
      internal_links: internalLinks,
      external_links: externalLinks,
      word_count: wordCount,
      reading_time_minutes: readingTime,
      status: 'published',
      generation_source: 'manual',
      published_at: new Date().toISOString(),
      primary_topic_id: primaryTopicId
    })
    .select()
    .single();

  if (postError) {
    throw new Error(`Failed to save blog post: ${postError.message}`);
  }

  console.log('✅ Blog post published successfully!\n');
  console.log(`📌 Slug: ${uniqueSlug}`);
  console.log(`🔗 URL: https://gramfunnels.com/blog/${uniqueSlug}`);
  console.log(`\n⏳ The post will be visible within 60 seconds (ISR revalidation)\n`);

  return post;
}

// CLI execution
const args = process.argv.slice(2);

if (args.length === 0) {
  console.error('\n❌ Error: No markdown file specified');
  console.error('\nUsage: node scripts/publish-markdown-blog.js <path-to-markdown-file> [--title "Custom Title"] [--meta-description "Custom Meta Description"]\n');
  console.error('Example: node scripts/publish-markdown-blog.js blog-posts/article-30d500b6-9b00-4d9f-bb87-4f2b7b03d934.md --title "My Title" --meta-description "My description"\n');
  process.exit(1);
}

const markdownFile = args[0];
let customTitle = null;
let customMetaDescription = null;

// Parse optional arguments
for (let i = 1; i < args.length; i++) {
  if (args[i] === '--title' && args[i + 1]) {
    customTitle = args[i + 1];
    i++;
  } else if (args[i] === '--meta-description' && args[i + 1]) {
    customMetaDescription = args[i + 1];
    i++;
  }
}

if (!fs.existsSync(markdownFile)) {
  console.error(`\n❌ Error: File not found: ${markdownFile}\n`);
  process.exit(1);
}

// Run the publisher
publishBlogPost(markdownFile, customTitle, customMetaDescription)
  .then(() => {
    console.log('🎉 Done!\n');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Error publishing blog post:');
    console.error(error.message);
    console.error(error.stack);
    process.exit(1);
  });
