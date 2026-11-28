// src/services/unipile/auth.js - Main authentication orchestrator for Unipile

import crypto from 'crypto';
import { supabase } from '../../config/supabase.js';
import { unipileClient } from './client.js';
import { PROVIDERS, AUTH_TYPES, UNIPILE_CONFIG } from './constants.js';

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'default-encryption-key-32-chars!!';

/**
 * Unipile Authentication Service
 * Orchestrates account connection via Unipile API with encryption and database management
 */
export class UnipileAuth {
    constructor() {
        // Ensure encryption key is set
        if (!ENCRYPTION_KEY || ENCRYPTION_KEY === 'default-encryption-key-32-chars!!') {
            console.warn('[UnipileAuth] WARNING: Using default encryption key. Set ENCRYPTION_KEY environment variable in production.');
        }
    }

    /**
     * Encrypt sensitive data using AES-256-CBC
     * @param {string} text - Text to encrypt
     * @returns {string} - Encrypted text in format "iv:encrypted"
     */
    encrypt(text) {
        if (!text) return null;
        const iv = crypto.randomBytes(16);
        const cipher = crypto.createCipheriv(
            'aes-256-cbc',
            Buffer.from(ENCRYPTION_KEY.padEnd(32, '0').slice(0, 32), 'utf-8'),
            iv
        );
        let encrypted = cipher.update(text);
        encrypted = Buffer.concat([encrypted, cipher.final()]);
        return iv.toString('hex') + ':' + encrypted.toString('hex');
    }

    /**
     * Decrypt encrypted data
     * @param {string} text - Encrypted text in format "iv:encrypted"
     * @returns {string} - Decrypted text
     */
    decrypt(text) {
        if (!text) return null;
        try {
            const parts = text.split(':');
            const iv = Buffer.from(parts.shift(), 'hex');
            const encryptedText = Buffer.from(parts.join(':'), 'hex');
            const decipher = crypto.createDecipheriv(
                'aes-256-cbc',
                Buffer.from(ENCRYPTION_KEY.padEnd(32, '0').slice(0, 32), 'utf-8'),
                iv
            );
            let decrypted = decipher.update(encryptedText);
            decrypted = Buffer.concat([decrypted, decipher.final()]);
            return decrypted.toString();
        } catch (error) {
            console.error('[UnipileAuth] Decryption error:', error);
            return null;
        }
    }

    /**
     * Connect Instagram account with username/password
     * @param {string} accountId - Our database account ID
     * @param {string} username - Instagram username
     * @param {string} password - Instagram password
     * @param {string} userAgent - Optional browser user agent
     * @param {string} country - Optional ISO 3166-1 A-2 country code for proxy location
     * @returns {Promise<object>} - {success, checkpoint?, unipile_account_id?}
     */
    async connectInstagramWithCredentials(accountId, username, password, userAgent = null, country = null) {
        try {
            console.log(`[UnipileAuth] Connecting Instagram account (credentials): ${username}`);

            const result = await unipileClient.connectAccount({
                provider: PROVIDERS.INSTAGRAM,
                username,
                password,
                user_agent: userAgent,
                country: country
            });

            if (result.success) {
                // Connection successful - update database
                if (result.recovered_from_timeout) {
                    console.log(`[UnipileAuth] Account recovered after timeout - connection succeeded despite initial timeout`);
                }

                await this.updateAccountAfterSuccess(
                    accountId,
                    result.account_id,
                    {
                        auth_type: AUTH_TYPES.CREDENTIALS,
                        username_encrypted: this.encrypt(username),
                        password_encrypted: this.encrypt(password)
                    },
                    'unipile'
                );

                return {
                    success: true,
                    unipile_account_id: result.account_id,
                    recovered_from_timeout: result.recovered_from_timeout || false
                };
            } else {
                // Checkpoint required - store state
                await this.initializeCheckpoint(accountId, result.checkpoint, result.account_id, {
                    auth_type: AUTH_TYPES.CREDENTIALS,
                    username_encrypted: this.encrypt(username),
                    password_encrypted: this.encrypt(password)
                });

                return {
                    success: false,
                    checkpoint: result.checkpoint
                };
            }
        } catch (error) {
            console.error('[UnipileAuth] Instagram credentials connection failed:', error.message);
            throw error;
        }
    }

    /**
     * Connect Instagram account with cookie (sessionid)
     * @param {string} accountId - Our database account ID
     * @param {string} username - Instagram username
     * @param {string} sessionid - Instagram sessionid cookie
     * @param {string} userAgent - Browser user agent (recommended)
     * @param {string} country - Optional ISO 3166-1 A-2 country code for proxy location
     * @returns {Promise<object>} - {success, checkpoint?, unipile_account_id?}
     */
    async connectInstagramWithCookie(accountId, username, sessionid, userAgent = null, country = null) {
        try {
            console.log(`[UnipileAuth] Connecting Instagram account (cookie): ${username}`);

            const result = await unipileClient.connectAccount({
                provider: PROVIDERS.INSTAGRAM,
                sessionid,
                user_agent: userAgent,
                country: country
            });

            if (result.success) {
                await this.updateAccountAfterSuccess(
                    accountId,
                    result.account_id,
                    {
                        auth_type: AUTH_TYPES.COOKIES,
                        username_encrypted: this.encrypt(username),
                        sessionid_encrypted: this.encrypt(sessionid)
                    },
                    'unipile'
                );

                return { success: true, unipile_account_id: result.account_id };
            } else {
                await this.initializeCheckpoint(accountId, result.checkpoint, result.account_id, {
                    auth_type: AUTH_TYPES.COOKIES,
                    username_encrypted: this.encrypt(username),
                    sessionid_encrypted: this.encrypt(sessionid)
                });

                return {
                    success: false,
                    checkpoint: result.checkpoint
                };
            }
        } catch (error) {
            console.error('[UnipileAuth] Instagram cookie connection failed:', error.message);
            throw error;
        }
    }

    /**
     * Connect LinkedIn account with email/password
     * @param {string} accountId - Our database account ID
     * @param {string} email - LinkedIn email
     * @param {string} password - LinkedIn password
     * @param {string} userAgent - Optional browser user agent
     * @param {string} country - Optional ISO 3166-1 A-2 country code for proxy location
     * @returns {Promise<object>} - {success, checkpoint?, unipile_account_id?}
     */
    async connectLinkedInWithCredentials(accountId, email, password, userAgent = null, country = null) {
        try {
            console.log(`[UnipileAuth] Connecting LinkedIn account (credentials): ${email}`);

            const result = await unipileClient.connectAccount({
                provider: PROVIDERS.LINKEDIN,
                username: email,
                password,
                user_agent: userAgent,
                country: country
            });

            if (result.success) {
                if (result.recovered_from_timeout) {
                    console.log(`[UnipileAuth] Account recovered after timeout - connection succeeded despite initial timeout`);
                }

                await this.updateAccountAfterSuccess(
                    accountId,
                    result.account_id,
                    {
                        auth_type: AUTH_TYPES.CREDENTIALS,
                        username_encrypted: this.encrypt(email),
                        password_encrypted: this.encrypt(password)
                    },
                    'unipile'
                );

                return {
                    success: true,
                    unipile_account_id: result.account_id,
                    recovered_from_timeout: result.recovered_from_timeout || false
                };
            } else {
                await this.initializeCheckpoint(accountId, result.checkpoint, result.account_id, {
                    auth_type: AUTH_TYPES.CREDENTIALS,
                    username_encrypted: this.encrypt(email),
                    password_encrypted: this.encrypt(password)
                });

                return {
                    success: false,
                    checkpoint: result.checkpoint
                };
            }
        } catch (error) {
            console.error('[UnipileAuth] LinkedIn credentials connection failed:', error.message);
            throw error;
        }
    }

    /**
     * Connect LinkedIn account with li_at cookie
     * @param {string} accountId - Our database account ID
     * @param {string} username - LinkedIn username/profile URL
     * @param {string} li_at - LinkedIn li_at cookie value
     * @param {string} userAgent - Browser user agent (recommended)
     * @param {string} country - Optional ISO 3166-1 A-2 country code for proxy location
     * @returns {Promise<object>} - {success, checkpoint?, unipile_account_id?}
     */
    async connectLinkedInWithCookie(accountId, username, li_at, userAgent = null, country = null) {
        try {
            console.log(`[UnipileAuth] Connecting LinkedIn account (cookie): ${username}`);

            const result = await unipileClient.connectAccount({
                provider: PROVIDERS.LINKEDIN,
                access_token: li_at,
                user_agent: userAgent,
                country: country
            });

            if (result.success) {
                await this.updateAccountAfterSuccess(
                    accountId,
                    result.account_id,
                    {
                        auth_type: AUTH_TYPES.COOKIES,
                        username_encrypted: this.encrypt(username),
                        li_at_encrypted: this.encrypt(li_at)
                    },
                    'unipile'
                );

                return { success: true, unipile_account_id: result.account_id };
            } else {
                await this.initializeCheckpoint(accountId, result.checkpoint, result.account_id, {
                    auth_type: AUTH_TYPES.COOKIES,
                    username_encrypted: this.encrypt(username),
                    li_at_encrypted: this.encrypt(li_at)
                });

                return {
                    success: false,
                    checkpoint: result.checkpoint
                };
            }
        } catch (error) {
            console.error('[UnipileAuth] LinkedIn cookie connection failed:', error.message);
            throw error;
        }
    }

    /**
     * Update account in database after successful connection
     * @private
     */
    async updateAccountAfterSuccess(accountId, unipileAccountId, authData, authMethod) {
        try {
            const { error } = await supabase
                .from('social_accounts')
                .update({
                    unipile_account_id: unipileAccountId,
                    auth_data: authData,
                    auth_method: authMethod,
                    status: 'active',
                    last_login: new Date().toISOString(),
                    checkpoint_state: null, // Clear any previous checkpoint
                    checkpoint_started_at: null
                })
                .eq('id', accountId);

            if (error) {
                console.error('[UnipileAuth] Database update error:', error);
                throw new Error('Failed to update account status');
            }

            console.log(`[UnipileAuth] Account ${accountId} updated successfully`);
        } catch (error) {
            console.error('[UnipileAuth] Update account error:', error);
            throw error;
        }
    }

    /**
     * Initialize checkpoint state in database
     * @private
     */
    async initializeCheckpoint(accountId, checkpoint, unipilePartialAccountId, authData) {
        try {
            const expiresAt = new Date(Date.now() + UNIPILE_CONFIG.CHECKPOINT_TIMEOUT_MINUTES * 60 * 1000);

            const checkpointState = {
                type: checkpoint.type,
                challenge_data: checkpoint.challenge_data || {},
                unipile_account_id: unipilePartialAccountId,
                attempts: 0,
                max_attempts: UNIPILE_CONFIG.MAX_CHECKPOINT_ATTEMPTS,
                expires_at: expiresAt.toISOString()
            };

            const { error } = await supabase
                .from('social_accounts')
                .update({
                    checkpoint_state: checkpointState,
                    checkpoint_started_at: new Date().toISOString(),
                    auth_data: authData, // Store encrypted credentials for retry
                    auth_method: 'unipile'
                })
                .eq('id', accountId);

            if (error) {
                console.error('[UnipileAuth] Checkpoint initialization error:', error);
                throw new Error('Failed to initialize checkpoint');
            }

            console.log(`[UnipileAuth] Checkpoint initialized for account ${accountId}: ${checkpoint.type}`);
        } catch (error) {
            console.error('[UnipileAuth] Initialize checkpoint error:', error);
            throw error;
        }
    }

    /**
     * Test if account is still valid
     * @param {string} accountId - Our database account ID
     * @param {string} unipileAccountId - Unipile account ID
     * @returns {Promise<object>} - Account test result
     */
    async testAccount(accountId, unipileAccountId) {
        try {
            console.log(`[UnipileAuth] Testing account ${accountId}`);

            const result = await unipileClient.testAccount(unipileAccountId);

            if (result.success) {
                // Update last_login timestamp
                await supabase
                    .from('social_accounts')
                    .update({ last_login: new Date().toISOString() })
                    .eq('id', accountId);
            }

            return result;
        } catch (error) {
            console.error('[UnipileAuth] Test account error:', error);
            throw error;
        }
    }
}

// Export singleton instance
export const unipileAuth = new UnipileAuth();
