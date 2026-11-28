// routes/userCredits.js
import express from 'express';
import { supabase } from '../../config/supabase.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Get user credits
router.get('/', authenticateToken, async (req, res) => {
    try {
        let { data: userCredits, error } = await supabase
            .from('user_credits')
            .select('*')
            .eq('user_id', req.user.id)
            .single();

        if (error && error.code === 'PGRST116') {
            // User credits don't exist, create them
            const { data: newCredits, error: createError } = await supabase
                .from('user_credits')
                .insert({
                    user_id: req.user.id,
                    credits: 1000,
                    credits_used: 0
                })
                .select()
                .single();

            if (createError) throw createError;
            userCredits = newCredits;
        } else if (error) {
            throw error;
        }

        const availableCredits = userCredits.credits - userCredits.credits_used;

        res.json({
            total_credits: userCredits.credits,
            credits_used: userCredits.credits_used,
            credits: availableCredits,
            last_purchase_at: userCredits.last_purchase_at
        });
    } catch (error) {
        console.error('Error fetching user credits:', error);
        res.status(500).json({ error: 'Failed to fetch user credits' });
    }
});

// Purchase credits (placeholder for payment integration)
router.post('/purchase', authenticateToken, async (req, res) => {
    try {
        const { package_type = 'basic' } = req.body;

        // Define credit packages
        const packages = {
            basic: { credits: 5000, price: 29.99 },
            pro: { credits: 15000, price: 79.99 },
            enterprise: { credits: 50000, price: 199.99 }
        };

        const selectedPackage = packages[package_type];
        if (!selectedPackage) {
            return res.status(400).json({ error: 'Invalid package type' });
        }

        // TODO: Integrate with payment processor (Stripe, PayPal, etc.)
        // For now, we'll simulate a successful payment

        // Get current credits
        const { data: currentCredits, error: fetchError } = await supabase
            .from('user_credits')
            .select('credits')
            .eq('user_id', req.user.id)
            .single();

        if (fetchError) throw fetchError;

        // Add purchased credits
        const { data: updatedCredits, error: updateError } = await supabase
            .from('user_credits')
            .update({
                credits: currentCredits.credits + selectedPackage.credits,
                last_purchase_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            })
            .eq('user_id', req.user.id)
            .select()
            .single();

        if (updateError) throw updateError;

        res.json({
            success: true,
            message: `Successfully added ${selectedPackage.credits} credits`,
            package: package_type,
            credits_added: selectedPackage.credits,
            total_credits: updatedCredits.credits
        });
    } catch (error) {
        console.error('Error purchasing credits:', error);
        res.status(500).json({ error: 'Failed to purchase credits' });
    }
});

// Get credit usage history
router.get('/usage', authenticateToken, async (req, res) => {
    try {
        // Get credit usage from lead lists
        const { data: leadListUsage, error: leadError } = await supabase
            .from('lead_lists')
            .select('name, lead_count, created_at, source_type')
            .eq('user_id', req.user.id)
            .order('created_at', { ascending: false });

        if (leadError) throw leadError;

        // Get credit usage from campaigns (if any direct usage)
        const { data: campaignUsage, error: campaignError } = await supabase
            .from('campaigns')
            .select('name, target_count, created_at')
            .eq('user_id', req.user.id)
            .not('lead_list_id', 'is', null)
            .order('created_at', { ascending: false });

        if (campaignError) throw campaignError;

        const usage = [
            ...leadListUsage.map(list => ({
                type: 'lead_collection',
                name: list.name,
                credits_used: list.lead_count,
                date: list.created_at,
                source: list.source_type
            })),
            ...campaignUsage.map(campaign => ({
                type: 'campaign_creation',
                name: campaign.name,
                credits_used: 0, // Campaigns don't directly use credits anymore
                date: campaign.created_at,
                source: 'campaign'
            }))
        ].sort((a, b) => new Date(b.date) - new Date(a.date));

        res.json(usage);
    } catch (error) {
        console.error('Error fetching credit usage:', error);
        res.status(500).json({ error: 'Failed to fetch credit usage' });
    }
});

// Admin route to add credits (for testing/support)
router.post('/admin/add', authenticateToken, async (req, res) => {
    try {
        // TODO: Add admin role verification
        const { user_id, credits } = req.body;

        if (!user_id || !credits) {
            return res.status(400).json({ error: 'User ID and credits amount required' });
        }

        const { data: currentCredits, error: fetchError } = await supabase
            .from('user_credits')
            .select('credits')
            .eq('user_id', user_id)
            .single();

        if (fetchError) throw fetchError;

        const { data: updatedCredits, error: updateError } = await supabase
            .from('user_credits')
            .update({
                credits: currentCredits.credits + credits,
                updated_at: new Date().toISOString()
            })
            .eq('user_id', user_id)
            .select()
            .single();

        if (updateError) throw updateError;

        res.json({
            success: true,
            message: `Added ${credits} credits to user`,
            total_credits: updatedCredits.credits
        });
    } catch (error) {
        console.error('Error adding credits:', error);
        res.status(500).json({ error: 'Failed to add credits' });
    }
});

export default router;