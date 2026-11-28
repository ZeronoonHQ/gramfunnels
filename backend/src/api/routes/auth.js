import express from 'express';
import { supabase, supabaseAuth } from '../../config/supabase.js';
import emailService from '../../services/emailService.js';

const router = express.Router();

// Get current user (replaces verify endpoint)
router.get('/me', async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'No token provided' });
    }

    try {
        // Verify the Supabase JWT token
        const { data: { user }, error } = await supabaseAuth.auth.getUser(token);
        
        if (error || !user) {
            return res.status(401).json({ error: 'Invalid token' });
        }

        // Get additional user profile data from our custom table
        const { data: profile } = await supabase
            .from('user_profiles')
            .select('*')
            .eq('id', user.id)
            .single();

        res.json({ 
            user: {
                ...user,
                profile
            }
        });
    } catch (error) {
        console.error('Get user error:', error);
        res.status(401).json({ error: 'Invalid token' });
    }
});

// Update user profile
router.put('/profile', async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    const { fullName, businessName } = req.body;

    if (!token) {
        return res.status(401).json({ error: 'No token provided' });
    }

    try {
        // Verify the Supabase JWT token
        const { data: { user }, error } = await supabaseAuth.auth.getUser(token);

        if (error || !user) {
            return res.status(401).json({ error: 'Invalid token' });
        }

        // Update user profile (with trial DM initialization for new users)
        const { data: profile, error: updateError } = await supabase
            .from('user_profiles')
            .upsert({
                id: user.id,
                email: user.email,
                full_name: fullName,
                business_name: businessName,
                // Initialize trial DMs for new users (only if not already set)
                trial_dms_remaining: 50,
                trial_dms_used: 0,
                updated_at: new Date().toISOString()
            })
            .select()
            .single();

        if (updateError) {
            throw updateError;
        }

        res.json({ profile });
    } catch (error) {
        console.error('Update profile error:', error);
        res.status(500).json({ error: 'Failed to update profile' });
    }
});

// Initialize trial for new users (called after signup)
router.post('/initialize-trial', async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'No token provided' });
    }

    try {
        const { data: { user }, error } = await supabaseAuth.auth.getUser(token);

        if (error || !user) {
            return res.status(401).json({ error: 'Invalid token' });
        }

        // Check if profile already exists
        const { data: existingProfile } = await supabase
            .from('user_profiles')
            .select('trial_dms_remaining')
            .eq('id', user.id)
            .single();

        // Only initialize if profile doesn't exist or trial hasn't been set
        if (!existingProfile || existingProfile.trial_dms_remaining === null) {
            const { data: profile, error: initError } = await supabase
                .from('user_profiles')
                .upsert({
                    id: user.id,
                    email: user.email,
                    trial_dms_remaining: 50,
                    trial_dms_used: 0,
                    trial_started_at: null, // Will be set on first DM
                    created_at: new Date().toISOString(),
                    updated_at: new Date().toISOString()
                })
                .select()
                .single();

            if (initError) {
                throw initError;
            }

            // Send welcome email (don't block registration if it fails)
            try {
                await emailService.sendWelcomeEmail({
                    userEmail: user.email,
                    fullName: user.user_metadata?.full_name || profile.full_name
                });
                console.log(`Welcome email sent to ${user.email}`);
            } catch (emailError) {
                console.error('Failed to send welcome email:', emailError);
                // Continue anyway - email failure shouldn't block registration
            }

            return res.json({
                success: true,
                message: 'Trial initialized - 100 free DMs available',
                profile
            });
        }

        res.json({
            success: true,
            message: 'Trial already initialized',
            profile: existingProfile
        });

    } catch (error) {
        console.error('Initialize trial error:', error);
        res.status(500).json({ error: 'Failed to initialize trial' });
    }
});

// Get trial status
router.get('/trial-status', async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'No token provided' });
    }

    try {
        const { data: { user }, error } = await supabaseAuth.auth.getUser(token);

        if (error || !user) {
            return res.status(401).json({ error: 'Invalid token' });
        }

        // Get trial status from profile
        const { data: profile, error: profileError } = await supabase
            .from('user_profiles')
            .select('trial_dms_remaining, trial_dms_used, trial_started_at')
            .eq('id', user.id)
            .single();

        if (profileError) {
            throw profileError;
        }

        // Check if user has active subscription
        const { data: subscription } = await supabase
            .from('subscriptions')
            .select('status, plan_type')
            .eq('user_id', user.id)
            .single();

        const hasActiveSubscription = subscription && subscription.status === 'active';

        res.json({
            trialDmsRemaining: profile?.trial_dms_remaining || 0,
            trialDmsUsed: profile?.trial_dms_used || 0,
            trialStartedAt: profile?.trial_started_at,
            hasActiveSubscription,
            planType: subscription?.plan_type || 'free',
            isTrialUser: !hasActiveSubscription,
            needsUpgrade: !hasActiveSubscription && (profile?.trial_dms_remaining || 0) === 0
        });

    } catch (error) {
        console.error('Get trial status error:', error);
        res.status(500).json({ error: 'Failed to get trial status' });
    }
});

// Send welcome email with temporary password (for Paystack webhook)
router.post('/send-welcome-email', async (req, res) => {
    const { userEmail, fullName, tempPassword } = req.body;

    if (!userEmail || !tempPassword) {
        return res.status(400).json({ error: 'Missing required fields: userEmail and tempPassword' });
    }

    try {
        await emailService.sendWelcomeEmailWithPassword({
            userEmail,
            fullName,
            tempPassword
        });

        console.log(`Welcome email with password sent to ${userEmail}`);

        res.json({
            success: true,
            message: 'Welcome email sent successfully'
        });
    } catch (error) {
        console.error('Send welcome email error:', error);
        res.status(500).json({ error: 'Failed to send welcome email' });
    }
});

// Sign out (for cleanup if needed)
router.post('/signout', async (req, res) => {
    // Supabase handles signout on the client side
    // This endpoint can be used for any server-side cleanup
    res.json({ message: 'Signed out successfully' });
});

export default router;