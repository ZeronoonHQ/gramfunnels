/**
 * Apify Website Scraper Service
 * Scrapes website content using Apify's website-content-crawler actor
 */

import { ApifyClient } from 'apify-client';
import logger from '../../utils/logger.js';

// Initialize Apify client
const getApifyClient = () => {
  const apiKey = process.env.APIFY_API_KEY;
  if (!apiKey) {
    throw new Error('APIFY_API_KEY is not configured');
  }
  return new ApifyClient({ token: apiKey });
};

/**
 * Scrape website content using Apify
 * @param {string} url - Website URL to scrape
 * @returns {Promise<Object>} Scraping results
 */
export async function scrapeWebsite(url) {
  const startTime = Date.now();

  try {
    // Validate URL
    let validUrl;
    try {
      validUrl = new URL(url);
    } catch (e) {
      throw {
        code: 'INVALID_URL',
        message: 'Invalid URL format',
      };
    }

    const client = getApifyClient();

    // Configure the website content crawler
    const input = {
      startUrls: [{ url: validUrl.href }],
      maxCrawlDepth: 1, // Only homepage + direct links (1 level deep)
      maxCrawlPages: 5, // Max 5 pages: homepage + 4 key pages (about, pricing, etc.)
      maxRequestsPerMinute: 120,
      maxRequestRetries: 3,
      requestTimeoutSecs: 60,
      crawlerType: 'playwright:firefox',

      // Include/exclude patterns - prioritize key pages
      excludeUrlGlobs: [
        { glob: '**/*.pdf' },
        { glob: '**/*.jpg' },
        { glob: '**/*.png' },
        { glob: '**/*.gif' },
        { glob: '**/*.svg' },
        { glob: '**/blog/**' },
        { glob: '**/news/**' },
        { glob: '**/careers/**' },
        { glob: '**/jobs/**' },
        { glob: '**/case-studies/**' },
        { glob: '**/customers/**' },
        { glob: '**/resources/**' },
        { glob: '**/docs/**' },
        { glob: '**/documentation/**' },
        { glob: '**/support/**' },
        { glob: '**/help/**' },
        { glob: '**/login' },
        { glob: '**/signin' },
        { glob: '**/signup' },
        { glob: '**/register' },
      ],

      // Content extraction
      removeCookieWarnings: true,
      removeElementsCssSelector: 'nav, footer, script, style, iframe, svg, img',

      // Output format
      readableTextCharThreshold: 100,
    };

    logger.info(`Starting Apify actor for URL: ${url}`);

    // Run the actor and wait for it to finish
    const run = await client.actor('apify/website-content-crawler').call(input, {
      timeout: 180, // 3 minutes timeout
    });

    logger.info(`Apify actor finished: ${run.id}`);

    // Fetch results from the actor's dataset
    const { items } = await client.dataset(run.defaultDatasetId).listItems();

    if (!items || items.length === 0) {
      throw {
        code: 'SCRAPING_FAILED',
        message: 'No content was extracted from the website',
      };
    }

    // Transform results to our format
    const pages = items.map(item => ({
      url: item.url,
      title: item.metadata?.title || item.text?.substring(0, 100) || 'Untitled',
      content: item.text || '',
      metadata: {
        crawledAt: item.crawledAt,
        loadedUrl: item.loadedUrl,
        depth: item.depth,
      },
    }));

    const scrapingTime = Date.now() - startTime;

    logger.info(`Scraped ${pages.length} pages in ${scrapingTime}ms`);

    return {
      success: true,
      pages,
      stats: {
        pagesScraped: pages.length,
        scrapingTime,
        actorRunId: run.id,
      },
    };

  } catch (error) {
    const scrapingTime = Date.now() - startTime;

    // Handle known error types
    if (error.code) {
      throw error;
    }

    // Handle Apify-specific errors
    if (error.message?.includes('timeout')) {
      throw {
        code: 'SCRAPING_FAILED',
        message: 'Website scraping timed out. The website may be too slow or unresponsive.',
        details: error.message,
      };
    }

    if (error.message?.includes('ENOTFOUND') || error.message?.includes('ECONNREFUSED')) {
      throw {
        code: 'WEBSITE_UNREACHABLE',
        message: 'Unable to reach the website. Please check the URL and try again.',
        details: error.message,
      };
    }

    // Generic scraping error
    logger.error('Scraping error:', error);
    throw {
      code: 'SCRAPING_FAILED',
      message: 'Failed to scrape website content',
      details: error.message,
    };
  }
}
