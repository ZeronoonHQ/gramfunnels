// src/services/unipile/parsePostId.js - Utility to parse Instagram post IDs from URLs or direct IDs

/**
 * Parse and validate Instagram post ID from URL or direct ID
 * @param {string} input - Either a full Instagram post URL or a post ID (shortcode)
 * @returns {object} - { success: true, postId: string } OR { success: false, error: string }
 *
 * Accepts:
 * - Full URLs: https://www.instagram.com/p/ABC123def456/
 * - Partial URLs: instagram.com/p/ABC123/
 * - Direct post IDs: ABC123def456
 */
export function parsePostId(input) {
    if (!input || typeof input !== 'string') {
        return {
            success: false,
            error: 'Post URL or ID is required'
        };
    }

    const trimmedInput = input.trim();

    // Try to extract from URL pattern: instagram.com/p/{postId}
    const urlMatch = trimmedInput.match(/instagram\.com\/p\/([A-Za-z0-9_-]+)/);
    if (urlMatch) {
        return {
            success: true,
            postId: urlMatch[1]
        };
    }

    // If not a URL, validate as direct post ID
    // Instagram shortcodes are alphanumeric with hyphens/underscores, typically 11 chars but can vary
    if (/^[A-Za-z0-9_-]{6,}$/.test(trimmedInput)) {
        return {
            success: true,
            postId: trimmedInput
        };
    }

    // Invalid format
    return {
        success: false,
        error: 'Invalid Instagram post URL or ID format. Please provide either a full URL (instagram.com/p/ABC123) or the post ID (ABC123)'
    };
}
