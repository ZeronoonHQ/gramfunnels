/**
 * Unified Credit Cost Configuration
 * All platform feature costs in one place for easy adjustment
 */

export const CREDIT_COSTS = {
    // LEAD SCRAPING
    scraping: {
        apify_hashtag: 1,        // 1 credit per lead (Instagram hashtag via Apify)
        apify_profile: 1,        // 1 credit per lead (Instagram profile via Apify)
        unipile_twitter: 0,      // FREE (Twitter keyword, hashtag via Unipile)
        unipile_instagram: 0,    // FREE (Instagram followers/following via Unipile)
        unipile_linkedin: 0,     // FREE (LinkedIn connections via Unipile)
        contact_list: 0          // FREE (uploaded contact lists)
    },

    // AI FEATURES
    ai: {
        keyword_expansion: 5,     // 5 credits per keyword generation (generates 3-5 keywords)
        lead_qualification: 0.1   // 0.1 credits per lead qualified (batch of 50-100 leads = 5-10 credits)
    },

    // INFINITE OUTREACH
    infinite_outreach: {
        hashtag_scraping: 1,      // 1 credit per lead (same as normal scraping)
        ai_expansion: 5,          // 5 credits per expansion cycle (same as AI keyword cost)
        ai_qualification: 0.1     // 0.1 credits per lead (same as AI qualification cost)
    }
};

// SUBSCRIPTION PLAN ALLOCATIONS
export const PLAN_CREDITS = {
    // Core Plans
    growth_1_account: 2000,      // $49/month Growth plan = 2000 credits
    monthly: 1000,                // $39/month Basic = 1000 credits
    yearly: 5000,                 // $197/year = 5000 credits (annual discount)
    lifetime: 10000,              // $349 lifetime = 10000 credits

    // Legacy/Special Plans
    pro: 2500,                    // Pro plan = 2500 credits
    enterprise: 20000             // Enterprise = 20000 credits
};

/**
 * Calculate credit cost for a specific action
 * @param {string} featureType - The feature category (e.g., 'scraping', 'ai', 'infinite_outreach')
 * @param {string} action - The specific action (e.g., 'apify_hashtag', 'keyword_expansion')
 * @param {number} quantity - The number of units (default 1)
 * @returns {number} Total credits needed
 */
export function calculateCreditCost(featureType, action, quantity = 1) {
    const category = CREDIT_COSTS[featureType];
    if (!category) {
        throw new Error(`Unknown feature type: ${featureType}`);
    }

    const costPerUnit = category[action];
    if (costPerUnit === undefined) {
        throw new Error(`Unknown action: ${action} in feature type: ${featureType}`);
    }

    return Math.ceil(costPerUnit * quantity);
}
