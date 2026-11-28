// src/utils/apiTokens.js - API Token generation and validation utilities

import crypto from 'crypto';
import { supabase } from '../config/supabase.js';

/**
 * Generate a secure API token
 * Format: gf_[24 random hex chars]_[24 random hex chars]
 * Example: gf_a1b2c3d4e5f6g7h8i9j0k1l2_m3n4o5p6q7r8s9t0u1v2w3x4
 */
export function generateApiToken() {
    const prefix = 'gf';
    const part1 = crypto.randomBytes(12).toString('hex'); // 24 chars
    const part2 = crypto.randomBytes(12).toString('hex'); // 24 chars
    const token = `${prefix}_${part1}_${part2}`;

    // For storage: hash with SHA-256
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    // For display: first 11 chars (gf_12345678)
    const tokenPrefix = token.substring(0, 11);

    return { token, tokenHash, tokenPrefix };
}

/**
 * Validate API token and return user info
 * @param {string} token - The API token to validate
 * @returns {Promise<{valid: boolean, userId?: string, scopes?: array, tokenId?: string, error?: string}>}
 */
export async function validateApiToken(token) {
    if (!token || !token.startsWith('gf_')) {
        return { valid: false, error: 'Invalid token format' };
    }

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const { data: tokenData, error } = await supabase
        .from('api_tokens')
        .select('id, user_id, scopes, is_active, expires_at, usage_count')
        .eq('token_hash', tokenHash)
        .eq('is_active', true)
        .single();

    if (error || !tokenData) {
        return { valid: false, error: 'Invalid or inactive token' };
    }

    // Check expiration
    if (tokenData.expires_at && new Date(tokenData.expires_at) < new Date()) {
        return { valid: false, error: 'Token expired' };
    }

    // Update usage stats (fire and forget - don't wait)
    supabase
        .from('api_tokens')
        .update({
            last_used_at: new Date().toISOString(),
            usage_count: tokenData.usage_count + 1
        })
        .eq('id', tokenData.id)
        .then(() => {})
        .catch(err => console.error('[APIToken] Failed to update usage stats:', err));

    return {
        valid: true,
        userId: tokenData.user_id,
        scopes: tokenData.scopes,
        tokenId: tokenData.id
    };
}

/**
 * Check if token has required scope
 * @param {array} scopes - Array of scopes from the token
 * @param {string} requiredScope - The required scope to check
 * @returns {boolean}
 */
export function hasScope(scopes, requiredScope) {
    return Array.isArray(scopes) && scopes.includes(requiredScope);
}
