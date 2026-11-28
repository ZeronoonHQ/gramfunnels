/**
 * Google Search Console Service
 *
 * Submits blog post URLs to Google Indexing API for faster indexing.
 *
 * Environment variables required:
 *   - GOOGLE_SERVICE_ACCOUNT_JSON: JSON string of service account credentials
 *   - Or GOOGLE_APPLICATION_CREDENTIALS: Path to service account JSON file
 */

import { google } from 'googleapis';

const SITE_URL = 'https://gramfunnels.com/blog';

/**
 * Initialize Google Indexing API client
 */
async function getIndexingClient() {
  let auth;

  if (process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
    // Use JSON string from environment (recommended for production)
    const credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
    auth = new google.auth.GoogleAuth({
      credentials,
      scopes: ['https://www.googleapis.com/auth/indexing'],
    });
  } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    // Use file path (local development)
    auth = new google.auth.GoogleAuth({
      keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS,
      scopes: ['https://www.googleapis.com/auth/indexing'],
    });
  } else {
    throw new Error('Google credentials not configured. Set GOOGLE_SERVICE_ACCOUNT_JSON or GOOGLE_APPLICATION_CREDENTIALS');
  }

  const authClient = await auth.getClient();
  return google.indexing({ version: 'v3', auth: authClient });
}

/**
 * Submit a blog post URL to Google for indexing
 * @param {string} slug - The blog post slug
 * @returns {Promise<{success: boolean, url: string, error?: string}>}
 */
export async function submitBlogPostToGoogle(slug) {
  const fullUrl = `${SITE_URL}/${slug}`;

  try {
    console.log(`[GSC] Submitting URL for indexing: ${fullUrl}`);

    const indexing = await getIndexingClient();

    const response = await indexing.urlNotifications.publish({
      requestBody: {
        url: fullUrl,
        type: 'URL_UPDATED',
      },
    });

    console.log(`[GSC] ✓ Successfully submitted: ${fullUrl}`);
    return {
      success: true,
      url: fullUrl,
      response: response.data,
    };
  } catch (error) {
    console.error(`[GSC] ✗ Failed to submit: ${fullUrl}`, error.message);
    return {
      success: false,
      url: fullUrl,
      error: error.message,
    };
  }
}

/**
 * Submit a full URL to Google for indexing
 * @param {string} url - The full URL to submit
 * @returns {Promise<{success: boolean, url: string, error?: string}>}
 */
export async function submitUrlToGoogle(url) {
  try {
    console.log(`[GSC] Submitting URL for indexing: ${url}`);

    const indexing = await getIndexingClient();

    const response = await indexing.urlNotifications.publish({
      requestBody: {
        url: url,
        type: 'URL_UPDATED',
      },
    });

    console.log(`[GSC] ✓ Successfully submitted: ${url}`);
    return {
      success: true,
      url: url,
      response: response.data,
    };
  } catch (error) {
    console.error(`[GSC] ✗ Failed to submit: ${url}`, error.message);
    return {
      success: false,
      url: url,
      error: error.message,
    };
  }
}
