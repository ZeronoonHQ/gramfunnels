/**
 * Indexing Monitor Service
 *
 * Tracks blog post indexing status across multiple search engines
 * and implements retry logic for failed submissions.
 */

import { createClient } from '@supabase/supabase-js';
import { submitBlogPostToGoogle } from './googleSearchConsole.js';

const INDEXNOW_ENDPOINTS = [
  'https://api.indexnow.org/indexnow',
  'https://www.bing.com/indexnow',
];

/**
 * Get Supabase client
 */
function getSupabaseClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;

  if (!url || !key) {
    throw new Error('Supabase credentials not configured');
  }

  return createClient(url, key);
}

/**
 * Notify IndexNow about a blog post
 * @param {string} slug - Blog post slug
 */
async function notifyIndexNow(slug) {
  const API_KEY = process.env.INDEXNOW_API_KEY || 'gramfunnels-indexnow-2025';
  const url = `https://gramfunnels.com/blog/${slug}`;

  const payload = {
    host: 'gramfunnels.com',
    key: API_KEY,
    keyLocation: `https://gramfunnels.com/${API_KEY}.txt`,
    urlList: [url],
  };

  console.log('[IndexNow] Notifying for URL:', url);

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
        console.log(`[IndexNow] ✓ Notification sent to ${endpoint}`);
        return { success: true, endpoint };
      } else {
        const errorText = await response.text();
        console.error(`[IndexNow] ✗ Failed for ${endpoint}:`, response.status, errorText);
        return { success: false, endpoint, error: `${response.status}: ${errorText}` };
      }
    } catch (error) {
      console.error(`[IndexNow] ✗ Error for ${endpoint}:`, error.message);
      return { success: false, endpoint, error: error.message };
    }
  });

  const results = await Promise.allSettled(promises);
  const anySuccess = results.some(r => r.status === 'fulfilled' && r.value.success);

  return anySuccess;
}

/**
 * Ping Google to recrawl the sitemap
 */
async function pingGoogleSitemap() {
  const sitemapUrl = 'https://gramfunnels.com/blog/sitemap.xml';
  const pingUrl = `https://www.google.com/ping?sitemap=${encodeURIComponent(sitemapUrl)}`;

  try {
    const response = await fetch(pingUrl);
    if (response.ok) {
      console.log('[Sitemap Ping] ✓ Google sitemap ping successful');
      return true;
    } else {
      console.error('[Sitemap Ping] ✗ Failed:', response.status);
      return false;
    }
  } catch (error) {
    console.error('[Sitemap Ping] ✗ Error:', error.message);
    return false;
  }
}

/**
 * Submit a blog post to all search engines with tracking
 * @param {string} slug - Blog post slug
 * @param {string} postId - Blog post database ID
 * @returns {Promise<{google: object, indexNow: object, sitemapPing: object}>}
 */
export async function submitToAllSearchEngines(slug, postId = null) {
  const results = {
    google: { success: false, error: null, timestamp: new Date().toISOString() },
    indexNow: { success: false, error: null, timestamp: new Date().toISOString() },
    sitemapPing: { success: false, error: null, timestamp: new Date().toISOString() }
  };

  console.log(`[Indexing Monitor] Submitting post to all search engines: ${slug}`);

  // 1. Submit to Google Indexing API
  try {
    const googleResult = await submitBlogPostToGoogle(slug);
    results.google = {
      success: googleResult.success,
      error: googleResult.error || null,
      timestamp: new Date().toISOString(),
      response: googleResult.response || null
    };

    if (googleResult.success) {
      console.log(`[Indexing Monitor] ✓ Google Indexing API: ${slug}`);
    } else {
      console.warn(`[Indexing Monitor] ✗ Google Indexing API failed: ${googleResult.error}`);
    }
  } catch (error) {
    results.google.error = error.message;
    console.error(`[Indexing Monitor] ✗ Google Indexing API error:`, error.message);
  }

  // 2. Notify IndexNow (Bing, Yandex)
  try {
    const indexNowSuccess = await notifyIndexNow(slug);
    results.indexNow = {
      success: indexNowSuccess,
      error: indexNowSuccess ? null : 'All IndexNow endpoints failed',
      timestamp: new Date().toISOString()
    };
    if (indexNowSuccess) {
      console.log(`[Indexing Monitor] ✓ IndexNow notification sent: ${slug}`);
    } else {
      console.warn(`[Indexing Monitor] ✗ IndexNow failed for: ${slug}`);
    }
  } catch (error) {
    results.indexNow.error = error.message;
    console.error(`[Indexing Monitor] ✗ IndexNow error:`, error.message);
  }

  // 3. Ping Google to re-crawl sitemap
  try {
    const sitemapSuccess = await pingGoogleSitemap();
    results.sitemapPing = {
      success: sitemapSuccess,
      error: sitemapSuccess ? null : 'Sitemap ping failed',
      timestamp: new Date().toISOString()
    };
    if (sitemapSuccess) {
      console.log(`[Indexing Monitor] ✓ Sitemap ping sent to Google`);
    } else {
      console.warn(`[Indexing Monitor] ✗ Sitemap ping failed`);
    }
  } catch (error) {
    results.sitemapPing.error = error.message;
    console.error(`[Indexing Monitor] ✗ Sitemap ping error:`, error.message);
  }

  // 4. Save indexing attempt to database
  if (postId) {
    await recordIndexingAttempt(postId, slug, results);
  }

  return results;
}

/**
 * Record indexing attempt in database
 * @param {string} postId - Blog post ID
 * @param {string} slug - Blog post slug
 * @param {object} results - Indexing results
 */
async function recordIndexingAttempt(postId, slug, results) {
  try {
    const supabase = getSupabaseClient();

    const indexingRecord = {
      blog_post_id: postId,
      slug: slug,
      google_submitted: results.google.success,
      google_error: results.google.error,
      google_submitted_at: results.google.success ? results.google.timestamp : null,
      indexnow_submitted: results.indexNow.success,
      indexnow_error: results.indexNow.error,
      indexnow_submitted_at: results.indexNow.success ? results.indexNow.timestamp : null,
      sitemap_pinged: results.sitemapPing.success,
      sitemap_ping_error: results.sitemapPing.error,
      sitemap_pinged_at: results.sitemapPing.success ? results.sitemapPing.timestamp : null,
      attempt_count: 1,
      last_attempt_at: new Date().toISOString()
    };

    // Check if record exists
    const { data: existing, error: fetchError } = await supabase
      .from('blog_indexing_status')
      .select('*')
      .eq('blog_post_id', postId)
      .single();

    if (existing) {
      // Update existing record
      const { error: updateError } = await supabase
        .from('blog_indexing_status')
        .update({
          ...indexingRecord,
          attempt_count: existing.attempt_count + 1,
          // Only update timestamps if this attempt succeeded
          google_submitted_at: results.google.success ? results.google.timestamp : existing.google_submitted_at,
          indexnow_submitted_at: results.indexNow.success ? results.indexNow.timestamp : existing.indexnow_submitted_at,
          sitemap_pinged_at: results.sitemapPing.success ? results.sitemapPing.timestamp : existing.sitemap_pinged_at
        })
        .eq('blog_post_id', postId);

      if (updateError) {
        console.error('[Indexing Monitor] Failed to update indexing status:', updateError.message);
      }
    } else {
      // Insert new record
      const { error: insertError } = await supabase
        .from('blog_indexing_status')
        .insert(indexingRecord);

      if (insertError) {
        console.error('[Indexing Monitor] Failed to insert indexing status:', insertError.message);
      }
    }

    console.log(`[Indexing Monitor] Recorded indexing attempt for post: ${slug}`);
  } catch (error) {
    console.error('[Indexing Monitor] Error recording indexing attempt:', error.message);
  }
}

/**
 * Retry failed indexing submissions
 * Finds posts that failed indexing and retries them
 * @param {number} maxRetries - Maximum number of retry attempts (default: 3)
 * @param {number} olderThanHours - Only retry posts older than X hours (default: 1)
 */
export async function retryFailedIndexing(maxRetries = 3, olderThanHours = 1) {
  try {
    const supabase = getSupabaseClient();

    const cutoffTime = new Date();
    cutoffTime.setHours(cutoffTime.getHours() - olderThanHours);

    console.log(`[Indexing Monitor] Checking for failed indexing attempts (max retries: ${maxRetries}, older than: ${olderThanHours}h)`);

    // Find posts with failed indexing attempts
    const { data: failedPosts, error } = await supabase
      .from('blog_indexing_status')
      .select(`
        *,
        blog_posts!inner(id, slug, status)
      `)
      .eq('blog_posts.status', 'published')
      .lte('last_attempt_at', cutoffTime.toISOString())
      .lt('attempt_count', maxRetries)
      .or('google_submitted.eq.false,indexnow_submitted.eq.false,sitemap_pinged.eq.false');

    if (error) {
      console.error('[Indexing Monitor] Failed to fetch failed indexing records:', error.message);
      return { retried: 0, succeeded: 0, failed: 0 };
    }

    if (!failedPosts || failedPosts.length === 0) {
      console.log('[Indexing Monitor] No failed indexing attempts to retry');
      return { retried: 0, succeeded: 0, failed: 0 };
    }

    console.log(`[Indexing Monitor] Found ${failedPosts.length} posts to retry`);

    let succeeded = 0;
    let failed = 0;

    for (const record of failedPosts) {
      const slug = record.blog_posts.slug;
      const postId = record.blog_post_id;

      console.log(`[Indexing Monitor] Retrying indexing for: ${slug} (attempt ${record.attempt_count + 1}/${maxRetries})`);

      const results = await submitToAllSearchEngines(slug, postId);

      // Check if all succeeded
      const allSucceeded = results.google.success && results.indexNow.success && results.sitemapPing.success;

      if (allSucceeded) {
        succeeded++;
        console.log(`[Indexing Monitor] ✓ Retry succeeded for: ${slug}`);
      } else {
        failed++;
        console.warn(`[Indexing Monitor] ✗ Retry still has failures for: ${slug}`);
      }

      // Add delay between retries to respect rate limits
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    console.log(`[Indexing Monitor] Retry summary: ${succeeded} succeeded, ${failed} still failing`);

    return {
      retried: failedPosts.length,
      succeeded,
      failed
    };
  } catch (error) {
    console.error('[Indexing Monitor] Error during retry:', error.message);
    return { retried: 0, succeeded: 0, failed: 0, error: error.message };
  }
}

/**
 * Get indexing status for a blog post
 * @param {string} slugOrId - Blog post slug or ID
 * @returns {Promise<object>} Indexing status
 */
export async function getIndexingStatus(slugOrId) {
  try {
    const supabase = getSupabaseClient();

    const { data, error } = await supabase
      .from('blog_indexing_status')
      .select(`
        *,
        blog_posts(slug, title, status, published_at)
      `)
      .or(`slug.eq.${slugOrId},blog_post_id.eq.${slugOrId}`)
      .single();

    if (error) {
      return { found: false, error: error.message };
    }

    return {
      found: true,
      status: data
    };
  } catch (error) {
    return { found: false, error: error.message };
  }
}

/**
 * Get overall indexing statistics
 * @returns {Promise<object>} Statistics
 */
export async function getIndexingStats() {
  try {
    const supabase = getSupabaseClient();

    const { data: stats, error } = await supabase
      .from('blog_indexing_status')
      .select('google_submitted, indexnow_submitted, sitemap_pinged, attempt_count');

    if (error) {
      console.error('[Indexing Monitor] Failed to fetch stats:', error.message);
      return null;
    }

    const total = stats.length;
    const googleSuccess = stats.filter(s => s.google_submitted).length;
    const indexNowSuccess = stats.filter(s => s.indexnow_submitted).length;
    const sitemapPingSuccess = stats.filter(s => s.sitemap_pinged).length;
    const fullyIndexed = stats.filter(s => s.google_submitted && s.indexnow_submitted && s.sitemap_pinged).length;
    const needsRetry = stats.filter(s => s.attempt_count < 3 && (!s.google_submitted || !s.indexnow_submitted || !s.sitemap_pinged)).length;

    return {
      total,
      googleSuccess,
      googleSuccessRate: total > 0 ? ((googleSuccess / total) * 100).toFixed(1) + '%' : '0%',
      indexNowSuccess,
      indexNowSuccessRate: total > 0 ? ((indexNowSuccess / total) * 100).toFixed(1) + '%' : '0%',
      sitemapPingSuccess,
      sitemapPingSuccessRate: total > 0 ? ((sitemapPingSuccess / total) * 100).toFixed(1) + '%' : '0%',
      fullyIndexed,
      fullyIndexedRate: total > 0 ? ((fullyIndexed / total) * 100).toFixed(1) + '%' : '0%',
      needsRetry
    };
  } catch (error) {
    console.error('[Indexing Monitor] Error fetching stats:', error.message);
    return null;
  }
}
