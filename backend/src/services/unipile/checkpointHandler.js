// src/services/unipile/checkpointHandler.js - Checkpoint workflow management

import { supabase } from '../../config/supabase.js';
import { unipileClient } from './client.js';
import { unipileAuth } from './auth.js';
import { UNIPILE_CONFIG } from './constants.js';

/**
 * Checkpoint Handler
 * Manages the checkpoint solving workflow, attempts tracking, and timeout enforcement
 */
export class CheckpointHandler {
    /**
     * Solve a checkpoint by submitting the user's code
     * @param {string} accountId - Our database account ID
     * @param {string} code - Verification code from user
     * @returns {Promise<object>} - {success, unipile_account_id?, error?, attemptsRemaining?}
     */
    async solve(accountId, code) {
        try {
            console.log(`[CheckpointHandler] Solving checkpoint for account: ${accountId}`);

            // Get current checkpoint state
            const { data: account, error: fetchError } = await supabase
                .from('social_accounts')
                .select('checkpoint_state, checkpoint_started_at, platform_id, platforms(name)')
                .eq('id', accountId)
                .single();

            if (fetchError || !account) {
                throw new Error('Account not found');
            }

            if (!account.checkpoint_state) {
                throw new Error('No active checkpoint for this account');
            }

            const checkpoint = account.checkpoint_state;
            const platformName = account.platforms.name.toUpperCase();

            // Check if checkpoint has expired
            const startedAt = new Date(account.checkpoint_started_at);
            const now = new Date();
            const minutesElapsed = (now - startedAt) / 1000 / 60;

            if (minutesElapsed > UNIPILE_CONFIG.CHECKPOINT_TIMEOUT_MINUTES) {
                await this.handleCheckpointTimeout(accountId);
                throw new Error('Checkpoint has expired (5 minute timeout). Please start the authentication process again.');
            }

            // Check if max attempts reached
            if (checkpoint.attempts >= UNIPILE_CONFIG.MAX_CHECKPOINT_ATTEMPTS) {
                await this.handleCheckpointMaxAttempts(accountId);
                throw new Error('Maximum checkpoint attempts reached. Please try again later.');
            }

            // Submit code to Unipile
            try {
                const result = await unipileClient.solveCheckpoint(
                    checkpoint.unipile_account_id,
                    code,
                    platformName
                );

                if (result.success) {
                    // Checkpoint solved successfully
                    console.log(`[CheckpointHandler] Checkpoint solved successfully for account: ${accountId}`);

                    // Get auth_data to update account
                    const { data: accountData } = await supabase
                        .from('social_accounts')
                        .select('auth_data')
                        .eq('id', accountId)
                        .single();

                    // Update account status
                    await unipileAuth.updateAccountAfterSuccess(
                        accountId,
                        result.account_id,
                        accountData.auth_data,
                        'unipile'
                    );

                    return {
                        success: true,
                        unipile_account_id: result.account_id
                    };
                } else if (result.checkpoint) {
                    // Another checkpoint (rare)
                    console.log(`[CheckpointHandler] Additional checkpoint required: ${result.checkpoint.type}`);

                    // Update checkpoint state
                    await supabase
                        .from('social_accounts')
                        .update({
                            checkpoint_state: {
                                ...result.checkpoint,
                                attempts: 0,
                                max_attempts: UNIPILE_CONFIG.MAX_CHECKPOINT_ATTEMPTS,
                                expires_at: new Date(Date.now() + UNIPILE_CONFIG.CHECKPOINT_TIMEOUT_MINUTES * 60 * 1000).toISOString()
                            },
                            checkpoint_started_at: new Date().toISOString()
                        })
                        .eq('id', accountId);

                    return {
                        success: false,
                        checkpoint: result.checkpoint
                    };
                }
            } catch (error) {
                // Increment attempt counter
                const newAttempts = checkpoint.attempts + 1;
                const attemptsRemaining = UNIPILE_CONFIG.MAX_CHECKPOINT_ATTEMPTS - newAttempts;

                await supabase
                    .from('social_accounts')
                    .update({
                        checkpoint_state: {
                            ...checkpoint,
                            attempts: newAttempts
                        }
                    })
                    .eq('id', accountId);

                console.log(`[CheckpointHandler] Failed attempt ${newAttempts}/${UNIPILE_CONFIG.MAX_CHECKPOINT_ATTEMPTS}`);

                if (newAttempts >= UNIPILE_CONFIG.MAX_CHECKPOINT_ATTEMPTS) {
                    await this.handleCheckpointMaxAttempts(accountId);
                    throw new Error('Maximum checkpoint attempts reached. Account has been locked.');
                }

                return {
                    success: false,
                    error: error.message || 'Incorrect code. Please try again.',
                    attemptsRemaining
                };
            }
        } catch (error) {
            console.error('[CheckpointHandler] Solve checkpoint error:', error);
            throw error;
        }
    }

    /**
     * Get current checkpoint status for an account
     * @param {string} accountId - Our database account ID
     * @returns {Promise<object>} - Checkpoint status with time remaining
     */
    async getStatus(accountId) {
        try {
            const { data: account, error } = await supabase
                .from('social_accounts')
                .select('checkpoint_state, checkpoint_started_at')
                .eq('id', accountId)
                .single();

            if (error || !account) {
                return { has_checkpoint: false };
            }

            if (!account.checkpoint_state) {
                return { has_checkpoint: false };
            }

            const checkpoint = account.checkpoint_state;
            const startedAt = new Date(account.checkpoint_started_at);
            const now = new Date();
            const secondsElapsed = Math.floor((now - startedAt) / 1000);
            const totalSeconds = UNIPILE_CONFIG.CHECKPOINT_TIMEOUT_MINUTES * 60;
            const secondsRemaining = Math.max(0, totalSeconds - secondsElapsed);
            const expired = secondsRemaining === 0;

            return {
                has_checkpoint: true,
                type: checkpoint.type,
                challenge_data: checkpoint.challenge_data,
                attempts: checkpoint.attempts,
                max_attempts: checkpoint.max_attempts,
                remaining_seconds: secondsRemaining,
                expired
            };
        } catch (error) {
            console.error('[CheckpointHandler] Get status error:', error);
            throw error;
        }
    }

    /**
     * Resend checkpoint notification (2FA, OTP, IN_APP_VALIDATION)
     * @param {string} accountId - Our database account ID
     * @returns {Promise<object>} - {success: boolean}
     */
    async resend(accountId) {
        try {
            console.log(`[CheckpointHandler] Resending checkpoint for account: ${accountId}`);

            // Get current checkpoint state
            const { data: account, error: fetchError } = await supabase
                .from('social_accounts')
                .select('checkpoint_state, checkpoint_started_at, platform_id, platforms(name)')
                .eq('id', accountId)
                .single();

            if (fetchError || !account) {
                throw new Error('Account not found');
            }

            if (!account.checkpoint_state) {
                throw new Error('No active checkpoint for this account');
            }

            const checkpoint = account.checkpoint_state;
            const platformName = account.platforms.name.toUpperCase();

            // Check if checkpoint has expired
            const startedAt = new Date(account.checkpoint_started_at);
            const now = new Date();
            const minutesElapsed = (now - startedAt) / 1000 / 60;

            if (minutesElapsed > UNIPILE_CONFIG.CHECKPOINT_TIMEOUT_MINUTES) {
                await this.handleCheckpointTimeout(accountId);
                throw new Error('Checkpoint has expired (5 minute timeout). Please start the authentication process again.');
            }

            // Resend notification via Unipile
            const result = await unipileClient.resendCheckpoint(
                checkpoint.unipile_account_id,
                platformName
            );

            console.log(`[CheckpointHandler] Checkpoint notification resent successfully`);
            return result;
        } catch (error) {
            console.error('[CheckpointHandler] Resend checkpoint error:', error);
            throw error;
        }
    }

    /**
     * Handle checkpoint timeout (5 minutes elapsed)
     * @private
     */
    async handleCheckpointTimeout(accountId) {
        try {
            console.log(`[CheckpointHandler] Checkpoint timeout for account: ${accountId}`);

            await supabase
                .from('social_accounts')
                .update({
                    status: 'error',
                    error_message: 'Checkpoint timeout - authentication expired after 5 minutes',
                    checkpoint_state: null,
                    checkpoint_started_at: null
                })
                .eq('id', accountId);
        } catch (error) {
            console.error('[CheckpointHandler] Handle timeout error:', error);
        }
    }

    /**
     * Handle max checkpoint attempts reached
     * @private
     */
    async handleCheckpointMaxAttempts(accountId) {
        try {
            console.log(`[CheckpointHandler] Max attempts reached for account: ${accountId}`);

            await supabase
                .from('social_accounts')
                .update({
                    status: 'error',
                    error_message: 'Maximum checkpoint attempts reached',
                    checkpoint_state: null,
                    checkpoint_started_at: null
                })
                .eq('id', accountId);
        } catch (error) {
            console.error('[CheckpointHandler] Handle max attempts error:', error);
        }
    }

    /**
     * Cleanup expired checkpoints (cron job)
     * Call this periodically to clean up abandoned/expired checkpoint states
     */
    async cleanup() {
        try {
            console.log('[CheckpointHandler] Running checkpoint cleanup...');

            const timeoutThreshold = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24 hours ago

            const { data, error } = await supabase
                .from('social_accounts')
                .update({
                    checkpoint_state: null,
                    checkpoint_started_at: null,
                    status: 'error',
                    error_message: 'Checkpoint abandoned - cleaned up after 24 hours'
                })
                .lt('checkpoint_started_at', timeoutThreshold.toISOString())
                .not('checkpoint_state', 'is', null)
                .select('id');

            if (error) {
                console.error('[CheckpointHandler] Cleanup error:', error);
            } else {
                console.log(`[CheckpointHandler] Cleaned up ${data?.length || 0} expired checkpoints`);
            }
        } catch (error) {
            console.error('[CheckpointHandler] Cleanup error:', error);
        }
    }
}

// Export singleton instance
export const checkpointHandler = new CheckpointHandler();
