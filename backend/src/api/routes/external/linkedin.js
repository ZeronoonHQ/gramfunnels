// src/api/routes/external/linkedin.js - External API routes for LinkedIn (for OpenClaw and other agents)

import express from 'express';
import multer from 'multer';
import FormData from 'form-data';
import axios from 'axios';
import { apiTokenAuth } from '../../middleware/apiTokenAuth.js';
import { supabase } from '../../../config/supabase.js';
import { UNIPILE_CONFIG } from '../../../services/unipile/constants.js';

const router = express.Router();

// Configure multer for file uploads
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB
        files: 10
    },
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/') || file.mimetype.startsWith('video/')) {
            cb(null, true);
        } else {
            cb(new Error('Only image and video files allowed'));
        }
    }
});

/**
 * POST /api/external/linkedin/publish
 * Publish a LinkedIn post immediately
 *
 * Authentication: Bearer token (API token)
 * Body (multipart/form-data):
 *   - account_id: UUID of social account (must belong to authenticated user)
 *   - text: Post content (max 3000 chars)
 *   - mentions: JSON string (optional) - [{"name": "...", "profile_id": "..."}]
 *   - external_link: URL (optional)
 *   - as_organization: Organization ID (optional)
 *   - attachments: Files (optional, max 10)
 */
router.post('/publish', apiTokenAuth('linkedin:publish'), upload.array('attachments', 10), async (req, res) => {
    try {
        const userId = req.apiToken.userId;
        const { account_id, text, mentions, external_link, as_organization, image_url } = req.body;

        console.log(`[ExternalAPI] LinkedIn publish request from user: ${userId}`);
        console.log(`[ExternalAPI] Account ID: ${account_id}, Text length: ${text?.length || 0}`);

        // Validate required fields
        if (!account_id || !text) {
            return res.status(400).json({
                error: 'Missing required fields',
                details: 'account_id and text are required'
            });
        }

        if (text.length > 3000) {
            return res.status(400).json({
                error: 'Text too long',
                details: 'Post text must be 3000 characters or less'
            });
        }

        // Verify account ownership and is active
        const { data: account, error: accountError } = await supabase
            .from('social_accounts')
            .select('id, unipile_account_id, platform_id, status')
            .eq('id', account_id)
            .eq('user_id', userId)
            .single();

        if (accountError || !account) {
            console.error(`[ExternalAPI] Account not found:`, accountError);
            return res.status(404).json({
                error: 'Account not found',
                details: 'The specified account does not exist or does not belong to you'
            });
        }

        if (account.status !== 'active') {
            return res.status(400).json({
                error: 'Account inactive',
                details: 'The account must be active to publish posts'
            });
        }

        // Verify platform is LinkedIn by looking up platform name
        const { data: platform } = await supabase
            .from('platforms')
            .select('name')
            .eq('id', account.platform_id)
            .single();

        if (platform?.name !== 'linkedin') {
            return res.status(400).json({
                error: 'Invalid platform',
                details: 'This endpoint only supports LinkedIn accounts'
            });
        }

        if (!account.unipile_account_id) {
            return res.status(400).json({
                error: 'Account not connected',
                details: 'Account is not connected to Unipile'
            });
        }

        // Build FormData for Unipile
        const formData = new FormData();
        formData.append('account_id', account.unipile_account_id);
        formData.append('text', text);

        // Add mentions if provided
        if (mentions) {
            try {
                const mentionsArray = JSON.parse(mentions);
                if (Array.isArray(mentionsArray) && mentionsArray.length > 0) {
                    mentionsArray.forEach((mention, index) => {
                        formData.append(`mentions[${index}][name]`, mention.name);
                        formData.append(`mentions[${index}][profile_id]`, mention.profile_id);
                        if (mention.is_company !== undefined) {
                            formData.append(`mentions[${index}][is_company]`, mention.is_company);
                        }
                    });
                    console.log(`[ExternalAPI] Added ${mentionsArray.length} mentions`);
                }
            } catch (e) {
                return res.status(400).json({
                    error: 'Invalid mentions format',
                    details: 'Mentions must be valid JSON array'
                });
            }
        }

        if (external_link) {
            formData.append('external_link', external_link);
            console.log(`[ExternalAPI] Added external link`);
        }

        if (as_organization) {
            formData.append('as_organization', as_organization);
            console.log(`[ExternalAPI] Posting as organization`);
        }

        // Fetch image from URL and add as attachment
        if (image_url) {
            console.log(`[ExternalAPI] Fetching image from URL: ${image_url}`);
            try {
                const imageResponse = await axios.get(image_url, { responseType: 'arraybuffer', timeout: 15000 });
                const contentType = imageResponse.headers['content-type'] || 'image/jpeg';
                const ext = contentType.split('/')[1]?.split(';')[0] || 'jpg';
                const imageBuffer = Buffer.from(imageResponse.data);
                formData.append('attachments', imageBuffer, {
                    filename: `image.${ext}`,
                    contentType
                });
                console.log(`[ExternalAPI] Image fetched OK: ${contentType}, ${imageBuffer.length} bytes`);
            } catch (e) {
                console.error(`[ExternalAPI] Image fetch failed: ${e.message}`);
                return res.status(400).json({
                    error: 'Failed to fetch image',
                    details: `Could not download image from URL: ${e.message}`
                });
            }
        }

        // Add file attachments
        if (req.files && req.files.length > 0) {
            req.files.forEach((file) => {
                formData.append('attachments', file.buffer, {
                    filename: file.originalname,
                    contentType: file.mimetype
                });
            });
            console.log(`[ExternalAPI] Added ${req.files.length} file attachments`);
        }

        // Call Unipile API
        const hasAttachments = image_url || (req.files && req.files.length > 0);
        const unipileTimeout = hasAttachments ? 120000 : 60000;
        console.log(`[ExternalAPI] Calling Unipile API (hasAttachments=${!!hasAttachments}, timeout=${unipileTimeout}ms)...`);
        const response = await axios.post(
            `${UNIPILE_CONFIG.DNS}/api/v1/posts`,
            formData,
            {
                headers: {
                    'X-API-KEY': UNIPILE_CONFIG.API_KEY,
                    ...formData.getHeaders()
                },
                timeout: unipileTimeout
            }
        );

        console.log(`[ExternalAPI] Post published successfully. Post ID: ${response.data.post_id}`);

        res.status(201).json({
            success: true,
            post_id: response.data.post_id,
            message: 'Post published successfully',
            published_at: new Date().toISOString()
        });

    } catch (error) {
        console.error('[ExternalAPI] LinkedIn publish failed:', error.message);
        if (error.response) {
            console.error('[ExternalAPI] Error response:', {
                status: error.response.status,
                data: error.response.data
            });
        }

        // Handle Unipile errors
        if (error.response) {
            const status = error.response.status;
            const message = error.response.data?.detail || error.response.data?.error || 'Failed to publish post';
            return res.status(status).json({
                error: message,
                details: error.response.data
            });
        }

        res.status(500).json({
            error: 'Internal server error',
            details: 'Failed to publish LinkedIn post'
        });
    }
});

/**
 * GET /api/external/linkedin/accounts
 * List user's LinkedIn accounts
 *
 * Authentication: Bearer token (API token)
 * Response: Array of account objects with id, platform_username, status
 */
router.get('/accounts', apiTokenAuth('linkedin:publish'), async (req, res) => {
    try {
        const userId = req.apiToken.userId;

        console.log(`[ExternalAPI] Listing LinkedIn accounts for user: ${userId}`);

        const { data: accounts, error } = await supabase
            .from('social_accounts_with_platform')
            .select('id, username, platform_name, status, created_at')
            .eq('user_id', userId)
            .eq('platform_name', 'linkedin')
            .order('created_at', { ascending: false });

        if (error) {
            console.error('[ExternalAPI] Failed to list accounts:', error);
            throw error;
        }

        console.log(`[ExternalAPI] Found ${accounts?.length || 0} LinkedIn accounts`);

        res.json({
            success: true,
            accounts: accounts || []
        });

    } catch (error) {
        console.error('[ExternalAPI] List accounts failed:', error);
        res.status(500).json({ error: 'Failed to list accounts' });
    }
});

export default router;
