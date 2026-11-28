/**
 * Website Analysis API Route
 * Scrapes and analyzes websites to extract company data for onboarding
 */

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { scrapeWebsite } from './_services/apify/websiteScraper.js';
import { analyzeWebsite } from './_services/ai/websiteAnalyzer.js';
import { truncateContent } from './_utils/contentTruncator.js';

dotenv.config();

// Initialize Supabase client for authentication
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

/**
 * Verify user authentication
 */
async function verifyAuth(req) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw {
      status: 401,
      code: 'UNAUTHORIZED',
      message: 'Missing or invalid authorization header',
    };
  }

  const token = authHeader.substring(7);

  const { data: { user }, error } = await supabase.auth.getUser(token);

  if (error || !user) {
    throw {
      status: 401,
      code: 'UNAUTHORIZED',
      message: 'Invalid authentication token',
    };
  }

  return user;
}

/**
 * Validate URL format
 */
function validateUrl(url) {
  if (!url || typeof url !== 'string') {
    throw {
      status: 400,
      code: 'INVALID_INPUT',
      message: 'URL is required',
    };
  }

  // Ensure URL has a protocol
  let fullUrl = url;
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    fullUrl = 'https://' + url;
  }

  // Validate URL format
  try {
    new URL(fullUrl);
    return fullUrl;
  } catch (e) {
    throw {
      status: 400,
      code: 'INVALID_URL',
      message: 'Invalid URL format',
    };
  }
}

/**
 * Main handler
 */
export default async function handler(req, res) {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      error: 'METHOD_NOT_ALLOWED',
      message: 'Only POST requests are allowed',
    });
  }

  const startTime = Date.now();
  let user;

  try {
    // Verify authentication
    user = await verifyAuth(req);
    console.log('Website analysis request from user:', user.id);

    // Validate input
    const { url } = req.body;
    const validatedUrl = validateUrl(url);

    console.log('Analyzing website:', validatedUrl);

    // Step 1: Scrape website
    console.log('Step 1: Scraping website...');
    const scrapingResult = await scrapeWebsite(validatedUrl);

    if (!scrapingResult.success || !scrapingResult.pages || scrapingResult.pages.length === 0) {
      throw {
        status: 500,
        code: 'SCRAPING_FAILED',
        message: 'Failed to extract content from website',
      };
    }

    console.log(`Scraped ${scrapingResult.pages.length} pages`);

    // Step 2: Truncate content to fit OpenAI limits
    console.log('Step 2: Truncating content...');
    const { content, metadata: truncationMetadata } = truncateContent(
      scrapingResult.pages,
      50000 // 50K tokens
    );

    console.log(`Included ${truncationMetadata.includedPages}/${truncationMetadata.totalPages} pages`);
    console.log(`Estimated tokens: ${truncationMetadata.estimatedTokens}`);

    // Step 3: Analyze with OpenAI
    console.log('Step 3: Analyzing with OpenAI...');
    const analysisResult = await analyzeWebsite(content, validatedUrl);

    if (!analysisResult.success) {
      throw {
        status: 500,
        code: 'EXTRACTION_FAILED',
        message: 'Failed to extract company data from website',
      };
    }

    const totalTime = Date.now() - startTime;

    console.log(`Analysis completed in ${totalTime}ms`);
    console.log('Partial result:', analysisResult.partial);
    console.log('Missing fields:', analysisResult.missing.join(', ') || 'none');

    // Return success response
    return res.status(200).json({
      success: true,
      partial: analysisResult.partial,
      missing: analysisResult.missing,
      data: analysisResult.data,
      metadata: {
        pagesScraped: scrapingResult.stats.pagesScraped,
        includedPages: truncationMetadata.includedPages,
        truncated: truncationMetadata.truncated,
        tokensUsed: analysisResult.metadata.tokensUsed,
        analysisTime: totalTime,
      },
    });

  } catch (error) {
    const totalTime = Date.now() - startTime;

    console.error('Website analysis error:', error);

    // Handle structured errors
    const status = error.status || 500;
    const code = error.code || 'UNKNOWN_ERROR';
    const message = error.message || 'An unexpected error occurred';

    // Log error for debugging
    console.error('Error details:', {
      status,
      code,
      message,
      details: error.details,
      userId: user?.id,
      time: totalTime,
    });

    return res.status(status).json({
      success: false,
      error: code,
      message,
      ...(error.details && { details: error.details }),
    });
  }
}
