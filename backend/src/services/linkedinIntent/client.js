/**
 * LinkedIn Intent Unipile Client
 *
 * Wrapper around Unipile API for LinkedIn-specific operations
 * Handles search, post fetching, comments, reactions, and profiles
 */

import { UnipileClient } from '../unipile/client.js';
import { CONFIG } from './config.js';

export class LinkedInIntentClient {
    constructor() {
        this.unipileClient = new UnipileClient();
    }

    /**
     * Search LinkedIn posts by keyword
     * @param {string} accountId - Unipile account ID (watcher account)
     * @param {string} keyword - Search keyword
     * @param {object} options - Search options
     * @param {number} options.limit - Max results per page (default: 20)
     * @param {string} options.cursor - Pagination cursor
     * @returns {Promise<{posts: Array, cursor: string|null}>}
     */
    async searchPostsByKeyword(accountId, keyword, options = {}) {
        const { limit = 20, cursor = null, datePosted = 'past_week', sortBy = 'date' } = options;

        try {
            const params = {
                account_id: accountId,
                limit
            };

            if (cursor) {
                params.cursor = cursor;
            }

            const requestBody = {
                api: 'classic',
                category: 'posts',
                keywords: keyword,
                sort_by: sortBy,
                date_posted: datePosted
            };

            const response = await this.unipileClient.client.post(
                '/api/v1/linkedin/search',
                requestBody,
                { params }
            );

            return {
                posts: response.data.items || [],
                cursor: response.data.cursor || null
            };
        } catch (error) {
            console.error('[LinkedInIntentClient] Error searching posts:', error);
            throw error;
        }
    }

    /**
     * Get posts from a company page
     * @param {string} accountId - Unipile account ID
     * @param {string} companySlug - LinkedIn company page slug or ID
     * @param {object} options - Fetch options
     * @returns {Promise<{posts: Array, cursor: string|null}>}
     */
    async getCompanyPosts(accountId, companySlug, options = {}) {
        const { limit = 20, cursor = null } = options;

        try {
            // Extract company slug/ID from URL if needed
            const identifier = this._extractCompanyIdFromUrl(companySlug);

            // Resolve to LinkedIn internal ID if needed
            // LinkedIn posts endpoint for companies requires internal ID (numeric series)
            // Profile endpoint accepts company slug or internal ID
            let internalId = identifier;

            // If identifier looks like a slug (not all numeric), resolve it
            if (!/^\d+$/.test(identifier)) {
                console.log(`[LinkedInIntentClient] Resolving company identifier: ${identifier}`);

                const profile = await this.getCompanyProfile(accountId, identifier);

                console.log(`[LinkedInIntentClient] Company profile response:`, JSON.stringify(profile, null, 2));

                // Company profiles use 'id' field, not 'provider_id'
                if (!profile.id) {
                    throw new Error(`Failed to resolve LinkedIn internal ID for company: ${identifier}. Profile response: ${JSON.stringify(profile)}`);
                }

                internalId = profile.id;
                console.log(`[LinkedInIntentClient] Resolved to internal ID: ${internalId}`);
            }

            const params = {
                account_id: accountId,
                limit,
                is_company: true  // Important for LinkedIn companies
            };
            if (cursor) params.cursor = cursor;

            const response = await this.unipileClient.client.get(
                `/api/v1/users/${internalId}/posts`,
                { params }
            );

            return {
                posts: response.data.items || [],
                cursor: response.data.cursor || null
            };
        } catch (error) {
            console.error('[LinkedInIntentClient] Error fetching company posts:', error);
            throw error;
        }
    }

    /**
     * Get posts from an influencer profile
     * @param {string} accountId - Unipile account ID
     * @param {string} profileUrl - LinkedIn profile URL or user ID
     * @param {object} options - Fetch options
     * @returns {Promise<{posts: Array, cursor: string|null}>}
     */
    async getInfluencerPosts(accountId, profileUrl, options = {}) {
        const { limit = 20, cursor = null } = options;

        try {
            // Extract username or ID from URL
            const identifier = this._extractUserIdFromUrl(profileUrl);

            // Resolve to LinkedIn internal ID if needed
            // LinkedIn posts endpoint requires internal ID (ACo/ADo format)
            // Profile endpoint accepts username or internal ID
            let internalId = identifier;

            // If identifier looks like a username (not starting with ACo/ADo), resolve it
            if (!identifier.startsWith('ACo') && !identifier.startsWith('ADo')) {
                console.log(`[LinkedInIntentClient] Resolving profile identifier: ${identifier}`);

                const profile = await this.getUserProfile(accountId, identifier);

                if (!profile.provider_id) {
                    throw new Error(`Failed to resolve LinkedIn internal ID for: ${identifier}`);
                }

                internalId = profile.provider_id;
                console.log(`[LinkedInIntentClient] Resolved to internal ID: ${internalId}`);
            }

            const params = {
                account_id: accountId,
                limit
            };
            if (cursor) params.cursor = cursor;

            const response = await this.unipileClient.client.get(
                `/api/v1/users/${internalId}/posts`,
                { params }
            );

            return {
                posts: response.data.items || [],
                cursor: response.data.cursor || null
            };
        } catch (error) {
            console.error('[LinkedInIntentClient] Error fetching influencer posts:', error);
            throw error;
        }
    }

    /**
     * Get post details
     * @param {string} accountId - Unipile account ID
     * @param {string} postId - LinkedIn post ID
     * @returns {Promise<object>} - Post details
     */
    async getPost(accountId, postId) {
        try {
            const response = await this.unipileClient.client.get(
                `/api/v1/posts/${postId}/${accountId}`
            );

            return response.data;
        } catch (error) {
            console.error('[LinkedInIntentClient] Error fetching post:', error);
            throw error;
        }
    }

    /**
     * Get comments on a post (paginated)
     * @param {string} accountId - Unipile account ID
     * @param {string} postId - LinkedIn post ID
     * @param {object} options - Pagination options
     * @returns {Promise<{comments: Array, cursor: string|null}>}
     */
    async getPostComments(accountId, postId, options = {}) {
        const { limit = 50, cursor = null } = options;

        try {
            // Use existing method from UnipileClient
            // Pass authorsOnly: false to get full comment objects (author, text, date, etc.)
            const response = await this.unipileClient.getPostComments(accountId, postId, limit, cursor, false);

            return {
                comments: response.items || [],
                cursor: response.cursor || null
            };
        } catch (error) {
            console.error('[LinkedInIntentClient] Error fetching comments:', error);
            throw error;
        }
    }

    /**
     * Get reactions on a post (paginated)
     * @param {string} accountId - Unipile account ID
     * @param {string} postId - LinkedIn post ID
     * @param {object} options - Pagination options
     * @returns {Promise<{reactions: Array, cursor: string|null}>}
     */
    async getPostReactions(accountId, postId, options = {}) {
        const { limit = 50, cursor = null } = options;

        try {
            const params = {
                account_id: accountId,
                limit
            };
            if (cursor) params.cursor = cursor;

            // Fixed: Correct Unipile API endpoint format
            // Official API: GET /api/v1/posts/{post_id}/reactions
            // account_id is passed as query parameter, not in URL path
            const response = await this.unipileClient.client.get(
                `/api/v1/posts/${postId}/reactions`,
                { params }
            );

            return {
                reactions: response.data.items || [],
                cursor: response.data.cursor || null
            };
        } catch (error) {
            console.error('[LinkedInIntentClient] Error fetching reactions:', error);
            throw error;
        }
    }

    /**
     * Get user profile information
     * @param {string} accountId - Unipile account ID
     * @param {string} identifier - LinkedIn user ID or profile URL
     * @param {Array<string>} linkedinSections - Optional LinkedIn sections to fetch (e.g., ['experience_preview', 'skills_preview', 'education_preview'])
     * @returns {Promise<object>} - User profile data
     */
    async getUserProfile(accountId, identifier, linkedinSections = null) {
        try {
            // Use existing method from UnipileClient
            return await this.unipileClient.getUserProfile(accountId, identifier, linkedinSections);
        } catch (error) {
            console.error('[LinkedInIntentClient] Error fetching user profile:', error);
            throw error;
        }
    }

    /**
     * Get company profile information
     * @param {string} accountId - Unipile account ID
     * @param {string} identifier - LinkedIn company slug or ID
     * @returns {Promise<object>} - Company profile data
     */
    async getCompanyProfile(accountId, identifier) {
        try {
            // Use company-specific method from UnipileClient
            return await this.unipileClient.getCompanyProfile(accountId, identifier);
        } catch (error) {
            console.error('[LinkedInIntentClient] Error fetching company profile:', error);
            throw error;
        }
    }

    /**
     * Helper: Extract user ID from LinkedIn profile URL
     * @private
     */
    _extractUserIdFromUrl(profileUrl) {
        if (!profileUrl) return null;

        // If it's already an ID, return as-is
        if (!profileUrl.includes('http')) {
            return profileUrl;
        }

        // Extract from URL patterns:
        // https://www.linkedin.com/in/username/
        // https://linkedin.com/in/username
        const match = profileUrl.match(/linkedin\.com\/in\/([^\/\?]+)/);
        return match ? match[1] : profileUrl;
    }

    /**
     * Helper: Extract company ID/slug from LinkedIn company page URL
     * @private
     */
    _extractCompanyIdFromUrl(companyUrl) {
        if (!companyUrl) return null;

        // If it's already an ID, return as-is
        if (!companyUrl.includes('http')) {
            return companyUrl;
        }

        // Extract from URL patterns:
        // https://www.linkedin.com/company/company-name/
        const match = companyUrl.match(/linkedin\.com\/company\/([^\/\?]+)/);
        return match ? match[1] : companyUrl;
    }

    /**
     * Fetch all items with pagination
     * @param {Function} fetchFunction - Function that fetches a page
     * @param {number} maxPages - Maximum pages to fetch (default: 10)
     * @param {number|null} maxItems - Maximum items to return (null = unlimited)
     * @returns {Promise<Array>} - All items collected, sorted by recency, truncated to maxItems
     */
    async fetchAllWithPagination(fetchFunction, maxPages = 10, maxItems = null) {
        const allItems = [];
        let cursor = null;
        let pageCount = 0;

        do {
            const result = await fetchFunction(cursor);

            if (result.items) {
                allItems.push(...result.items);
            } else if (result.posts) {
                allItems.push(...result.posts);
            } else if (result.comments) {
                allItems.push(...result.comments);
            } else if (result.reactions) {
                allItems.push(...result.reactions);
            }

            // Early exit if we've reached maxItems
            if (maxItems && allItems.length >= maxItems) {
                break;
            }

            cursor = result.cursor;
            pageCount++;

            // Rate limit delay
            if (cursor) {
                await this._sleep(CONFIG.API_RATE_LIMIT_DELAY_MS);
            }

        } while (cursor && pageCount < maxPages);

        // Sort by timestamp DESCENDING (newest first) before truncating
        const sortedItems = allItems.sort((a, b) => {
            const dateA = new Date(a.date || a.created_at || a.event_timestamp || 0);
            const dateB = new Date(b.date || b.created_at || b.event_timestamp || 0);
            return dateB - dateA; // Descending order (newest first)
        });

        // Truncate to maxItems if specified
        return maxItems ? sortedItems.slice(0, maxItems) : sortedItems;
    }

    /**
     * Send a LinkedIn connection request with optional message
     * @param {string} accountId - Unipile account ID (sender account)
     * @param {string} profileId - LinkedIn profile ID or URL to connect with
     * @param {string} message - Optional connection message (max 300 chars)
     * @returns {Promise<{success: boolean, invitation_id: string, tracking_id: string}>}
     */
    async sendConnectionRequest(accountId, profileId, message = '') {
        try {
            // Validate message length
            if (message && message.length > CONFIG.MAX_MESSAGE_LENGTH) {
                throw new Error(`Message exceeds maximum length of ${CONFIG.MAX_MESSAGE_LENGTH} characters`);
            }

            const requestBody = {
                account_id: accountId,
                provider_id: profileId
            };

            if (message) {
                requestBody.message = message;
            }

            console.log(`[LinkedInIntentClient] Sending connection request from ${accountId} to ${profileId}`);
            console.log(`[LinkedInIntentClient] Message length: ${message ? message.length : 0} chars`);
            if (message) {
                console.log(`[LinkedInIntentClient] Message content: ${message}`);
            }

            const response = await this.unipileClient.client.post(
                '/api/v1/users/invite',
                requestBody
            );

            return {
                success: true,
                invitation_id: response.data.invitation_id || null,
                tracking_id: response.data.tracking_id || response.data.id || null,
                data: response.data
            };
        } catch (error) {
            console.error('[LinkedInIntentClient] Error sending connection request:', error);
            throw this._enrichConnectionRequestError(error);
        }
    }

    /**
     * Categorize and enrich connection request errors
     * Maps HTTP status codes and error messages to error categories
     * @private
     */
    _enrichConnectionRequestError(error) {
        // UnipileError uses statusCode/errorType; Axios errors use response.status
        const status = error.response?.status || error.statusCode;
        const errorMessage = error.response?.data?.message || error.message;
        const errorCode = error.response?.data?.code;
        const errorType = error.response?.data?.type || error.errorType;

        let category = CONFIG.ERROR_CATEGORIES.UNKNOWN;
        let enrichedMessage = errorMessage;

        // Categorize by HTTP status code
        if (status === 429) {
            category = CONFIG.ERROR_CATEGORIES.RATE_LIMIT;
            enrichedMessage = 'Rate limit exceeded. Too many connection requests.';
        } else if (status === 403) {
            category = CONFIG.ERROR_CATEGORIES.ACCOUNT_RESTRICTED;
            enrichedMessage = 'Account restricted or banned by LinkedIn.';
        } else if (status === 404) {
            category = CONFIG.ERROR_CATEGORIES.INVALID_PROFILE;
            enrichedMessage = 'Profile not found or unavailable.';
        } else if (status === 422) {
            // Check for specific Unipile error codes
            if (errorCode === 'already_connected' || errorMessage?.includes('already connected')) {
                category = CONFIG.ERROR_CATEGORIES.ALREADY_CONNECTED;
                enrichedMessage = 'Already connected to this profile.';
            } else if (errorCode === 'already_invited' || errorMessage?.includes('already invited')) {
                category = CONFIG.ERROR_CATEGORIES.ALREADY_INVITED;
                enrichedMessage = 'Connection invitation already sent recently.';
            } else if (errorType === 'errors/cannot_resend_yet' || errorMessage?.includes('temporary provider limit')) {
                category = CONFIG.ERROR_CATEGORIES.RATE_LIMIT;
                enrichedMessage = 'LinkedIn connection note limit reached. Retry without message.';
            } else {
                category = CONFIG.ERROR_CATEGORIES.MALFORMED_REQUEST;
            }
        } else if (status === 400) {
            category = CONFIG.ERROR_CATEGORIES.MALFORMED_REQUEST;
            enrichedMessage = 'Invalid request parameters.';
        } else if (status >= 500) {
            category = CONFIG.ERROR_CATEGORIES.NETWORK_ERROR;
            enrichedMessage = 'LinkedIn or Unipile service temporarily unavailable.';
        } else if (!status) {
            category = CONFIG.ERROR_CATEGORIES.NETWORK_ERROR;
            enrichedMessage = 'Network error or timeout.';
        }

        // Create enriched error object
        const enrichedError = new Error(enrichedMessage);
        enrichedError.category = category;
        enrichedError.originalError = error;
        enrichedError.status = status;
        enrichedError.code = errorCode;
        enrichedError.retryable = this._isRetryableError(category);
        enrichedError.isConnectionNoteLimit = (errorType === 'errors/cannot_resend_yet' || errorMessage?.includes('temporary provider limit'));

        return enrichedError;
    }

    /**
     * Determine if an error category is retryable
     * @private
     */
    _isRetryableError(category) {
        const retryableCategories = [
            CONFIG.ERROR_CATEGORIES.NETWORK_ERROR,
            CONFIG.ERROR_CATEGORIES.RATE_LIMIT
        ];

        return retryableCategories.includes(category);
    }

    /**
     * Helper: Sleep for specified milliseconds
     * @private
     */
    _sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Export singleton instance
export const linkedInIntentClient = new LinkedInIntentClient();

export default linkedInIntentClient;
