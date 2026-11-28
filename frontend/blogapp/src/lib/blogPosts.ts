import { cache } from 'react';
import type { PostgrestSingleResponse } from '@supabase/supabase-js';
import { getSupabaseServerClient } from './supabaseServer';

export interface BlogPostSummary {
  slug: string;
  title: string;
  excerpt: string | null;
  author: string;
  publishedAt: string;
  readingTimeMinutes: number | null;
  canonicalUrl: string | null;
}

export interface BlogTopic {
  slug: string;
  name: string;
}

export interface BlogPostDetail extends BlogPostSummary {
  bodyHtml: string;
  metaTitle: string | null;
  metaDescription: string | null;
  targetKeywords: string[];
  primaryTopic: BlogTopic | null;
  secondaryTopics: BlogTopic[];
  wordCount: number | null;
}

const SUPABASE_DATE_NOW = () => new Date().toISOString();

type RawSummaryRow = {
  slug: string;
  title: string;
  excerpt: string | null;
  author: string;
  published_at: string;
  reading_time_minutes: number | null;
  canonical_url: string | null;
};

type RawTopicPivot = {
  blog_topics: {
    slug: string;
    name: string;
  }[] | null;
};

type RawDetailRow = RawSummaryRow & {
  body_html: string | null;
  meta_title: string | null;
  meta_description: string | null;
  target_keywords: string[] | null;
  word_count: number | null;
  primary_topic: {
    slug: string;
    name: string;
  }[] | null;
  topics: RawTopicPivot[] | null;
};

const mapSummary = (row: RawSummaryRow): BlogPostSummary => ({
  slug: row.slug,
  title: row.title,
  excerpt: row.excerpt ?? null,
  author: row.author,
  publishedAt: row.published_at,
  readingTimeMinutes: row.reading_time_minutes ?? null,
  canonicalUrl: row.canonical_url ?? null,
});

const mapDetail = (row: RawDetailRow): BlogPostDetail => {
  const allTopics = Array.isArray(row.topics)
    ? row.topics
        .flatMap((topic) => topic?.blog_topics ?? [])
        .filter((topic): topic is NonNullable<{ slug: string; name: string }> =>
          Boolean(topic?.slug && topic?.name)
        )
        .map((topic) => ({ slug: topic.slug, name: topic.name }))
    : [];

  const primaryTopic = Array.isArray(row.primary_topic) && row.primary_topic.length > 0
    ? { slug: row.primary_topic[0].slug, name: row.primary_topic[0].name }
    : null;

  const secondaryTopics = allTopics.filter(
    (topic) => !primaryTopic || topic.slug !== primaryTopic.slug
  );

  return {
    ...mapSummary(row),
    bodyHtml: row.body_html ?? '',
    metaTitle: row.meta_title ?? null,
    metaDescription: row.meta_description ?? null,
    targetKeywords: Array.isArray(row.target_keywords) ? row.target_keywords : [],
    primaryTopic,
    secondaryTopics,
    wordCount: row.word_count ?? null,
  };
};

export const getAllPostSlugs = cache(async (): Promise<string[]> => {
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from('blog_posts')
    .select('slug')
    .eq('status', 'published')
    .lte('published_at', SUPABASE_DATE_NOW());

  if (error) {
    throw new Error(`Failed to fetch blog post slugs: ${error.message}`);
  }

  return (data ?? []).map((row) => row.slug as string);
});

export const getRecentPosts = cache(async (limit = 24): Promise<BlogPostSummary[]> => {
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from('blog_posts')
    .select('slug, title, excerpt, author, published_at, reading_time_minutes, canonical_url')
    .eq('status', 'published')
    .lte('published_at', SUPABASE_DATE_NOW())
    .order('published_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Failed to fetch blog posts: ${error.message}`);
  }

  const rows: RawSummaryRow[] = (data ?? []) as RawSummaryRow[];
  return rows.map(mapSummary);
});

export const getPostBySlug = cache(async (slug: string): Promise<BlogPostDetail | null> => {
  const supabase = getSupabaseServerClient();
  const query = supabase
    .from('blog_posts')
    .select(`
      id,
      slug,
      title,
      excerpt,
      author,
      body_html,
      meta_title,
      meta_description,
      canonical_url,
      target_keywords,
      reading_time_minutes,
      word_count,
      published_at,
      primary_topic:blog_topics!blog_posts_primary_topic_id_fkey(slug, name),
      topics:blog_post_topics(
        blog_topics (
          slug,
          name
        )
      )
    `)
    .eq('slug', slug)
    .eq('status', 'published')
    .lte('published_at', SUPABASE_DATE_NOW())
    .maybeSingle();

  const { data, error }: PostgrestSingleResponse<RawDetailRow | null> = await query;

  if (error) {
    throw new Error(`Failed to fetch blog post for slug ${slug}: ${error.message}`);
  }

  if (!data) {
    return null;
  }

  return mapDetail(data);
});
