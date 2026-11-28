import Image from 'next/image';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import Header from '../../components/Header';
import CTAButton from '../../components/CTAButton';
import InteractiveLink from '../../components/InteractiveLink';
import BackLink from '../../components/BackLink';
import TableOfContents from '../../components/TableOfContents';
import { colors } from '../../styles/colors';
import {
  getAllPostSlugs,
  getPostBySlug,
  getRecentPosts,
  type BlogPostDetail,
  type BlogPostSummary,
} from '../../lib/blogPosts';

interface PageProps {
  params: {
    slug: string;
  };
}

// Revalidate every 60 seconds for hourly programmatic SEO publishing
export const revalidate = 60;

const formatDate = (value: string) => {
  const date = new Date(value);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

const deriveReadingMinutes = (readingTime: number | null, wordCount: number | null) => {
  if (readingTime && readingTime > 0) {
    return readingTime;
  }
  if (wordCount && wordCount > 0) {
    return Math.max(1, Math.ceil(wordCount / 180));
  }
  return 3;
};

const formatReadingLabel = (post: BlogPostDetail | BlogPostSummary) => {
  const minutes = deriveReadingMinutes(
    post.readingTimeMinutes ?? null,
    'wordCount' in post ? post.wordCount ?? null : null
  );
  return `${minutes} min read`;
};

const enrichHeadings = (html: string) => {
  let index = 0;
  return html.replace(/^(\s*)<h2(.*?)>/gm, (match, spaces, rest) => {
    const headingId = `heading-${index}`;
    index += 1;
    const existingClassMatch = rest.match(/class="([^"]*)"/);
    if (existingClassMatch) {
      const current = existingClassMatch[1];
      return `${spaces}<h2${rest.replace(
        existingClassMatch[0],
        ` class="${current} scroll-mt-20"`
      )} id="${headingId}">`;
    }
    return `${spaces}<h2 id="${headingId}" class="scroll-mt-20"${rest}>`;
  });
};

export async function generateStaticParams() {
  const slugs = await getAllPostSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const post = await getPostBySlug(params.slug);

  if (!post) {
    return {
      title: 'Post Not Found | GramFunnels Blog',
    };
  }

  const title = post.metaTitle ?? `${post.title} | GramFunnels Blog`;
  const description = post.metaDescription ?? post.excerpt ?? undefined;
  const canonical = post.canonicalUrl ?? `https://gramfunnels.com/blog/${post.slug}`;

  return {
    title,
    description,
    alternates: {
      canonical,
    },
    openGraph: {
      type: 'article',
      url: canonical,
      title,
      description,
      tags: post.targetKeywords,
      publishedTime: post.publishedAt,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

const splitRelatedPosts = (
  posts: BlogPostSummary[],
  currentSlug: string
): { related: BlogPostSummary[]; suggested: BlogPostSummary[] } => {
  const filtered = posts.filter((post) => post.slug !== currentSlug);
  const related = filtered.slice(0, 2);
  const relatedSlugs = new Set(related.map((post) => post.slug));
  const suggested = filtered.filter((post) => !relatedSlugs.has(post.slug)).slice(0, 3);
  return { related, suggested };
};

export default async function BlogPostPage({ params }: PageProps) {
  const [post, recentPosts] = await Promise.all([
    getPostBySlug(params.slug),
    getRecentPosts(10),
  ]);

  if (!post) {
    notFound();
  }

  const processedContent = enrichHeadings(post.bodyHtml);
  const { related, suggested } = splitRelatedPosts(recentPosts, post.slug);

  // Structured data for SEO
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.excerpt || post.metaDescription,
    author: {
      '@type': 'Person',
      name: post.author,
    },
    publisher: {
      '@type': 'Organization',
      name: 'GramFunnels',
      logo: {
        '@type': 'ImageObject',
        url: 'https://gramfunnels.com/logo.png',
      },
    },
    datePublished: post.publishedAt,
    dateModified: post.publishedAt,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `https://gramfunnels.com/blog/${post.slug}`,
    },
    keywords: post.targetKeywords?.join(', '),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <div className="min-h-screen" style={{ backgroundColor: colors.backgroundDark }}>
        <Header />
        <TableOfContents content={post.bodyHtml} />

      <div className="max-w-7xl mx-auto px-6 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <aside className="hidden lg:block lg:col-span-2">
            <div className="sticky top-24">
              <div
                className="p-4 rounded-lg"
                style={{
                  backgroundColor: colors.backgroundCard,
                  border: `1px solid ${colors.borderGray}`,
                  boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                }}
              >
                <h3 className="text-sm font-semibold mb-3" style={{ color: colors.primaryText }}>
                  Table of Contents
                </h3>
                <nav className="space-y-1" id="toc-nav" />
              </div>
            </div>
          </aside>

          <main className="lg:col-span-7">
            <div className="mb-12">
              <BackLink href="/">← Back to Blog</BackLink>
            </div>

            <header className="mb-16 text-center">
              <div className="mb-6">
                <time className="metadata" dateTime={post.publishedAt}>
                  {formatDate(post.publishedAt)}
                </time>
                <span className="metadata mx-3">•</span>
                <span className="metadata">{post.author}</span>
                <span className="metadata mx-3">•</span>
                <span className="metadata">{formatReadingLabel(post)}</span>
              </div>

              <h1 className="article-body" style={{ color: colors.primaryText, marginBottom: '2rem' }}>
                {post.title}
              </h1>

              {post.excerpt && (
                <p
                  className="text-xl leading-relaxed max-w-3xl mx-auto"
                  style={{ color: colors.secondaryText }}
                >
                  {post.excerpt}
                </p>
              )}
            </header>

            <article
              className="article-body"
              dangerouslySetInnerHTML={{ __html: processedContent }}
              style={{ color: colors.bodyText }}
            />

            <section
              className="mt-20 p-12 rounded-2xl"
              style={{
                backgroundColor: colors.backgroundCard,
                border: `2px solid ${colors.borderGray}`,
              }}
            >
              <div className="grid lg:grid-cols-2 gap-12 items-center">
                <div className="text-center lg:text-left">
                  <h2 className="text-3xl font-bold mb-4" style={{ color: colors.primaryText }}>
                    Ready to Scale Your LinkedIn Outreach?
                  </h2>
                  <p className="text-lg mb-8 leading-relaxed" style={{ color: colors.secondaryText }}>
                    Stop wasting time on cold outreach. Let GramFunnels monitor LinkedIn for buying signals
                    and intercept high-intent prospects before your competition does.
                  </p>

                  <CTAButton href="https://gramfunnels.com">Start Free Trial</CTAButton>
                </div>

                <div className="relative">
                  <Image
                    src="/blog/screenshot.png"
                    alt="GramFunnels Dashboard - LinkedIn High Intent Outreach"
                    width={1280}
                    height={720}
                    priority
                    className="w-full rounded-lg shadow-2xl border"
                    style={{ borderColor: colors.borderGray, height: 'auto' }}
                  />
                </div>
              </div>
            </section>

            {related.length > 0 && (
              <section className="mt-20">
                <h2 className="text-2xl font-bold mb-12" style={{ color: colors.primaryText }}>
                  Related Posts
                </h2>

                <div className="grid md:grid-cols-2 gap-8">
                  {related.map((relatedPost) => (
                    <article
                      key={relatedPost.slug}
                      className="group rounded-xl p-8 transition-all duration-300 hover:transform hover:-translate-y-1 hover:shadow-2xl hover:shadow-blue-500/10"
                      style={{
                        backgroundColor: colors.backgroundCard,
                        border: `1px solid ${colors.borderGray}`,
                        boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
                      }}
                    >
                      <div className="mb-4">
                        <time className="metadata" dateTime={relatedPost.publishedAt}>
                          {formatDate(relatedPost.publishedAt)}
                        </time>
                        <span className="metadata mx-2">•</span>
                        <span className="metadata">{relatedPost.author}</span>
                        <span className="metadata mx-2">•</span>
                        <span className="metadata">{formatReadingLabel(relatedPost)}</span>
                      </div>

                      <h3
                        className="text-xl font-bold mb-4 leading-tight group-hover:opacity-90 transition-opacity"
                        style={{ color: colors.primaryText }}
                      >
                        <Link href={`/${relatedPost.slug}`}>{relatedPost.title}</Link>
                      </h3>

                      {relatedPost.excerpt && (
                        <p className="text-base mb-6 leading-relaxed" style={{ color: colors.secondaryText }}>
                          {relatedPost.excerpt}
                        </p>
                      )}

                      <InteractiveLink href={`/${relatedPost.slug}`}>
                        Read More →
                      </InteractiveLink>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </main>

          <aside className="hidden lg:block lg:col-span-3">
            <div className="sticky top-24 space-y-6">
              <div
                className="p-6 rounded-lg text-center"
                style={{
                  backgroundColor: colors.backgroundCard,
                  border: `2px solid ${colors.borderGray}`,
                  boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                }}
              >
                <h3 className="text-lg font-bold mb-3" style={{ color: colors.primaryText }}>
                  Scale Your LinkedIn Outreach
                </h3>
                <p className="text-sm mb-4" style={{ color: colors.secondaryText }}>
                  Monitor intent signals and generate qualified leads with GramFunnels.
                </p>
                <CTAButton href="https://gramfunnels.com">Start Free Trial</CTAButton>
              </div>

              {suggested.length > 0 && (
                <div
                  className="p-6 rounded-lg"
                  style={{
                    backgroundColor: colors.backgroundCard,
                    border: `1px solid ${colors.borderGray}`,
                    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                  }}
                >
                  <h3 className="text-sm font-semibold mb-3" style={{ color: colors.primaryText }}>
                    Popular Posts
                  </h3>
                  <div className="space-y-3">
                    {suggested.map((popularPost) => (
                      <Link
                        key={popularPost.slug}
                        href={`/${popularPost.slug}`}
                        className="block text-xs hover:opacity-80 transition-opacity"
                        style={{ color: colors.secondaryText }}
                      >
                        {popularPost.title}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
      </div>
    </>
  );
}
