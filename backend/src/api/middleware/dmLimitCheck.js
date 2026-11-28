// DM Limit Check Middleware
// Verifies user has available DMs (either trial or paid subscription) before sending

import { supabase } from '../../config/supabase.js';

/**
 * Check if user has DMs available (trial or subscription)
 * @param {string} userId - User ID to check
 * @returns {Promise<Object>} - { canSend, remaining, isTrialUser, reason }
 */
export async function checkDMAvailability(userId) {
    try {
        // Get user profile with trial DM info
        const { data: profile, error: profileError } = await supabase
            .from('user_profiles')
            .select('trial_dms_remaining, trial_dms_used, trial_started_at')
            .eq('id', userId)
            .single();

        if (profileError) {
            console.error('Error fetching user profile:', profileError);
            return {
                canSend: false,
                remaining: 0,
                isTrialUser: true,
                reason: 'Failed to fetch user profile'
            };
        }

        // Check for active subscription
        const { data: subscription, error: subError } = await supabase
            .from('subscriptions')
            .select('status, plan_type')
            .eq('user_id', userId)
            .single();

        // User has active paid subscription - unlimited DMs
        if (!subError && subscription && subscription.status === 'active') {
            return {
                canSend: true,
                remaining: -1, // -1 indicates unlimited
                isTrialUser: false,
                planType: subscription.plan_type,
                reason: 'Active subscription'
            };
        }

        // User is on trial - check trial DM balance
        const trialRemaining = profile.trial_dms_remaining || 0;

        if (trialRemaining > 0) {
            return {
                canSend: true,
                remaining: trialRemaining,
                used: profile.trial_dms_used || 0,
                isTrialUser: true,
                trialStartedAt: profile.trial_started_at,
                reason: 'Trial DMs available'
            };
        }

        // No trial DMs left and no subscription
        return {
            canSend: false,
            remaining: 0,
            used: profile.trial_dms_used || 0,
            isTrialUser: true,
            reason: 'Trial DMs exhausted - upgrade required'
        };

    } catch (error) {
        console.error('Error in checkDMAvailability:', error);
        return {
            canSend: false,
            remaining: 0,
            isTrialUser: true,
            reason: 'System error checking DM availability'
        };
    }
}

/**
 * Decrement trial DM counter after successful send
 * @param {string} userId - User ID
 * @returns {Promise<Object>} - Updated profile data
 */
export async function decrementTrialDM(userId) {
    try {
        // First check if user is on trial
        const availability = await checkDMAvailability(userId);

        if (!availability.isTrialUser) {
            // Paid user - no need to decrement
            return { success: true, isPaidUser: true };
        }

        if (availability.remaining <= 0) {
            return { success: false, error: 'No trial DMs remaining' };
        }

        // Get current values
        const { data: currentProfile } = await supabase
            .from('user_profiles')
            .select('trial_dms_remaining, trial_dms_used, trial_started_at')
            .eq('id', userId)
            .single();

        const newRemaining = (currentProfile.trial_dms_remaining || 0) - 1;
        const newUsed = (currentProfile.trial_dms_used || 0) + 1;
        const trialStartedAt = currentProfile.trial_started_at || new Date().toISOString();

        // Update the counter
        const { data: updatedProfile, error } = await supabase
            .from('user_profiles')
            .update({
                trial_dms_remaining: newRemaining,
                trial_dms_used: newUsed,
                trial_started_at: trialStartedAt
            })
            .eq('id', userId)
            .select()
            .single();

        if (error) {
            console.error('Error decrementing trial DM:', error);
            return { success: false, error: error.message };
        }

        return {
            success: true,
            remaining: newRemaining,
            used: newUsed,
            isTrialUser: true
        };

    } catch (error) {
        console.error('Error in decrementTrialDM:', error);
        return { success: false, error: error.message };
    }
}

/**
 * Express middleware to check DM limits before processing
 */
export const dmLimitMiddleware = async (req, res, next) => {
    try {
        const userId = req.user?.id;

        if (!userId) {
            return res.status(401).json({ error: 'User not authenticated' });
        }

        const availability = await checkDMAvailability(userId);

        if (!availability.canSend) {
            return res.status(403).json({
                error: 'DM limit reached',
                message: availability.reason,
                remaining: availability.remaining,
                isTrialUser: availability.isTrialUser,
                upgradeRequired: true
            });
        }

        // Attach availability info to request for use in route handlers
        req.dmAvailability = availability;
        next();

    } catch (error) {
        console.error('Error in dmLimitMiddleware:', error);
        res.status(500).json({ error: 'Failed to check DM limits' });
    }
};

export default {
    checkDMAvailability,
    decrementTrialDM,
    dmLimitMiddleware
};
