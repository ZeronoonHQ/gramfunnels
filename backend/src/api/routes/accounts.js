// src/api/routes/accounts.js

import express from 'express';
import { supabase } from '../../config/supabase.js';
// LEGACY: Instagram services deprecated
// import { instagramAuth } from '../../services/instagram/auth.js';
// import { warmupService } from '../../services/instagram/warmup.js';
// import { browserManager } from '../../services/instagram/browser.js';
import { authMiddleware } from '../middleware/auth.js';

// Placeholder functions for deprecated Instagram services
const deprecatedServicePlaceholder = {
    async getAccountWarmupStatus(accountId) {
        return {
            phase: 'deprecated',
            phaseName: 'Instagram Deprecated',
            dailyLimits: { messages: 0 },
            remainingLimits: { messages: 0, canSendMore: false },
            trustScore: 0,
            isAgedAccount: false
        };
    },
    encrypt: (data) => data,
    decrypt: (data) => data,
    async login() { return { success: false, error: 'Instagram service deprecated' }; },
    async test2FASetup() { return { success: false, error: 'Instagram service deprecated' }; },
    async closeBrowser() { return; },
    async getWarmupSchedule() { return []; }
};

const instagramAuth = deprecatedServicePlaceholder;
const warmupService = deprecatedServicePlaceholder;
const browserManager = deprecatedServicePlaceholder;

const router = express.Router();

// Get all accounts with warm-up status
router.get('/', authMiddleware, async (req, res) => {
    try {
        const { data: accounts, error } = await supabase
            .from('social_accounts')
            .select(`
                id, 
                username, 
                status, 
                last_login, 
                created_at,
                warmup_enabled,
                warmup_phase,
                trust_score,
                first_login_at,
                profile_verified
            `)
            .eq('user_id', req.user.id);

        if (error) {
            return res.status(500).json({ error: error.message });
        }

        // Add warm-up status for each account
        const accountsWithWarmup = await Promise.all(
            accounts.map(async (account) => {
                try {
                    const warmupStatus = await warmupService.getAccountWarmupStatus(account.id);
                    return {
                        ...account,
                        warmup: {
                            phase: warmupStatus.phase,
                            phaseName: warmupStatus.phaseName,
                            trustScore: warmupStatus.trustScore,
                            todayActivity: warmupStatus.todayActivity,
                            remainingLimits: warmupStatus.remainingLimits,
                            isComplete: warmupStatus.isWarmupComplete
                        }
                    };
                } catch (error) {
                    console.error(`Failed to get warm-up status for account ${account.id}:`, error);
                    return account;
                }
            })
        );

        res.json(accountsWithWarmup);
    } catch (error) {
        console.error('Error fetching accounts:', error);
        res.status(500).json({ error: 'Failed to fetch accounts' });
    }
});

// Get single account with detailed warm-up status
router.get('/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const { data: account, error } = await supabase
            .from('social_accounts')
            .select('*')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (error || !account) {
            return res.status(404).json({ error: 'Account not found' });
        }

        // Get detailed warm-up status
        const warmupStatus = await warmupService.getAccountWarmupStatus(id);

        res.json({
            ...account,
            warmup: warmupStatus
        });
    } catch (error) {
        console.error('Error fetching account:', error);
        res.status(500).json({ error: 'Failed to fetch account details' });
    }
});

// Add new account with 2FA support
router.post('/', authMiddleware, async (req, res) => {
    try {
        const { username, password, secretKey, proxyUrl } = req.body;

        // Validate required fields
        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password are required' });
        }

        // Validate 2FA secret key if provided
        let validatedSecretKey = null;
        if (secretKey) {
            const validation = await instagramAuth.test2FASetup(secretKey);
            if (!validation.success) {
                return res.status(400).json({
                    error: `Invalid 2FA secret key: ${validation.error}`,
                    details: 'Please ensure you copied the entire secret key from Instagram\'s 2FA setup'
                });
            }
            validatedSecretKey = secretKey;
            console.log('2FA secret key validated successfully');
        }

        // Encrypt sensitive data
        const encryptedPassword = instagramAuth.encrypt(password);
        const encryptedSecretKey = validatedSecretKey ? instagramAuth.encrypt(validatedSecretKey) : null;

        // Check if account already exists
        const { data: existingAccount } = await supabase
            .from('social_accounts')
            .select('id')
            .eq('user_id', req.user.id)
            .eq('username', username)
            .single();

        if (existingAccount) {
            return res.status(400).json({ error: 'Account already exists' });
        }

        // Save to database
        const { data: account, error: insertError } = await supabase
            .from('social_accounts')
            .insert({
                user_id: req.user.id,
                username,
                password_encrypted: encryptedPassword,
                secret_key_encrypted: encryptedSecretKey,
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

        // Initialize warm-up record
        const { error: warmupError } = await supabase
            .from('account_warmup')
            .insert({
                account_id: account.id,
                phase: 1,
                started_at: new Date().toISOString(),
                trust_score: 0
            });

        if (warmupError) {
            console.error('Failed to create warm-up record:', warmupError);
        }

        // Test login
        console.log('Testing Instagram login...');
        const loginResult = await instagramAuth.login(
            account.id,
            username,
            password,
            validatedSecretKey,
            proxyUrl
        );

        if (loginResult.success) {
            // Update account status and first login time
            await supabase
                .from('social_accounts')
                .update({
                    status: 'active',
                    first_login_at: new Date().toISOString(),
                    last_login: new Date().toISOString()
                })
                .eq('id', account.id);

            // Get warm-up status
            const warmupStatus = await warmupService.getAccountWarmupStatus(account.id);

            res.json({
                ...account,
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
                    error_message: loginResult.error
                })
                .eq('id', account.id);

            // Provide specific error messages
            let userMessage = 'Failed to connect Instagram account';
            if (loginResult.error === '2FA_REQUIRED') {
                userMessage = 'Two-factor authentication is enabled on this account. Please provide the 2FA secret key.';
            } else if (loginResult.error === 'INVALID_CREDENTIALS') {
                userMessage = 'Invalid username or password. Please check your credentials.';
            } else if (loginResult.error === 'CHECKPOINT_REQUIRED') {
                userMessage = 'Instagram requires additional verification. Please log in manually first.';
            } else if (loginResult.error === '2FA_CODE_INVALID') {
                userMessage = 'The 2FA secret key appears to be incorrect. Please verify it from Instagram settings.';
            }

            res.status(400).json({
                error: userMessage,
                details: loginResult.error,
                accountId: account.id
            });
        }
    } catch (error) {
        console.error('Error adding account:', error);
        res.status(500).json({ error: 'Failed to add account', details: error.message });
    } finally {
        // Close browser to free resources
        if (req.body.username) {
            await browserManager.closeBrowser(req.body.username);
        }
    }
});

// Test account with 2FA
router.post('/:id/test', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const { data: account } = await supabase
            .from('social_accounts')
            .select('*')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (!account) {
            return res.status(404).json({ error: 'Account not found' });
        }

        // Decrypt credentials
        const password = instagramAuth.decrypt(account.password_encrypted);
        const secretKey = account.secret_key_encrypted ?
            instagramAuth.decrypt(account.secret_key_encrypted) : null;

        // Test 2FA setup first if configured
        if (secretKey) {
            const tfaTest = await instagramAuth.test2FASetup(secretKey);
            if (!tfaTest.success) {
                return res.status(400).json({
                    success: false,
                    error: '2FA_INVALID',
                    message: 'The stored 2FA secret key is invalid',
                    details: tfaTest.error
                });
            }
        }

        // Test login
        const loginResult = await instagramAuth.login(
            account.id,
            account.username,
            password,
            secretKey,
            account.proxy_url
        );

        if (loginResult.success) {
            // Update last login time
            await supabase
                .from('social_accounts')
                .update({
                    status: 'active',
                    last_login: new Date().toISOString(),
                    error_message: null
                })
                .eq('id', id);

            // Get warm-up status
            const warmupStatus = await warmupService.getAccountWarmupStatus(id);

            res.json({
                success: true,
                message: 'Account is working correctly',
                warmup: warmupStatus
            });
        } else {
            // Update error status
            await supabase
                .from('social_accounts')
                .update({
                    status: 'error',
                    error_message: loginResult.error
                })
                .eq('id', id);

            res.json({
                success: false,
                error: loginResult.error,
                message: loginResult.message || 'Login test failed'
            });
        }
    } catch (error) {
        console.error('Error testing account:', error);
        res.status(500).json({
            success: false,
            error: 'Test failed',
            details: error.message
        });
    } finally {
        // Clean up browser
        if (req.params.id) {
            await browserManager.closeBrowser(req.params.id);
        }
    }
});

// Validate 2FA secret key
router.post('/:id/validate-2fa', authMiddleware, async (req, res) => {
    try {
        const { secretKey } = req.body;

        if (!secretKey) {
            return res.status(400).json({ error: 'Secret key is required' });
        }

        const validation = await instagramAuth.test2FASetup(secretKey);

        res.json(validation);
    } catch (error) {
        console.error('Error validating 2FA:', error);
        res.status(500).json({
            success: false,
            error: 'Validation failed',
            details: error.message
        });
    }
});

// Get warm-up status for account
router.get('/:id/warmup', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Verify account ownership
        const { data: account } = await supabase
            .from('social_accounts')
            .select('id')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (!account) {
            return res.status(404).json({ error: 'Account not found' });
        }

        const warmupStatus = await warmupService.getAccountWarmupStatus(id);

        res.json(warmupStatus);
    } catch (error) {
        console.error('Error getting warm-up status:', error);
        res.status(500).json({
            error: 'Failed to get warm-up status',
            details: error.message
        });
    }
});

// Get warm-up schedule for account
router.get('/:id/warmup/schedule', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { totalMessages = 100 } = req.query;

        // Verify account ownership
        const { data: account } = await supabase
            .from('social_accounts')
            .select('id')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (!account) {
            return res.status(404).json({ error: 'Account not found' });
        }

        const schedule = await warmupService.getWarmupSchedule(id, parseInt(totalMessages));

        res.json(schedule);
    } catch (error) {
        console.error('Error getting warm-up schedule:', error);
        res.status(500).json({
            error: 'Failed to get warm-up schedule',
            details: error.message
        });
    }
});

// Update warm-up settings
router.patch('/:id/warmup', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { warmupEnabled } = req.body;

        const { error } = await supabase
            .from('social_accounts')
            .update({
                warmup_enabled: warmupEnabled
            })
            .eq('id', id)
            .eq('user_id', req.user.id);

        if (error) {
            return res.status(500).json({ error: error.message });
        }

        res.json({
            message: 'Warm-up settings updated',
            warmupEnabled
        });
    } catch (error) {
        console.error('Error updating warm-up settings:', error);
        res.status(500).json({
            error: 'Failed to update warm-up settings',
            details: error.message
        });
    }
});

// Delete account
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Delete account (cascades to warm-up tables)
        const { error } = await supabase
            .from('social_accounts')
            .delete()
            .eq('id', id)
            .eq('user_id', req.user.id);

        if (error) {
            return res.status(500).json({ error: error.message });
        }

        res.json({ message: 'Account deleted successfully' });
    } catch (error) {
        console.error('Error deleting account:', error);
        res.status(500).json({
            error: 'Failed to delete account',
            details: error.message
        });
    }
});

export default router;