#!/usr/bin/env ts-node

/**
 * Google Search Console URL Submission Script
 *
 * This script submits URLs to Google Search Console API for indexing.
 *
 * Setup Instructions:
 * 1. Enable Google Search Console API in Google Cloud Console
 * 2. Create a Service Account and download the JSON key file
 * 3. Add the service account email to your Search Console property
 * 4. Set the GOOGLE_APPLICATION_CREDENTIALS environment variable
 * 5. Install dependencies: npm install googleapis
 *
 * Usage:
 *   ts-node scripts/submit-to-google-search-console.ts
 *
 * Or with specific URLs:
 *   ts-node scripts/submit-to-google-search-console.ts https://yourdomain.com/page1 https://yourdomain.com/page2
 */

import { google } from 'googleapis';
import * as fs from 'fs';
import * as path from 'path';
import { createClient } from '@supabase/supabase-js';

// Note: Environment variables are automatically available in the process.env object
// No need to load dotenv in production/Vercel environments

// Configuration
const SITE_URL = 'https://gramfunnels.com/blog';
const BASE_URL = SITE_URL;

// Initialize Supabase client
const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('ERROR: Supabase credentials not found in environment variables');
  console.error('Please ensure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set in .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

interface SubmissionResult {
  url: string;
  success: boolean;
  error?: string;
}

/**
 * Initialize Google Search Console API client
 */
async function getSearchConsoleClient() {
  const auth = new google.auth.GoogleAuth({
    scopes: ['https://www.googleapis.com/auth/indexing'],
  });

  const authClient = await auth.getClient();
  return google.indexing({ version: 'v3', auth: authClient as any });
}

/**
 * Submit a single URL to Google Search Console
 */
async function submitUrl(url: string): Promise<SubmissionResult> {
  try {
    console.log(`Submitting URL: ${url}`);

    const indexing = await getSearchConsoleClient();

    const response = await indexing.urlNotifications.publish({
      requestBody: {
        url: url,
        type: 'URL_UPDATED',
      },
    });

    console.log(`✓ Successfully submitted: ${url}`);
    console.log(`  Response:`, response.data);

    return {
      url,
      success: true,
    };
  } catch (error: any) {
    console.error(`✗ Failed to submit: ${url}`);
    console.error(`  Error:`, error.message);

    return {
      url,
      success: false,
      error: error.message,
    };
  }
}

/**
 * Submit multiple URLs with rate limiting
 */
async function submitUrlsBatch(urls: string[]): Promise<SubmissionResult[]> {
  const results: SubmissionResult[] = [];

  console.log(`\nSubmitting ${urls.length} URLs to Google Search Console...\n`);

  for (const url of urls) {
    const result = await submitUrl(url);
    results.push(result);

    // Add delay to respect rate limits (Google recommends max 200 requests per minute)
    // Using 400ms delay = ~150 requests per minute to be safe
    await new Promise(resolve => setTimeout(resolve, 400));
  }

  return results;
}

/**
 * Fetch all published blog post slugs from Supabase
 */
async function fetchAllBlogPostSlugs(): Promise<string[]> {
  try {
    console.log('Fetching published blog posts from Supabase...');

    const { data, error } = await supabase
      .from('blog_posts')
      .select('slug')
      .eq('status', 'published')
      .order('published_at', { ascending: false });

    if (error) {
      console.error('Error fetching blog posts:', error);
      throw error;
    }

    if (!data || data.length === 0) {
      console.warn('No published blog posts found in database');
      return [];
    }

    const slugs = data.map(post => post.slug);
    console.log(`Found ${slugs.length} published blog posts\n`);

    return slugs;
  } catch (error) {
    console.error('Failed to fetch blog posts from Supabase:', error);
    throw error;
  }
}

/**
 * Generate full URLs from blog post slugs
 */
function generateBlogUrls(slugs: string[]): string[] {
  return slugs.map(slug => `${BASE_URL}/${slug}`);
}

/**
 * Print summary of submission results
 */
function printSummary(results: SubmissionResult[]) {
  console.log('\n' + '='.repeat(60));
  console.log('SUBMISSION SUMMARY');
  console.log('='.repeat(60));

  const successful = results.filter(r => r.success);
  const failed = results.filter(r => !r.success);

  console.log(`\nTotal URLs: ${results.length}`);
  console.log(`Successful: ${successful.length}`);
  console.log(`Failed: ${failed.length}`);

  if (failed.length > 0) {
    console.log('\nFailed URLs:');
    failed.forEach(result => {
      console.log(`  - ${result.url}`);
      console.log(`    Error: ${result.error}`);
    });
  }

  if (successful.length > 0) {
    console.log('\nSuccessfully submitted URLs:');
    successful.forEach(result => {
      console.log(`  ✓ ${result.url}`);
    });
  }

  console.log('\n' + '='.repeat(60) + '\n');
}

/**
 * Check if Google credentials are configured
 */
function checkCredentials(): boolean {
  const credsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;

  if (!credsPath) {
    console.error('ERROR: GOOGLE_APPLICATION_CREDENTIALS environment variable not set');
    console.error('\nSetup instructions:');
    console.error('1. Create a service account in Google Cloud Console');
    console.error('2. Download the JSON key file');
    console.error('3. Set environment variable:');
    console.error('   export GOOGLE_APPLICATION_CREDENTIALS="/path/to/service-account-key.json"');
    console.error('4. Add service account email to Search Console property\n');
    return false;
  }

  if (!fs.existsSync(credsPath)) {
    console.error(`ERROR: Credentials file not found: ${credsPath}\n`);
    return false;
  }

  return true;
}

/**
 * Main execution function
 */
async function main() {
  console.log('Google Search Console URL Submission Tool');
  console.log('=========================================\n');

  // Check credentials
  if (!checkCredentials()) {
    process.exit(1);
  }

  // Get URLs to submit
  let urlsToSubmit: string[];

  // Check if URLs were provided as command line arguments
  const cliUrls = process.argv.slice(2);

  if (cliUrls.length > 0) {
    console.log('Using URLs from command line arguments\n');
    urlsToSubmit = cliUrls;
  } else {
    console.log('Fetching all published blog posts from database\n');
    const slugs = await fetchAllBlogPostSlugs();

    if (slugs.length === 0) {
      console.error('No blog posts to submit. Exiting.');
      process.exit(1);
    }

    urlsToSubmit = generateBlogUrls(slugs);
  }

  // Submit URLs
  const results = await submitUrlsBatch(urlsToSubmit);

  // Print summary
  printSummary(results);

  // Exit with error code if any submissions failed
  const hasFailures = results.some(r => !r.success);
  process.exit(hasFailures ? 1 : 0);
}

// Execute main function
main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});

export { submitUrl, submitUrlsBatch, generateBlogUrls, fetchAllBlogPostSlugs };