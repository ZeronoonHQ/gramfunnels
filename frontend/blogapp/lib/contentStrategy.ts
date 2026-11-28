/**
 * Content Strategy Configuration for Programmatic SEO
 *
 * Implements a mixed approach:
 * - 40% Keyword-driven content
 * - 40% Topic rotation
 * - 20% Trend-based content
 */

export interface Topic {
  id: string;
  slug: string;
  name: string;
  description: string;
  keywords: string[];
}

export interface ContentStrategy {
  type: 'keyword' | 'topic' | 'trend';
  topic?: Topic;
  keywords?: string[];
  trendPrompt?: string;
}

// Topics from your database schema
export const TOPICS: Topic[] = [
  {
    id: 'linkedin-outreach',
    slug: 'linkedin-outreach',
    name: 'LinkedIn Outreach',
    description: 'Intent-based outreach and lead generation on LinkedIn',
    keywords: [
      'linkedin intent signals',
      'linkedin outreach automation',
      'linkedin lead generation',
      'linkedin prospecting',
      'linkedin b2b sales',
      'linkedin signal monitoring',
      'intent-based outreach',
      'linkedin buying signals',
      'linkedin sales automation',
      'linkedin connection strategy'
    ]
  },
  {
    id: 'social-automation',
    slug: 'social-automation',
    name: 'Social Media Automation',
    description: 'Automation tools and strategies for social media marketing',
    keywords: [
      'social media automation tools',
      'automated social posting',
      'social media scheduling',
      'instagram automation',
      'linkedin automation',
      'social media bot',
      'automated engagement',
      'social media workflow',
      'multi-platform automation',
      'social media ai tools'
    ]
  },
  {
    id: 'social-marketing',
    slug: 'social-marketing',
    name: 'Social Media Marketing',
    description: 'Marketing strategies and best practices for social platforms',
    keywords: [
      'social media marketing strategy',
      'social media roi',
      'content marketing social',
      'social media advertising',
      'organic social growth',
      'social media analytics',
      'influencer marketing',
      'social media campaigns',
      'viral marketing tactics',
      'social media trends 2025'
    ]
  },
  {
    id: 'sales-automation',
    slug: 'sales-automation',
    name: 'Sales Automation',
    description: 'Automating sales processes and workflows',
    keywords: [
      'sales automation software',
      'automated sales funnel',
      'crm automation',
      'sales process automation',
      'automated lead qualification',
      'sales workflow automation',
      'email automation sales',
      'sales ai tools',
      'automated follow-up sequences',
      'sales pipeline automation'
    ]
  },
  {
    id: 'team-operations',
    slug: 'team-operations',
    name: 'Team Operations',
    description: 'Managing and optimizing team workflows',
    keywords: [
      'team workflow automation',
      'remote team management',
      'team collaboration tools',
      'operational efficiency',
      'team productivity software',
      'workflow optimization',
      'team process automation',
      'remote work tools',
      'team performance metrics',
      'agile team operations'
    ]
  },
  {
    id: 'growth-strategy',
    slug: 'growth-strategy',
    name: 'Growth Strategy',
    description: 'Business growth tactics and scaling strategies',
    keywords: [
      'growth hacking strategies',
      'saas growth tactics',
      'customer acquisition',
      'growth marketing',
      'scaling business operations',
      'user growth strategies',
      'product-led growth',
      'viral growth tactics',
      'retention strategies',
      'growth metrics kpis'
    ]
  }
];

// High-value SEO keywords across all topics
export const HIGH_VALUE_KEYWORDS = [
  // General automation
  'marketing automation best practices 2025',
  'how to automate social media outreach',
  'ai tools for social media marketing',
  'automated lead generation strategies',

  // Platform-specific
  'linkedin intent signal monitoring',
  'linkedin outreach automation guide',
  'linkedin buying signals detection',
  'linkedin prospecting without getting banned',

  // Problem-solving
  'how to get more leads on social media',
  'cold outreach that actually works',
  'increase social media engagement automatically',
  'automate sales without losing personalization',

  // Comparison/listicle
  'best social media automation tools 2025',
  'top 10 sales automation platforms',
  'gramfunnels vs competitors comparison',

  // Industry trends
  'future of social media automation',
  'ai in sales automation trends',
  'social selling strategies 2025',
  'automation compliance and regulations'
];

// Trending topics for the automation/social media industry
export const TREND_PROMPTS = [
  'Latest changes to LinkedIn policies and intent signal monitoring',
  'New AI features in LinkedIn sales automation tools',
  'Recent case studies of successful intent-based outreach campaigns',
  'Emerging buying signals for B2B lead generation on LinkedIn',
  'Latest compliance updates for LinkedIn automation',
  'New integrations between CRM and LinkedIn platforms',
  'Recent studies on LinkedIn outreach ROI and effectiveness',
  'Changes in LinkedIn algorithm affecting intent detection',
  'New features in LinkedIn automation platforms',
  'Recent success stories in LinkedIn intent strike methodology'
];

// Internal linking strategy - links to existing blog topics
export const INTERNAL_LINKING_ANCHORS = {
  'linkedin-outreach': [
    'LinkedIn intent signal strategies',
    'LinkedIn automation tools',
    'intent-based outreach best practices',
    'LinkedIn lead generation'
  ],
  'social-automation': [
    'social media automation',
    'automated social posting',
    'social scheduling tools',
    'automation platforms'
  ],
  'social-marketing': [
    'social media marketing',
    'content marketing strategies',
    'social ROI optimization',
    'engagement tactics'
  ],
  'sales-automation': [
    'sales automation',
    'automated sales funnels',
    'CRM automation',
    'lead qualification'
  ],
  'team-operations': [
    'team workflow optimization',
    'remote team management',
    'collaboration tools',
    'operational efficiency'
  ],
  'growth-strategy': [
    'growth hacking',
    'scaling strategies',
    'customer acquisition',
    'product-led growth'
  ]
};

/**
 * Determine content strategy for this generation cycle
 * Uses a deterministic approach based on hour of day
 */
export function getContentStrategy(hour: number = new Date().getHours()): ContentStrategy {
  // Use hour to determine strategy type
  const cyclePosition = hour % 10;

  // 40% keyword-driven (cycles 0-3)
  if (cyclePosition <= 3) {
    const keywordIndex = Math.floor(Math.random() * HIGH_VALUE_KEYWORDS.length);
    const keywords = [HIGH_VALUE_KEYWORDS[keywordIndex]];

    // Find relevant topic based on keyword content
    const topic = TOPICS.find(t =>
      t.keywords.some(k =>
        keywords[0].toLowerCase().includes(k.toLowerCase().split(' ')[0])
      )
    ) || TOPICS[hour % TOPICS.length];

    return {
      type: 'keyword',
      topic,
      keywords
    };
  }

  // 40% topic rotation (cycles 4-7)
  if (cyclePosition <= 7) {
    const topicIndex = Math.floor(hour / 10) % TOPICS.length;
    const topic = TOPICS[topicIndex];

    // Select 2-3 keywords from the topic
    const numKeywords = 2 + (hour % 2);
    const keywords = topic.keywords
      .sort(() => 0.5 - Math.random())
      .slice(0, numKeywords);

    return {
      type: 'topic',
      topic,
      keywords
    };
  }

  // 20% trend-based (cycles 8-9)
  const trendIndex = hour % TREND_PROMPTS.length;
  const trendPrompt = TREND_PROMPTS[trendIndex];

  // Associate with a relevant topic
  const topic = TOPICS[hour % TOPICS.length];

  return {
    type: 'trend',
    topic,
    trendPrompt
  };
}

/**
 * Get suggested internal links for a given topic
 */
export function getSuggestedInternalLinks(topicSlug: string, count: number = 3): string[] {
  const anchors = INTERNAL_LINKING_ANCHORS[topicSlug as keyof typeof INTERNAL_LINKING_ANCHORS] || [];
  return anchors
    .sort(() => 0.5 - Math.random())
    .slice(0, count);
}

/**
 * Calculate reading time based on word count
 * Average reading speed: 200-250 words per minute
 */
export function calculateReadingTime(wordCount: number): number {
  return Math.ceil(wordCount / 225);
}

/**
 * Extract keywords from generated content (simple implementation)
 */
export function extractKeywords(content: string, targetKeywords: string[]): string[] {
  const text = content.toLowerCase();
  return targetKeywords.filter(keyword =>
    text.includes(keyword.toLowerCase())
  );
}
