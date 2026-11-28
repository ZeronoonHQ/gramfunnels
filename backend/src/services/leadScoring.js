/**
 * Lead Scoring Service
 * Calculates ICP-based scores for leads to identify best opportunities
 */

/**
 * Main scoring function - calculates 0-100 score for a lead
 * @param {Object} leadProfile - Lead's profile data
 * @param {Object} icpData - User's ICP targeting data
 * @param {Date} messageTimestamp - When the message was sent/received
 * @param {boolean} hasReplied - Whether the lead has replied
 * @returns {number} Score from 0-100
 */
function calculateLeadScore(leadProfile, icpData, messageTimestamp, hasReplied = true) {
    let totalScore = 0;

    // ICP Match Score (0-60 points) - PRIMARY
    totalScore += calculateICPMatchScore(leadProfile, icpData);

    // Engagement Score (0-25 points) - SECONDARY
    totalScore += calculateEngagementScore(messageTimestamp, hasReplied);

    // Profile Quality Score (0-15 points) - TERTIARY
    totalScore += calculateProfileQualityScore(leadProfile);

    return Math.min(100, Math.round(totalScore));
}

/**
 * Calculate ICP match score (0-60 points)
 */
function calculateICPMatchScore(leadProfile, icpData) {
    if (!icpData) return 0;

    let score = 0;

    // Job Title Match (0-25 points)
    score += scoreJobTitleMatch(leadProfile, icpData);

    // Industry/Keywords Match (0-20 points)
    score += scoreIndustryMatch(leadProfile, icpData);

    // Company Size Alignment (0-10 points)
    score += scoreCompanySizeMatch(leadProfile, icpData);

    // Profile Completeness (0-5 points)
    score += scoreProfileCompleteness(leadProfile);

    return score;
}

/**
 * Score job title match (0-25 points)
 */
function scoreJobTitleMatch(leadProfile, icpData) {
    if (!icpData.target_job_titles || icpData.target_job_titles.length === 0) {
        return 0;
    }

    const bio = (leadProfile.bio || leadProfile.description || '').toLowerCase();
    const targetTitles = icpData.target_job_titles.map(t => t.toLowerCase());

    // Check for exact matches
    for (const title of targetTitles) {
        if (bio.includes(title.toLowerCase())) {
            return 25; // Exact match
        }
    }

    // Check for partial matches (keywords from titles)
    const titleKeywords = extractJobTitleKeywords(targetTitles);
    for (const keyword of titleKeywords) {
        if (bio.includes(keyword)) {
            return 15; // Partial match
        }
    }

    return 0;
}

/**
 * Extract key job title keywords (CEO, CTO, Director, Manager, etc.)
 */
function extractJobTitleKeywords(titles) {
    const keywords = new Set();
    const commonTitles = ['ceo', 'cto', 'cfo', 'coo', 'vp', 'director', 'manager', 'head', 'chief', 'founder', 'owner', 'president'];

    titles.forEach(title => {
        const words = title.split(' ').map(w => w.toLowerCase());
        words.forEach(word => {
            if (commonTitles.includes(word)) {
                keywords.add(word);
            }
        });
    });

    return Array.from(keywords);
}

/**
 * Score industry/keyword match (0-20 points)
 */
function scoreIndustryMatch(leadProfile, icpData) {
    const bio = (leadProfile.bio || leadProfile.description || '').toLowerCase();
    let score = 0;

    // Check target industry keywords
    if (icpData.target_industry) {
        const industries = icpData.target_industry.toLowerCase().split(',').map(i => i.trim());
        for (const industry of industries) {
            if (industry && bio.includes(industry)) {
                score += 10;
                break;
            }
        }
    }

    // Check pain points keywords
    if (icpData.pain_points) {
        const painKeywords = extractKeywords(icpData.pain_points);
        const matchCount = painKeywords.filter(keyword => bio.includes(keyword)).length;
        score += Math.min(10, matchCount * 2); // Up to 10 points
    }

    return Math.min(20, score);
}

/**
 * Extract meaningful keywords from text
 */
function extractKeywords(text) {
    if (!text) return [];

    const words = text.toLowerCase()
        .replace(/[^\w\s]/g, ' ')
        .split(/\s+/)
        .filter(w => w.length > 3); // Only words longer than 3 chars

    // Remove common words
    const stopWords = ['that', 'this', 'with', 'have', 'from', 'they', 'will', 'what', 'when', 'where', 'their', 'there'];
    return words.filter(w => !stopWords.includes(w));
}

/**
 * Score company size match (0-10 points)
 */
function scoreCompanySizeMatch(leadProfile, icpData) {
    if (!icpData.target_company_size) return 0;

    const followerCount = leadProfile.followersCount || leadProfile.followers_count || 0;
    const companySizeBracket = mapFollowersToCompanySize(followerCount);
    const targetBracket = icpData.target_company_size;

    if (companySizeBracket === targetBracket) {
        return 10; // Perfect match
    }

    // Check adjacent brackets
    const brackets = ['1-10', '11-50', '51-200', '201-500', '500+'];
    const currentIndex = brackets.indexOf(companySizeBracket);
    const targetIndex = brackets.indexOf(targetBracket);

    if (currentIndex !== -1 && targetIndex !== -1 && Math.abs(currentIndex - targetIndex) === 1) {
        return 5; // Adjacent bracket
    }

    return 0;
}

/**
 * Map follower count to company size bracket
 */
function mapFollowersToCompanySize(followerCount) {
    if (followerCount < 100) return '1-10';
    if (followerCount < 500) return '11-50';
    if (followerCount < 2000) return '51-200';
    if (followerCount < 5000) return '201-500';
    return '500+';
}

/**
 * Score profile completeness (0-5 points)
 */
function scoreProfileCompleteness(leadProfile) {
    let score = 0;

    if (leadProfile.bio || leadProfile.description) score += 2;
    if (leadProfile.website || leadProfile.url) score += 1;
    if (leadProfile.location) score += 1;
    if (leadProfile.profile_image_url || leadProfile.profileImage) score += 1;

    return score;
}

/**
 * Calculate engagement score (0-25 points)
 */
function calculateEngagementScore(messageTimestamp, hasReplied = true) {
    let score = 0;

    // Base engagement points
    if (hasReplied) {
        score = 15; // Has replied to our message
    } else {
        score = 5; // We've sent them a message (awaiting response)
    }

    if (!messageTimestamp) return score;

    const now = new Date();
    const messageDate = new Date(messageTimestamp);
    const hoursSinceMessage = (now - messageDate) / (1000 * 60 * 60);

    // Recency points (0-10 points)
    if (hoursSinceMessage < 24) {
        score += 10; // < 24 hours
    } else if (hoursSinceMessage < 24 * 7) {
        score += 7; // < 7 days
    } else if (hoursSinceMessage < 24 * 30) {
        score += 4; // < 30 days
    } else if (hoursSinceMessage < 24 * 90) {
        score += 2; // < 90 days
    }

    return score;
}

/**
 * Calculate profile quality score (0-15 points)
 */
function calculateProfileQualityScore(leadProfile) {
    let score = 0;

    // Verified account (10 points)
    if (leadProfile.isVerified || leadProfile.verified || leadProfile.is_verified) {
        score += 10;
    }

    // Follower count quality (0-5 points) - sweet spot is 1k-50k
    const followers = leadProfile.followersCount || leadProfile.followers_count || 0;
    if (followers >= 1000 && followers <= 50000) {
        score += 5;
    } else if (followers >= 500 && followers < 1000) {
        score += 3;
    } else if (followers > 50000 && followers <= 100000) {
        score += 3;
    } else if (followers > 100) {
        score += 1;
    }

    return score;
}

/**
 * Get score label for display
 */
function getScoreLabel(score) {
    if (score >= 80) return 'High Intent';
    if (score >= 60) return 'Good Fit';
    if (score >= 40) return 'Engaged';
    return 'Active';
}

/**
 * Get relative time string (e.g., "2m ago", "3h ago")
 */
function getRelativeTimeString(timestamp) {
    const now = new Date();
    const date = new Date(timestamp);
    const seconds = Math.floor((now - date) / 1000);

    if (seconds < 60) return `${seconds}s ago`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
    return `${Math.floor(seconds / 604800)}w ago`;
}

export {
    calculateLeadScore,
    getScoreLabel,
    getRelativeTimeString,
    // Export for testing
    calculateICPMatchScore,
    calculateEngagementScore,
    calculateProfileQualityScore
};
