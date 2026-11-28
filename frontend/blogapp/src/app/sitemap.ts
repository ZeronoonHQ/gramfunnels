import { MetadataRoute } from 'next';
import { getSupabaseServerClient } from '@/lib/supabaseServer';

export const revalidate = 3600; // Revalidate every hour

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = 'https://gramfunnels.com/blog';

  try {
    // Fetch all published blog posts with published_at and updated_at dates
    const supabase = getSupabaseServerClient();
    const { data: posts, error } = await supabase
      .from('blog_posts')
      .select('slug, published_at, updated_at')
      .eq('status', 'published')
      .lte('published_at', new Date().toISOString())
      .order('published_at', { ascending: false });

    if (error) {
      console.error('Error fetching posts for sitemap:', error);
      throw error;
    }

    // Generate sitemap entries for all blog posts
    // Use updated_at if available (shows when content was last modified), otherwise use published_at
    const blogPostEntries: MetadataRoute.Sitemap = (posts ?? []).map((post) => {
      // Use the most recent of updated_at or published_at to signal freshness to Google
      const lastModified = post.updated_at
        ? new Date(post.updated_at)
        : (post.published_at ? new Date(post.published_at) : new Date());

      return {
        url: `${baseUrl}/${post.slug}`,
        lastModified,
        changeFrequency: 'weekly' as const,
        priority: 0.8,
      };
    });

    // Add the home page
    const homeEntry = {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: 1.0,
    };

    return [homeEntry, ...blogPostEntries];
  } catch (error) {
    console.error('Error generating sitemap:', error);

    // Fallback to just the home page if there's an error
    return [
      {
        url: baseUrl,
        lastModified: new Date(),
        changeFrequency: 'daily' as const,
        priority: 1.0,
      },
    ];
  }
}
