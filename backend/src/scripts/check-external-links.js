#!/usr/bin/env node

/**
 * Check External Links in Blog Posts (Weekly Maintenance Script)
 *
 * This script validates ONLY external links in all published blog posts.
 * Run this weekly or monthly to find and fix broken external URLs.
 *
 * Internal links are validated in real-time during generation,
 * but external links change over time and need periodic checking.
 *
 * Usage:
 *   node src/scripts/check-external-links.js
 */

import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import { extractLinksFromHtml, validateExternalLink, removeBrokenLinks } from '../lib/linkValidator.js';

// Load environment variables
config();

// Initialize Supabase client
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Error: Missing Supabase credentials');
  console.error('Please set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env file');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

/**
 * Fetch all published posts with their content
 */
async function getAllPublishedPosts() {
  const { data, error } = await supabase
    .from('blog_posts')
    .select('id, slug, title, body_html')
    .eq('status', 'published')
    .order('published_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch posts: ${error.message}`);
  }

  return data;
}

/**
 * Update a post's body_html in database
 */
async function updatePostHtml(postId, newHtml) {
  const { error } = await supabase
    .from('blog_posts')
    .update({ body_html: newHtml })
    .eq('id', postId);

  if (error) {
    throw new Error(`Failed to update post ${postId}: ${error.message}`);
  }
}

/**
 * Main execution
 */
async function main() {
  console.log('='.repeat(60));
  console.log('External Link Checker for Blog Posts');
  console.log('='.repeat(60));
  console.log('');

  try {
    // Fetch all published posts
    console.log('📄 Fetching all published posts...');
    const posts = await getAllPublishedPosts();
    console.log(`✓ Found ${posts.length} posts to check`);
    console.log('');

    // Process in batches
    const BATCH_SIZE = 50;
    const totalBatches = Math.ceil(posts.length / BATCH_SIZE);

    const results = {
      totalPosts: posts.length,
      totalExternalLinks: 0,
      brokenExternalLinks: 0,
      postsUpdated: 0,
      errors: []
    };

    for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
      const batchStart = batchIndex * BATCH_SIZE;
      const batchEnd = Math.min(batchStart + BATCH_SIZE, posts.length);
      const batch = posts.slice(batchStart, batchEnd);

      console.log(`\n📦 Batch ${batchIndex + 1}/${totalBatches} (posts ${batchStart + 1}-${batchEnd})`);
      console.log('─'.repeat(60));

      for (let i = 0; i < batch.length; i++) {
        const post = batch[i];
        const postNum = batchStart + i + 1;

        console.log(`[${postNum}/${posts.length}] ${post.slug}`);

        if (!post.body_html) {
          console.log('  ⚠️  No HTML content, skipping');
          console.log('');
          continue;
        }

        try {
          // Extract all links
          const links = extractLinksFromHtml(post.body_html);
          const externalLinks = links.filter(l => !l.isInternal);

          if (externalLinks.length === 0) {
            console.log('  ✓ No external links');
            console.log('');
            continue;
          }

          console.log(`  📊 External links: ${externalLinks.length}`);
          results.totalExternalLinks += externalLinks.length;

          // Validate each external link
          const brokenLinks = [];
          for (const link of externalLinks) {
            // Rate limit: 200ms between requests (slower for external checking)
            await new Promise(resolve => setTimeout(resolve, 200));

            const result = await validateExternalLink(link.href);
            if (!result.valid) {
              brokenLinks.push({
                href: link.href,
                text: link.text,
                error: result.error || `HTTP ${result.status}`
              });
            }
          }

          // Report broken links
          if (brokenLinks.length > 0) {
            console.log(`  ❌ Broken external links: ${brokenLinks.length}`);
            brokenLinks.forEach(link => {
              console.log(`     - ${link.href} [${link.error}]`);
            });

            results.brokenExternalLinks += brokenLinks.length;

            // Remove broken links
            const brokenHrefs = brokenLinks.map(l => l.href);
            const fixedHtml = removeBrokenLinks(post.body_html, brokenHrefs);
            await updatePostHtml(post.id, fixedHtml);

            console.log('  ✅ Updated post with fixed links');
            results.postsUpdated++;
          } else {
            console.log('  ✓ All external links valid');
          }

        } catch (error) {
          console.log(`  ❌ Error processing post: ${error.message}`);
          results.errors.push({
            slug: post.slug,
            error: error.message
          });
        }

        console.log('');
      }

      // Delay between batches
      if (batchIndex < totalBatches - 1) {
        console.log(`\n⏸️  Pausing 5 seconds before next batch...\n`);
        await new Promise(resolve => setTimeout(resolve, 5000));
      }
    }

    // Print summary
    console.log('='.repeat(60));
    console.log('SUMMARY');
    console.log('='.repeat(60));
    console.log('');
    console.log(`Total posts scanned:        ${results.totalPosts}`);
    console.log(`Total external links:       ${results.totalExternalLinks}`);
    console.log(`Broken external links:      ${results.brokenExternalLinks}`);
    console.log(`Posts updated:              ${results.postsUpdated}`);
    console.log(`Errors:                     ${results.errors.length}`);
    console.log('');

    if (results.errors.length > 0) {
      console.log('Errors encountered:');
      results.errors.forEach(err => {
        console.log(`  - ${err.slug}: ${err.error}`);
      });
      console.log('');
    }

    if (results.postsUpdated > 0) {
      console.log('✅ Successfully fixed broken external links!');
    } else {
      console.log('✓ No broken external links found. All posts are clean!');
    }

    console.log('');
    console.log('💡 Tip: Run this script weekly or monthly to catch broken external links.');
    console.log('');
    console.log('='.repeat(60));

    process.exit(0);

  } catch (error) {
    console.error('');
    console.error('❌ Fatal error:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

// Run main function
main();
