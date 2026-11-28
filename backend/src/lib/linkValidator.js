/**
 * Link Validation Utilities
 *
 * Provides functions to:
 * - Extract links from HTML
 * - Validate internal blog links
 * - Validate external URLs
 * - Remove broken links from HTML
 */

import { load } from 'cheerio';
import https from 'https';
import http from 'http';
import { URL } from 'url';

/**
 * Extract all links from HTML content
 * @param {string} html - HTML content to parse
 * @returns {Array<{href: string, text: string, isInternal: boolean}>}
 */
export function extractLinksFromHtml(html) {
  const $ = load(html);
  const links = [];

  $('a[href]').each((_, element) => {
    const $link = $(element);
    const href = $link.attr('href');
    const text = $link.text();

    // Determine if link is internal (relative or to gramfunnels.com/blog)
    const isInternal = href.startsWith('/blog/') ||
                       href.startsWith('/') ||
                       href.includes('gramfunnels.com/blog/');

    links.push({
      href,
      text,
      isInternal,
      element: $link
    });
  });

  return links;
}

/**
 * Validate if an internal link points to an existing blog post
 * @param {string} href - Link href (e.g., "/blog/post-slug")
 * @param {string[]} validSlugs - Array of valid published post slugs
 * @returns {boolean}
 */
export function validateInternalLink(href, validSlugs) {
  // Extract slug from various formats
  let slug = href;

  // Remove /blog/ prefix if present
  if (slug.startsWith('/blog/')) {
    slug = slug.substring(6);
  } else if (slug.startsWith('/')) {
    slug = slug.substring(1);
  }

  // Remove full domain if present
  if (slug.includes('gramfunnels.com/blog/')) {
    const match = slug.match(/gramfunnels\.com\/blog\/([^?#]*)/);
    slug = match ? match[1] : slug;
  }

  // Remove query params and hash
  slug = slug.split('?')[0].split('#')[0];

  // Remove trailing slash
  slug = slug.replace(/\/$/, '');

  return validSlugs.includes(slug);
}

/**
 * Validate external URL with HTTP request
 * @param {string} url - URL to validate
 * @param {number} timeout - Request timeout in ms (default 5000)
 * @returns {Promise<{valid: boolean, status: number|null, error: string|null}>}
 */
export async function validateExternalLink(url, timeout = 5000) {
  try {
    // Parse URL
    const parsedUrl = new URL(url);
    const protocol = parsedUrl.protocol === 'https:' ? https : http;

    return new Promise((resolve) => {
      const request = protocol.request(
        url,
        {
          method: 'HEAD',
          timeout: timeout,
          headers: {
            'User-Agent': 'GramFunnels-LinkValidator/1.0'
          }
        },
        (response) => {
          const status = response.statusCode;

          // Consider 2xx and 3xx as valid
          const valid = status >= 200 && status < 400;

          resolve({
            valid,
            status,
            error: null
          });
        }
      );

      request.on('error', (error) => {
        resolve({
          valid: false,
          status: null,
          error: error.message
        });
      });

      request.on('timeout', () => {
        request.destroy();
        resolve({
          valid: false,
          status: null,
          error: 'Request timeout'
        });
      });

      request.end();
    });
  } catch (error) {
    return {
      valid: false,
      status: null,
      error: error.message
    };
  }
}

/**
 * Remove a specific link from HTML (strip <a> tag but keep text)
 * @param {string} html - HTML content
 * @param {string} href - Link href to remove
 * @returns {string} - Updated HTML
 */
export function removeLink(html, href) {
  const $ = load(html);

  $(`a[href="${href}"]`).each((_, element) => {
    const $link = $(element);
    const text = $link.text();
    $link.replaceWith(text);
  });

  return $.html();
}

/**
 * Remove all broken links from HTML
 * @param {string} html - HTML content
 * @param {string[]} brokenHrefs - Array of broken link hrefs to remove
 * @returns {string} - Updated HTML with broken links removed
 */
export function removeBrokenLinks(html, brokenHrefs) {
  const $ = load(html);

  brokenHrefs.forEach(href => {
    $(`a[href="${href}"]`).each((_, element) => {
      const $link = $(element);
      const text = $link.text();
      $link.replaceWith(text);
    });
  });

  return $.html();
}

/**
 * Process blog HTML to validate and fix all links
 * @param {string} html - HTML content
 * @param {string[]} validSlugs - Array of valid published post slugs
 * @param {boolean} validateExternal - Whether to validate external links (default false)
 * @returns {Promise<{html: string, report: object}>}
 */
export async function processBlogHtml(html, validSlugs, validateExternal = false) {
  const links = extractLinksFromHtml(html);
  const brokenLinks = [];
  const report = {
    totalLinks: links.length,
    internalLinks: 0,
    externalLinks: 0,
    brokenInternal: [],
    brokenExternal: [],
    fixed: false
  };

  // Validate internal links
  for (const link of links) {
    if (link.isInternal) {
      report.internalLinks++;

      const valid = validateInternalLink(link.href, validSlugs);
      if (!valid) {
        brokenLinks.push(link.href);
        report.brokenInternal.push({
          href: link.href,
          text: link.text
        });
      }
    } else {
      report.externalLinks++;
    }
  }

  // Validate external links if requested
  if (validateExternal) {
    const externalLinks = links.filter(l => !l.isInternal);

    for (const link of externalLinks) {
      // Rate limit: 100ms between requests
      await new Promise(resolve => setTimeout(resolve, 100));

      const result = await validateExternalLink(link.href);
      if (!result.valid) {
        brokenLinks.push(link.href);
        report.brokenExternal.push({
          href: link.href,
          text: link.text,
          error: result.error || `HTTP ${result.status}`
        });
      }
    }
  }

  // Remove broken links if any found
  let processedHtml = html;
  if (brokenLinks.length > 0) {
    processedHtml = removeBrokenLinks(html, brokenLinks);
    report.fixed = true;
  }

  return {
    html: processedHtml,
    report
  };
}

/**
 * Batch validate links with rate limiting
 * @param {string[]} urls - Array of URLs to validate
 * @param {number} delayMs - Delay between requests in ms
 * @returns {Promise<Map<string, object>>} - Map of URL to validation result
 */
export async function batchValidateExternalLinks(urls, delayMs = 100) {
  const results = new Map();

  for (const url of urls) {
    const result = await validateExternalLink(url);
    results.set(url, result);

    // Rate limiting
    if (delayMs > 0) {
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }

  return results;
}
