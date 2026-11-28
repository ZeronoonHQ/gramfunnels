// src/api/middleware/apiTokenAuth.js - API Token authentication middleware

import { validateApiToken, hasScope } from '../../utils/apiTokens.js';

/**
 * Middleware to authenticate API token
 * Usage: router.post('/endpoint', apiTokenAuth('linkedin:publish'), handler)
 *
 * @param {string} requiredScope - Optional scope required for this endpoint
 * @returns {Function} Express middleware function
 */
export function apiTokenAuth(requiredScope = null) {
    return async (req, res, next) => {
        try {
            // Extract token from header
            const authHeader = req.headers.authorization;
            if (!authHeader || !authHeader.startsWith('Bearer ')) {
                return res.status(401).json({
                    error: 'Missing or invalid Authorization header',
                    details: 'Expected format: Authorization: Bearer gf_...'
                });
            }

            const token = authHeader.substring(7); // Remove "Bearer "

            // Validate token
            const validation = await validateApiToken(token);
            if (!validation.valid) {
                return res.status(401).json({
                    error: 'Invalid API token',
                    details: validation.error
                });
            }

            // Check scope if required
            if (requiredScope && !hasScope(validation.scopes, requiredScope)) {
                return res.status(403).json({
                    error: 'Insufficient permissions',
                    details: `Token does not have required scope: ${requiredScope}`
                });
            }

            // Attach user info to request
            req.apiToken = {
                userId: validation.userId,
                tokenId: validation.tokenId,
                scopes: validation.scopes
            };

            next();
        } catch (error) {
            console.error('[APITokenAuth] Error:', error);
            res.status(500).json({ error: 'Authentication failed' });
        }
    };
}
