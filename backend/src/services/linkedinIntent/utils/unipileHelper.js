/**
 * Unipile Helper Utilities
 *
 * Helper functions for parsing and normalizing Unipile API responses
 */

import { CONFIG } from '../config.js';

/**
 * Normalize post data from Unipile response
 * @param {object} rawPost - Raw post data from Unipile
 * @param {string} campaignId - Campaign ID
 * @param {string} sourceId - Source ID
 * @returns {object} - Normalized post data for database insertion
 */
export function normalizePost(rawPost, campaignId, sourceId) {
    return {
        campaign_id: campaignId,
        source_id: sourceId,
        linkedin_post_id: rawPost.social_id || rawPost.id || rawPost.post_id,
        post_url: rawPost.share_url || rawPost.url || rawPost.post_url,
        author_name: rawPost.author?.name || rawPost.author_name,
        author_profile_url: rawPost.author?.profile_url || rawPost.author_url,
        author_linkedin_id: rawPost.author?.id || rawPost.author_id,
        post_text: rawPost.text || rawPost.content || rawPost.post_text,
        posted_at: rawPost.created_at || rawPost.posted_at || new Date().toISOString(),
        comment_count: rawPost.stats?.comments || rawPost.comment_count || 0,
        reaction_count: rawPost.stats?.reactions || rawPost.reaction_count || 0,
        unique_engagers_count: 0,
        next_check_at: new Date().toISOString(),
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    };
}

/**
 * Normalize comment data from Unipile response
 * @param {object} rawComment - Raw comment data from Unipile
 * @param {string} campaignId - Campaign ID
 * @param {string} trackedPostId - Tracked post ID (our internal ID)
 * @returns {object} - Normalized event data
 */
export function normalizeComment(rawComment, campaignId, trackedPostId) {
    const commentText = rawComment.text || rawComment.content || '';

    // Extract author info - Unipile uses author_details for LinkedIn comments
    const authorId = rawComment.author_details?.id || rawComment.author?.id || rawComment.author_id;
    const authorName = rawComment.author_details?.name || rawComment.author?.name || rawComment.author_name;
    const authorProfileUrl = rawComment.author_details?.profile_url || rawComment.author?.profile_url || rawComment.author_url;
    const authorHeadline = rawComment.author_details?.headline || rawComment.author?.headline || null;
    const authorPictureUrl = rawComment.author_details?.picture_url || rawComment.author_details?.profile_picture || rawComment.author_details?.avatar_url || rawComment.author?.picture_url || rawComment.author?.profile_picture || rawComment.author?.avatar_url || null;

    // Generate event ID if missing (use author_id + post_id + timestamp as fallback)
    const eventId = rawComment.id || rawComment.comment_id ||
                     `comment_${authorId}_${trackedPostId}_${Date.now()}`;

    return {
        campaign_id: campaignId,
        tracked_post_id: trackedPostId,
        event_id: eventId,
        event_type: CONFIG.EVENT_TYPES.COMMENT,
        reaction_type: null,
        comment_text: commentText,
        comment_length: commentText.length,
        engager_name: authorName,
        engager_profile_url: authorProfileUrl,
        engager_linkedin_id: authorId,
        engager_headline: authorHeadline,
        engager_picture_url: authorPictureUrl,
        engager_location: null,
        event_timestamp: rawComment.date || rawComment.created_at || new Date().toISOString(),
        is_processed: false,
        created_at: new Date().toISOString()
    };
}

/**
 * Normalize reaction data from Unipile response
 * @param {object} rawReaction - Raw reaction data from Unipile
 * @param {string} campaignId - Campaign ID
 * @param {string} trackedPostId - Tracked post ID (our internal ID)
 * @returns {object} - Normalized event data
 */
export function normalizeReaction(rawReaction, campaignId, trackedPostId) {
    // Map Unipile reaction types to our types
    const reactionType = mapReactionType(rawReaction.reaction_type || rawReaction.type);

    // Extract author info - Unipile uses author_details for LinkedIn reactions
    const authorId = rawReaction.author_details?.id || rawReaction.author?.id || rawReaction.author_id;
    const authorName = rawReaction.author_details?.name || rawReaction.author?.name || rawReaction.author_name;
    const authorProfileUrl = rawReaction.author_details?.profile_url || rawReaction.author?.profile_url || rawReaction.author_url;
    const authorHeadline = rawReaction.author_details?.headline || rawReaction.author?.headline || null;
    const authorPictureUrl = rawReaction.author_details?.picture_url || rawReaction.author_details?.profile_picture || rawReaction.author_details?.avatar_url || rawReaction.author?.picture_url || rawReaction.author?.profile_picture || rawReaction.author?.avatar_url || null;

    // Generate event ID if missing
    const eventId = rawReaction.id || `reaction_${authorId}_${trackedPostId}_${reactionType}`;

    return {
        campaign_id: campaignId,
        tracked_post_id: trackedPostId,
        event_id: eventId,
        event_type: CONFIG.EVENT_TYPES.REACTION,
        reaction_type: reactionType,
        comment_text: null,
        comment_length: null,
        engager_name: authorName,
        engager_profile_url: authorProfileUrl,
        engager_linkedin_id: authorId,
        engager_headline: authorHeadline,
        engager_picture_url: authorPictureUrl,
        engager_location: null,
        event_timestamp: rawReaction.date || rawReaction.created_at || new Date().toISOString(),
        is_processed: false,
        created_at: new Date().toISOString()
    };
}

/**
 * Map Unipile reaction type to our normalized type
 * @param {string} unipileType - Unipile reaction type
 * @returns {string} - Normalized reaction type
 */
export function mapReactionType(unipileType) {
    if (!unipileType) return CONFIG.REACTION_TYPES.LIKE;

    const typeLower = unipileType.toLowerCase();

    // Map various formats to our constants
    const typeMap = {
        'like': CONFIG.REACTION_TYPES.LIKE,
        'love': CONFIG.REACTION_TYPES.LOVE,
        'celebrate': CONFIG.REACTION_TYPES.CELEBRATE,
        'support': CONFIG.REACTION_TYPES.SUPPORT,
        'insightful': CONFIG.REACTION_TYPES.INSIGHTFUL,
        'funny': CONFIG.REACTION_TYPES.FUNNY,
        'praise': CONFIG.REACTION_TYPES.CELEBRATE, // Alternative name
        'empathy': CONFIG.REACTION_TYPES.SUPPORT, // Alternative name
        'interest': CONFIG.REACTION_TYPES.INSIGHTFUL // Alternative name
    };

    return typeMap[typeLower] || CONFIG.REACTION_TYPES.LIKE;
}

/**
 * Extract LinkedIn profile data from Unipile user object
 * @param {object} rawProfile - Raw profile data from Unipile
 * @returns {object} - Normalized profile data
 */
export function normalizeProfile(rawProfile) {
    return {
        linkedin_profile_id: rawProfile.id || rawProfile.user_id,
        profile_url: rawProfile.profile_url || rawProfile.url,
        name: rawProfile.name || rawProfile.full_name,
        headline: rawProfile.headline || rawProfile.title,
        location: rawProfile.location,
        profile_picture_url: rawProfile.profile_picture || rawProfile.avatar_url || rawProfile.picture_url
    };
}

/**
 * Parse error from Unipile API response
 * @param {Error} error - Axios error object
 * @returns {object} - { isRateLimit, isAuthError, isSuspended, message }
 */
export function parseUnipileError(error) {
    const status = error.response?.status;
    const errorData = error.response?.data;
    const errorMessage = errorData?.message || error.message;

    return {
        isRateLimit: status === 429 || errorMessage.includes('rate limit'),
        isAuthError: status === 401 || status === 403,
        isSuspended: errorMessage.includes('suspended') || errorMessage.includes('banned'),
        isNotFound: status === 404,
        status,
        message: errorMessage,
        details: errorData
    };
}

/**
 * Build search query for LinkedIn posts
 * @param {string} keyword - Search keyword
 * @param {object} options - Additional search options
 * @returns {string} - Formatted search query
 */
export function buildSearchQuery(keyword, options = {}) {
    // LinkedIn search syntax
    let query = keyword;

    // Add filters if provided
    if (options.exactPhrase) {
        query = `"${keyword}"`;
    }

    // Future: Add date filters, author filters, etc.

    return query;
}

/**
 * Extract user ID from various LinkedIn identifier formats
 * @param {string} identifier - Profile URL, username, or ID
 * @returns {string} - Extracted user ID
 */
export function extractLinkedInUserId(identifier) {
    if (!identifier) return null;

    // If it's already an ID (no http), return as-is
    if (!identifier.includes('http')) {
        return identifier;
    }

    // Extract from URL patterns
    // https://www.linkedin.com/in/username/
    const profileMatch = identifier.match(/linkedin\.com\/in\/([^\/\?]+)/);
    if (profileMatch) return profileMatch[1];

    // https://www.linkedin.com/company/company-name/
    const companyMatch = identifier.match(/linkedin\.com\/company\/([^\/\?]+)/);
    if (companyMatch) return companyMatch[1];

    // Fallback: return original
    return identifier;
}

/**
 * Calculate next check time for a post based on age
 * @param {Date} postedAt - When the post was created
 * @param {number} checkFrequencyMinutes - Base check frequency
 * @returns {Date} - Next check timestamp
 */
export function calculateNextCheckTime(postedAt, checkFrequencyMinutes = CONFIG.ENGAGEMENT_CHECK_FREQUENCY_MINUTES) {
    const nextCheck = new Date();
    nextCheck.setMinutes(nextCheck.getMinutes() + checkFrequencyMinutes);
    return nextCheck;
}

/**
 * Check if post is too old to continue tracking
 * @param {Date} postedAt - When the post was created
 * @param {number} maxPostAgeDays - Maximum post age to track
 * @returns {boolean} - True if post is too old
 */
export function isPostTooOld(postedAt, maxPostAgeDays = CONFIG.DEFAULT_MAX_POST_AGE_DAYS) {
    const ageInDays = (Date.now() - new Date(postedAt).getTime()) / (1000 * 60 * 60 * 24);
    return ageInDays > maxPostAgeDays;
}

/**
 * Generate a unique event ID for reactions (when not provided by API)
 * @param {string} authorId - Engager's LinkedIn ID
 * @param {string} postId - Post ID
 * @param {string} reactionType - Type of reaction
 * @returns {string} - Generated event ID
 */
export function generateReactionEventId(authorId, postId, reactionType) {
    return `${authorId}_${postId}_${reactionType}`;
}

/**
 * Batch items into chunks for processing
 * @param {Array} items - Items to batch
 * @param {number} batchSize - Size of each batch
 * @returns {Array<Array>} - Array of batches
 */
export function batchItems(items, batchSize) {
    const batches = [];
    for (let i = 0; i < items.length; i += batchSize) {
        batches.push(items.slice(i, i + batchSize));
    }
    return batches;
}

export default {
    normalizePost,
    normalizeComment,
    normalizeReaction,
    mapReactionType,
    normalizeProfile,
    parseUnipileError,
    buildSearchQuery,
    extractLinkedInUserId,
    calculateNextCheckTime,
    isPostTooOld,
    generateReactionEventId,
    batchItems
};
