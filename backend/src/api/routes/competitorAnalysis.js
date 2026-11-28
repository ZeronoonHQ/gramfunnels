/**
 * Competitor Analysis Tool Routes
 *
 * Ad-hoc analysis of competitor LinkedIn posts
 * Fetches reactions and comments for any LinkedIn post URL
 */

import express from 'express';
import { linkedInIntentClient } from '../../services/linkedinIntent/client.js';
import { selectWatcherAccount } from '../../services/linkedinIntent/services/watcherAccountPool.js';

const router = express.Router();

/**
 * Extract company identifier from LinkedIn company URL
 * Supports: https://www.linkedin.com/company/company-name/
 * Also accepts plain identifiers (returns as-is)
 */
function extractCompanyIdentifier(input) {
    if (!input || typeof input !== 'string') {
        throw new Error('Invalid input: Company identifier must be a non-empty string');
    }

    const trimmed = input.trim();

    // If it's not a URL, return as-is (plain identifier like "microsoft")
    if (!trimmed.includes('http') && !trimmed.includes('linkedin.com')) {
        return trimmed;
    }

    // Extract from URL patterns:
    // https://www.linkedin.com/company/company-name/
    // https://linkedin.com/company/company-name
    const match = trimmed.match(/linkedin\.com\/company\/([^\/\?]+)/);
    if (match) {
        return match[1];
    }

    throw new Error('Invalid LinkedIn company URL format. Please provide a valid LinkedIn company page URL or identifier.');
}

/**
 * Extract LinkedIn post ID from various URL formats
 */
function extractPostIdFromUrl(url) {
    if (!url || typeof url !== 'string') {
        throw new Error('Invalid URL: URL must be a non-empty string');
    }

    // Decode URL-encoded characters (e.g., %3A -> :)
    const decodedUrl = decodeURIComponent(url);

    // Pattern 1: /posts/username_slug-activity-7134567890123456789-suffix
    let match = decodedUrl.match(/\/posts\/[^\/]+-activity-(\d+)-/);
    if (match) return `urn:li:activity:${match[1]}`;

    // Pattern 2: /feed/update/urn:li:activity:7134567890123456789
    match = decodedUrl.match(/\/feed\/update\/urn:li:activity:(\d+)/);
    if (match) return `urn:li:activity:${match[1]}`;

    // Pattern 3: urn:li:activity:7134567890123456789 in URL
    match = decodedUrl.match(/urn:li:activity:(\d+)/);
    if (match) return `urn:li:activity:${match[1]}`;

    // Pattern 4: Already a URN
    if (decodedUrl.startsWith('urn:li:activity:')) return decodedUrl.split(/[?\s]/)[0];

    throw new Error('Invalid LinkedIn post URL format. Please provide a valid LinkedIn post URL.');
}

/**
 * Normalize reaction data from Unipile API
 */
function normalizeReaction(reaction) {
    // Handle various API response formats
    const author = reaction.author || reaction.user || {};

    return {
        name: author.name || author.display_name || 'Unknown',
        headline: author.headline || author.tagline || '',
        profilePictureUrl: author.picture || author.profile_picture_url || '',
        profileUrl: author.profile_url || author.linkedin_url || '',
        reactionType: reaction.reaction_type || reaction.type || 'LIKE',
        date: reaction.date || reaction.created_at || new Date().toISOString()
    };
}

/**
 * Normalize comment data from Unipile API
 */
function normalizeComment(comment) {
    // Handle various API response formats
    // Note: LinkedIn comments have author_details (object) and author (string name)
    const authorDetails = comment.author_details || comment.author || comment.user || {};
    const authorName = typeof comment.author === 'string' ? comment.author : (authorDetails.name || authorDetails.display_name || 'Unknown');

    return {
        name: authorName,
        headline: authorDetails.headline || authorDetails.tagline || '',
        profilePictureUrl: authorDetails.picture || authorDetails.profile_picture_url || '',
        profileUrl: authorDetails.profile_url || authorDetails.linkedin_url || '',
        commentText: comment.text || comment.content || comment.message || '',
        commentDate: comment.date || comment.created_at || new Date().toISOString()
    };
}

/**
 * POST /company-posts
 * Fetch recent posts from a LinkedIn company
 *
 * Request body:
 * - companyIdentifier: Company name, slug, or ID
 * - limit: number (10, 20, 50)
 */
router.post('/company-posts', async (req, res) => {
    try {
        const { companyIdentifier, limit } = req.body;

        // Validate input
        if (!companyIdentifier) {
            return res.status(400).json({
                success: false,
                error: 'Company identifier or URL is required'
            });
        }

        const numLimit = parseInt(limit) || 20;
        if (numLimit <= 0 || numLimit > 100) {
            return res.status(400).json({
                success: false,
                error: 'Limit must be between 1 and 100'
            });
        }

        // Extract company identifier from URL if needed
        let extractedIdentifier;
        try {
            extractedIdentifier = extractCompanyIdentifier(companyIdentifier);
        } catch (error) {
            return res.status(400).json({
                success: false,
                error: error.message
            });
        }

        console.log(`[CompetitorAnalysis] Fetching company posts: ${extractedIdentifier}, limit: ${numLimit}`);

        // Select watcher account
        let watcherAccount;
        try {
            watcherAccount = await selectWatcherAccount('post_fetch');
        } catch (error) {
            console.error('[CompetitorAnalysis] No watcher accounts available:', error);
            return res.status(503).json({
                success: false,
                error: 'No accounts available to fetch company data. Please try again later.'
            });
        }

        const accountId = watcherAccount.unipile_account_id;

        try {
            // Fetch company profile first
            console.log(`[CompetitorAnalysis] Fetching company profile for: ${extractedIdentifier}`);
            const companyProfile = await linkedInIntentClient.getCompanyProfile(accountId, extractedIdentifier);

            // Fetch company posts
            console.log(`[CompetitorAnalysis] Fetching posts for company: ${companyProfile.name}`);
            const posts = await linkedInIntentClient.fetchAllWithPagination(
                async (cursor) => {
                    return await linkedInIntentClient.getCompanyPosts(accountId, extractedIdentifier, {
                        limit: 20,
                        cursor
                    });
                },
                Math.ceil(numLimit / 20), // Max pages
                numLimit // Max items
            );

            // Normalize posts data
            const normalizedPosts = posts.map(post => ({
                postId: post.id || post.post_id,
                text: post.text || post.content || '',
                createdAt: post.date || post.created_at || post.posted_at,
                likeCount: post.like_count || post.num_likes || 0,
                commentCount: post.comment_count || post.num_comments || 0,
                repostCount: post.repost_count || post.num_reposts || 0,
                postUrl: post.post_url || post.url || '',
                author: {
                    name: companyProfile.name,
                    profileUrl: companyProfile.profile_url,
                    profilePicture: companyProfile.logo
                }
            }));

            console.log(`[CompetitorAnalysis] Fetched ${normalizedPosts.length} company posts`);

            res.json({
                success: true,
                data: {
                    company: {
                        id: companyProfile.id,
                        name: companyProfile.name,
                        description: companyProfile.description,
                        tagline: companyProfile.tagline,
                        profileUrl: companyProfile.profile_url,
                        logo: companyProfile.logo,
                        followersCount: companyProfile.followers_count,
                        industry: companyProfile.industry,
                        website: companyProfile.website
                    },
                    posts: normalizedPosts,
                    metadata: {
                        companyIdentifier: extractedIdentifier,
                        originalInput: companyIdentifier,
                        requestedLimit: numLimit,
                        actualPostCount: normalizedPosts.length,
                        fetchedAt: new Date().toISOString()
                    }
                }
            });

        } catch (error) {
            console.error('[CompetitorAnalysis] Error fetching company posts:', error);

            // Check for specific error types
            if (error.response?.status === 404) {
                return res.status(404).json({
                    success: false,
                    error: 'Company not found. Please check the company name or identifier.'
                });
            } else if (error.response?.status === 429) {
                return res.status(429).json({
                    success: false,
                    error: 'Rate limit exceeded. Please try again in a few minutes.'
                });
            }

            throw error;
        }

    } catch (error) {
        console.error('[CompetitorAnalysis] Unexpected error:', error);
        res.status(500).json({
            success: false,
            error: 'An unexpected error occurred. Please try again.'
        });
    }
});

/**
 * POST /company-comments
 * Fetch comments from company posts filtered by keywords
 * Automatically scans through posts until finding requested number of matching comments
 *
 * Request body:
 * - companyIdentifier: Company name, slug, or ID
 * - keywords: Array of keywords to filter comments (e.g., ["pricing", "demo"])
 * - commentLimit: Number of matching comments to find
 * - maxPostsToScan: Maximum number of posts to scan (default: 50)
 */
router.post('/company-comments', async (req, res) => {
    try {
        const { companyIdentifier, keywords, commentLimit, maxPostsToScan } = req.body;

        // Validate input
        if (!companyIdentifier) {
            return res.status(400).json({
                success: false,
                error: 'Company identifier or URL is required'
            });
        }

        // Normalize keywords - allow empty array or null (fetch all comments)
        const normalizedKeywords = Array.isArray(keywords) ? keywords.filter(k => k && k.trim()) : [];

        const numCommentLimit = parseInt(commentLimit) || 20;
        if (numCommentLimit <= 0 || numCommentLimit > 200) {
            return res.status(400).json({
                success: false,
                error: 'Comment limit must be between 1 and 200'
            });
        }

        const numMaxPosts = parseInt(maxPostsToScan) || 50;
        if (numMaxPosts <= 0 || numMaxPosts > 100) {
            return res.status(400).json({
                success: false,
                error: 'Max posts to scan must be between 1 and 100'
            });
        }

        // Extract company identifier from URL if needed
        let extractedIdentifier;
        try {
            extractedIdentifier = extractCompanyIdentifier(companyIdentifier);
        } catch (error) {
            return res.status(400).json({
                success: false,
                error: error.message
            });
        }

        console.log(`[CompetitorAnalysis] Fetching comments for company: ${extractedIdentifier}`);
        console.log(`[CompetitorAnalysis] Keywords: ${normalizedKeywords.length > 0 ? normalizedKeywords.join(', ') : 'none (all comments)'}, Target: ${numCommentLimit} comments, Max posts: ${numMaxPosts}`);

        // Select watcher account
        let watcherAccount;
        try {
            watcherAccount = await selectWatcherAccount('post_fetch');
        } catch (error) {
            console.error('[CompetitorAnalysis] No watcher accounts available:', error);
            return res.status(503).json({
                success: false,
                error: 'No accounts available to fetch company data. Please try again later.'
            });
        }

        const accountId = watcherAccount.unipile_account_id;

        // Fetch company profile
        let companyProfile;
        try {
            console.log(`[CompetitorAnalysis] Fetching company profile for: ${extractedIdentifier}`);
            companyProfile = await linkedInIntentClient.getCompanyProfile(accountId, extractedIdentifier);
        } catch (error) {
            console.error('[CompetitorAnalysis] Error fetching company profile:', error);
            if (error.response?.status === 404) {
                return res.status(404).json({
                    success: false,
                    error: 'Company not found. Please check the company name or identifier.'
                });
            }
            throw error;
        }

        // Helper function to check if text contains any keyword
        const containsKeyword = (text) => {
            // If no keywords specified, match all comments
            if (normalizedKeywords.length === 0) return true;
            if (!text) return false;
            const lowerText = text.toLowerCase();
            return normalizedKeywords.some(keyword => lowerText.includes(keyword.toLowerCase()));
        };

        // Fetch posts and filter comments
        const matchingComments = [];
        let postsScanned = 0;
        let cursor = null;

        try {
            while (matchingComments.length < numCommentLimit && postsScanned < numMaxPosts) {
                // Fetch batch of posts
                console.log(`[CompetitorAnalysis] Fetching posts batch, cursor: ${cursor || 'start'}`);
                const postsResponse = await linkedInIntentClient.getCompanyPosts(
                    accountId,
                    extractedIdentifier,
                    {
                        limit: 20,
                        cursor
                    }
                );

                const posts = postsResponse.posts || [];
                cursor = postsResponse.cursor;

                if (posts.length === 0) {
                    console.log(`[CompetitorAnalysis] No more posts available, stopping scan`);
                    break;
                }

                // Process each post
                for (const post of posts) {
                    if (matchingComments.length >= numCommentLimit) break;
                    if (postsScanned >= numMaxPosts) break;

                    postsScanned++;

                    const postId = post.social_id || post.id;
                    const postUrl = post.post_url || post.url || post.share_url || '';
                    const postText = post.text || post.content || '';
                    const postDate = post.date || post.created_at || post.posted_at || '';

                    try {
                        console.log(`[CompetitorAnalysis] Fetching comments for post ${postsScanned}/${numMaxPosts}`);

                        // Fetch comments for this post (always try, even if comment_count is 0)
                        const comments = await linkedInIntentClient.fetchAllWithPagination(
                            async (commentCursor) => {
                                return await linkedInIntentClient.getPostComments(accountId, postId, {
                                    limit: 50,
                                    cursor: commentCursor
                                });
                            },
                            3, // Max 3 pages (150 comments) per post
                            150 // Max 150 comments per post
                        );

                        console.log(`[CompetitorAnalysis] Post ${postsScanned}: Retrieved ${comments.length} comments`);

                        // Filter and add matching comments
                        let matchedInThisPost = 0;
                        for (const comment of comments) {
                            if (matchingComments.length >= numCommentLimit) break;

                            const commentText = comment.text || comment.content || comment.message || '';
                            if (containsKeyword(commentText)) {
                                const normalizedComment = normalizeComment(comment);
                                matchingComments.push({
                                    ...normalizedComment,
                                    postId,
                                    postUrl,
                                    postText,
                                    postDate
                                });
                                matchedInThisPost++;
                            }
                        }

                        if (matchedInThisPost > 0) {
                            console.log(`[CompetitorAnalysis] Post ${postsScanned}: Found ${matchedInThisPost} matching comments (total: ${matchingComments.length}/${numCommentLimit})`);
                        }

                    } catch (error) {
                        console.error(`[CompetitorAnalysis] Error fetching comments for post ${postId}:`, error.message);
                        // Continue to next post on error
                        continue;
                    }
                }

                // Break if we have enough comments or no more posts
                if (!cursor || matchingComments.length >= numCommentLimit || postsScanned >= numMaxPosts) {
                    break;
                }
            }

            console.log(`[CompetitorAnalysis] Scan complete: Found ${matchingComments.length} matching comments from ${postsScanned} posts`);

            res.json({
                success: true,
                data: {
                    company: {
                        id: companyProfile.id,
                        name: companyProfile.name,
                        description: companyProfile.description,
                        tagline: companyProfile.tagline,
                        profileUrl: companyProfile.profile_url,
                        logo: companyProfile.logo,
                        followersCount: companyProfile.followers_count,
                        industry: companyProfile.industry,
                        website: companyProfile.website
                    },
                    comments: matchingComments,
                    metadata: {
                        companyIdentifier: extractedIdentifier,
                        keywords: normalizedKeywords,
                        requestedCommentLimit: numCommentLimit,
                        actualCommentCount: matchingComments.length,
                        postsScanned,
                        maxPostsToScan: numMaxPosts,
                        fetchedAt: new Date().toISOString()
                    }
                }
            });

        } catch (error) {
            console.error('[CompetitorAnalysis] Error scanning posts:', error);

            if (error.response?.status === 429) {
                return res.status(429).json({
                    success: false,
                    error: 'Rate limit exceeded. Please try again in a few minutes.'
                });
            }

            throw error;
        }

    } catch (error) {
        console.error('[CompetitorAnalysis] Unexpected error:', error);
        res.status(500).json({
            success: false,
            error: 'An unexpected error occurred. Please try again.'
        });
    }
});

/**
 * POST /analyze
 * Analyze a LinkedIn post and fetch reactions/comments
 *
 * Request body:
 * - postUrl: LinkedIn post URL
 * - fetchType: 'reactions' | 'comments' | 'both'
 * - limit: number (50, 100, 200, 500)
 */
router.post('/analyze', async (req, res) => {
    try {
        const { postUrl, fetchType, limit } = req.body;

        // Validate input
        if (!postUrl) {
            return res.status(400).json({
                success: false,
                error: 'Post URL is required'
            });
        }

        if (!fetchType || !['reactions', 'comments', 'both'].includes(fetchType)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid fetch type. Must be "reactions", "comments", or "both"'
            });
        }

        const numLimit = parseInt(limit);
        if (isNaN(numLimit) || numLimit <= 0) {
            return res.status(400).json({
                success: false,
                error: 'Invalid limit. Must be a positive number.'
            });
        }

        // Extract post ID
        let postId;
        try {
            postId = extractPostIdFromUrl(postUrl);
        } catch (error) {
            return res.status(400).json({
                success: false,
                error: error.message
            });
        }

        console.log(`[CompetitorAnalysis] Analyzing post: ${postId}, type: ${fetchType}, limit: ${numLimit}`);

        // Select watcher account
        let watcherAccount;
        try {
            watcherAccount = await selectWatcherAccount('post_fetch');
        } catch (error) {
            console.error('[CompetitorAnalysis] No watcher accounts available:', error);
            return res.status(503).json({
                success: false,
                error: 'No accounts available to fetch post data. Please try again later.'
            });
        }

        const accountId = watcherAccount.unipile_account_id;

        // Prepare response data
        const responseData = {
            reactions: [],
            comments: [],
            metadata: {
                postId,
                postUrl,
                fetchType,
                requestedLimit: numLimit,
                fetchedAt: new Date().toISOString()
            }
        };

        // Fetch reactions
        if (fetchType === 'reactions' || fetchType === 'both') {
            try {
                console.log(`[CompetitorAnalysis] Fetching reactions for post ${postId}`);

                const reactions = await linkedInIntentClient.fetchAllWithPagination(
                    async (cursor) => {
                        return await linkedInIntentClient.getPostReactions(accountId, postId, {
                            limit: 50,
                            cursor
                        });
                    },
                    Math.ceil(numLimit / 50), // Max pages
                    numLimit // Max items
                );

                responseData.reactions = reactions.map(normalizeReaction);
                console.log(`[CompetitorAnalysis] Fetched ${responseData.reactions.length} reactions`);
            } catch (error) {
                console.error('[CompetitorAnalysis] Error fetching reactions:', error);

                // Check for specific error types
                if (error.response?.status === 404) {
                    return res.status(404).json({
                        success: false,
                        error: 'Post not found or not publicly accessible'
                    });
                } else if (error.response?.status === 429) {
                    return res.status(429).json({
                        success: false,
                        error: 'Rate limit exceeded. Please try again in a few minutes.'
                    });
                }

                throw error;
            }
        }

        // Fetch comments
        if (fetchType === 'comments' || fetchType === 'both') {
            try {
                console.log(`[CompetitorAnalysis] Fetching comments for post ${postId}`);

                const comments = await linkedInIntentClient.fetchAllWithPagination(
                    async (cursor) => {
                        return await linkedInIntentClient.getPostComments(accountId, postId, {
                            limit: 50,
                            cursor
                        });
                    },
                    Math.ceil(numLimit / 50), // Max pages
                    numLimit // Max items
                );

                responseData.comments = comments.map(normalizeComment);
                console.log(`[CompetitorAnalysis] Fetched ${responseData.comments.length} comments`);
            } catch (error) {
                console.error('[CompetitorAnalysis] Error fetching comments:', error);

                // Check for specific error types
                if (error.response?.status === 404) {
                    return res.status(404).json({
                        success: false,
                        error: 'Post not found or not publicly accessible'
                    });
                } else if (error.response?.status === 429) {
                    return res.status(429).json({
                        success: false,
                        error: 'Rate limit exceeded. Please try again in a few minutes.'
                    });
                }

                throw error;
            }
        }

        // Update metadata with actual counts
        responseData.metadata.actualReactionsCount = responseData.reactions.length;
        responseData.metadata.actualCommentsCount = responseData.comments.length;

        console.log(
            `[CompetitorAnalysis] Analysis complete: ` +
            `${responseData.reactions.length} reactions, ${responseData.comments.length} comments`
        );

        res.json({
            success: true,
            data: responseData
        });

    } catch (error) {
        console.error('[CompetitorAnalysis] Unexpected error:', error);
        res.status(500).json({
            success: false,
            error: 'An unexpected error occurred. Please try again.'
        });
    }
});

export default router;
