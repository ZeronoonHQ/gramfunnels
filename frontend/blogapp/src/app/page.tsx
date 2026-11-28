import Image from 'next/image';
import Link from 'next/link';
import Header from '../components/Header';
import CTAButton from '../components/CTAButton';
import InteractiveLink from '../components/InteractiveLink';
import { colors } from '../styles/colors';
import { getRecentPosts } from '../lib/blogPosts';

const formatDate = (value: string) => {
  const date = new Date(value);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

const getReadingTimeLabel = (readingTimeMinutes: number | null) => {
  if (!readingTimeMinutes || readingTimeMinutes < 1) {
    return '3 min read';
  }
  return `${readingTimeMinutes} min read`;
};

// Revalidate every 60 seconds for hourly programmatic SEO publishing
export const revalidate = 60;

export default async function Home() {
  const posts = await getRecentPosts(24);

  return (
    <div className="min-h-screen" style={{ backgroundColor: colors.backgroundDark }}>
      <Header />

      <main className="max-w-5xl mx-auto px-6 py-16">
        <section className="text-center mb-20">
          <h1
            className="text-5xl md:text-6xl font-bold mb-6"
            style={{ color: colors.primaryText }}
          >
            LinkedIn Intent Signals
            <span className="block mt-2" style={{ color: colors.deepBlue }}>
              Insights &amp; Strategies
            </span>
          </h1>
          <p
            className="text-xl mb-8 max-w-3xl mx-auto leading-relaxed"
            style={{ color: colors.secondaryText }}
          >
            Expert tips, strategies, and insights to help you scale your LinkedIn intent-based outreach
            and generate more qualified leads by intercepting buyers showing interest.
          </p>
        </section>

        <section className="mb-20">
          <h2 className="text-3xl font-bold mb-12" style={{ color: colors.primaryText }}>
            Latest Posts
          </h2>

          <div className="grid md:grid-cols-2 gap-8">
            {posts.length === 0 && (
              <div
                className="rounded-xl p-8"
                style={{
                  backgroundColor: colors.backgroundCard,
                  border: `1px solid ${colors.borderGray}`,
                }}
              >
                <p className="text-lg" style={{ color: colors.secondaryText }}>
                  New articles are on the way. Check back soon.
                </p>
              </div>
            )}

            {posts.map((post) => (
              <article
                key={post.slug}
                className="group rounded-xl p-8 transition-all duration-300 hover:transform hover:-translate-y-1 hover:shadow-2xl hover:shadow-blue-500/10"
                style={{
                  backgroundColor: colors.backgroundCard,
                  border: `1px solid ${colors.borderGray}`,
                  boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
                }}
              >
                <div className="mb-4">
                  <time className="metadata" dateTime={post.publishedAt}>
                    {formatDate(post.publishedAt)}
                  </time>
                  <span className="metadata mx-2">•</span>
                  <span className="metadata">{post.author}</span>
                  <span className="metadata mx-2">•</span>
                  <span className="metadata">{getReadingTimeLabel(post.readingTimeMinutes)}</span>
                </div>

                <h3
                  className="text-2xl font-bold mb-4 leading-tight group-hover:opacity-90 transition-opacity"
                  style={{ color: colors.primaryText }}
                >
                  <Link href={`/${post.slug}`}>
                    {post.title}
                  </Link>
                </h3>

                {post.excerpt && (
                  <p
                    className="text-base mb-6 leading-relaxed"
                    style={{ color: colors.secondaryText }}
                  >
                    {post.excerpt}
                  </p>
                )}

                <InteractiveLink href={`/${post.slug}`}>
                  Read More →
                </InteractiveLink>
              </article>
            ))}
          </div>
        </section>

        <section
          className="p-12 rounded-2xl"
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
              <p
                className="text-lg mb-8 leading-relaxed"
                style={{ color: colors.secondaryText }}
              >
                Stop wasting time on cold outreach. Let GramFunnels monitor LinkedIn for buying signals
                and intercept high-intent prospects before your competition does.
              </p>

              <CTAButton href="https://gramfunnels.com">
                Start Free Trial
              </CTAButton>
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
      </main>
    </div>
  );
}
