// src/services/unipile/client.js - HTTP client for Unipile API

import axios from 'axios';
import { UNIPILE_CONFIG, PROVIDERS } from './constants.js';
import { mapUnipileError, UnipileError } from './errors.js';

/**
 * Unipile API Client
 * Handles all HTTP communications with the Unipile API
 */
export class UnipileClient {
    constructor() {
        this.baseURL = UNIPILE_CONFIG.DNS;
        this.apiKey = UNIPILE_CONFIG.API_KEY;
        this.timeout = UNIPILE_CONFIG.TIMEOUT;

        if (!this.apiKey) {
            throw new Error('UNIPILE_API_KEY environment variable is required');
        }

        // Create axios instance with default config
        this.client = axios.create({
            baseURL: this.baseURL,
            timeout: this.timeout,
            headers: {
                'X-API-KEY': this.apiKey,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            }
        });

        // Add response interceptor for error handling
        this.client.interceptors.response.use(
            (response) => response,
            (error) => this._handleError(error)
        );
    }

    /**
     * Connect an account to Unipile
     * @param {object} params - Connection parameters
     * @param {string} params.provider - INSTAGRAM or LINKEDIN
     * @param {string} params.username - Username or email
     * @param {string} params.password - Password (credentials auth)
     * @param {string} params.access_token - Access token/cookie (cookie auth)
     * @param {string} params.sessionid - Session ID (Instagram cookie auth)
     * @param {string} params.user_agent - Browser user agent (optional but recommended)
     * @param {object} params.proxy - Proxy configuration (optional)
     * @returns {Promise<object>} - { success: true, account_id } OR { success: false, checkpoint }
     */
    async connectAccount(params) {
        const { provider, username, password, access_token, sessionid, user_agent, proxy } = params;

        let requestBody = {
            provider
        };

        // Build request based on platform and auth type
        if (provider === PROVIDERS.INSTAGRAM) {
            if (sessionid) {
                // Cookie-based auth
                requestBody.sessionid = sessionid;
            } else if (password) {
                // Credentials auth
                requestBody.username = username;
                requestBody.password = password;
            } else {
                throw new Error('Instagram requires either sessionid (cookie auth) or username+password (credentials auth)');
            }
        } else if (provider === PROVIDERS.LINKEDIN) {
            if (access_token) {
                // Cookie-based auth (li_at)
                requestBody.access_token = access_token;
            } else if (password) {
                // Credentials auth
                requestBody.username = username;
                requestBody.password = password;
            } else {
                throw new Error('LinkedIn requires either access_token (li_at cookie) or username+password');
            }
        }

        // Add optional parameters
        if (user_agent) {
            requestBody.user_agent = user_agent;
        }
        if (proxy) {
            requestBody.proxy = proxy;
        }

        try {
            console.log(`[UnipileClient] Connecting ${provider} account for user: ${username || 'cookie-based'}`);
            console.log(`[UnipileClient] Request body:`, JSON.stringify(requestBody, null, 2));

            // Use extended timeout for account connection (2FA can take time)
            const response = await this.client.post('/api/v1/accounts', requestBody, {
                timeout: UNIPILE_CONFIG.CONNECT_ACCOUNT_TIMEOUT
            });

            console.log(`[UnipileClient] Response status: ${response.status}`);
            console.log(`[UnipileClient] Response data:`, JSON.stringify(response.data, null, 2));

            // Check for checkpoint in response (Unipile sometimes returns 201 with Checkpoint object)
            if (response.data.object === 'Checkpoint' || response.data.checkpoint) {
                console.log(`[UnipileClient] Checkpoint required: ${response.data.checkpoint?.type}`);
                return {
                    success: false,
                    checkpoint: response.data.checkpoint,
                    account_id: response.data.account_id // Partial account ID for checkpoint solving
                };
            }

            if (response.status === 201 && response.data.object === 'AccountCreated') {
                // Success - account connected
                console.log(`[UnipileClient] Account connected successfully. Account ID: ${response.data.account_id}`);
                return {
                    success: true,
                    account_id: response.data.account_id
                };
            } else if (response.status === 202) {
                // Checkpoint required (fallback for status-based detection)
                console.log(`[UnipileClient] Checkpoint required (202 response): ${response.data.checkpoint?.type}`);
                return {
                    success: false,
                    checkpoint: response.data.checkpoint,
                    account_id: response.data.account_id
                };
            }

            throw new Error(`Unexpected response status: ${response.status}`);
        } catch (error) {
            if (error.response?.status === 202) {
                // Handle 202 as checkpoint response, not error
                return {
                    success: false,
                    checkpoint: error.response.data.checkpoint,
                    account_id: error.response.data.account_id
                };
            }

            // Handle timeout with polling recovery
            if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
                console.log(`[UnipileClient] Timeout occurred, checking if account was created anyway...`);

                // Poll Unipile to see if the account was actually created despite timeout
                for (let i = 0; i < UNIPILE_CONFIG.POST_TIMEOUT_POLL_ATTEMPTS; i++) {
                    console.log(`[UnipileClient] Polling attempt ${i + 1}/${UNIPILE_CONFIG.POST_TIMEOUT_POLL_ATTEMPTS}`);

                    // Wait before checking
                    await new Promise(resolve => setTimeout(resolve, UNIPILE_CONFIG.POST_TIMEOUT_POLL_INTERVAL));

                    // Check if account exists
                    const account = await this.findAccountByUsername(provider, username);

                    if (account) {
                        console.log(`[UnipileClient] Account found after timeout! Account ID: ${account.account_id}`);

                        // Check if it needs checkpoint
                        if (account.status === 'PENDING' && account.checkpoint) {
                            return {
                                success: false,
                                checkpoint: account.checkpoint,
                                account_id: account.account_id
                            };
                        }

                        // Account created successfully
                        return {
                            success: true,
                            account_id: account.account_id,
                            recovered_from_timeout: true
                        };
                    }
                }

                console.log(`[UnipileClient] Account not found after ${UNIPILE_CONFIG.POST_TIMEOUT_POLL_ATTEMPTS} polling attempts`);
            }

            throw error;
        }
    }

    /**
     * Solve a checkpoint challenge
     * @param {string} accountId - Partial account ID from initial connection
     * @param {string} code - Verification code (2FA, OTP, etc.) or TRY_ANOTHER_WAY to switch checkpoint type
     * @param {string} provider - INSTAGRAM or LINKEDIN
     * @returns {Promise<object>} - { success: true, account_id } on success
     */
    async solveCheckpoint(accountId, code, provider) {
        try {
            console.log(`[UnipileClient] Solving checkpoint for account: ${accountId}`);

            const response = await this.client.post('/api/v1/accounts/checkpoint', {
                provider,
                account_id: accountId,
                code
            });

            console.log(`[UnipileClient] Solve checkpoint response status: ${response.status}`);
            console.log(`[UnipileClient] Solve checkpoint response data:`, JSON.stringify(response.data, null, 2));

            // Check for another checkpoint (Unipile may return 201 with Checkpoint object)
            if (response.data.object === 'Checkpoint' || response.data.checkpoint) {
                console.log(`[UnipileClient] Additional checkpoint required: ${response.data.checkpoint?.type}`);
                return {
                    success: false,
                    checkpoint: response.data.checkpoint
                };
            }

            if (response.status === 201 && response.data.object === 'AccountCreated') {
                console.log(`[UnipileClient] Checkpoint solved successfully. Account ID: ${response.data.account_id}`);
                return {
                    success: true,
                    account_id: response.data.account_id
                };
            } else if (response.status === 202) {
                // Another checkpoint required (fallback)
                console.log(`[UnipileClient] Additional checkpoint required (202 response): ${response.data.checkpoint?.type}`);
                return {
                    success: false,
                    checkpoint: response.data.checkpoint
                };
            }

            throw new Error(`Unexpected response status: ${response.status}`);
        } catch (error) {
            if (error.response?.status === 202) {
                return {
                    success: false,
                    checkpoint: error.response.data.checkpoint
                };
            }
            throw error;
        }
    }

    /**
     * Resend checkpoint notification (2FA, OTP, IN_APP_VALIDATION)
     * @param {string} accountId - Partial account ID from initial connection
     * @param {string} provider - INSTAGRAM or LINKEDIN
     * @returns {Promise<object>} - { success: boolean }
     */
    async resendCheckpoint(accountId, provider) {
        try {
            console.log(`[UnipileClient] Resending checkpoint notification for account: ${accountId}`);

            const response = await this.client.post('/api/v1/accounts/checkpoint/resend', {
                provider,
                account_id: accountId
            });

            if (response.status === 200) {
                console.log(`[UnipileClient] Checkpoint notification resent successfully`);
                return {
                    success: response.data.success,
                    account_id: response.data.account_id
                };
            }

            throw new Error(`Unexpected response status: ${response.status}`);
        } catch (error) {
            console.error(`[UnipileClient] Resend checkpoint failed: ${error.message}`);
            this._handleError(error);
        }
    }

    /**
     * List all connected accounts
     * @returns {Promise<Array>} - Array of account objects
     */
    async listAccounts() {
        try {
            console.log(`[UnipileClient] Listing all accounts`);

            const response = await this.client.get('/api/v1/accounts');

            return response.data.items || response.data || [];
        } catch (error) {
            console.error(`[UnipileClient] List accounts failed: ${error.message}`);
            throw error;
        }
    }

    /**
     * Find account by provider and username
     * @param {string} provider - INSTAGRAM or LINKEDIN
     * @param {string} username - Username to search for
     * @returns {Promise<object|null>} - Account object if found, null otherwise
     */
    async findAccountByUsername(provider, username) {
        try {
            const accounts = await this.listAccounts();

            // Search for account matching provider and username
            const account = accounts.find(acc =>
                acc.provider === provider &&
                (acc.username === username || acc.account_identifier === username)
            );

            return account || null;
        } catch (error) {
            console.error(`[UnipileClient] Find account failed: ${error.message}`);
            return null;
        }
    }

    /**
     * Test if an account is still valid and connected
     * @param {string} accountId - Unipile account ID
     * @returns {Promise<object>} - Account status and info
     */
    async testAccount(accountId) {
        try {
            console.log(`[UnipileClient] Testing account: ${accountId}`);

            const response = await this.client.get(`/api/v1/accounts/${accountId}`);

            return {
                success: true,
                status: response.data.status,
                account_info: response.data
            };
        } catch (error) {
            console.error(`[UnipileClient] Test account failed: ${error.message}`);
            throw error;
        }
    }

    /**
     * Delete an account from Unipile
     * @param {string} accountId - Unipile account ID
     * @returns {Promise<boolean>} - True on success
     */
    async deleteAccount(accountId) {
        try {
            console.log(`[UnipileClient] Deleting account: ${accountId}`);

            await this.client.delete(`/api/v1/accounts/${accountId}`);

            console.log(`[UnipileClient] Account deleted successfully`);
            return true;
        } catch (error) {
            console.error(`[UnipileClient] Delete account failed: ${error.message}`);
            throw error;
        }
    }

    /**
     * Get list of users that the account follows
     * @param {string} accountId - Unipile account ID
     * @param {string} userId - User ID to get following list for (defaults to account owner)
     * @param {number} limit - Number of results per page (default 20, max 100)
     * @param {string} cursor - Cursor for pagination
     * @returns {Promise<object>} - { items: [], cursor: string | null }
     */
    async getFollowing(accountId, userId = null, limit = 20, cursor = null) {
        try {
            console.log(`[UnipileClient] Fetching following list for account: ${accountId}`);

            const params = {
                account_id: accountId,
                limit: Math.min(limit, 100)
            };

            if (userId) {
                params.user_id = userId;
            }

            if (cursor) {
                params.cursor = cursor;
            }

            const response = await this.client.get('/api/v1/users/following', { params });

            return {
                items: response.data.items || [],
                cursor: response.data.cursor || null
            };
        } catch (error) {
            console.error(`[UnipileClient] Get following failed: ${error.message}`);
            throw error;
        }
    }

    /**
     * Get list of users that follow the account
     * @param {string} accountId - Unipile account ID
     * @param {string} userId - User ID to get followers for (defaults to account owner)
     * @param {number} limit - Number of results per page (default 20, max 100)
     * @param {string} cursor - Cursor for pagination
     * @returns {Promise<object>} - { items: [], cursor: string | null }
     */
    async getFollowers(accountId, userId = null, limit = 20, cursor = null) {
        try {
            console.log(`[UnipileClient] Fetching followers list for account: ${accountId}`);

            const params = {
                account_id: accountId,
                limit: Math.min(limit, 100)
            };

            if (userId) {
                params.user_id = userId;
            }

            if (cursor) {
                params.cursor = cursor;
            }

            const response = await this.client.get('/api/v1/users/followers', { params });

            return {
                items: response.data.items || [],
                cursor: response.data.cursor || null
            };
        } catch (error) {
            console.error(`[UnipileClient] Get followers failed: ${error.message}`);
            throw error;
        }
    }

    /**
     * Get comments for a specific Instagram post
     * @param {string} accountId - Unipile account ID
     * @param {string} postId - Instagram post ID (shortcode/provider_id)
     * @param {number} limit - Number of comments per page (default 20, max 100)
     * @param {string} cursor - Pagination cursor
     * @param {boolean} authorsOnly - If true, returns only author objects (default: true for backward compatibility)
     * @returns {Promise<object>} - { items: [], cursor: string | null }
     */
    async getPostComments(accountId, postId, limit = 20, cursor = null, authorsOnly = true) {
        try {
            console.log(`[UnipileClient] Fetching comments for post: ${postId} (authorsOnly: ${authorsOnly})`);

            const params = {
                account_id: accountId,
                limit: Math.min(limit, 100)
            };

            if (cursor) {
                params.cursor = cursor;
            }

            const response = await this.client.get(`/api/v1/posts/${postId}/comments`, { params });

            const items = response.data.items || [];

            // Return either full comment objects or just authors (for backward compatibility)
            const processedItems = authorsOnly
                ? items.map(comment => comment.author)
                : items;

            return {
                items: processedItems,
                cursor: response.data.cursor || null
            };
        } catch (error) {
            console.error(`[UnipileClient] Get post comments failed: ${error.message}`);
            throw error;
        }
    }

    /**
     * Retrieve a user profile by identifier
     * @param {string} accountId - Unipile account ID
     * @param {string} identifier - Username or user ID
     * @param {Array<string>} linkedinSections - Optional LinkedIn sections to fetch (e.g., ['experience_preview', 'skills_preview', 'education_preview'])
     * @returns {Promise<object>} - User profile data
     */
    async getUserProfile(accountId, identifier, linkedinSections = null) {
        try {
            console.log(`[UnipileClient] Fetching user profile: ${identifier}${linkedinSections ? ` with sections: ${linkedinSections.join(', ')}` : ''}`);

            const params = {
                account_id: accountId,
                notify: false  // Don't notify the profile owner
            };

            // Add LinkedIn sections parameter if provided
            if (linkedinSections && linkedinSections.length > 0) {
                params.linkedin_sections = linkedinSections;
            }

            const response = await this.client.get(`/api/v1/users/${identifier}`, { params });

            // Log key fields for debugging connection request format
            console.log(`[UnipileClient] Profile response - id: ${response.data.id}, public_identifier: ${response.data.public_identifier}, provider_id: ${response.data.provider_id}`);

            return response.data;
        } catch (error) {
            console.error(`[UnipileClient] Get user profile failed: ${error.message}`);
            throw error;
        }
    }

    /**
     * Retrieve a LinkedIn company profile by identifier
     * @param {string} accountId - Unipile account ID
     * @param {string} identifier - Company slug or company ID
     * @returns {Promise<object>} - Company profile data
     */
    async getCompanyProfile(accountId, identifier) {
        try {
            console.log(`[UnipileClient] Fetching company profile: ${identifier}`);

            const params = {
                account_id: accountId
            };

            const response = await this.client.get(`/api/v1/linkedin/company/${identifier}`, { params });

            console.log(`[UnipileClient] Company profile response status: ${response.status}`);
            console.log(`[UnipileClient] Company profile response data:`, JSON.stringify(response.data, null, 2));

            return response.data;
        } catch (error) {
            console.error(`[UnipileClient] Get company profile failed: ${error.message}`);
            if (error.response) {
                console.error(`[UnipileClient] Error response status: ${error.response.status}`);
                console.error(`[UnipileClient] Error response data:`, JSON.stringify(error.response.data, null, 2));
            }
            throw error;
        }
    }

    /**
     * Start a chat with a user
     * @param {string} accountId - Unipile account ID
     * @param {string} messagingId - Target user's messaging_id (not username!)
     * @param {string} text - Initial message text
     * @param {array} attachments - Optional attachments
     * @returns {Promise<object>} - Chat creation result with chat_id
     */
    async startChat(accountId, messagingId, text, attachments = []) {
        try {
            console.log(`[UnipileClient] Starting chat via account ${accountId} to messaging_id: ${messagingId}`);

            const requestBody = {
                account_id: accountId,
                attendees_ids: [messagingId],
                text: text
            };

            if (attachments && attachments.length > 0) {
                requestBody.attachments = attachments;
            }

            const response = await this.client.post('/api/v1/chats', requestBody);

            console.log(`[UnipileClient] Chat created: ${response.data.chat_id}`);
            return {
                success: true,
                chat_id: response.data.chat_id,
                provider_chat_id: response.data.provider_chat_id,
                data: response.data
            };
        } catch (error) {
            console.error(`[UnipileClient] Start chat failed: ${error.message}`);
            throw error;
        }
    }

    /**
     * Send a message in an existing chat
     * @param {string} accountId - Unipile account ID
     * @param {string} chatId - Chat ID from startChat()
     * @param {string} text - Message text
     * @param {array} attachments - Optional attachments
     * @returns {Promise<object>} - Message send result
     */
    async sendChatMessage(accountId, chatId, text, attachments = []) {
        try {
            console.log(`[UnipileClient] Sending message in chat ${chatId}`);

            const requestBody = {
                account_id: accountId,
                text: text
            };

            if (attachments && attachments.length > 0) {
                requestBody.attachments = attachments;
            }

            const response = await this.client.post(`/api/v1/chats/${chatId}/messages`, requestBody);

            console.log(`[UnipileClient] Message sent in chat ${chatId}`);
            return {
                success: true,
                data: response.data
            };
        } catch (error) {
            console.error(`[UnipileClient] Send chat message failed: ${error.message}`);
            throw error;
        }
    }

    /**
     * Send a direct message to a user (combines startChat + sendMessage)
     * This is the primary method for sending Instagram DMs
     * @param {string} accountId - Unipile account ID
     * @param {string} messagingId - Target user's messaging_id
     * @param {string} text - Message text
     * @param {array} attachments - Optional attachments
     * @returns {Promise<object>} - Send result with success/error
     */
    async sendDirectMessage(accountId, messagingId, text, attachments = []) {
        try {
            console.log(`[UnipileClient] Sending DM to ${messagingId}`);

            // Step 1: Start chat (which also sends the first message)
            const chatResult = await this.startChat(accountId, messagingId, text, attachments);

            return {
                success: true,
                chat_id: chatResult.chat_id,
                provider_chat_id: chatResult.provider_chat_id,
                message: 'DM sent successfully'
            };
        } catch (error) {
            console.error(`[UnipileClient] Send DM failed: ${error.message}`);

            // Map Unipile errors to user-friendly messages
            if (error.response?.status === 429) {
                return {
                    success: false,
                    error: 'Rate limit exceeded. Please try again later.',
                    shouldRetry: true
                };
            }

            if (error.response?.status === 400) {
                const errorType = error.response.data?.type;
                if (errorType === 'INVALID_MESSAGING_ID') {
                    return {
                        success: false,
                        error: 'Cannot message this user (invalid messaging ID)',
                        shouldSkip: true,
                        skipReason: 'INVALID_MESSAGING_ID'
                    };
                }
            }

            return {
                success: false,
                error: error.message,
                shouldRetry: false
            };
        }
    }

    /**
     * Get list of chats for an account
     * @param {string} accountId - Unipile account ID
     * @param {object} options - Query options
     * @param {boolean} options.unread - Filter unread chats only
     * @param {number} options.limit - Results per page (1-250, default 50)
     * @param {string} options.cursor - Pagination cursor
     * @returns {Promise<object>} - { items: [...], cursor: string | null }
     */
    async getChats(accountId, options = {}) {
        try {
            const params = {
                account_id: accountId,
                limit: options.limit || 50
            };

            if (options.unread !== undefined) {
                params.unread = options.unread;
            }

            if (options.cursor) {
                params.cursor = options.cursor;
            }

            console.log(`[UnipileClient] Fetching chats for account: ${accountId}`);

            const response = await this.client.get('/api/v1/chats', { params });

            return {
                items: response.data.items || [],
                cursor: response.data.cursor || null
            };
        } catch (error) {
            console.error(`[UnipileClient] Get chats failed: ${error.message}`);
            throw error;
        }
    }

    /**
     * Get chat attendees for an account
     * @param {string} accountId - Unipile account ID
     * @param {object} options - Query options
     * @param {number} options.limit - Items per page (default 100)
     * @returns {Promise<object>} - { items: ChatAttendee[] }
     */
    async getChatAttendees(accountId, options = {}) {
        try {
            const params = {
                account_id: accountId,
                limit: options.limit || 100
            };

            console.log(`[UnipileClient] Fetching chat attendees for account: ${accountId}`);

            const response = await this.client.get('/api/v1/chat_attendees', { params });

            return {
                items: response.data.items || [],
                cursor: response.data.cursor || null
            };
        } catch (error) {
            console.error(`[UnipileClient] Get chat attendees failed: ${error.message}`);
            throw error;
        }
    }

    /**
     * Get messages for a specific chat
     * @param {string} chatId - Chat ID
     * @param {string} accountId - Unipile account ID
     * @param {object} options - Query options
     * @param {number} options.limit - Messages per page (default 50)
     * @param {string} options.cursor - Pagination cursor
     * @param {string} options.before - Get messages before this timestamp
     * @param {string} options.after - Get messages after this timestamp
     * @returns {Promise<object>} - { items: [...], cursor: string | null }
     */
    async getChatMessages(chatId, accountId, options = {}) {
        try {
            const params = {
                account_id: accountId,
                limit: options.limit || 50
            };

            if (options.cursor) {
                params.cursor = options.cursor;
            }

            if (options.before) {
                params.before = options.before;
            }

            if (options.after) {
                params.after = options.after;
            }

            console.log(`[UnipileClient] Fetching messages for chat: ${chatId}`);

            const response = await this.client.get(`/api/v1/chats/${chatId}/messages`, { params });

            return {
                items: response.data.items || [],
                cursor: response.data.cursor || null
            };
        } catch (error) {
            console.error(`[UnipileClient] Get messages failed: ${error.message}`);
            throw error;
        }
    }

    /**
     * Edit LinkedIn profile for authenticated account
     * @param {string} accountId - Unipile account ID
     * @param {object} profileData - Profile fields to update
     * @param {object} files - Optional file uploads { picture?, cover_picture? }
     * @returns {Promise<object>} - { success: true, data } or throws UnipileError
     */
    async editOwnProfile(accountId, profileData, files = {}) {
        try {
            console.log(`[UnipileClient] Editing profile for account: ${accountId}`);

            // Import form-data dynamically (already in dependencies)
            const FormData = (await import('form-data')).default;
            const formData = new FormData();

            // Required fields
            formData.append('type', 'LINKEDIN');
            formData.append('account_id', accountId);

            // Transform nested objects to bracket notation
            this._appendNestedFields(formData, profileData);

            // Append file uploads if provided
            if (files.picture) {
                formData.append('picture', files.picture.buffer, {
                    filename: files.picture.originalname,
                    contentType: files.picture.mimetype
                });
            }

            if (files.cover_picture) {
                formData.append('cover_picture', files.cover_picture.buffer, {
                    filename: files.cover_picture.originalname,
                    contentType: files.cover_picture.mimetype
                });
            }

            // Make PATCH request with multipart/form-data
            const response = await this.client.patch('/api/v1/users/me/edit', formData, {
                headers: {
                    ...formData.getHeaders(),
                    'X-API-KEY': this.apiKey,
                },
                maxContentLength: Infinity,
                maxBodyLength: Infinity,
                timeout: 60000 // 60 second timeout for file uploads
            });

            console.log(`[UnipileClient] Profile updated successfully`);
            return { success: true, data: response.data };

        } catch (error) {
            console.error(`[UnipileClient] Edit profile failed:`, error.message);
            throw error; // Will be caught by response interceptor
        }
    }

    /**
     * Helper: Append nested fields with bracket notation to FormData
     * @private
     */
    _appendNestedFields(formData, obj, parentKey = '') {
        for (const key in obj) {
            if (!obj.hasOwnProperty(key)) continue;

            const value = obj[key];
            const formKey = parentKey ? `${parentKey}[${key}]` : key;

            if (value === null || value === undefined) {
                continue; // Skip null/undefined values
            } else if (Array.isArray(value)) {
                // Arrays: append multiple fields with same key
                value.forEach(item => {
                    if (typeof item === 'object' && item !== null) {
                        // Array of objects: recurse with index
                        this._appendNestedFields(formData, item, formKey);
                    } else {
                        // Array of primitives: append multiple same-key fields
                        formData.append(formKey, String(item));
                    }
                });
            } else if (typeof value === 'object') {
                // Nested objects: recurse with bracket notation
                this._appendNestedFields(formData, value, formKey);
            } else {
                // Primitive values: append directly
                formData.append(formKey, String(value));
            }
        }
    }

    /**
     * Handle axios errors and convert to user-friendly messages
     * @private
     */
    _handleError(error) {
        if (error.response) {
            // Server responded with error status
            const statusCode = error.response.status;
            const errorData = error.response.data || {};

            // Log full response for debugging
            console.error(`[UnipileClient] Full error response:`, {
                status: statusCode,
                statusText: error.response.statusText,
                data: errorData,
                headers: error.response.headers
            });

            const userMessage = mapUnipileError(statusCode, errorData);

            console.error(`[UnipileClient] API Error ${statusCode}: ${userMessage}`);

            throw new UnipileError(userMessage, statusCode, errorData.type);
        } else if (error.request) {
            // Request made but no response received

            // Differentiate between timeout and network error
            if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
                console.error('[UnipileClient] Request timeout: Operation took too long');
                throw new UnipileError(
                    'Connection timeout. The authentication process is taking longer than expected. Please try again or use cookie authentication.',
                    408,
                    'timeout_error'
                );
            }

            console.error('[UnipileClient] Network error: No response from Unipile API');
            throw new UnipileError('Network error. Please check your internet connection and try again.', 0, 'network_error');
        } else {
            // Something else happened
            console.error(`[UnipileClient] Error: ${error.message}`);
            throw error;
        }
    }
}

// Export singleton instance
export const unipileClient = new UnipileClient();
