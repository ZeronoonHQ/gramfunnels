import express from 'express';
import multer from 'multer';
import { authMiddleware } from '../middleware/auth.js';
import { unipileClient } from '../../services/unipile/client.js';
import { supabase } from '../../config/supabase.js';

const router = express.Router();

// Configure multer for file uploads
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024, // 5MB per file
        files: 2 // picture + cover_picture
    },
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Only image files are allowed'));
        }
    }
});

/**
 * Map Unipile API errors to user-friendly messages
 */
const mapProfileEditError = (error) => {
    const status = error.response?.status;
    const errorType = error.response?.data?.type;

    const errorMap = {
        401: 'LinkedIn session expired. Please reconnect your account.',
        403: 'You do not have permission to edit this profile.',
        422: 'Invalid profile data. Please check your entries.',
        429: 'Too many requests. Please try again in a few minutes.',
        500: 'LinkedIn service error. Please try again later.',
        503: 'LinkedIn service temporarily unavailable.',
        'errors/invalid_account': 'This account type does not support profile editing.',
        'errors/limit_exceeded': 'You have exceeded the rate limit for profile edits.'
    };

    return errorMap[status] || errorMap[errorType] || 'Failed to update profile';
};

/**
 * GET /api/linkedin-profile/:accountId
 * Fetch current LinkedIn profile data
 */
router.get('/:accountId', authMiddleware, async (req, res) => {
    try {
        const { accountId } = req.params;
        const userId = req.user.id;

        console.log(`[LinkedInProfile] Fetching profile for account: ${accountId}`);

        // Verify account ownership - use the view that includes platform info
        const { data: account, error: accountError } = await supabase
            .from('social_accounts_with_platform')
            .select('*')
            .eq('id', accountId)
            .eq('user_id', userId)
            .single();

        if (accountError || !account) {
            console.error(`[LinkedInProfile] Account not found or unauthorized:`, accountError);
            return res.status(404).json({ error: 'Account not found' });
        }

        // Check platform using the platform_name field from the view
        const platformName = (account.platform_name || '').toLowerCase();
        console.log(`[LinkedInProfile] Account platform: ${platformName}`);

        if (platformName !== 'linkedin') {
            console.error(`[LinkedInProfile] Invalid platform: ${platformName}`);
            return res.status(400).json({ error: 'Only LinkedIn accounts support profile editing' });
        }

        // Fetch unipile_account_id from social_accounts table (not in the view)
        const { data: fullAccount, error: fetchErr } = await supabase
            .from('social_accounts')
            .select('unipile_account_id')
            .eq('id', accountId)
            .single();

        if (fetchErr || !fullAccount?.unipile_account_id) {
            console.error(`[LinkedInProfile] No Unipile account ID found:`, fetchErr);
            return res.status(400).json({ error: 'LinkedIn account not connected via Unipile' });
        }

        console.log(`[LinkedInProfile] Using Unipile account ID: ${fullAccount.unipile_account_id}`);

        // Fetch profile from Unipile
        // Note: 'me' identifier might not support detailed sections
        // Try with detailed sections first, fallback to basic if needed
        let profile;
        try {
            const linkedinSections = [
                'experience_preview',
                'education_preview',
                'skills_preview',
                'open_to_work'
            ];

            profile = await unipileClient.getUserProfile(
                fullAccount.unipile_account_id,
                'me',
                linkedinSections
            );
        } catch (err) {
            console.log(`[LinkedInProfile] Sections not supported, fetching basic profile`);
            // Fallback to basic profile without sections
            profile = await unipileClient.getUserProfile(
                fullAccount.unipile_account_id,
                'me',
                null
            );
        }

        console.log(`[LinkedInProfile] Profile fetched successfully for account: ${accountId}`);
        console.log(`[LinkedInProfile] Profile data keys:`, Object.keys(profile));
        console.log(`[LinkedInProfile] Profile headline:`, profile.headline);
        console.log(`[LinkedInProfile] Profile summary:`, profile.summary?.substring(0, 50));
        console.log(`[LinkedInProfile] Profile skills:`, profile.skills_preview?.items?.length || 0, 'skills');

        res.json(profile);
    } catch (error) {
        console.error(`[LinkedInProfile] Failed to fetch profile:`, error);
        const errorMessage = mapProfileEditError(error);
        res.status(error.response?.status || 500).json({ error: errorMessage });
    }
});

/**
 * PATCH /api/linkedin-profile/:accountId
 * Update LinkedIn profile
 */
router.patch(
    '/:accountId',
    authMiddleware,
    upload.fields([
        { name: 'picture', maxCount: 1 },
        { name: 'cover_picture', maxCount: 1 }
    ]),
    async (req, res) => {
        try {
            const { accountId } = req.params;
            const userId = req.user.id;

            console.log(`[LinkedInProfile] Updating profile for account: ${accountId}`);

            // Verify account ownership - use the view that includes platform info
            const { data: account, error: accountError } = await supabase
                .from('social_accounts_with_platform')
                .select('*')
                .eq('id', accountId)
                .eq('user_id', userId)
                .single();

            if (accountError || !account) {
                console.error(`[LinkedInProfile] Account not found or unauthorized:`, accountError);
                return res.status(404).json({ error: 'Account not found' });
            }

            // Check platform using the platform_name field from the view
            const platformName = (account.platform_name || '').toLowerCase();
            console.log(`[LinkedInProfile] Account platform: ${platformName}`);

            if (platformName !== 'linkedin') {
                console.error(`[LinkedInProfile] Invalid platform: ${platformName}`);
                return res.status(400).json({ error: 'Only LinkedIn accounts support profile editing' });
            }

            // Fetch unipile_account_id from social_accounts table (not in the view)
            const { data: fullAccount, error: fetchErr } = await supabase
                .from('social_accounts')
                .select('unipile_account_id')
                .eq('id', accountId)
                .single();

            if (fetchErr || !fullAccount?.unipile_account_id) {
                console.error(`[LinkedInProfile] No Unipile account ID found:`, fetchErr);
                return res.status(400).json({ error: 'LinkedIn account not connected via Unipile' });
            }

            console.log(`[LinkedInProfile] Using Unipile account ID: ${fullAccount.unipile_account_id}`);

            // Parse profile data from request body
            let profileData = {};
            if (req.body.profileData) {
                try {
                    profileData = JSON.parse(req.body.profileData);
                } catch (parseError) {
                    console.error(`[LinkedInProfile] Failed to parse profileData:`, parseError);
                    return res.status(400).json({ error: 'Invalid profile data format' });
                }
            }

            // Extract files from request
            const files = {};
            if (req.files?.picture && req.files.picture[0]) {
                files.picture = req.files.picture[0];
            }
            if (req.files?.cover_picture && req.files.cover_picture[0]) {
                files.cover_picture = req.files.cover_picture[0];
            }

            console.log(`[LinkedInProfile] Profile data:`, JSON.stringify(profileData, null, 2));
            console.log(`[LinkedInProfile] Files:`, Object.keys(files));

            // Call Unipile API to update profile
            const result = await unipileClient.editOwnProfile(
                fullAccount.unipile_account_id,
                profileData,
                files
            );

            console.log(`[LinkedInProfile] Profile updated successfully for account: ${accountId}`);

            res.json({
                success: true,
                message: 'Profile updated successfully',
                data: result.data
            });
        } catch (error) {
            console.error(`[LinkedInProfile] Failed to update profile:`, error);
            const errorMessage = mapProfileEditError(error);
            res.status(error.response?.status || 500).json({ error: errorMessage });
        }
    }
);

export default router;
