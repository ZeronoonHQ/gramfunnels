// src/api/routes/accountVerification.js - Account verification management endpoints

import express from 'express';
import { checkpointHandler } from '../../services/unipile/checkpointHandler.js';
import { authMiddleware } from '../middleware/auth.js';
import { supabase } from '../../config/supabase.js';

const router = express.Router();

/**
 * POST /api/account-verification/solve
 * Solve a verification challenge by submitting the user's verification code
 */
router.post('/solve', authMiddleware, async (req, res) => {
    try {
        const { accountId, code } = req.body;
        const userId = req.user.id;

        // Validate required fields
        if (!accountId || !code) {
            return res.status(400).json({
                error: 'Missing required fields: accountId and code are required'
            });
        }

        // Verify account ownership
        const { data: account, error: fetchError } = await supabase
            .from('social_accounts')
            .select('id, user_id, checkpoint_state')
            .eq('id', accountId)
            .single();

        if (fetchError || !account) {
            return res.status(404).json({
                error: 'Account not found'
            });
        }

        if (account.user_id !== userId) {
            return res.status(403).json({
                error: 'You do not have permission to access this account'
            });
        }

        if (!account.checkpoint_state) {
            return res.status(400).json({
                error: 'No active checkpoint for this account'
            });
        }

        // Solve the checkpoint
        const result = await checkpointHandler.solve(accountId, code);

        if (result.success) {
            return res.status(200).json({
                success: true,
                message: 'Verification completed successfully! Your account is now connected.',
                provider_account_id: result.unipile_account_id
            });
        } else if (result.checkpoint) {
            // Another checkpoint required (rare case)
            return res.status(202).json({
                success: false,
                checkpoint_required: true,
                checkpoint_type: result.checkpoint.type,
                challenge_data: result.checkpoint.challenge_data || {},
                message: 'Additional verification required'
            });
        } else {
            // Failed attempt
            return res.status(400).json({
                success: false,
                error: result.error,
                attempts_remaining: result.attemptsRemaining
            });
        }
    } catch (error) {
        console.error('[AccountVerification] Solve checkpoint error:', error);

        // Handle specific error messages
        if (error.message.includes('expired')) {
            return res.status(408).json({
                error: error.message
            });
        } else if (error.message.includes('Maximum')) {
            return res.status(429).json({
                error: error.message
            });
        }

        return res.status(500).json({
            error: error.message || 'Failed to solve checkpoint. Please try again.'
        });
    }
});

/**
 * GET /api/account-verification/status/:accountId
 * Get current verification status for an account
 */
router.get('/status/:accountId', authMiddleware, async (req, res) => {
    try {
        const { accountId } = req.params;
        const userId = req.user.id;

        // Verify account ownership
        const { data: account, error: fetchError } = await supabase
            .from('social_accounts')
            .select('id, user_id')
            .eq('id', accountId)
            .single();

        if (fetchError || !account) {
            return res.status(404).json({
                error: 'Account not found'
            });
        }

        if (account.user_id !== userId) {
            return res.status(403).json({
                error: 'You do not have permission to access this account'
            });
        }

        // Get checkpoint status
        const status = await checkpointHandler.getStatus(accountId);

        return res.status(200).json(status);
    } catch (error) {
        console.error('[AccountVerification] Get status error:', error);
        return res.status(500).json({
            error: 'Failed to get checkpoint status'
        });
    }
});

/**
 * POST /api/account-verification/resend
 * Resend verification notification (2FA, OTP, IN_APP_VALIDATION)
 */
router.post('/resend', authMiddleware, async (req, res) => {
    try {
        const { accountId } = req.body;
        const userId = req.user.id;

        // Validate required fields
        if (!accountId) {
            return res.status(400).json({
                error: 'Missing required field: accountId'
            });
        }

        // Verify account ownership
        const { data: account, error: fetchError } = await supabase
            .from('social_accounts')
            .select('id, user_id, checkpoint_state')
            .eq('id', accountId)
            .single();

        if (fetchError || !account) {
            return res.status(404).json({
                error: 'Account not found'
            });
        }

        if (account.user_id !== userId) {
            return res.status(403).json({
                error: 'You do not have permission to access this account'
            });
        }

        if (!account.checkpoint_state) {
            return res.status(400).json({
                error: 'No active checkpoint for this account'
            });
        }

        // Resend the checkpoint notification
        const result = await checkpointHandler.resend(accountId);

        return res.status(200).json({
            success: result.success,
            message: 'Checkpoint notification resent successfully. Please check your email, SMS, or mobile app.'
        });
    } catch (error) {
        console.error('[AccountVerification] Resend checkpoint error:', error);

        // Handle specific error messages
        if (error.message.includes('expired')) {
            return res.status(408).json({
                error: error.message
            });
        }

        return res.status(500).json({
            error: error.message || 'Failed to resend checkpoint notification. Please try again.'
        });
    }
});

/**
 * POST /api/account-verification/cancel/:accountId
 * Cancel an active verification challenge and reset the account
 */
router.post('/cancel/:accountId', authMiddleware, async (req, res) => {
    try {
        const { accountId } = req.params;
        const userId = req.user.id;

        // Verify account ownership
        const { data: account, error: fetchError } = await supabase
            .from('social_accounts')
            .select('id, user_id')
            .eq('id', accountId)
            .single();

        if (fetchError || !account) {
            return res.status(404).json({
                error: 'Account not found'
            });
        }

        if (account.user_id !== userId) {
            return res.status(403).json({
                error: 'You do not have permission to access this account'
            });
        }

        // Clear checkpoint state
        const { error: updateError } = await supabase
            .from('social_accounts')
            .update({
                checkpoint_state: null,
                checkpoint_started_at: null,
                status: 'error',
                error_message: 'Checkpoint canceled by user'
            })
            .eq('id', accountId);

        if (updateError) {
            throw updateError;
        }

        return res.status(200).json({
            success: true,
            message: 'Checkpoint canceled successfully'
        });
    } catch (error) {
        console.error('[AccountVerification] Cancel checkpoint error:', error);
        return res.status(500).json({
            error: 'Failed to cancel checkpoint'
        });
    }
});

export default router;
