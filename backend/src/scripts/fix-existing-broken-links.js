#!/usr/bin/env node

/**
 * Fix Existing Broken Links in Blog Posts
 *
 * This script:
 * 1. Scans all published blog posts
 * 2. Validates internal and external links
 * 3. Removes broken links from HTML content
 * 4. Updates posts in database
 *
 * Usage:
 *   node src/scripts/fix-existing-broken-links.js
 */

import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import { processBlogHtml } from '../lib/linkValidator.js';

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
 * Fetch all valid published post slugs
 */
async function getValidPostSlugs() {
  const { data, error } = await supabase
    .from('blog_posts')
    .select('slug')
    .eq('status', 'published')
    .lte('published_at', new Date().toISOString());

  if (error) {
    throw new Error(`Failed to fetch post slugs: ${error.message}`);
  }

  return data.map(post => post.slug);
}

/**
 * Fetch all published posts with their content
 */
async function getAllPublishedPosts() {
  const { data, error} = await supabase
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
  console.log('Fix Broken Links in Blog Posts');
  console.log('='.repeat(60));
  console.log('');

  try {
    // Step 1: Fetch valid post slugs
    console.log('📚 Fetching valid post slugs...');
    const validSlugs = await getValidPostSlugs();
    console.log(`✓ Found ${validSlugs.length} published posts`);
    console.log('');

    // Step 2: Fetch all published posts
    console.log('📄 Fetching all published posts...');
    const posts = await getAllPublishedPosts();
    console.log(`✓ Found ${posts.length} posts to scan`);
    console.log('');

    // Step 3: Process each post (with batching for 5K+ scale)
    console.log('🔍 Scanning posts for broken links...');
    console.log('');

    const BATCH_SIZE = 100;
    const totalBatches = Math.ceil(posts.length / BATCH_SIZE);

    const results = {
      totalPosts: posts.length,
      postsWithBrokenLinks: 0,
      totalBrokenInternal: 0,
      totalBrokenExternal: 0,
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
        // Process HTML and validate links
        const { html: processedHtml, report } = await processBlogHtml(
          post.body_html,
          validSlugs,
          true // Validate external links
        );

        // Log findings
        console.log(`  📊 Links: ${report.totalLinks} total (${report.internalLinks} internal, ${report.externalLinks} external)`);

        if (report.brokenInternal.length > 0) {
          console.log(`  ❌ Broken internal links: ${report.brokenInternal.length}`);
          report.brokenInternal.forEach(link => {
            console.log(`     - ${link.href} ("${link.text}")`);
          });
          results.totalBrokenInternal += report.brokenInternal.length;
        }

        if (report.brokenExternal.length > 0) {
          console.log(`  ❌ Broken external links: ${report.brokenExternal.length}`);
          report.brokenExternal.forEach(link => {
            console.log(`     - ${link.href} [${link.error}]`);
          });
          results.totalBrokenExternal += report.brokenExternal.length;
        }

        // Update if links were fixed
        if (report.fixed) {
          await updatePostHtml(post.id, processedHtml);
          console.log('  ✅ Updated post with fixed links');
          results.postsUpdated++;
          results.postsWithBrokenLinks++;
        } else {
          console.log('  ✓ No broken links found');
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

      // Small delay between batches to avoid overwhelming database
      if (batchIndex < totalBatches - 1) {
        console.log(`\n⏸️  Pausing 2 seconds before next batch...`);
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }

    // Step 4: Print summary
    console.log('='.repeat(60));
    console.log('SUMMARY');
    console.log('='.repeat(60));
    console.log('');
    console.log(`Total posts scanned:        ${results.totalPosts}`);
    console.log(`Posts with broken links:    ${results.postsWithBrokenLinks}`);
    console.log(`Posts updated:              ${results.postsUpdated}`);
    console.log(`Broken internal links:      ${results.totalBrokenInternal}`);
    console.log(`Broken external links:      ${results.totalBrokenExternal}`);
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
      console.log('✅ Successfully fixed broken links!');
    } else {
      console.log('✓ No broken links found. All posts are clean!');
    }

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
