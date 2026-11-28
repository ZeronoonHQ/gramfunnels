/**
 * GramFunnels Product Facts - Single Source of Truth
 *
 * This is the authoritative source for all factual information about GramFunnels.
 * Used by AI fact-checker to validate blog content accuracy.
 *
 * IMPORTANT: Keep this accurate and up to date.
 * Last updated: Feb 2025 (from landing page)
 */

export const PRODUCT_FACTS = {
  // Core Product Information
  product: {
    name: 'GramFunnels',
    type: 'LinkedIn high-intent outbound engine for B2B',

    // Current platforms (factual, verifiable)
    currentPlatforms: ['LinkedIn'],

    // Core features (what we actually do)
    coreFeatures: [
      'Demand Surface Mapping (300+ live intent signals)',
      'Intent Interception - reaching prospects showing buying behavior',
      'AI SDR (automated prospecting, messaging, follow-up 24/7)',
      'External infrastructure for outreach (brand safety - never touches personal accounts)',
      'AI-personalized outreach messaging based on prospect behavior',
      'Unified inbox for managing all conversations across accounts',
      'Warm lead handoffs to calendar',
      'Buying signal detection (competitor engagement, search behavior)',
      'Multi-touch sequences that adapt based on engagement',
      'Weekly intelligence reports and optimization (Done-For-You plan)'
    ],

    // Primary use cases
    useCases: [
      'B2B outbound on LinkedIn',
      'Booking qualified sales calls',
      'Lead generation with intent data',
      'Sales pipeline building',
      'B2B customer acquisition',
      'Competitor audience interception'
    ],

    // Pricing (current as of landing page)
    pricing: {
      starter: {
        price: '$99/month',
        includes: [
          '2 LinkedIn accounts',
          '1 AI SDR account',
          'AI-personalized outreach messaging',
          '100% brand safety - external infrastructure'
        ]
      },
    },

    // Key terminology
    terminology: {
      demandSurface: 'The map of people already showing buying intent in your market',
      intentInterception: 'Reaching prospects at the moment they show buying behavior, not months later',
      signalBeforeScale: 'Validating market demand with real intent data before investing in scaling'
    },

    // What we DON'T do (important for fact-checking)
    notSupported: [
      'Twitter/X automation',
      'Instagram automation',
      'Facebook automation',
      'TikTok automation',
      'YouTube automation',
      'Pinterest automation',
      'Email outreach',
      'Cold calling'
    ]
  },

  // Competitor Information
  competitors: {
    // Tools in the SAME category (LinkedIn automation / outbound)
    sameCategory: [
      { name: 'Expandi', platform: 'LinkedIn', type: 'LinkedIn automation' },
      { name: 'Dux-Soup', platform: 'LinkedIn', type: 'LinkedIn automation' },
      { name: 'Phantombuster', platform: 'LinkedIn', type: 'LinkedIn automation / scraping' },
      { name: 'Octopus CRM', platform: 'LinkedIn', type: 'LinkedIn automation' },
      { name: 'Waalaxy', platform: 'LinkedIn', type: 'LinkedIn automation' },
      { name: 'LinkedHelper', platform: 'LinkedIn', type: 'LinkedIn automation' },
      { name: 'Salesflow', platform: 'LinkedIn', type: 'LinkedIn outreach' },
      { name: 'Zopto', platform: 'LinkedIn', type: 'LinkedIn outreach' },
      { name: 'We-Connect', platform: 'LinkedIn', type: 'LinkedIn automation' }
    ],

    // Tools in DIFFERENT categories (should NOT be compared to us)
    differentCategories: [
      { name: 'Later', platform: 'Instagram', type: 'Instagram scheduling' },
      { name: 'Buffer', platform: 'Multi-platform', type: 'Social media scheduling' },
      { name: 'Hootsuite', platform: 'Multi-platform', type: 'Social media management' },
      { name: 'Sprout Social', platform: 'Multi-platform', type: 'Social media management' },
      { name: 'Drippi', platform: 'Twitter/X', type: 'Twitter/X DM automation' }
    ]
  },

  // Validation Rules (what AI should check)
  validationRules: {
    // Platform accuracy
    platformMentions: {
      rule: 'GramFunnels should only be described as a LinkedIn outbound / intent tool',
      mustNotSay: [
        'Twitter automation',
        'X automation',
        'Instagram automation',
        'Facebook tool',
        'TikTok automation',
        'email outreach tool'
      ]
    },

    // Feature accuracy
    featureClaims: {
      rule: 'Only claim features from coreFeatures list',
      mustNotClaim: [
        'Features not in coreFeatures',
        'Specific numeric limits not listed above'
      ]
    },

    // Competitor comparisons
    competitorMentions: {
      rule: 'Compare to LinkedIn outbound tools only',
      mustNotCompare: [
        'Instagram-only tools',
        'Twitter/X-only tools',
        'Tools on platforms we do not support'
      ],
      mustVerify: 'Competitor platform matches our platform (LinkedIn)'
    },

    // Pricing mentions
    pricingMentions: {
      rule: 'Prefer not to mention specific pricing unless directly relevant',
      allowedMentions: [
        'Starting at $99/month for the Starter plan',
        '$500/month for the Done-For-You plan',
        '20 booked calls in 60 days guarantee'
      ],
      mustNotSay: [
        '$1,000 for 14-day pilot sprint (OUTDATED)',
        '$49/account (OUTDATED)',
        'Any pricing not listed above'
      ]
    }
  }
};

/**
 * Helper function to check if a platform is supported
 */
export function isPlatformSupported(platform) {
  const normalized = platform.toLowerCase().trim();
  return PRODUCT_FACTS.product.currentPlatforms.some(
    p => p.toLowerCase() === normalized
  );
}

/**
 * Helper function to check if a platform is explicitly NOT supported
 */
export function isPlatformNotSupported(platform) {
  const normalized = platform.toLowerCase().trim();
  return PRODUCT_FACTS.product.notSupported.some(
    p => p.toLowerCase().includes(normalized)
  );
}

/**
 * Helper function to check if a tool is a valid competitor (same category)
 */
export function isValidCompetitor(toolName) {
  return PRODUCT_FACTS.competitors.sameCategory.some(
    comp => comp.name.toLowerCase() === toolName.toLowerCase()
  );
}

/**
 * Helper function to check if a tool is in a different category (should NOT compare)
 */
export function isInvalidCompetitor(toolName) {
  return PRODUCT_FACTS.competitors.differentCategories.some(
    comp => comp.name.toLowerCase() === toolName.toLowerCase()
  );
}

export default PRODUCT_FACTS;
