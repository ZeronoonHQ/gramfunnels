/**
 * Intent Score Calculator
 *
 * Deterministic scoring algorithm for lead intent based on engagement patterns
 */

import { CONFIG } from '../config.js';

/**
 * Calculate intent score for a lead based on their engagement events
 * @param {Array} events - Array of engagement events for this lead
 * @param {object} scoringWeights - Custom scoring weights (optional)
 * @returns {object} - { score, breakdown }
 */
export function calculateIntentScore(events, scoringWeights = null) {
    if (!events || events.length === 0) {
        return {
            score: 0,
            breakdown: {
                basePoints: 0,
                frequencyBoost: 0,
                recencyBoost: 0,
                finalScore: 0,
                details: {
                    totalComments: 0,
                    totalReactions: 0,
                    longComments: 0,
                    uniquePosts: 0,
                    daysSinceLastEngagement: null
                }
            }
        };
    }

    const weights = scoringWeights || CONFIG.DEFAULT_SCORING_WEIGHTS;

    // === STEP 1: Calculate base points ===
    let basePoints = 0;
    let totalComments = 0;
    let totalReactions = 0;
    let longComments = 0;
    const uniquePosts = new Set();

    for (const event of events) {
        // Track unique posts
        if (event.tracked_post_id) {
            uniquePosts.add(event.tracked_post_id);
        }

        if (event.event_type === CONFIG.EVENT_TYPES.COMMENT) {
            totalComments++;
            basePoints += weights.comment;

            // Bonus for long comments
            if (event.comment_length && event.comment_length > CONFIG.LONG_COMMENT_THRESHOLD) {
                longComments++;
                basePoints += weights.long_comment_bonus;
            }
        } else if (event.event_type === CONFIG.EVENT_TYPES.REACTION) {
            totalReactions++;

            // Points based on reaction type
            const reactionType = event.reaction_type;
            const weightKey = `reaction_${reactionType}`;

            if (weights[weightKey]) {
                basePoints += weights[weightKey];
            } else {
                basePoints += weights.reaction_like; // Default
            }
        }
    }

    // === STEP 2: Frequency boost ===
    let frequencyBoost = 0;
    const totalEngagements = events.length;

    if (totalEngagements >= CONFIG.FREQUENCY_BOOST_THRESHOLD) {
        frequencyBoost = basePoints * (weights.frequency_multiplier - 1);
        basePoints = basePoints * weights.frequency_multiplier;
    }

    // === STEP 3: Recency boost (decay) ===
    let recencyBoost = 0;
    const latestEvent = events.reduce((latest, event) => {
        const eventTime = new Date(event.event_timestamp);
        return eventTime > new Date(latest.event_timestamp) ? event : latest;
    }, events[0]);

    const daysSinceLastEngagement = Math.floor(
        (Date.now() - new Date(latestEvent.event_timestamp).getTime()) / (1000 * 60 * 60 * 24)
    );

    // Apply decay: score * (decay_rate ^ days)
    const decayMultiplier = Math.pow(weights.recency_decay_rate, daysSinceLastEngagement);
    const scoreAfterRecency = basePoints * decayMultiplier;
    recencyBoost = scoreAfterRecency - basePoints; // This will be negative (decay)

    // === STEP 4: Normalize to 0-100 ===
    let finalScore = Math.max(0, Math.min(CONFIG.MAX_INTENT_SCORE, Math.round(scoreAfterRecency)));

    return {
        score: finalScore,
        breakdown: {
            basePoints: Math.round(basePoints - frequencyBoost),
            frequencyBoost: Math.round(frequencyBoost),
            recencyBoost: Math.round(recencyBoost),
            finalScore,
            details: {
                totalComments,
                totalReactions,
                longComments,
                uniquePosts: uniquePosts.size,
                totalEngagements,
                daysSinceLastEngagement,
                decayMultiplier: decayMultiplier.toFixed(3)
            }
        }
    };
}

/**
 * Calculate engagement frequency (days between first and last engagement)
 * @param {Array} events - Array of engagement events
 * @returns {number|null} - Average days between engagements, or null if insufficient data
 */
export function calculateEngagementFrequency(events) {
    if (!events || events.length < 2) {
        return null;
    }

    const timestamps = events
        .map(e => new Date(e.event_timestamp).getTime())
        .sort((a, b) => a - b);

    const firstEngagement = timestamps[0];
    const lastEngagement = timestamps[timestamps.length - 1];

    const daysBetween = (lastEngagement - firstEngagement) / (1000 * 60 * 60 * 24);

    // Return average days per engagement
    return daysBetween / (events.length - 1);
}

/**
 * Determine if a lead is qualified based on intent score, threshold, and qualification mode.
 * @param {number} intentScore - Calculated intent score
 * @param {number} threshold - Qualification threshold
 * @param {string} qualificationMode - 'volume' | 'quality'
 * @returns {boolean}
 */
export function isLeadQualified(intentScore, threshold = CONFIG.DEFAULT_SCORING_THRESHOLD, qualificationMode = 'volume') {
    if (qualificationMode === 'quality') {
        return false; // AI decides — don't auto-qualify
    }
    return intentScore >= threshold; // volume: enforce threshold properly
}

/**
 * Calculate score delta (change from previous score)
 * @param {number} newScore - New calculated score
 * @param {number} previousScore - Previous score
 * @returns {number} - Delta (can be positive or negative)
 */
export function calculateScoreDelta(newScore, previousScore) {
    if (previousScore === null || previousScore === undefined) {
        return newScore;
    }
    return newScore - previousScore;
}

/**
 * Get human-readable score interpretation
 * @param {number} score - Intent score (0-100)
 * @returns {string} - Interpretation label
 */
export function getScoreInterpretation(score) {
    if (score >= 75) return 'Very High Intent';
    if (score >= 50) return 'High Intent';
    if (score >= 25) return 'Medium Intent';
    if (score > 0) return 'Low Intent';
    return 'No Intent';
}

/**
 * Get engagement summary for display
 * @param {object} breakdown - Score breakdown from calculateIntentScore
 * @returns {string} - Human-readable summary
 */
export function getEngagementSummary(breakdown) {
    const { details } = breakdown;
    const parts = [];

    if (details.totalComments > 0) {
        parts.push(`${details.totalComments} comment${details.totalComments > 1 ? 's' : ''}`);
    }

    if (details.totalReactions > 0) {
        parts.push(`${details.totalReactions} reaction${details.totalReactions > 1 ? 's' : ''}`);
    }

    if (details.uniquePosts > 0) {
        parts.push(`on ${details.uniquePosts} post${details.uniquePosts > 1 ? 's' : ''}`);
    }

    return parts.join(', ');
}

/**
 * Build detailed engagement breakdown for a lead
 * Shows which posts they engaged with, their comments, reactions, etc.
 * @param {Array} events - All events for this lead
 * @param {Array} trackedPosts - Tracked posts data (optional, fetched if not provided)
 * @returns {Promise<object>} - Detailed breakdown
 */
export async function buildDetailedEngagementBreakdown(events, trackedPosts = null) {
    if (!events || events.length === 0) {
        return {
            totalEngagements: 0,
            engagementsByPost: [],
            allComments: [],
            allReactions: [],
            timeline: []
        };
    }

    // If trackedPosts not provided, we'll return without post details
    // (intentScoringService.js will pass them)
    const postDetailsMap = {};
    if (trackedPosts) {
        trackedPosts.forEach(post => {
            postDetailsMap[post.id] = {
                post_url: post.post_url,
                post_text_preview: post.post_text ? post.post_text.substring(0, 100) : null,
                author_name: post.author_name
            };
        });
    }

    // Group events by post
    const eventsByPost = {};
    const allComments = [];
    const allReactions = [];
    const timeline = [];

    for (const event of events) {
        const postId = event.tracked_post_id;

        if (!eventsByPost[postId]) {
            eventsByPost[postId] = {
                tracked_post_id: postId,
                post_details: postDetailsMap[postId] || null,
                comments: [],
                reactions: [],
                total_engagements: 0
            };
        }

        // Add to timeline
        timeline.push({
            type: event.event_type,
            timestamp: event.event_timestamp,
            comment_text: event.comment_text,
            reaction_type: event.reaction_type,
            post_id: postId
        });

        if (event.event_type === CONFIG.EVENT_TYPES.COMMENT) {
            const commentDetail = {
                text: event.comment_text,
                length: event.comment_length,
                timestamp: event.event_timestamp
            };
            eventsByPost[postId].comments.push(commentDetail);
            allComments.push(commentDetail);
        } else if (event.event_type === CONFIG.EVENT_TYPES.REACTION) {
            const reactionDetail = {
                type: event.reaction_type,
                timestamp: event.event_timestamp
            };
            eventsByPost[postId].reactions.push(reactionDetail);
            allReactions.push(reactionDetail);
        }

        eventsByPost[postId].total_engagements++;
    }

    // Convert to array and sort by engagement count
    const engagementsByPost = Object.values(eventsByPost)
        .sort((a, b) => b.total_engagements - a.total_engagements);

    // Sort timeline by timestamp (most recent first)
    timeline.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    return {
        totalEngagements: events.length,
        engagementsByPost,
        allComments,
        allReactions,
        timeline: timeline.slice(0, 20) // Limit to 20 most recent
    };
}

export default {
    calculateIntentScore,
    calculateEngagementFrequency,
    isLeadQualified,
    calculateScoreDelta,
    getScoreInterpretation,
    getEngagementSummary,
    buildDetailedEngagementBreakdown
};
