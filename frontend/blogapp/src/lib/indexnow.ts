/**
 * IndexNow integration for instant search engine notifications
 * Supports Google, Bing, Yandex, and other IndexNow-compatible search engines
 */

const INDEXNOW_ENDPOINTS = [
  'https://api.indexnow.org/indexnow',
  'https://www.bing.com/indexnow',
];

interface IndexNowPayload {
  host: string;
  key: string;
  keyLocation?: string;
  urlList: string[];
}

/**
 * Notify search engines about new or updated URLs
 * @param urls - Array of full URLs to notify (e.g., ['https://gramfunnels.com/blog/post-slug'])
 * @returns Promise that resolves when notifications are sent
 */
export async function notifyIndexNow(urls: string[]): Promise<void> {
  // Use environment variable or generate a simple key
  // For production, set INDEXNOW_API_KEY in your .env file
  const API_KEY = process.env.INDEXNOW_API_KEY || 'default-key-change-me';

  if (!urls || urls.length === 0) {
    console.warn('No URLs provided to IndexNow');
    return;
  }

  const payload: IndexNowPayload = {
    host: 'gramfunnels.com',
    key: API_KEY,
    keyLocation: `https://gramfunnels.com/${API_KEY}.txt`,
    urlList: urls,
  };

  console.log('Notifying IndexNow for URLs:', urls);

  // Send to multiple endpoints for redundancy
  const promises = INDEXNOW_ENDPOINTS.map(async (endpoint) => {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
        },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        console.log(`✓ IndexNow notification sent to ${endpoint}`);
      } else {
        console.error(
          `✗ IndexNow notification failed for ${endpoint}:`,
          response.status,
          await response.text()
        );
      }
    } catch (error) {
      console.error(`✗ IndexNow notification error for ${endpoint}:`, error);
    }
  });

  await Promise.allSettled(promises);
}

/**
 * Notify search engines about a single blog post
 * @param slug - The blog post slug
 */
export async function notifyBlogPost(slug: string): Promise<void> {
  const url = `https://gramfunnels.com/blog/${slug}`;
  await notifyIndexNow([url]);
}

/**
 * Notify search engines about multiple blog posts
 * @param slugs - Array of blog post slugs
 */
export async function notifyBlogPosts(slugs: string[]): Promise<void> {
  const urls = slugs.map((slug) => `https://gramfunnels.com/blog/${slug}`);
  await notifyIndexNow(urls);
}

/**
 * Ping Google directly to recrawl the sitemap
 * This is an alternative/additional method to IndexNow
 */
export async function pingGoogleSitemap(): Promise<void> {
  const sitemapUrl = 'https://gramfunnels.com/blog/sitemap.xml';
  const pingUrl = `https://www.google.com/ping?sitemap=${encodeURIComponent(sitemapUrl)}`;

  try {
    const response = await fetch(pingUrl);
    if (response.ok) {
      console.log('✓ Google sitemap ping successful');
    } else {
      console.error('✗ Google sitemap ping failed:', response.status);
    }
  } catch (error) {
    console.error('✗ Google sitemap ping error:', error);
  }
}