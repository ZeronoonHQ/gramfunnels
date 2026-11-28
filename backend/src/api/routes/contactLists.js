// routes/contactLists.js
import express from 'express';
import { supabase } from '../../config/supabase.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Helper function to calculate quality score
function calculateQualityScore(lead) {
    let score = 50; // Base score

    // Follower count scoring
    if (lead.followers_count > 1000) score += 15;
    if (lead.followers_count > 10000) score += 10;
    if (lead.followers_count > 100000) score += 5;

    // Verification bonus
    if (lead.is_verified) score += 15;

    // Bio/description quality
    if (lead.bio && lead.bio.length > 20) score += 10;
    if (lead.bio && lead.bio.length > 100) score += 5;

    // Engagement ratio (following vs followers)
    if (lead.followers_count > 0 && lead.following_count > 0) {
        const ratio = lead.followers_count / lead.following_count;
        if (ratio > 1) score += 5; // More followers than following
    }

    return Math.min(score, 100);
}

// ==================== CONTACT LISTS MANAGEMENT ====================

// GET /api/contact-lists - Get all lists for user
router.get('/', authenticateToken, async (req, res) => {
    try {
        const { data: contactLists, error } = await supabase
            .from('contact_lists')
            .select('*')
            .eq('user_id', req.user.id)
            .order('is_favorite', { ascending: false })
            .order('created_at', { ascending: false });

        if (error) throw error;

        // Get status breakdown for each list
        const listsWithStats = await Promise.all(contactLists.map(async (list) => {
            const { data: statusBreakdown } = await supabase
                .from('contact_list_contacts')
                .select('status')
                .eq('contact_list_id', list.id);

            const stats = {
                new_count: statusBreakdown?.filter(c => c.status === 'new').length || 0,
                contacted_count: statusBreakdown?.filter(c => c.status === 'contacted').length || 0,
                replied_count: statusBreakdown?.filter(c => c.status === 'replied').length || 0,
                converted_count: statusBreakdown?.filter(c => c.status === 'converted').length || 0,
                interested_count: statusBreakdown?.filter(c => c.status === 'interested').length || 0,
            };

            return { ...list, stats };
        }));

        res.json(listsWithStats);
    } catch (error) {
        console.error('Error fetching contact lists:', error);
        res.status(500).json({ error: 'Failed to fetch contact lists' });
    }
});

// GET /api/contact-lists/:id - Get specific list
router.get('/:id', authenticateToken, async (req, res) => {
    try {
        const { data: contactList, error } = await supabase
            .from('contact_lists')
            .select('*')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (error) throw error;
        if (!contactList) {
            return res.status(404).json({ error: 'Contact list not found' });
        }

        res.json(contactList);
    } catch (error) {
        console.error('Error fetching contact list:', error);
        res.status(500).json({ error: 'Failed to fetch contact list' });
    }
});

// POST /api/contact-lists - Create new list
router.post('/', authenticateToken, async (req, res) => {
    try {
        const {
            name,
            description = null,
            color = '#1D9BF0',
            icon = 'users',
            is_favorite = false
        } = req.body;

        if (!name) {
            return res.status(400).json({ error: 'Name is required' });
        }

        const { data: contactList, error } = await supabase
            .from('contact_lists')
            .insert({
                user_id: req.user.id,
                name,
                description,
                color,
                icon,
                is_favorite
            })
            .select()
            .single();

        if (error) throw error;

        res.status(201).json(contactList);
    } catch (error) {
        console.error('Error creating contact list:', error);
        res.status(500).json({ error: 'Failed to create contact list' });
    }
});

// PATCH /api/contact-lists/:id - Update list
router.patch('/:id', authenticateToken, async (req, res) => {
    try {
        const { name, description, color, icon, is_favorite, sort_order } = req.body;

        // Verify ownership
        const { data: existing } = await supabase
            .from('contact_lists')
            .select('id')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (!existing) {
            return res.status(404).json({ error: 'Contact list not found' });
        }

        const updateData = {};
        if (name !== undefined) updateData.name = name;
        if (description !== undefined) updateData.description = description;
        if (color !== undefined) updateData.color = color;
        if (icon !== undefined) updateData.icon = icon;
        if (is_favorite !== undefined) updateData.is_favorite = is_favorite;
        if (sort_order !== undefined) updateData.sort_order = sort_order;

        const { data: contactList, error } = await supabase
            .from('contact_lists')
            .update(updateData)
            .eq('id', req.params.id)
            .select()
            .single();

        if (error) throw error;

        res.json(contactList);
    } catch (error) {
        console.error('Error updating contact list:', error);
        res.status(500).json({ error: 'Failed to update contact list' });
    }
});

// DELETE /api/contact-lists/:id - Delete list
router.delete('/:id', authenticateToken, async (req, res) => {
    try {
        // Verify ownership
        const { data: existing } = await supabase
            .from('contact_lists')
            .select('id')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (!existing) {
            return res.status(404).json({ error: 'Contact list not found' });
        }

        // Delete will cascade to contact_list_contacts
        const { error } = await supabase
            .from('contact_lists')
            .delete()
            .eq('id', req.params.id);

        if (error) throw error;

        res.json({ success: true, message: 'Contact list deleted successfully' });
    } catch (error) {
        console.error('Error deleting contact list:', error);
        res.status(500).json({ error: 'Failed to delete contact list' });
    }
});

// ==================== CONTACTS MANAGEMENT ====================

// GET /api/contact-lists/:id/contacts - Get contacts (paginated, filterable)
router.get('/:id/contacts', authenticateToken, async (req, res) => {
    try {
        const {
            page = 1,
            limit = 50,
            search = '',
            status = '',
            priority = '',
            tags = ''
        } = req.query;

        const offset = (page - 1) * limit;

        // Verify list ownership
        const { data: contactList } = await supabase
            .from('contact_lists')
            .select('id')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (!contactList) {
            return res.status(404).json({ error: 'Contact list not found' });
        }

        let query = supabase
            .from('contact_list_contacts')
            .select('*', { count: 'exact' })
            .eq('contact_list_id', req.params.id);

        // Apply filters
        if (search) {
            query = query.or(`username.ilike.%${search}%,display_name.ilike.%${search}%,bio.ilike.%${search}%`);
        }

        if (status) {
            query = query.eq('status', status);
        }

        if (priority) {
            query = query.eq('priority', priority);
        }

        if (tags) {
            const tagsArray = tags.split(',');
            query = query.contains('tags', tagsArray);
        }

        const { data: contacts, error, count } = await query
            .order('created_at', { ascending: false })
            .range(offset, offset + parseInt(limit) - 1);

        if (error) throw error;

        res.json({
            contacts,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: count,
                totalPages: Math.ceil(count / limit)
            }
        });
    } catch (error) {
        console.error('Error fetching contacts:', error);
        res.status(500).json({ error: 'Failed to fetch contacts' });
    }
});

// POST /api/contact-lists/:id/contacts - Add contacts manually
router.post('/:id/contacts', authenticateToken, async (req, res) => {
    try {
        const { contacts } = req.body;

        if (!contacts || !Array.isArray(contacts)) {
            return res.status(400).json({ error: 'Contacts array is required' });
        }

        // Verify list ownership
        const { data: contactList } = await supabase
            .from('contact_lists')
            .select('id')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (!contactList) {
            return res.status(404).json({ error: 'Contact list not found' });
        }

        // Transform contacts for insertion
        const contactsData = contacts.map(contact => ({
            contact_list_id: req.params.id,
            username: contact.username,
            platform_username: contact.username.toLowerCase(),
            platform_id: contact.platform_id || null,
            display_name: contact.display_name || null,
            bio: contact.bio || null,
            profile_image_url: contact.profile_image_url || null,
            followers_count: contact.followers_count || 0,
            following_count: contact.following_count || 0,
            is_verified: contact.is_verified || false,
            quality_score: contact.quality_score || calculateQualityScore(contact),
            tags: contact.tags || [],
            notes: contact.notes || null,
            priority: contact.priority || 'medium',
            engagement_level: contact.engagement_level || 'unknown',
            source_type: contact.source_type || 'manual'
        }));

        const { data, error } = await supabase
            .from('contact_list_contacts')
            .insert(contactsData)
            .select();

        if (error) throw error;

        res.status(201).json({
            contacts: data,
            count: data.length
        });
    } catch (error) {
        console.error('Error adding contacts:', error);
        res.status(500).json({ error: 'Failed to add contacts' });
    }
});

// PATCH /api/contact-lists/:id/contacts/:contactId - Update contact
router.patch('/:id/contacts/:contactId', authenticateToken, async (req, res) => {
    try {
        const { tags, notes, quality_score, priority, engagement_level, status } = req.body;

        // Verify ownership through contact list
        const { data: contact } = await supabase
            .from('contact_list_contacts')
            .select('*, contact_lists!inner(user_id)')
            .eq('id', req.params.contactId)
            .eq('contact_list_id', req.params.id)
            .single();

        if (!contact || contact.contact_lists.user_id !== req.user.id) {
            return res.status(404).json({ error: 'Contact not found' });
        }

        const updateData = {};
        if (tags !== undefined) updateData.tags = tags;
        if (notes !== undefined) updateData.notes = notes;
        if (quality_score !== undefined) updateData.quality_score = quality_score;
        if (priority !== undefined) updateData.priority = priority;
        if (engagement_level !== undefined) updateData.engagement_level = engagement_level;
        if (status !== undefined) updateData.status = status;

        if (status !== undefined) {
            updateData.last_interaction_at = new Date().toISOString();
        }

        const { data: updatedContact, error } = await supabase
            .from('contact_list_contacts')
            .update(updateData)
            .eq('id', req.params.contactId)
            .select()
            .single();

        if (error) throw error;

        // Log interaction
        if (status !== undefined || notes !== undefined || tags !== undefined) {
            const interactionType = status ? 'status_changed' : (notes ? 'note_added' : 'tag_added');
            await supabase.from('contact_interactions').insert({
                contact_id: req.params.contactId,
                user_id: req.user.id,
                interaction_type: interactionType,
                content: notes || null,
                metadata: { status, tags, priority }
            });
        }

        res.json(updatedContact);
    } catch (error) {
        console.error('Error updating contact:', error);
        res.status(500).json({ error: 'Failed to update contact' });
    }
});

// DELETE /api/contact-lists/:id/contacts/:contactId - Remove contact
router.delete('/:id/contacts/:contactId', authenticateToken, async (req, res) => {
    try {
        // Verify ownership through contact list
        const { data: contact } = await supabase
            .from('contact_list_contacts')
            .select('*, contact_lists!inner(user_id)')
            .eq('id', req.params.contactId)
            .eq('contact_list_id', req.params.id)
            .single();

        if (!contact || contact.contact_lists.user_id !== req.user.id) {
            return res.status(404).json({ error: 'Contact not found' });
        }

        const { error } = await supabase
            .from('contact_list_contacts')
            .delete()
            .eq('id', req.params.contactId);

        if (error) throw error;

        res.json({ success: true, message: 'Contact removed successfully' });
    } catch (error) {
        console.error('Error removing contact:', error);
        res.status(500).json({ error: 'Failed to remove contact' });
    }
});

// ==================== BULK OPERATIONS ====================

// POST /api/contact-lists/from-scraping - Add scraped leads to list
router.post('/from-scraping', authenticateToken, async (req, res) => {
    try {
        const {
            name,                    // For new list
            target_list_id,          // For existing list
            scraping_campaign_id,
            lead_ids,
            skip_duplicates = true,
            color = '#1D9BF0',
            icon = 'users'
        } = req.body;

        if (!lead_ids || !Array.isArray(lead_ids) || lead_ids.length === 0) {
            return res.status(400).json({ error: 'lead_ids array is required' });
        }

        if (!name && !target_list_id) {
            return res.status(400).json({ error: 'Either name (for new list) or target_list_id (for existing list) is required' });
        }

        let contactListId = target_list_id;

        // Create new list if needed
        if (!target_list_id && name) {
            const { data: newList, error: listError } = await supabase
                .from('contact_lists')
                .insert({
                    user_id: req.user.id,
                    name,
                    color,
                    icon
                })
                .select()
                .single();

            if (listError) throw listError;
            contactListId = newList.id;
        } else if (target_list_id) {
            // Verify ownership of existing list
            const { data: existing } = await supabase
                .from('contact_lists')
                .select('id')
                .eq('id', target_list_id)
                .eq('user_id', req.user.id)
                .single();

            if (!existing) {
                return res.status(404).json({ error: 'Target contact list not found' });
            }
        }

        // Fetch leads from scraping_campaign_leads
        const { data: leads, error: leadsError } = await supabase
            .from('scraping_campaign_leads')
            .select('*')
            .in('id', lead_ids);

        if (leadsError) throw leadsError;

        if (!leads || leads.length === 0) {
            return res.status(404).json({ error: 'No leads found with provided IDs' });
        }

        let contactsToAdd = leads;

        // Check duplicates if needed
        if (skip_duplicates) {
            const { data: existingContacts } = await supabase
                .from('contact_list_contacts')
                .select('platform_username')
                .eq('contact_list_id', contactListId);

            const existingSet = new Set(existingContacts?.map(c => c.platform_username) || []);

            // Also check within the current batch for duplicates
            const seenInBatch = new Set();
            contactsToAdd = leads.filter(lead => {
                if (!lead.username) return false; // Skip leads without username
                const normalizedUsername = lead.username.toLowerCase();

                // Skip if already exists in database
                if (existingSet.has(normalizedUsername)) return false;

                // Skip if duplicate within current batch
                if (seenInBatch.has(normalizedUsername)) return false;

                seenInBatch.add(normalizedUsername);
                return true;
            });
        }

        if (contactsToAdd.length === 0) {
            return res.json({
                contact_list_id: contactListId,
                contacts_added: 0,
                contacts_skipped: leads.length,
                message: 'All leads already exist in the contact list'
            });
        }

        // Transform and insert contacts
        const contactsData = contactsToAdd.map(lead => {
            // Extract profile image URL from various possible locations
            const profileImageUrl = lead.profile_image_url
                || lead.profile_data?.raw?.profile_picture_url
                || lead.profile_data?.profileImage
                || null;

            return {
                contact_list_id: contactListId,
                username: lead.username,
                platform_username: lead.username.toLowerCase(),
                platform_id: lead.platform_id || null,
                display_name: lead.display_name || lead.profile_data?.displayName || null,
                bio: lead.bio || lead.profile_data?.bio || null,
                profile_image_url: profileImageUrl,
                followers_count: lead.followers_count || lead.profile_data?.followersCount || 0,
                following_count: lead.following_count || lead.profile_data?.followingCount || 0,
                is_verified: lead.is_verified || lead.profile_data?.isVerified || false,
                profile_data: lead.profile_data || {},
                quality_score: calculateQualityScore(lead),
                source_campaign_id: scraping_campaign_id || null,
                source_type: 'scraping'
            };
        });

        // Insert contacts, handling duplicates gracefully
        const insertedContacts = [];
        const duplicateErrors = [];

        // Try to insert all contacts at once first
        const { data: batchInserted, error: batchError } = await supabase
            .from('contact_list_contacts')
            .insert(contactsData)
            .select();

        if (!batchError) {
            // Success - all inserted
            insertedContacts.push(...(batchInserted || []));
        } else if (
            batchError.code === '23505' ||
            batchError.message?.includes('duplicate key') ||
            batchError.message?.includes('idx_contact_unique')
        ) {
            // Duplicate key error - insert one by one to identify which ones are duplicates
            console.log('Batch insert failed with duplicates, inserting individually...');
            console.log('Error details:', batchError);

            for (const contactData of contactsData) {
                const { data, error } = await supabase
                    .from('contact_list_contacts')
                    .insert([contactData])
                    .select();

                if (!error) {
                    insertedContacts.push(...(data || []));
                } else if (
                    error.code === '23505' ||
                    error.message?.includes('duplicate key') ||
                    error.message?.includes('idx_contact_unique')
                ) {
                    // Duplicate - skip silently
                    duplicateErrors.push(contactData.username);
                } else {
                    // Other error - throw
                    console.error('Error inserting contact:', contactData.username, error);
                    throw error;
                }
            }

            if (duplicateErrors.length > 0) {
                console.log(`Skipped ${duplicateErrors.length} duplicates:`, duplicateErrors);
            }
        } else {
            // Other error - log and throw
            console.error('Insert error details:', JSON.stringify(batchError, null, 2));
            throw batchError;
        }

        // Log interactions for successfully inserted contacts
        if (insertedContacts.length > 0) {
            const interactions = insertedContacts.map(contact => ({
                contact_id: contact.id,
                user_id: req.user.id,
                interaction_type: 'contact_added',
                content: `Added from scraping campaign`,
                metadata: { scraping_campaign_id, source: 'scraping' }
            }));

            await supabase.from('contact_interactions').insert(interactions);
        }

        // Calculate total skipped (app-level filter + database duplicates)
        const totalSkipped = (leads.length - contactsToAdd.length) + duplicateErrors.length;

        res.status(201).json({
            contact_list_id: contactListId,
            contacts_added: insertedContacts.length,
            contacts_skipped: totalSkipped,
            contacts: insertedContacts
        });
    } catch (error) {
        console.error('Error adding from scraping:', error);
        res.status(500).json({ error: 'Failed to add contacts from scraping campaign' });
    }
});

// POST /api/contact-lists/merge - Merge two or more lists
router.post('/merge', authenticateToken, async (req, res) => {
    try {
        const { source_list_ids, target_list_id, target_name, skip_duplicates = true } = req.body;

        if (!source_list_ids || !Array.isArray(source_list_ids) || source_list_ids.length === 0) {
            return res.status(400).json({ error: 'source_list_ids array is required' });
        }

        if (!target_list_id && !target_name) {
            return res.status(400).json({ error: 'Either target_list_id or target_name is required' });
        }

        // Verify ownership of source lists
        const { data: sourceLists, error: sourceError } = await supabase
            .from('contact_lists')
            .select('id')
            .in('id', source_list_ids)
            .eq('user_id', req.user.id);

        if (sourceError) throw sourceError;

        if (sourceLists.length !== source_list_ids.length) {
            return res.status(404).json({ error: 'Some source lists not found' });
        }

        let targetListId = target_list_id;

        // Create target list if needed
        if (!target_list_id && target_name) {
            const { data: newList, error: listError } = await supabase
                .from('contact_lists')
                .insert({
                    user_id: req.user.id,
                    name: target_name,
                    color: '#1D9BF0',
                    icon: 'users'
                })
                .select()
                .single();

            if (listError) throw listError;
            targetListId = newList.id;
        }

        // Fetch all contacts from source lists
        const { data: sourceContacts, error: contactsError } = await supabase
            .from('contact_list_contacts')
            .select('*')
            .in('contact_list_id', source_list_ids);

        if (contactsError) throw contactsError;

        // Get existing contacts in target list if skipping duplicates
        let existingSet = new Set();
        if (skip_duplicates) {
            const { data: existingContacts } = await supabase
                .from('contact_list_contacts')
                .select('platform_username')
                .eq('contact_list_id', targetListId);

            existingSet = new Set(existingContacts?.map(c => c.platform_username) || []);
        }

        // Remove duplicates
        const uniqueContacts = [];
        const seenUsernames = new Set(existingSet);

        for (const contact of sourceContacts) {
            if (!seenUsernames.has(contact.platform_username)) {
                uniqueContacts.push(contact);
                seenUsernames.add(contact.platform_username);
            }
        }

        if (uniqueContacts.length === 0) {
            return res.json({
                target_list_id: targetListId,
                contacts_merged: 0,
                contacts_skipped: sourceContacts.length,
                message: 'No new contacts to merge'
            });
        }

        // Copy contacts to target list
        const contactsData = uniqueContacts.map(contact => ({
            ...contact,
            id: undefined, // Let DB generate new ID
            contact_list_id: targetListId,
            created_at: undefined,
            updated_at: undefined
        }));

        const { data: mergedContacts, error: mergeError } = await supabase
            .from('contact_list_contacts')
            .insert(contactsData)
            .select();

        if (mergeError) throw mergeError;

        res.json({
            target_list_id: targetListId,
            contacts_merged: mergedContacts.length,
            contacts_skipped: sourceContacts.length - uniqueContacts.length
        });
    } catch (error) {
        console.error('Error merging lists:', error);
        res.status(500).json({ error: 'Failed to merge contact lists' });
    }
});

// POST /api/contact-lists/:id/bulk-update - Bulk update contacts
router.post('/:id/bulk-update', authenticateToken, async (req, res) => {
    try {
        const { contact_ids, updates } = req.body;

        if (!contact_ids || !Array.isArray(contact_ids) || contact_ids.length === 0) {
            return res.status(400).json({ error: 'contact_ids array is required' });
        }

        if (!updates || typeof updates !== 'object') {
            return res.status(400).json({ error: 'updates object is required' });
        }

        // Verify ownership
        const { data: contactList } = await supabase
            .from('contact_lists')
            .select('id')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (!contactList) {
            return res.status(404).json({ error: 'Contact list not found' });
        }

        const updateData = {};
        if (updates.tags !== undefined) updateData.tags = updates.tags;
        if (updates.status !== undefined) updateData.status = updates.status;
        if (updates.priority !== undefined) updateData.priority = updates.priority;
        if (updates.engagement_level !== undefined) updateData.engagement_level = updates.engagement_level;

        if (updates.status !== undefined) {
            updateData.last_interaction_at = new Date().toISOString();
        }

        const { data, error } = await supabase
            .from('contact_list_contacts')
            .update(updateData)
            .eq('contact_list_id', req.params.id)
            .in('id', contact_ids)
            .select();

        if (error) throw error;

        res.json({
            updated_count: data.length,
            contacts: data
        });
    } catch (error) {
        console.error('Error bulk updating contacts:', error);
        res.status(500).json({ error: 'Failed to bulk update contacts' });
    }
});

// ==================== EXPORT & STATS ====================

// GET /api/contact-lists/:id/export - Export as CSV/JSON
router.get('/:id/export', authenticateToken, async (req, res) => {
    try {
        const { format = 'csv' } = req.query;

        // Verify ownership
        const { data: contactList } = await supabase
            .from('contact_lists')
            .select('*')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (!contactList) {
            return res.status(404).json({ error: 'Contact list not found' });
        }

        // Fetch all contacts
        const { data: contacts, error } = await supabase
            .from('contact_list_contacts')
            .select('*')
            .eq('contact_list_id', req.params.id)
            .order('created_at', { ascending: false });

        if (error) throw error;

        if (format === 'json') {
            res.json({
                contact_list: contactList,
                contacts,
                exported_at: new Date().toISOString()
            });
        } else {
            // CSV format
            const headers = [
                'username',
                'display_name',
                'bio',
                'followers_count',
                'following_count',
                'is_verified',
                'quality_score',
                'priority',
                'engagement_level',
                'status',
                'tags',
                'notes',
                'created_at'
            ];

            const csvRows = [headers.join(',')];

            contacts.forEach(contact => {
                const row = headers.map(header => {
                    const value = contact[header];
                    if (Array.isArray(value)) return `"${value.join(';')}"`;
                    if (typeof value === 'string' && value.includes(',')) return `"${value}"`;
                    return value || '';
                });
                csvRows.push(row.join(','));
            });

            const csv = csvRows.join('\n');

            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename="${contactList.name.replace(/[^a-z0-9]/gi, '_')}_${Date.now()}.csv"`);
            res.send(csv);
        }
    } catch (error) {
        console.error('Error exporting contacts:', error);
        res.status(500).json({ error: 'Failed to export contacts' });
    }
});

// GET /api/contact-lists/stats - Get overall stats
router.get('/stats', authenticateToken, async (req, res) => {
    try {
        const { data: lists, error: listsError } = await supabase
            .from('contact_lists')
            .select('id')
            .eq('user_id', req.user.id);

        if (listsError) throw listsError;

        const listIds = lists.map(l => l.id);

        const { count: totalContacts } = await supabase
            .from('contact_list_contacts')
            .select('*', { count: 'exact', head: true })
            .in('contact_list_id', listIds);

        const { data: statusBreakdown } = await supabase
            .from('contact_list_contacts')
            .select('status')
            .in('contact_list_id', listIds);

        const stats = {
            total_lists: lists.length,
            total_contacts: totalContacts || 0,
            new_contacts: statusBreakdown?.filter(c => c.status === 'new').length || 0,
            contacted: statusBreakdown?.filter(c => c.status === 'contacted').length || 0,
            replied: statusBreakdown?.filter(c => c.status === 'replied').length || 0,
            converted: statusBreakdown?.filter(c => c.status === 'converted').length || 0,
        };

        res.json(stats);
    } catch (error) {
        console.error('Error fetching stats:', error);
        res.status(500).json({ error: 'Failed to fetch stats' });
    }
});

// GET /api/contact-lists/:id/stats - Get list-specific stats
router.get('/:id/stats', authenticateToken, async (req, res) => {
    try {
        // Verify ownership
        const { data: contactList } = await supabase
            .from('contact_lists')
            .select('*')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (!contactList) {
            return res.status(404).json({ error: 'Contact list not found' });
        }

        const { data: contacts } = await supabase
            .from('contact_list_contacts')
            .select('status, priority, quality_score, engagement_level')
            .eq('contact_list_id', req.params.id);

        const stats = {
            total_contacts: contacts.length,
            by_status: {
                new: contacts.filter(c => c.status === 'new').length,
                contacted: contacts.filter(c => c.status === 'contacted').length,
                replied: contacts.filter(c => c.status === 'replied').length,
                interested: contacts.filter(c => c.status === 'interested').length,
                converted: contacts.filter(c => c.status === 'converted').length,
                not_interested: contacts.filter(c => c.status === 'not_interested').length,
                unresponsive: contacts.filter(c => c.status === 'unresponsive').length,
            },
            by_priority: {
                low: contacts.filter(c => c.priority === 'low').length,
                medium: contacts.filter(c => c.priority === 'medium').length,
                high: contacts.filter(c => c.priority === 'high').length,
                urgent: contacts.filter(c => c.priority === 'urgent').length,
            },
            avg_quality_score: contacts.reduce((sum, c) => sum + (parseFloat(c.quality_score) || 0), 0) / (contacts.length || 1),
        };

        res.json(stats);
    } catch (error) {
        console.error('Error fetching list stats:', error);
        res.status(500).json({ error: 'Failed to fetch list stats' });
    }
});

// ==================== INTERACTIONS ====================

// GET /api/contact-lists/:id/contacts/:contactId/interactions - Get interaction timeline
router.get('/:id/contacts/:contactId/interactions', authenticateToken, async (req, res) => {
    try {
        // Verify ownership
        const { data: contact } = await supabase
            .from('contact_list_contacts')
            .select('*, contact_lists!inner(user_id)')
            .eq('id', req.params.contactId)
            .eq('contact_list_id', req.params.id)
            .single();

        if (!contact || contact.contact_lists.user_id !== req.user.id) {
            return res.status(404).json({ error: 'Contact not found' });
        }

        const { data: interactions, error } = await supabase
            .from('contact_interactions')
            .select('*')
            .eq('contact_id', req.params.contactId)
            .order('created_at', { ascending: false });

        if (error) throw error;

        res.json(interactions);
    } catch (error) {
        console.error('Error fetching interactions:', error);
        res.status(500).json({ error: 'Failed to fetch interactions' });
    }
});

// POST /api/contact-lists/:id/contacts/:contactId/interactions - Add note/interaction
router.post('/:id/contacts/:contactId/interactions', authenticateToken, async (req, res) => {
    try {
        const { interaction_type, content, metadata = {} } = req.body;

        if (!interaction_type) {
            return res.status(400).json({ error: 'interaction_type is required' });
        }

        // Verify ownership
        const { data: contact } = await supabase
            .from('contact_list_contacts')
            .select('*, contact_lists!inner(user_id)')
            .eq('id', req.params.contactId)
            .eq('contact_list_id', req.params.id)
            .single();

        if (!contact || contact.contact_lists.user_id !== req.user.id) {
            return res.status(404).json({ error: 'Contact not found' });
        }

        const { data: interaction, error } = await supabase
            .from('contact_interactions')
            .insert({
                contact_id: req.params.contactId,
                user_id: req.user.id,
                interaction_type,
                content,
                metadata
            })
            .select()
            .single();

        if (error) throw error;

        res.status(201).json(interaction);
    } catch (error) {
        console.error('Error adding interaction:', error);
        res.status(500).json({ error: 'Failed to add interaction' });
    }
});

export default router;
