// routes/leadLists.js
import express from 'express';
import { supabase } from '../../config/supabase.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Get all lead lists for user
router.get('/', authenticateToken, async (req, res) => {
    try {
        const { data: leadLists, error } = await supabase
            .from('lead_lists')
            .select('*')
            .eq('user_id', req.user.id)
            .eq('status', 'active')
            .order('created_at', { ascending: false });

        if (error) throw error;

        res.json(leadLists);
    } catch (error) {
        console.error('Error fetching lead lists:', error);
        res.status(500).json({ error: 'Failed to fetch lead lists' });
    }
});

// Get specific lead list
router.get('/:id', authenticateToken, async (req, res) => {
    try {
        const { data: leadList, error } = await supabase
            .from('lead_lists')
            .select('*')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (error) throw error;
        if (!leadList) {
            return res.status(404).json({ error: 'Lead list not found' });
        }

        res.json(leadList);
    } catch (error) {
        console.error('Error fetching lead list:', error);
        res.status(500).json({ error: 'Failed to fetch lead list' });
    }
});

// Create new lead list (manual upload)
router.post('/', authenticateToken, async (req, res) => {
    try {
        const { name, leads, source_type = 'manual_upload' } = req.body;

        if (!name || !leads || !Array.isArray(leads)) {
            return res.status(400).json({ error: 'Name and leads array are required' });
        }

        // Check user credits
        // const { data: userCredits } = await supabase
        //     .from('user_credits')
        //     .select('credits, credits_used')
        //     .eq('user_id', req.user.id)
        //     .single();
        //
        // const availableCredits = (userCredits?.credits || 0) - (userCredits?.credits_used || 0);
        // if (availableCredits < leads.length) {
        //     return res.status(400).json({
        //         error: `Insufficient credits. You have ${availableCredits} credits, but need ${leads.length}`
        //     });
        // }

        // Create lead list
        const { data: leadList, error: listError } = await supabase
            .from('lead_lists')
            .insert({
                user_id: req.user.id,
                name,
                source_type,
                lead_count: leads.length
            })
            .select()
            .single();

        if (listError) throw listError;

        // Insert leads
        const leadData = leads.map(username => ({
            lead_list_id: leadList.id,
            username: username.replace('@', '').toLowerCase(),
            profile_data: {},
            created_at: new Date().toISOString()
        }));

        const { error: leadsError } = await supabase
            .from('lead_list_leads')
            .insert(leadData);

        if (leadsError) {
            // Cleanup on error
            await supabase.from('lead_lists').delete().eq('id', leadList.id);
            throw leadsError;
        }

        // Update user credits
        // await supabase
        //     .from('user_credits')
        //     .update({
        //         credits_used: (userCredits?.credits_used || 0) + leads.length,
        //         updated_at: new Date().toISOString()
        //     })
        //     .eq('user_id', req.user.id);

        res.status(201).json(leadList);
    } catch (error) {
        console.error('Error creating lead list:', error);
        res.status(500).json({ error: 'Failed to create lead list' });
    }
});

// Get leads from a specific list
router.get('/:id/leads', authenticateToken, async (req, res) => {
    try {
        const { page = 1, limit = 50 } = req.query;
        const offset = (page - 1) * limit;

        // Verify list ownership
        const { data: leadList } = await supabase
            .from('lead_lists')
            .select('id')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (!leadList) {
            return res.status(404).json({ error: 'Lead list not found' });
        }

        const { data: leads, error, count } = await supabase
            .from('lead_list_leads')
            .select('*', { count: 'exact' })
            .eq('lead_list_id', req.params.id)
            .order('created_at', { ascending: false })
            .range(offset, offset + limit - 1);

        if (error) throw error;

        res.json({
            leads,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: count,
                pages: Math.ceil(count / limit)
            }
        });
    } catch (error) {
        console.error('Error fetching leads:', error);
        res.status(500).json({ error: 'Failed to fetch leads' });
    }
});

// Delete lead list
router.delete('/:id', authenticateToken, async (req, res) => {
    try {
        // Verify ownership
        const { data: leadList } = await supabase
            .from('lead_lists')
            .select('id, lead_count')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (!leadList) {
            return res.status(404).json({ error: 'Lead list not found' });
        }

        // Check if list is being used by any campaigns
        const { data: campaigns } = await supabase
            .from('campaigns')
            .select('id')
            .eq('lead_list_id', req.params.id)
            .neq('status', 'completed');

        if (campaigns && campaigns.length > 0) {
            return res.status(400).json({
                error: 'Cannot delete lead list that is being used by active campaigns'
            });
        }

        // Archive instead of delete to preserve history
        const { error } = await supabase
            .from('lead_lists')
            .update({
                status: 'archived',
                updated_at: new Date().toISOString()
            })
            .eq('id', req.params.id);

        if (error) throw error;

        res.json({ success: true });
    } catch (error) {
        console.error('Error deleting lead list:', error);
        res.status(500).json({ error: 'Failed to delete lead list' });
    }
});

// Export leads as CSV
router.get('/:id/export', authenticateToken, async (req, res) => {
    try {
        // Verify ownership
        const { data: leadList } = await supabase
            .from('lead_lists')
            .select('id, name')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (!leadList) {
            return res.status(404).json({ error: 'Lead list not found' });
        }

        // Get all leads
        const { data: leads, error } = await supabase
            .from('lead_list_leads')
            .select('username, profile_data, created_at')
            .eq('lead_list_id', req.params.id)
            .eq('is_filtered', false)
            .order('created_at', { ascending: false });

        if (error) throw error;

        // Generate CSV
        const csvHeader = 'Username,Display Name,Bio,Followers,Following,Posts,Has Profile Picture,Created At\n';
        const csvRows = leads.map(lead => {
            const profile = lead.profile_data || {};
            return [
                lead.username,
                profile.displayName || '',
                (profile.bio || '').replace(/"/g, '""').replace(/\n/g, ' '),
                profile.followerCount || '',
                profile.followingCount || '',
                profile.postCount || '',
                profile.hasProfilePicture ? 'Yes' : 'No',
                new Date(lead.created_at).toISOString()
            ].map(field => `"${field}"`).join(',');
        }).join('\n');

        const csv = csvHeader + csvRows;

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="${leadList.name}_leads.csv"`);
        res.send(csv);
    } catch (error) {
        console.error('Error exporting leads:', error);
        res.status(500).json({ error: 'Failed to export leads' });
    }
});

export default router;