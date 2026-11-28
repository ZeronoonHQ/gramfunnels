import express from 'express';
import multer from 'multer';
import FormData from 'form-data';
import axios from 'axios';
import { authMiddleware } from '../middleware/auth.js';
import { supabase } from '../../config/supabase.js';
import { UNIPILE_CONFIG } from '../../services/unipile/constants.js';

const router = express.Router();

// Configure multer for image/video uploads (LinkedIn allows up to 10)
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB per file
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
 * Map Unipile API errors to user-friendly messages
 */
const mapPostCreationError = (error) => {
    const status = error.response?.status;
    const errorType = error.response?.data?.type;

    const errorMap = {
        401: 'LinkedIn session expired. Please reconnect your account.',
        403: 'Insufficient permissions. Please reconnect your account.',
        422: 'Invalid post data. Please check your content.',
        429: 'Too many requests. Please try again in a few minutes.',
        500: 'LinkedIn service error. Please try again later.',
        503: 'LinkedIn service temporarily unavailable.',
        'errors/expired_credentials': 'LinkedIn session expired. Please reconnect your account.',
        'errors/account_restricted': 'Your LinkedIn account is restricted. Check LinkedIn directly.',
        'errors/insufficient_permissions': 'Insufficient permissions. Please reconnect your account.',
        'errors/provider_error': 'LinkedIn is experiencing issues. Please try again later.'
    };

    return errorMap[status] || errorMap[errorType] || 'Failed to create post';
};

/**
 * POST /api/linkedin-posts/create
 * Create a LinkedIn post
 */
router.post('/create', authMiddleware, upload.array('attachments', 10), async (req, res) => {
    try {
        const userId = req.user.id;
        const { accountId, text, mentions, external_link, as_organization } = req.body;

        console.log(`[LinkedInPosts] Creating post for account: ${accountId}`);
        console.log(`[LinkedInPosts] User ID: ${userId}`);
        console.log(`[LinkedInPosts] Text length: ${text?.length || 0}`);
        console.log(`[LinkedInPosts] Files count: ${req.files?.length || 0}`);

        // Validate required fields
        if (!accountId) {
            return res.status(400).json({ error: 'Account ID is required' });
        }

        if (!text || text.trim().length === 0) {
            return res.status(400).json({ error: 'Post text is required' });
        }

        if (text.length > 3000) {
            return res.status(400).json({ error: 'Post text must be 3000 characters or less' });
        }

        // Verify account ownership and platform
        const { data: account, error: accountError } = await supabase
            .from('social_accounts_with_platform')
            .select('*')
            .eq('id', accountId)
            .eq('user_id', userId)
            .single();

        if (accountError || !account) {
            console.error(`[LinkedInPosts] Account not found or unauthorized:`, accountError);
            return res.status(404).json({ error: 'Account not found' });
        }

        // Check platform
        const platformName = (account.platform_name || '').toLowerCase();
        console.log(`[LinkedInPosts] Account platform: ${platformName}`);

        if (platformName !== 'linkedin') {
            console.error(`[LinkedInPosts] Invalid platform: ${platformName}`);
            return res.status(400).json({ error: 'Only LinkedIn accounts support post creation via this API' });
        }

        // Fetch unipile_account_id
        const { data: fullAccount, error: fetchErr } = await supabase
            .from('social_accounts')
            .select('unipile_account_id')
            .eq('id', accountId)
            .single();

        if (fetchErr || !fullAccount?.unipile_account_id) {
            console.error(`[LinkedInPosts] No Unipile account ID found:`, fetchErr);
            return res.status(400).json({ error: 'LinkedIn account not connected via Unipile' });
        }

        console.log(`[LinkedInPosts] Using Unipile account ID: ${fullAccount.unipile_account_id}`);

        // Build FormData for Unipile multipart/form-data request
        const formData = new FormData();
        formData.append('account_id', fullAccount.unipile_account_id);
        formData.append('text', text);

        // Add mentions array if provided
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
                    console.log(`[LinkedInPosts] Added ${mentionsArray.length} mentions`);
                }
            } catch (parseError) {
                console.error(`[LinkedInPosts] Failed to parse mentions:`, parseError);
                return res.status(400).json({ error: 'Invalid mentions format' });
            }
        }

        if (external_link) {
            formData.append('external_link', external_link);
            console.log(`[LinkedInPosts] Added external link: ${external_link}`);
        }

        if (as_organization) {
            formData.append('as_organization', as_organization);
            console.log(`[LinkedInPosts] Posting as organization: ${as_organization}`);
        }

        // Add file attachments
        if (req.files && req.files.length > 0) {
            req.files.forEach((file) => {
                formData.append('attachments', file.buffer, {
                    filename: file.originalname,
                    contentType: file.mimetype
                });
            });
            console.log(`[LinkedInPosts] Added ${req.files.length} file attachments`);
        }

        // Call Unipile API
        console.log(`[LinkedInPosts] Calling Unipile API: ${UNIPILE_CONFIG.DNS}/api/v1/posts`);
        const response = await axios.post(
            `${UNIPILE_CONFIG.DNS}/api/v1/posts`,
            formData,
            {
                headers: {
                    'X-API-KEY': UNIPILE_CONFIG.API_KEY,
                    ...formData.getHeaders()
                },
                timeout: 60000 // 60 seconds for file uploads
            }
        );

        console.log(`[LinkedInPosts] Post created successfully. Post ID: ${response.data.post_id}`);

        res.status(201).json({
            success: true,
            post_id: response.data.post_id,
            message: 'Post published successfully'
        });

    } catch (error) {
        console.error('[LinkedInPosts] Create failed:', error.message);
        if (error.response) {
            console.error('[LinkedInPosts] Error response:', {
                status: error.response.status,
                data: error.response.data
            });
        }

        const status = error.response?.status || 500;
        const message = mapPostCreationError(error);
        res.status(status).json({ error: message });
    }
});

export default router;
