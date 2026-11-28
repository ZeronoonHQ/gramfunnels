// src/api/routes/socialAccounts.js - Unified social media accounts management

import express from 'express';
import { supabase } from '../../config/supabase.js';
import { twitterAuth } from '../../services/twitter/auth.js';
import { multiPlatformWarmupService } from '../../services/multiPlatform/warmup.js';
import { unipileAuth } from '../../services/unipile/auth.js';
import { unipileClient } from '../../services/unipile/client.js';
import { getCheckpointMessage } from '../../services/unipile/errors.js';
import { authMiddleware } from '../middleware/auth.js';
import { proxyManager } from '../../services/multiPlatform/proxyManager.js';

const router = express.Router();

// Get all platforms
router.get('/platforms', authMiddleware, async (req, res) => {
    try {
        const { data: platforms, error } = await supabase
            .from('platforms')
            .select('*')
            .order('name');

        if (error) {
            return res.status(500).json({ error: error.message });
        }

        res.json(platforms);
    } catch (error) {
        console.error('Error fetching platforms:', error);
        res.status(500).json({ error: 'Failed to fetch platforms' });
    }
});

// Get all social accounts for user
router.get('/', authMiddleware, async (req, res) => {
    try {
        const { data: accounts, error } = await supabase
            .from('social_accounts_with_platform')
            .select('*')
            .eq('user_id', req.user.id)
            .order('created_at', { ascending: false });

        if (error) {
            return res.status(500).json({ error: error.message });
        }

        // Add warmup status for each account (if applicable)
        const accountsWithWarmup = await Promise.all(
            accounts.map(async (account) => {
                try {
                    // Only add warmup for platforms that support it
                    if (account.platform_name === 'twitter') {
                        const warmupStatus = await multiPlatformWarmupService.getAccountWarmupStatus(account.id);
                        return {
                            ...account,
                            auth_data: undefined, // Don't send sensitive auth data to frontend
                            warmup: warmupStatus
                        };
                    }
                    return {
                        ...account,
                        auth_data: undefined
                    };
                } catch (error) {
                    console.error(`Failed to get warmup status for account ${account.id}:`, error);
                    return {
                        ...account,
                        auth_data: undefined
                    };
                }
            })
        );

        res.json(accountsWithWarmup);
    } catch (error) {
        console.error('Error fetching social accounts:', error);
        res.status(500).json({ error: 'Failed to fetch social accounts' });
    }
});

// Get single account with platform info
router.get('/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const { data: account, error } = await supabase
            .from('social_accounts_with_platform')
            .select('*')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (error || !account) {
            return res.status(404).json({ error: 'Account not found' });
        }

        // Get warmup status if applicable
        let warmupStatus = null;
        try {
            if (account.platform_name === 'instagram' || account.platform_name === 'twitter') {
                warmupStatus = await warmupService.getAccountWarmupStatus(id);
            }
        } catch (error) {
            console.error('Failed to get warmup status:', error);
        }

        res.json({
            ...account,
            auth_data: undefined, // Don't send sensitive data
            warmup: warmupStatus
        });
    } catch (error) {
        console.error('Error fetching account:', error);
        res.status(500).json({ error: 'Failed to fetch account details' });
    }
});

// Add new social account
router.post('/', authMiddleware, async (req, res) => {
    try {
        const { platform, username, authData, proxyUrl } = req.body;

        // Validate required fields
        if (!platform || !username || !authData) {
            return res.status(400).json({ 
                error: 'Platform, username, and authentication data are required' 
            });
        }

        // Get platform info
        const { data: platformInfo, error: platformError } = await supabase
            .from('platforms')
            .select('*')
            .eq('name', platform)
            .single();

        if (platformError || !platformInfo) {
            return res.status(400).json({ error: 'Invalid platform specified' });
        }

        if (!platformInfo.is_active) {
            return res.status(400).json({ error: 'Platform is not currently active' });
        }

        // Check if account already exists
        const { data: existingAccount } = await supabase
            .from('social_accounts')
            .select('id')
            .eq('user_id', req.user.id)
            .eq('platform_id', platformInfo.id)
            .eq('username', username)
            .single();

        if (existingAccount) {
            return res.status(400).json({ error: 'Account already exists' });
        }

        // Create account record
        const { data: account, error: insertError } = await supabase
            .from('social_accounts')
            .insert({
                user_id: req.user.id,
                platform_id: platformInfo.id,
                username,
                auth_data: {}, // Will be updated after successful authentication
                proxy_url: proxyUrl,
                status: 'pending',
                warmup_enabled: true,
                warmup_phase: 1,
                trust_score: 0
            })
            .select()
            .single();

        if (insertError) {
            return res.status(500).json({ error: insertError.message });
        }

        // Test authentication based on platform
        let authResult;
        
        try {
            if (platform === 'instagram') {
                // Handle Instagram authentication via Unipile
                const { authType, password, sessionid, userAgent, country } = authData;

                if (authType === 'credentials') {
                    // Username/Password authentication
                    if (!password) {
                        throw new Error('Password is required for Instagram credentials authentication');
                    }

                    authResult = await unipileAuth.connectInstagramWithCredentials(
                        account.id,
                        username,
                        password,
                        userAgent,
                        country
                    );
                } else if (authType === 'cookies') {
                    // Cookie authentication
                    if (!sessionid) {
                        throw new Error('Session ID is required for Instagram cookie authentication');
                    }

                    authResult = await unipileAuth.connectInstagramWithCookie(
                        account.id,
                        username,
                        sessionid,
                        userAgent,
                        country
                    );
                } else {
                    throw new Error('Invalid authentication type. Use "credentials" or "cookies"');
                }

                // Handle checkpoint response
                if (!authResult.success && authResult.checkpoint) {
                    return res.status(202).json({
                        account_id: account.id,
                        checkpoint_required: true,
                        checkpoint_type: authResult.checkpoint.type,
                        challenge_data: authResult.checkpoint.challenge_data || {},
                        message: getCheckpointMessage(authResult.checkpoint.type)
                    });
                }

            } else if (platform === 'linkedin') {
                // Handle LinkedIn authentication via Unipile
                const { authType, password, li_at, userAgent, country } = authData;

                if (authType === 'credentials') {
                    // Email/Password authentication
                    if (!password) {
                        throw new Error('Password is required for LinkedIn credentials authentication');
                    }

                    authResult = await unipileAuth.connectLinkedInWithCredentials(
                        account.id,
                        username, // username is email for LinkedIn credentials
                        password,
                        userAgent,
                        country
                    );
                } else if (authType === 'cookies') {
                    // li_at cookie authentication
                    if (!li_at) {
                        throw new Error('li_at cookie is required for LinkedIn cookie authentication');
                    }

                    authResult = await unipileAuth.connectLinkedInWithCookie(
                        account.id,
                        username,
                        li_at,
                        userAgent,
                        country
                    );
                } else {
                    throw new Error('Invalid authentication type. Use "credentials" or "cookies"');
                }

                // Handle checkpoint response
                if (!authResult.success && authResult.checkpoint) {
                    return res.status(202).json({
                        account_id: account.id,
                        checkpoint_required: true,
                        checkpoint_type: authResult.checkpoint.type,
                        challenge_data: authResult.checkpoint.challenge_data || {},
                        message: getCheckpointMessage(authResult.checkpoint.type)
                    });
                }

            } else if (platform === 'twitter') {
                // Handle Twitter cookie authentication
                const { cookies } = authData;
                
                if (!cookies) {
                    throw new Error('Cookies are required for Twitter accounts');
                }

                // Validate cookies
                const cookieValidation = twitterAuth.validateCookies(cookies);
                if (!cookieValidation.success) {
                    throw new Error(cookieValidation.error);
                }

                // Test login with cookies
                authResult = await twitterAuth.testLoginWithCookies(
                    account.id,
                    username,
                    cookieValidation.cookies,
                    proxyUrl,
                    null,  // userDataDir
                    req.user.id  // WEBSHARE: Pass userId for auto-assignment
                );

                if (authResult.success) {
                    // Update with encrypted cookies
                    const encryptedCookies = twitterAuth.encrypt(JSON.stringify(cookieValidation.cookies));
                    
                    await supabase
                        .from('social_accounts')
                        .update({
                            auth_data: {
                                cookies_encrypted: encryptedCookies,
                                cookie_count: cookieValidation.count
                            },
                            status: 'active',
                            first_login_at: new Date().toISOString(),
                            last_login: new Date().toISOString(),
                            profile_data: authResult.profileInfo || {}
                        })
                        .eq('id', account.id);
                }
            } else {
                throw new Error(`Platform ${platform} is not yet implemented`);
            }

            if (authResult.success) {
                // Initialize warmup record if platform supports it
                if (platform === 'instagram' || platform === 'twitter' || platform === 'linkedin') {
                    try {
                        await multiPlatformWarmupService.initializeWarmup(account.id);
                        console.log(`Initialized warmup for new ${platform} account: ${account.id}`);
                    } catch (warmupError) {
                        console.error('Failed to initialize warmup:', warmupError);
                        // Don't fail account creation if warmup init fails
                    }
                }

                // DISABLED: BrightData auto-provisioning removed
                // WebShare proxies are now auto-assigned during authentication via Twitter Auth
                // No need for explicit provisioning here

                // Get warmup status for response
                let warmupStatus = null;
                try {
                    if (platform === 'instagram' || platform === 'twitter') {
                        warmupStatus = await multiPlatformWarmupService.getAccountWarmupStatus(account.id);
                    }
                } catch (error) {
                    console.error('Failed to get warmup status:', error);
                }

                res.json({
                    ...account,
                    platform_name: platform,
                    platform_display_name: platformInfo.display_name,
                    status: 'active',
                    message: 'Account added successfully',
                    warmup: warmupStatus
                });

            } else {
                // Update account with error
                await supabase
                    .from('social_accounts')
                    .update({
                        status: 'error',
                        error_message: authResult.error
                    })
                    .eq('id', account.id);

                // Provide user-friendly error messages
                let userMessage = `Failed to connect ${platformInfo.display_name} account`;
                
                if (platform === 'instagram') {
                    if (authResult.error === '2FA_REQUIRED') {
                        userMessage = 'Two-factor authentication is enabled on this account. Please provide the 2FA secret key.';
                    } else if (authResult.error === 'INVALID_CREDENTIALS') {
                        userMessage = 'Invalid username or password. Please check your credentials.';
                    } else if (authResult.error === 'CHECKPOINT_REQUIRED') {
                        userMessage = 'Instagram requires additional verification. Please log in manually first.';
                    }
                } else if (platform === 'twitter') {
                    if (authResult.error === 'INVALID_COOKIES') {
                        userMessage = 'The provided cookies are expired or invalid. Please export fresh cookies.';
                    } else if (authResult.error === 'ACCOUNT_SUSPENDED') {
                        userMessage = 'This Twitter account appears to be suspended.';
                    }
                }

                res.status(400).json({
                    error: userMessage,
                    details: authResult.error,
                    accountId: account.id
                });
            }

        } catch (error) {
            console.error('Authentication error:', error);
            
            // Update account with error
            await supabase
                .from('social_accounts')
                .update({
                    status: 'error',
                    error_message: error.message
                })
                .eq('id', account.id);

            res.status(400).json({
                error: error.message,
                accountId: account.id
            });
        }

    } catch (error) {
        console.error('Error adding social account:', error);
        res.status(500).json({ error: 'Failed to add account', details: error.message });
    }
});

// Test social account
router.post('/:id/test', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const { data: account, error } = await supabase
            .from('social_accounts_with_platform')
            .select('*')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (error || !account) {
            return res.status(404).json({ error: 'Account not found' });
        }

        // DISABLED: BrightData auto-provisioning removed
        // WebShare proxies are now auto-assigned during testAccount() via Twitter Auth
        // No need for explicit provisioning here

        let testResult;

        if (account.platform_name === 'instagram') {
            // Test Instagram account
            if (!account.auth_data?.password_encrypted) {
                return res.status(400).json({ error: 'Invalid account authentication data' });
            }

            const password = instagramAuth.decrypt(account.auth_data.password_encrypted);
            const secretKey = account.auth_data.secret_key_encrypted ? 
                instagramAuth.decrypt(account.auth_data.secret_key_encrypted) : null;

            testResult = await instagramAuth.login(
                account.id,
                account.username,
                password,
                secretKey,
                account.proxy_url
            );

        } else if (account.platform_name === 'twitter') {
            // Test Twitter account
            if (!account.auth_data?.cookies_encrypted) {
                return res.status(400).json({ error: 'Invalid account authentication data' });
            }

            const cookiesString = twitterAuth.decrypt(account.auth_data.cookies_encrypted);
            const cookies = JSON.parse(cookiesString);

            testResult = await twitterAuth.testAccount(
                account.id,
                account.username,
                cookies,
                account.proxy_url,
                req.user.id  // WEBSHARE: Pass userId for auto-assignment
            );

        } else if (account.platform_name === 'linkedin') {
            // Test LinkedIn account via Unipile
            // unipile_account_id is not in the view, fetch from social_accounts directly
            const { data: fullAccount, error: fetchErr } = await supabase
                .from('social_accounts')
                .select('unipile_account_id')
                .eq('id', id)
                .single();

            if (fetchErr || !fullAccount?.unipile_account_id) {
                return res.status(400).json({ error: 'LinkedIn account not connected via Unipile' });
            }

            testResult = await unipileAuth.testAccount(account.id, fullAccount.unipile_account_id);

        } else {
            return res.status(400).json({ error: 'Platform not supported for testing' });
        }

        if (testResult.success) {
            res.json({
                success: true,
                message: testResult.message || 'Account is working correctly',
                profileInfo: testResult.profileInfo
            });
        } else {
            res.json(testResult);
        }

    } catch (error) {
        console.error('Error testing social account:', error);
        res.status(500).json({
            success: false,
            error: 'Test failed',
            details: error.message
        });
    }
});

// Validate Twitter cookies before adding account
router.post('/validate-cookies', authMiddleware, async (req, res) => {
    try {
        const { cookies } = req.body;

        if (!cookies) {
            return res.status(400).json({ 
                success: false, 
                error: 'Cookies are required' 
            });
        }

        const validation = twitterAuth.validateCookies(cookies);
        res.json(validation);

    } catch (error) {
        console.error('Error validating cookies:', error);
        res.status(500).json({
            success: false,
            error: 'Validation failed',
            details: error.message
        });
    }
});

// Delete social account
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Fetch account to check if it's a Unipile account
        const { data: account, error: fetchError } = await supabase
            .from('social_accounts')
            .select('id, user_id, unipile_account_id, platforms(name)')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (fetchError || !account) {
            return res.status(404).json({ error: 'Account not found' });
        }

        // If account is connected via Unipile (Instagram or LinkedIn), delete from Unipile first
        if (account.unipile_account_id) {
            try {
                console.log(`[SocialAccounts] Deleting Unipile account: ${account.unipile_account_id}`);
                await unipileClient.deleteAccount(account.unipile_account_id);
                console.log(`[SocialAccounts] Successfully deleted from Unipile`);
            } catch (unipileError) {
                console.error('[SocialAccounts] Unipile deletion failed:', unipileError.message);
                // Continue with database deletion even if Unipile deletion fails
                // The account might already be deleted from Unipile or unreachable
            }
        }

        // Delete account from database (cascades to related tables)
        const { error: deleteError } = await supabase
            .from('social_accounts')
            .delete()
            .eq('id', id)
            .eq('user_id', req.user.id);

        if (deleteError) {
            return res.status(500).json({ error: deleteError.message });
        }

        res.json({
            message: 'Account deleted successfully',
            unipile_deleted: !!account.unipile_account_id
        });
    } catch (error) {
        console.error('Error deleting social account:', error);
        res.status(500).json({
            error: 'Failed to delete account',
            details: error.message
        });
    }
});

// Get platform-specific lead sources
router.get('/platforms/:platform/lead-sources', authMiddleware, async (req, res) => {
    try {
        const { platform } = req.params;

        const { data: platformInfo, error: platformError } = await supabase
            .from('platforms')
            .select('id')
            .eq('name', platform)
            .single();

        if (platformError || !platformInfo) {
            return res.status(404).json({ error: 'Platform not found' });
        }

        const { data: sources, error } = await supabase
            .from('lead_collection_sources')
            .select('*')
            .eq('platform_id', platformInfo.id)
            .eq('is_active', true)
            .order('display_name');

        if (error) {
            return res.status(500).json({ error: error.message });
        }

        res.json(sources);
    } catch (error) {
        console.error('Error fetching lead sources:', error);
        res.status(500).json({ error: 'Failed to fetch lead sources' });
    }
});

// Get platform-specific campaign filters
router.get('/platforms/:platform/campaign-filters', authMiddleware, async (req, res) => {
    try {
        const { platform } = req.params;

        const { data: platformInfo, error: platformError } = await supabase
            .from('platforms')
            .select('id')
            .eq('name', platform)
            .single();

        if (platformError || !platformInfo) {
            return res.status(404).json({ error: 'Platform not found' });
        }

        const { data: filters, error } = await supabase
            .from('platform_campaign_filters')
            .select('*')
            .eq('platform_id', platformInfo.id)
            .eq('is_active', true)
            .order('sort_order', { ascending: true });

        if (error) {
            return res.status(500).json({ error: error.message });
        }

        res.json(filters);
    } catch (error) {
        console.error('Error fetching campaign filters:', error);
        res.status(500).json({ error: 'Failed to fetch campaign filters' });
    }
});

// Toggle warmup bypass for an account
router.post('/:id/bypass-warmup', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { bypass } = req.body; // boolean

        // Verify account belongs to user
        const { data: account, error: accountError } = await supabase
            .from('social_accounts')
            .select('*')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (accountError || !account) {
            return res.status(404).json({ error: 'Account not found' });
        }

        // Update warmup_enabled flag
        const { error: updateError } = await supabase
            .from('social_accounts')
            .update({ 
                warmup_enabled: !bypass,
                updated_at: new Date().toISOString()
            })
            .eq('id', id);

        if (updateError) {
            return res.status(500).json({ error: 'Failed to update warmup setting' });
        }

        // Log the bypass action for audit
        console.log(`[Warmup Bypass] User ${req.user.id} ${bypass ? 'enabled' : 'disabled'} warmup bypass for account ${id} (@${account.username})`);

        // Get updated warmup status
        let warmupStatus = null;
        try {
            if (account.platform_name === 'twitter') {
                warmupStatus = await multiPlatformWarmupService.getAccountWarmupStatus(id);
            }
        } catch (error) {
            console.error('Failed to get updated warmup status:', error);
        }

        res.json({
            success: true,
            message: bypass ? 'Warmup protection disabled' : 'Warmup protection enabled',
            warmup_enabled: !bypass,
            warmup: warmupStatus
        });

    } catch (error) {
        console.error('Error toggling warmup bypass:', error);
        res.status(500).json({ error: 'Failed to update warmup setting' });
    }
});

// Get warmup status for an account
router.get('/:id/warmup-status', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Verify account belongs to user
        const { data: account, error: accountError } = await supabase
            .from('social_accounts')
            .select('*')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (accountError || !account) {
            return res.status(404).json({ error: 'Account not found' });
        }

        let warmupStatus = null;
        try {
            if (account.platform_name === 'twitter') {
                warmupStatus = await multiPlatformWarmupService.getAccountWarmupStatus(id);
            }
        } catch (error) {
            console.error('Failed to get warmup status:', error);
            return res.status(500).json({ error: 'Failed to get warmup status' });
        }

        res.json({
            account_id: id,
            warmup_enabled: account.warmup_enabled,
            warmup: warmupStatus
        });

    } catch (error) {
        console.error('Error fetching warmup status:', error);
        res.status(500).json({ error: 'Failed to fetch warmup status' });
    }
});

// Provision Bright Data proxy for an account
router.post('/:id/provision-proxy', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { country = 'us' } = req.body;

        // Verify account belongs to user
        const { data: account, error: accountError } = await supabase
            .from('social_accounts')
            .select('id, username, platform_id, user_id')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (accountError || !account) {
            return res.status(404).json({ error: 'Account not found' });
        }

        console.log(`Provisioning proxy for account ${id} (@${account.username})...`);

        // Provision Bright Data proxy
        const result = await proxyManager.provisionBrightDataProxyForAccount(
            id,
            req.user.id,
            { country, testProxy: true }
        );

        if (!result.success) {
            return res.status(400).json(result);
        }

        res.json({
            success: true,
            message: 'Proxy provisioned successfully',
            proxy: result.proxy,
            account: {
                id: account.id,
                username: account.username
            }
        });
    } catch (error) {
        console.error('Error provisioning proxy:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to provision proxy',
            message: error.message
        });
    }
});

export default router;