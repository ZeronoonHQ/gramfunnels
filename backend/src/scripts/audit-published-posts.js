#!/usr/bin/env node

/**
 * Audit Published Blog Posts for Factual Accuracy
 *
 * This script checks all published blog posts for factual errors:
 * - Platform confusion (Instagram vs Twitter/X)
 * - Wrong pricing
 * - Invalid competitor comparisons
 * - False feature claims
 *
 * Usage:
 *   node src/scripts/audit-published-posts.js
 */

import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import { factCheckBlogPost } from '../lib/aiFactChecker.js';

// Load environment variables
config();

// Initialize Supabase client
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const apiKey = process.env.ANTHROPIC_API_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Error: Missing Supabase credentials');
  console.error('Please set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env file');
  process.exit(1);
}

if (!apiKey) {
  console.error('❌ Error: Missing ANTHROPIC_API_KEY');
  console.error('Please set ANTHROPIC_API_KEY in .env file');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

/**
 * Fetch all published posts
 */
async function getAllPublishedPosts() {
  const { data, error } = await supabase
    .from('blog_posts')
    .select('id, slug, title, body_html, status')
    .eq('status', 'published')
    .order('published_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch posts: ${error.message}`);
  }

  return data;
}

/**
 * Update post status to needs_review
 */
async function markPostForReview(postId, factCheckNotes) {
  const { error } = await supabase
    .from('blog_posts')
    .update({
      status: 'needs_review',
      validation_notes: factCheckNotes
    })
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
  console.log('Audit Published Blog Posts for Factual Accuracy');
  console.log('='.repeat(60));
  console.log('');

  try {
    // Fetch all published posts
    console.log('📄 Fetching all published posts...');
    const posts = await getAllPublishedPosts();
    console.log(`✓ Found ${posts.length} published posts to audit`);
    console.log('');

    if (posts.length === 0) {
      console.log('No published posts to audit.');
      process.exit(0);
    }

    // Process each post
    console.log('🔍 Auditing posts for factual accuracy...');
    console.log('');

    const results = {
      totalPosts: posts.length,
      postsWithErrors: 0,
      totalErrors: 0,
      postsMarkedForReview: 0,
      errorsByCategory: {
        platform: 0,
        pricing: 0,
        feature: 0,
        competitor: 0
      },
      errors: []
    };

    for (let i = 0; i < posts.length; i++) {
      const post = posts[i];
      const postNum = i + 1;

      console.log(`[${postNum}/${posts.length}] ${post.slug}`);

      if (!post.body_html) {
        console.log('  ⚠️  No HTML content, skipping');
        console.log('');
        continue;
      }

      try {
        // Fact-check the post
        const factCheckResult = await factCheckBlogPost(
          post.title,
          post.body_html
        );

        // Analyze results
        if (!factCheckResult.valid && factCheckResult.errors.length > 0) {
          console.log(`  ❌ Factual errors found: ${factCheckResult.errors.length}`);

          factCheckResult.errors.forEach((error, index) => {
            console.log(`     ${index + 1}. [${error.severity.toUpperCase()}] ${error.category}`);
            console.log(`        Claim: "${error.claim}"`);
            console.log(`        Issue: ${error.issue}`);

            // Track errors by category
            if (results.errorsByCategory[error.category] !== undefined) {
              results.errorsByCategory[error.category]++;
            }
          });

          results.postsWithErrors++;
          results.totalErrors += factCheckResult.errors.length;

          // Store error details
          results.errors.push({
            slug: post.slug,
            title: post.title,
            errors: factCheckResult.errors,
            action: factCheckResult.action
          });

          // Mark post for review
          const factCheckNotes = {
            auditDate: new Date().toISOString(),
            reason: 'Failed audit fact-check',
            errors: factCheckResult.errors,
            totalErrors: factCheckResult.errors.length
          };

          await markPostForReview(post.id, factCheckNotes);
          console.log('  → Status changed to needs_review');
          results.postsMarkedForReview++;

        } else {
          console.log('  ✓ No factual errors detected');
        }

        // Rate limit to avoid overwhelming API
        await new Promise(resolve => setTimeout(resolve, 500)); // 500ms between posts

      } catch (error) {
        console.log(`  ❌ Error auditing post: ${error.message}`);
      }

      console.log('');
    }

    // Print summary
    console.log('='.repeat(60));
    console.log('AUDIT SUMMARY');
    console.log('='.repeat(60));
    console.log('');
    console.log(`Total posts audited:        ${results.totalPosts}`);
    console.log(`Posts with errors:          ${results.postsWithErrors}`);
    console.log(`Total errors found:         ${results.totalErrors}`);
    console.log(`Posts marked for review:    ${results.postsMarkedForReview}`);
    console.log('');

    if (results.totalErrors > 0) {
      console.log('Errors by category:');
      console.log(`  Platform errors:      ${results.errorsByCategory.platform}`);
      console.log(`  Pricing errors:       ${results.errorsByCategory.pricing}`);
      console.log(`  Feature errors:       ${results.errorsByCategory.feature}`);
      console.log(`  Competitor errors:    ${results.errorsByCategory.competitor}`);
      console.log('');
    }

    if (results.postsWithErrors > 0) {
      console.log('Posts with errors:');
      results.errors.forEach((error, i) => {
        console.log(`  ${i + 1}. ${error.slug}`);
        console.log(`     Title: "${error.title}"`);
        console.log(`     Errors: ${error.errors.length}`);
        console.log(`     Action: ${error.action}`);
      });
      console.log('');

      console.log('⚠️  Posts with errors have been marked as needs_review');
      console.log('   Review them in your CMS and fix or unpublish as needed.');
    } else {
      console.log('✅ All published posts are factually accurate!');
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
