// src/services/sequences/linkedinActions.js
// LinkedIn-specific actions via Unipile API with rate limiting and error handling

import { UnipileClient } from '../unipile/client.js';

/**
 * LinkedIn Actions Service
 * Handles all LinkedIn-specific sequence actions via Unipile API
 * Includes rate limiting, ID conversion, and relationship status checks
 */
export class LinkedInActions {
    constructor() {
        this.unipileClient = new UnipileClient();

        // Rate limit tracking (in-memory, should use Redis for multi-server)
        // Structure: { accountId: { connection_requests: { count, reset_at }, profile_views: {...}, messages: {...} } }
        this.rateLimits = new Map();

        // Conservative daily limits (LinkedIn allows higher but we play it safe)
        this.LIMITS = {
            connection_requests: { max: 80, window_hours: 24 },
            profile_views: { max: 80, window_hours: 24 }, // 150 for Sales Navigator
            messages: { max: 100, window_hours: 24 }, // No hard limit, but anti-spam heuristics apply
            actions_per_hour: { max: 15, window_hours: 1 } // Throttle to appear human
        };
    }

    /**
     * Send LinkedIn connection request with message
     * @param {string} accountId - Unipile account ID
     * @param {string} profileId - LinkedIn profile ID (public or Unipile ID)
     * @param {string} message - Connection request message (max 300 chars)
     * @returns {Promise<object>} - { success, message_id, tracking_id }
     */
    async sendConnectionRequest(accountId, profileId, message) {
        console.log(`[LinkedInActions] Sending connection request from ${accountId} to ${profileId}`);

        // Check rate limits
        await this.checkRateLimit(accountId, 'connection_requests');

        try {
            // Convert public ID to private ID if needed
            const unipileProfileId = await this.ensureUnipileProfileId(accountId, profileId);

            // Truncate message to LinkedIn's 300 character limit
            const truncatedMessage = message.slice(0, 300);

            // Send invitation via Unipile
            const response = await this.unipileClient.client.post('/api/v1/linkedin/invitations', {
                account_id: accountId,
                user_id: unipileProfileId,
                message: truncatedMessage
            });

            // Increment rate limit counter
            this.incrementRateLimit(accountId, 'connection_requests');

            console.log(`[LinkedInActions] Connection request sent successfully. Message ID: ${response.data.id}`);

            return {
                success: true,
                message_id: response.data.id,
                tracking_id: response.data.tracking_id,
                response: response.data
            };

        } catch (error) {
            console.error(`[LinkedInActions] Error sending connection request:`, error.message);
            throw this._categorizeError(error);
        }
    }

    /**
     * Send message to 1st degree LinkedIn connection
     * @param {string} accountId - Unipile account ID
     * @param {string} recipientId - Recipient's Unipile profile ID
     * @param {string} message - Message text
     * @returns {Promise<object>} - { success, message_id, chat_id }
     */
    async sendMessage(accountId, recipientId, message) {
        console.log(`[LinkedInActions] Sending message from ${accountId} to ${recipientId}`);

        // Check rate limits
        await this.checkRateLimit(accountId, 'messages');

        try {
            // Start or continue chat
            const response = await this.unipileClient.client.post('/api/v1/chats', {
                account_id: accountId,
                attendees: [recipientId],
                text: message
            });

            // Increment rate limit counter
            this.incrementRateLimit(accountId, 'messages');

            console.log(`[LinkedInActions] Message sent successfully. Chat ID: ${response.data.id}`);

            return {
                success: true,
                message_id: response.data.object === 'Message' ? response.data.id : response.data.items?.[0]?.id,
                chat_id: response.data.id,
                response: response.data
            };

        } catch (error) {
            console.error(`[LinkedInActions] Error sending message:`, error.message);
            throw this._categorizeError(error);
        }
    }

    /**
     * Check LinkedIn connection status with profile
     * @param {string} accountId - Unipile account ID
     * @param {string} profileId - LinkedIn profile ID
     * @returns {Promise<string>} - 'DISTANCE_1' (connected), 'DISTANCE_2' (pending), 'DISTANCE_3' (not connected)
     */
    async checkConnectionStatus(accountId, profileId) {
        console.log(`[LinkedInActions] Checking connection status for ${profileId}`);

        try {
            // Get profile data which includes network_distance
            const profile = await this.getProfile(accountId, profileId);

            const status = profile.network_distance || 'DISTANCE_3';

            console.log(`[LinkedInActions] Connection status: ${status}`);

            // Map to readable status
            const statusMap = {
                'DISTANCE_1': 'accepted', // 1st degree connection
                'DISTANCE_2': 'pending',  // 2nd degree or pending
                'DISTANCE_3': 'rejected'  // 3rd degree or not connected
            };

            return statusMap[status] || 'rejected';

        } catch (error) {
            console.error(`[LinkedInActions] Error checking connection status:`, error.message);
            throw this._categorizeError(error);
        }
    }

    /**
     * View LinkedIn profile (engagement signal)
     * @param {string} accountId - Unipile account ID
     * @param {string} profileId - LinkedIn profile ID
     * @returns {Promise<object>} - Profile data
     */
    async viewProfile(accountId, profileId) {
        console.log(`[LinkedInActions] Viewing profile ${profileId}`);

        // Check rate limits
        await this.checkRateLimit(accountId, 'profile_views');

        try {
            const profile = await this.getProfile(accountId, profileId);

            // Increment rate limit counter
            this.incrementRateLimit(accountId, 'profile_views');

            console.log(`[LinkedInActions] Profile viewed: ${profile.name || profile.public_identifier}`);

            return profile;

        } catch (error) {
            console.error(`[LinkedInActions] Error viewing profile:`, error.message);
            throw this._categorizeError(error);
        }
    }

    /**
     * Get LinkedIn profile data
     * @param {string} accountId - Unipile account ID
     * @param {string} profileId - LinkedIn profile ID (public or Unipile)
     * @returns {Promise<object>} - Profile data
     */
    async getProfile(accountId, profileId) {
        try {
            const response = await this.unipileClient.client.get('/api/v1/users', {
                params: {
                    account_id: accountId,
                    identifier: profileId
                }
            });

            return response.data;

        } catch (error) {
            console.error(`[LinkedInActions] Error fetching profile:`, error.message);
            throw error;
        }
    }

    /**
     * Convert public LinkedIn profile ID to Unipile private ID
     * @param {string} accountId - Unipile account ID
     * @param {string} publicProfileId - Public LinkedIn profile ID (username or URN)
     * @returns {Promise<string>} - Unipile profile ID
     */
    async convertPublicIdToPrivateId(accountId, publicProfileId) {
        // If it's already a Unipile ID (starts with ACw or urn:li:), return as-is
        if (publicProfileId.startsWith('ACw') || publicProfileId.startsWith('urn:li:')) {
            return publicProfileId;
        }

        try {
            // Fetch profile to get Unipile ID
            const profile = await this.getProfile(accountId, publicProfileId);

            return profile.id || profile.member_urn;

        } catch (error) {
            console.error(`[LinkedInActions] Error converting profile ID:`, error.message);
            throw error;
        }
    }

    /**
     * Ensure we have a Unipile profile ID (convert if needed)
     * @param {string} accountId - Unipile account ID
     * @param {string} profileId - Profile ID (any format)
     * @returns {Promise<string>} - Unipile profile ID
     */
    async ensureUnipileProfileId(accountId, profileId) {
        return await this.convertPublicIdToPrivateId(accountId, profileId);
    }

    /**
     * Check if rate limit allows action
     * @param {string} accountId - Account ID
     * @param {string} actionType - Type of action (connection_requests, messages, etc.)
     * @throws {RateLimitError} - If rate limit exceeded
     */
    async checkRateLimit(accountId, actionType) {
        const limit = this.LIMITS[actionType];
        if (!limit) {
            console.warn(`[LinkedInActions] No rate limit defined for ${actionType}`);
            return;
        }

        const accountLimits = this.rateLimits.get(accountId) || {};
        const actionLimit = accountLimits[actionType] || { count: 0, reset_at: null };

        // Reset counter if window has passed
        const now = new Date();
        if (!actionLimit.reset_at || now >= new Date(actionLimit.reset_at)) {
            actionLimit.count = 0;
            actionLimit.reset_at = new Date(now.getTime() + limit.window_hours * 60 * 60 * 1000);
        }

        // Check if limit exceeded
        if (actionLimit.count >= limit.max) {
            const hoursRemaining = Math.ceil((new Date(actionLimit.reset_at) - now) / (1000 * 60 * 60));
            const error = new Error(
                `Rate limit exceeded for ${actionType}. Limit: ${limit.max}/${limit.window_hours}h. Resets in ${hoursRemaining}h.`
            );
            error.type = 'rate_limit';
            error.reset_at = actionLimit.reset_at;
            error.action_type = actionType;
            throw error;
        }

        console.log(`[LinkedInActions] Rate limit OK: ${actionLimit.count}/${limit.max} ${actionType} used`);
    }

    /**
     * Increment rate limit counter
     * @param {string} accountId - Account ID
     * @param {string} actionType - Type of action
     */
    incrementRateLimit(accountId, actionType) {
        const accountLimits = this.rateLimits.get(accountId) || {};
        const actionLimit = accountLimits[actionType] || { count: 0, reset_at: null };

        actionLimit.count++;
        accountLimits[actionType] = actionLimit;
        this.rateLimits.set(accountId, accountLimits);

        console.log(`[LinkedInActions] Rate limit updated: ${actionLimit.count}/${this.LIMITS[actionType].max} ${actionType}`);
    }

    /**
     * Get current rate limit status for account
     * @param {string} accountId - Account ID
     * @returns {object} - Rate limit status for all action types
     */
    getRateLimitStatus(accountId) {
        const accountLimits = this.rateLimits.get(accountId) || {};
        const status = {};

        for (const [actionType, limit] of Object.entries(this.LIMITS)) {
            const actionLimit = accountLimits[actionType] || { count: 0, reset_at: null };
            status[actionType] = {
                used: actionLimit.count,
                max: limit.max,
                remaining: limit.max - actionLimit.count,
                reset_at: actionLimit.reset_at,
                window_hours: limit.window_hours
            };
        }

        return status;
    }

    /**
     * Categorize error for retry/handling logic
     * @param {Error} error - Original error
     * @returns {Error} - Categorized error with type property
     */
    _categorizeError(error) {
        const status = error.response?.status;
        const message = error.message.toLowerCase();

        // Categorize by HTTP status
        if (status === 404) {
            error.type = 'permanent'; // Profile not found
        } else if (status === 403) {
            error.type = 'permanent'; // Action not allowed (e.g., already connected)
        } else if (status === 429) {
            error.type = 'rate_limit'; // Unipile rate limit
        } else if (status >= 500) {
            error.type = 'transient'; // Server error, retry
        } else if (message.includes('network') || message.includes('timeout')) {
            error.type = 'transient'; // Network issue, retry
        } else if (message.includes('already connected')) {
            error.type = 'conditional'; // Already connected, skip/branch
        } else {
            error.type = 'unknown';
        }

        return error;
    }
}

// Export singleton instance
export const linkedinActions = new LinkedInActions();
