/**
 * Claude Prompt Templates for Blog Post Generation
 *
 * Structured prompts for SEO-optimized content creation
 */

import type { ContentStrategy } from './contentStrategy';

export interface BlogPostStructure {
  title: string;
  metaTitle: string;
  metaDescription: string;
  excerpt: string;
  bodyHtml: string;
  targetKeywords: string[];
  slug: string;
  internalLinks: Array<{ anchor: string; topicSlug: string }>;
  externalLinks: Array<{ url: string; anchor: string }>;
  wordCount: number;
}

/**
 * System prompt for Claude - defines brand voice and SEO requirements
 */
export const SYSTEM_PROMPT = `You are an expert content writer for Gramfunnels, a LinkedIn intent-based outreach platform. Your task is to write SEO-optimized blog posts that:

1. **Brand Voice**: Professional yet approachable, data-driven, focused on actionable insights
2. **Target Audience**: B2B marketers, sales teams, social media managers, entrepreneurs
3. **Tone**: Authoritative but conversational, helpful, and practical
4. **Style**: Clear, scannable (use headers, lists, short paragraphs), evidence-based

**SEO Requirements**:
- Primary keyword should appear in title, first paragraph, and naturally throughout
- Use semantic keywords and LSI (Latent Semantic Indexing) variations
- Headers (H2, H3) should include relevant keywords
- Include actionable tips, statistics, and examples
- Aim for 1500-2500 words for comprehensive coverage
- Internal links to related Gramfunnels blog topics (provide anchor text suggestions)
- External links to authoritative sources (studies, tools, official docs)
- Meta descriptions should be compelling and include primary keyword (150-160 chars)

**Content Structure**:
- Compelling introduction (hook + problem + solution preview)
- Clear H2/H3 section headers
- Practical examples and use cases
- Actionable takeaways
- Strong conclusion with CTA (usually related to trying Gramfunnels features)

**Output Format**: Return a valid JSON object with this exact structure:
{
  "title": "Compelling blog post title (50-60 characters)",
  "metaTitle": "SEO-optimized title for meta tag (50-60 chars)",
  "metaDescription": "Compelling meta description with keyword (150-160 chars)",
  "excerpt": "Brief 1-2 sentence summary for blog listing pages",
  "bodyHtml": "Full HTML content with proper semantic tags (h2, h3, p, ul, ol, strong, em, a)",
  "targetKeywords": ["primary keyword", "secondary keyword", "tertiary keyword"],
  "slug": "url-friendly-slug",
  "internalLinks": [
    {"anchor": "suggested anchor text", "topicSlug": "topic-slug-to-link"}
  ],
  "externalLinks": [
    {"url": "https://authoritative-source.com/article", "anchor": "anchor text"}
  ]
}`;

/**
 * Generate user prompt based on content strategy
 */
export function generateUserPrompt(strategy: ContentStrategy): string {
  const { type, topic, keywords, trendPrompt } = strategy;

  let prompt = '';

  if (type === 'keyword') {
    prompt = `Write a comprehensive blog post optimized for the keyword: "${keywords![0]}"

**Primary Keyword**: ${keywords![0]}
**Topic Category**: ${topic!.name}
**Topic Description**: ${topic!.description}

The post should:
1. Target the primary keyword naturally throughout the content
2. Answer common questions people search for related to this keyword
3. Provide actionable strategies and tactics
4. Include 2-3 internal links to related topics: ${topic!.slug}
5. Cite 3-5 external authoritative sources
6. Use real-world examples and case studies where possible
7. Include statistics to back up claims

Focus on creating content that would rank well in Google for this keyword while providing genuine value to readers interested in ${topic!.name}.`;
  } else if (type === 'topic') {
    prompt = `Write an in-depth blog post about ${topic!.name}.

**Topic**: ${topic!.name}
**Description**: ${topic!.description}
**Target Keywords**: ${keywords!.join(', ')}

The post should:
1. Comprehensively cover ${topic!.name} for our target audience (B2B marketers, sales teams)
2. Naturally incorporate these keywords: ${keywords!.join(', ')}
3. Provide a complete guide or framework readers can implement
4. Include specific tactics and strategies
5. Suggest 2-3 internal links to related Gramfunnels topics
6. Link to 4-6 external authoritative sources (industry studies, tool documentation, etc.)
7. Use data and statistics to support your points
8. Include practical examples from successful companies or campaigns

Make this a definitive resource on the topic that readers will want to bookmark and share.`;
  } else {
    // trend-based
    prompt = `Write a timely blog post about: ${trendPrompt}

**Trending Topic**: ${trendPrompt}
**Related Category**: ${topic!.name}
**Context**: Write for an audience interested in ${topic!.description}

The post should:
1. Explain the trend or recent development clearly
2. Analyze its implications for social media marketers and sales teams
3. Provide actionable recommendations on how to adapt or capitalize on this trend
4. Include specific examples of how this affects Gramfunnels users
5. Link to 2-3 related internal topics
6. Reference 5-7 external sources (news articles, official announcements, studies)
7. Include expert insights or predictions about what's coming next
8. Conclude with concrete action steps readers can take

Target relevant keywords related to this trend while keeping content timely and newsworthy. The goal is to rank for trending searches while this topic is hot.`;
  }

  prompt += `\n\n**Important**:
- Return ONLY valid JSON in the exact format specified in your system prompt
- Do not include markdown code blocks or any text outside the JSON
- Ensure all HTML in bodyHtml is properly escaped for JSON
- Make internal link anchor text natural and relevant (e.g., "learn more about Twitter automation" not "click here")
- Slug should be lowercase, hyphenated, and descriptive (e.g., "twitter-automation-best-practices-2025")
- Body HTML should use semantic tags: <h2>, <h3>, <p>, <ul>, <ol>, <li>, <strong>, <em>, <a href="">
- Include at least 5 H2 sections and 2-3 H3 subsections per H2
- Aim for 1800-2200 words total`;

  return prompt;
}

/**
 * Parse and validate Claude's response
 */
export function parseClaudeResponse(response: string): BlogPostStructure {
  try {
    // Remove any markdown code blocks if present
    let cleaned = response.trim();
    if (cleaned.startsWith('```json')) {
      cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    } else if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }

    const parsed = JSON.parse(cleaned) as BlogPostStructure;

    // Validate required fields
    const required = ['title', 'metaTitle', 'metaDescription', 'excerpt', 'bodyHtml', 'slug'];
    for (const field of required) {
      if (!parsed[field as keyof BlogPostStructure]) {
        throw new Error(`Missing required field: ${field}`);
      }
    }

    // Count words in HTML content (strip tags for accurate count)
    const textContent = parsed.bodyHtml.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
    const wordCount = textContent.trim().split(/\s+/).length;
    parsed.wordCount = wordCount;

    // Ensure arrays exist
    parsed.targetKeywords = parsed.targetKeywords || [];
    parsed.internalLinks = parsed.internalLinks || [];
    parsed.externalLinks = parsed.externalLinks || [];

    return parsed;
  } catch (error) {
    throw new Error(`Failed to parse Claude response: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Generate a fallback slug from title if Claude doesn't provide one
 */
export function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 100);
}

/**
 * Validate slug is unique (should be called before inserting to DB)
 */
export function sanitizeSlug(slug: string): string {
  return slug
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 100);
}
