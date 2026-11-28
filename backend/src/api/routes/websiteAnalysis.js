/**
 * Website Analysis API Routes
 * Scrapes and analyzes websites to extract company data for onboarding
 */

import express from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { scrapeWebsite } from '../../services/apify/websiteScraper.js';
import { analyzeWebsite } from '../../services/ai/websiteAnalyzer.js';
import { truncateContent } from '../../utils/contentTruncator.js';
import logger from '../../utils/logger.js';

const router = express.Router();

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
 * POST /api/website-analysis/analyze
 * Analyze a website and extract company data
 */
router.post('/analyze', authMiddleware, async (req, res) => {
  const startTime = Date.now();
  const userId = req.user?.id;

  try {
    logger.info(`Website analysis request from user: ${userId}`);

    // Validate input
    const { url } = req.body;
    const validatedUrl = validateUrl(url);

    logger.info(`Analyzing website: ${validatedUrl}`);

    // Step 1: Scrape website
    logger.info('Step 1: Scraping website...');
    const scrapingResult = await scrapeWebsite(validatedUrl);

    if (!scrapingResult.success || !scrapingResult.pages || scrapingResult.pages.length === 0) {
      throw {
        status: 500,
        code: 'SCRAPING_FAILED',
        message: 'Failed to extract content from website',
      };
    }

    logger.info(`Scraped ${scrapingResult.pages.length} pages`);

    // Step 2: Truncate content to fit OpenAI limits
    logger.info('Step 2: Truncating content...');
    const { content, metadata: truncationMetadata } = truncateContent(
      scrapingResult.pages,
      50000 // 50K tokens
    );

    logger.info(`Included ${truncationMetadata.includedPages}/${truncationMetadata.totalPages} pages`);
    logger.info(`Estimated tokens: ${truncationMetadata.estimatedTokens}`);

    // Step 3: Analyze with OpenAI
    logger.info('Step 3: Analyzing with OpenAI...');
    const analysisResult = await analyzeWebsite(content, validatedUrl);

    if (!analysisResult.success) {
      throw {
        status: 500,
        code: 'EXTRACTION_FAILED',
        message: 'Failed to extract company data from website',
      };
    }

    const totalTime = Date.now() - startTime;

    logger.info(`Analysis completed in ${totalTime}ms`);
    logger.info(`Partial result: ${analysisResult.partial}`);
    logger.info(`Missing fields: ${analysisResult.missing.join(', ') || 'none'}`);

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

    logger.error('Website analysis error:', error);

    // Handle structured errors
    const status = error.status || 500;
    const code = error.code || 'UNKNOWN_ERROR';
    const message = error.message || 'An unexpected error occurred';

    // Log error for debugging
    logger.error('Error details:', {
      status,
      code,
      message,
      details: error.details,
      userId,
      time: totalTime,
    });

    return res.status(status).json({
      success: false,
      error: code,
      message,
      ...(error.details && { details: error.details }),
    });
  }
});

export default router;
