// src/api/routes/apiTokens.js - API Token management routes

import express from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { supabase } from '../../config/supabase.js';
import { generateApiToken } from '../../utils/apiTokens.js';

const router = express.Router();

/**
 * POST /api/api-tokens/generate
 * Create a new API token
 *
 * Body:
 *   - name: User-friendly name for the token (required)
 *   - scopes: Array of scopes (optional, defaults to ["linkedin:publish"])
 *   - expires_at: Expiration date (optional, null = never expires)
 */
router.post('/generate', authMiddleware, async (req, res) => {
    try {
        const userId = req.user.id;
        const { name, scopes, expires_at } = req.body;

        console.log(`[APITokens] Generating token for user: ${userId}`);

        // Validate required fields
        if (!name || name.trim().length === 0) {
            return res.status(400).json({
                error: 'Token name is required'
            });
        }

        if (name.length > 100) {
            return res.status(400).json({
                error: 'Token name must be 100 characters or less'
            });
        }

        // Validate scopes
        const allowedScopes = ['linkedin:publish', 'linkedin:schedule'];
        const tokenScopes = scopes || ['linkedin:publish'];

        if (!Array.isArray(tokenScopes) || tokenScopes.length === 0) {
            return res.status(400).json({
                error: 'Scopes must be a non-empty array'
            });
        }

        for (const scope of tokenScopes) {
            if (!allowedScopes.includes(scope)) {
                return res.status(400).json({
                    error: `Invalid scope: ${scope}`,
                    details: `Allowed scopes: ${allowedScopes.join(', ')}`
                });
            }
        }

        // Validate expiration date
        if (expires_at) {
            const expirationDate = new Date(expires_at);
            if (isNaN(expirationDate.getTime())) {
                return res.status(400).json({
                    error: 'Invalid expiration date'
                });
            }
            if (expirationDate < new Date()) {
                return res.status(400).json({
                    error: 'Expiration date must be in the future'
                });
            }
        }

        // Generate token
        const { token, tokenHash, tokenPrefix } = generateApiToken();

        // Save to database
        const { data: savedToken, error } = await supabase
            .from('api_tokens')
            .insert({
                user_id: userId,
                token_hash: tokenHash,
                token_prefix: tokenPrefix,
                name: name.trim(),
                scopes: tokenScopes,
                expires_at: expires_at || null,
                is_active: true
            })
            .select()
            .single();

        if (error) {
            console.error('[APITokens] Failed to save token:', error);
            throw error;
        }

        console.log(`[APITokens] Token created successfully: ${savedToken.id}`);

        // Return the full token ONCE (never shown again)
        res.status(201).json({
            success: true,
            token: token, // Full token shown only once
            token_id: savedToken.id,
            token_prefix: tokenPrefix,
            name: savedToken.name,
            scopes: savedToken.scopes,
            expires_at: savedToken.expires_at,
            created_at: savedToken.created_at,
            message: 'Token created successfully. Save this token now - it will not be shown again!'
        });

    } catch (error) {
        console.error('[APITokens] Generate token failed:', error);
        res.status(500).json({ error: 'Failed to generate token' });
    }
});

/**
 * GET /api/api-tokens
 * List user's API tokens (without token values)
 */
router.get('/', authMiddleware, async (req, res) => {
    try {
        const userId = req.user.id;

        console.log(`[APITokens] Listing tokens for user: ${userId}`);

        const { data: tokens, error } = await supabase
            .from('api_tokens')
            .select('id, token_prefix, name, scopes, is_active, expires_at, last_used_at, usage_count, created_at')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });

        if (error) {
            console.error('[APITokens] Failed to list tokens:', error);
            throw error;
        }

        console.log(`[APITokens] Found ${tokens?.length || 0} tokens`);

        res.json({
            success: true,
            tokens: tokens || []
        });

    } catch (error) {
        console.error('[APITokens] List tokens failed:', error);
        res.status(500).json({ error: 'Failed to list tokens' });
    }
});

/**
 * PATCH /api/api-tokens/:id
 * Update an API token (name, active status)
 *
 * Body:
 *   - name: New name (optional)
 *   - is_active: New active status (optional)
 */
router.patch('/:id', authMiddleware, async (req, res) => {
    try {
        const userId = req.user.id;
        const tokenId = req.params.id;
        const { name, is_active } = req.body;

        console.log(`[APITokens] Updating token ${tokenId} for user: ${userId}`);

        // Verify token ownership
        const { data: existingToken, error: fetchError } = await supabase
            .from('api_tokens')
            .select('id')
            .eq('id', tokenId)
            .eq('user_id', userId)
            .single();

        if (fetchError || !existingToken) {
            return res.status(404).json({
                error: 'Token not found'
            });
        }

        // Build update object
        const updates = {};
        if (name !== undefined) {
            if (name.trim().length === 0) {
                return res.status(400).json({
                    error: 'Token name cannot be empty'
                });
            }
            if (name.length > 100) {
                return res.status(400).json({
                    error: 'Token name must be 100 characters or less'
                });
            }
            updates.name = name.trim();
        }

        if (is_active !== undefined) {
            if (typeof is_active !== 'boolean') {
                return res.status(400).json({
                    error: 'is_active must be a boolean'
                });
            }
            updates.is_active = is_active;
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                error: 'No fields to update'
            });
        }

        // Update token
        const { data: updatedToken, error } = await supabase
            .from('api_tokens')
            .update(updates)
            .eq('id', tokenId)
            .eq('user_id', userId)
            .select()
            .single();

        if (error) {
            console.error('[APITokens] Failed to update token:', error);
            throw error;
        }

        console.log(`[APITokens] Token updated successfully: ${tokenId}`);

        res.json({
            success: true,
            token: {
                id: updatedToken.id,
                token_prefix: updatedToken.token_prefix,
                name: updatedToken.name,
                scopes: updatedToken.scopes,
                is_active: updatedToken.is_active,
                expires_at: updatedToken.expires_at,
                last_used_at: updatedToken.last_used_at,
                usage_count: updatedToken.usage_count,
                created_at: updatedToken.created_at,
                updated_at: updatedToken.updated_at
            }
        });

    } catch (error) {
        console.error('[APITokens] Update token failed:', error);
        res.status(500).json({ error: 'Failed to update token' });
    }
});

/**
 * DELETE /api/api-tokens/:id
 * Revoke (delete) an API token
 */
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const userId = req.user.id;
        const tokenId = req.params.id;

        console.log(`[APITokens] Deleting token ${tokenId} for user: ${userId}`);

        // Delete token (only if belongs to user)
        const { error } = await supabase
            .from('api_tokens')
            .delete()
            .eq('id', tokenId)
            .eq('user_id', userId);

        if (error) {
            console.error('[APITokens] Failed to delete token:', error);
            throw error;
        }

        console.log(`[APITokens] Token deleted successfully: ${tokenId}`);

        res.json({
            success: true,
            message: 'Token revoked successfully'
        });

    } catch (error) {
        console.error('[APITokens] Delete token failed:', error);
        res.status(500).json({ error: 'Failed to revoke token' });
    }
});

export default router;
