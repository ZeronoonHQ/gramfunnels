// Contact Lists API Client
// TypeScript types and API functions for contact list management

import { supabase } from '../lib/supabase';

export interface ContactList {
    id: string;
    user_id: string;
    name: string;
    description: string | null;
    contact_count: number;
    color: string;
    icon: string;
    is_favorite: boolean;
    sort_order: number;
    created_at: string;
    updated_at: string;
    last_contact_added_at: string | null;
    stats?: {
        new_count: number;
        contacted_count: number;
        replied_count: number;
        converted_count: number;
        interested_count: number;
    };
}

export interface Contact {
    id: string;
    contact_list_id: string;
    username: string;
    platform_id: string | null;
    platform_username: string;
    profile_data: Record<string, any>;
    display_name: string | null;
    bio: string | null;
    profile_image_url: string | null;
    followers_count: number;
    following_count: number;
    is_verified: boolean;
    tags: string[];
    notes: string | null;
    quality_score: number;
    priority: 'low' | 'medium' | 'high' | 'urgent';
    engagement_level: 'unknown' | 'cold' | 'warm' | 'hot' | 'active';
    status: 'new' | 'contacted' | 'replied' | 'interested' | 'converted' | 'not_interested' | 'unresponsive';
    interaction_history: {
        messages_sent: number;
        messages_received: number;
        last_message_sent_at: string | null;
        last_message_received_at: string | null;
        reply_rate: number;
        campaigns: any[];
    };
    source_campaign_id: string | null;
    source_type: string | null;
    first_added_at: string;
    last_interaction_at: string | null;
    created_at: string;
    updated_at: string;
}

export interface ContactInteraction {
    id: string;
    contact_id: string;
    user_id: string;
    interaction_type: 'message_sent' | 'message_received' | 'note_added' | 'tag_added' | 'status_changed' | 'campaign_added' | 'profile_updated' | 'contact_added';
    content: string | null;
    metadata: Record<string, any>;
    created_at: string;
}

export interface ContactStats {
    total_contacts: number;
    by_status: {
        new: number;
        contacted: number;
        replied: number;
        interested: number;
        converted: number;
        not_interested: number;
        unresponsive: number;
    };
    by_priority: {
        low: number;
        medium: number;
        high: number;
        urgent: number;
    };
    avg_quality_score: number;
}

export interface OverallStats {
    total_lists: number;
    total_contacts: number;
    new_contacts: number;
    contacted: number;
    replied: number;
    converted: number;
}

export interface PaginationParams {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    priority?: string;
    tags?: string;
}

export interface PaginatedResponse<T> {
    contacts: T[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}

// API Client Class using Supabase directly
class ContactListsAPI {
    // ==================== CONTACT LISTS MANAGEMENT ====================

    async getLists(): Promise<ContactList[]> {
        const { data, error } = await supabase
            .from('contact_lists')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) throw new Error(error.message);
        return data || [];
    }

    async getList(id: string): Promise<ContactList> {
        const { data, error } = await supabase
            .from('contact_lists')
            .select('*')
            .eq('id', id)
            .single();

        if (error) throw new Error(error.message);
        return data;
    }

    async createList(data: {
        name: string;
        description?: string;
        color?: string;
        icon?: string;
        is_favorite?: boolean;
    }): Promise<ContactList> {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('Not authenticated');

        const { data: newList, error } = await supabase
            .from('contact_lists')
            .insert({
                user_id: user.id,
                name: data.name,
                description: data.description || null,
                color: data.color || '#1D9BF0',
                icon: data.icon || 'users',
                is_favorite: data.is_favorite || false,
            })
            .select()
            .single();

        if (error) throw new Error(error.message);
        return newList;
    }

    async updateList(id: string, data: Partial<ContactList>): Promise<ContactList> {
        const { data: updatedList, error } = await supabase
            .from('contact_lists')
            .update(data)
            .eq('id', id)
            .select()
            .single();

        if (error) throw new Error(error.message);
        return updatedList;
    }

    async deleteList(id: string): Promise<{ success: boolean; message: string }> {
        const { error } = await supabase
            .from('contact_lists')
            .delete()
            .eq('id', id);

        if (error) throw new Error(error.message);
        return { success: true, message: 'Contact list deleted successfully' };
    }

    async toggleFavorite(id: string, is_favorite: boolean): Promise<ContactList> {
        return this.updateList(id, { is_favorite });
    }

    // ==================== CONTACTS MANAGEMENT ====================

    async getContacts(
        listId: string,
        params?: PaginationParams
    ): Promise<PaginatedResponse<Contact>> {
        const page = params?.page || 1;
        const limit = params?.limit || 50;
        const offset = (page - 1) * limit;

        let query = supabase
            .from('contact_list_contacts')
            .select('*', { count: 'exact' })
            .eq('contact_list_id', listId);

        // Apply filters
        if (params?.search) {
            query = query.or(`username.ilike.%${params.search}%,display_name.ilike.%${params.search}%,bio.ilike.%${params.search}%`);
        }
        if (params?.status) {
            query = query.eq('status', params.status);
        }
        if (params?.priority) {
            query = query.eq('priority', params.priority);
        }

        // Pagination
        query = query.range(offset, offset + limit - 1);
        query = query.order('created_at', { ascending: false });

        const { data, error, count } = await query;

        if (error) throw new Error(error.message);

        return {
            contacts: data || [],
            pagination: {
                page,
                limit,
                total: count || 0,
                totalPages: Math.ceil((count || 0) / limit),
            },
        };
    }

    async addContacts(listId: string, contacts: Partial<Contact>[]): Promise<{
        contacts: Contact[];
        count: number;
    }> {
        const contactsWithListId = contacts.map(c => ({
            ...c,
            contact_list_id: listId,
        }));

        const { data, error } = await supabase
            .from('contact_list_contacts')
            .insert(contactsWithListId)
            .select();

        if (error) throw new Error(error.message);

        return {
            contacts: data || [],
            count: data?.length || 0,
        };
    }

    async updateContact(
        listId: string,
        contactId: string,
        data: Partial<Contact>
    ): Promise<Contact> {
        const { data: updatedContact, error } = await supabase
            .from('contact_list_contacts')
            .update(data)
            .eq('id', contactId)
            .eq('contact_list_id', listId)
            .select()
            .single();

        if (error) throw new Error(error.message);
        return updatedContact;
    }

    async deleteContact(listId: string, contactId: string): Promise<{ success: boolean; message: string }> {
        const { error } = await supabase
            .from('contact_list_contacts')
            .delete()
            .eq('id', contactId)
            .eq('contact_list_id', listId);

        if (error) throw new Error(error.message);
        return { success: true, message: 'Contact deleted successfully' };
    }

    // ==================== BULK OPERATIONS ====================

    async addFromScraping(data: {
        name?: string;
        target_list_id?: string;
        scraping_campaign_id?: string;
        lead_ids: string[];
        skip_duplicates?: boolean;
        color?: string;
        icon?: string;
    }): Promise<{
        contact_list_id: string;
        contacts_added: number;
        contacts_skipped: number;
        contacts?: Contact[];
    }> {
        // Get auth token from Supabase session
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;

        if (!token) {
            throw new Error('Not authenticated');
        }

        // Call backend API endpoint which handles all the duplicate logic
        const response = await fetch(`${import.meta.env.VITE_MY_API_URL}/contact-lists/from-scraping`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`,
            },
            credentials: 'include',
            body: JSON.stringify(data),
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to add contacts from scraping');
        }

        return response.json();
    }

    async bulkUpdateContacts(
        listId: string,
        contact_ids: string[],
        updates: Partial<Contact>
    ): Promise<{
        updated_count: number;
        contacts: Contact[];
    }> {
        const { data, error } = await supabase
            .from('contact_list_contacts')
            .update(updates)
            .eq('contact_list_id', listId)
            .in('id', contact_ids)
            .select();

        if (error) throw new Error(error.message);

        return {
            updated_count: data?.length || 0,
            contacts: data || [],
        };
    }

    // ==================== EXPORT & STATS ====================

    async exportList(id: string, format: 'csv' | 'json' = 'csv'): Promise<any> {
        // Get all contacts for this list
        const { data: contacts, error } = await supabase
            .from('contact_list_contacts')
            .select('*')
            .eq('contact_list_id', id)
            .order('created_at', { ascending: false });

        if (error) throw new Error(error.message);

        if (format === 'json') {
            return contacts;
        } else {
            // Convert to CSV
            if (!contacts || contacts.length === 0) {
                return new Blob(['No contacts to export'], { type: 'text/csv' });
            }

            const headers = ['username', 'display_name', 'bio', 'followers_count', 'following_count', 'is_verified', 'quality_score', 'status', 'priority', 'tags', 'notes', 'created_at'];
            const csvRows = [headers.join(',')];

            contacts.forEach(contact => {
                const row = headers.map(header => {
                    const value = contact[header];
                    if (header === 'tags') return Array.isArray(value) ? `"${value.join(';')}"` : '""';
                    if (value === null || value === undefined) return '';
                    if (typeof value === 'string' && value.includes(',')) return `"${value}"`;
                    return value;
                });
                csvRows.push(row.join(','));
            });

            return new Blob([csvRows.join('\n')], { type: 'text/csv' });
        }
    }

    async getOverallStats(): Promise<OverallStats> {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('Not authenticated');

        // Get list count
        const { count: listCount } = await supabase
            .from('contact_lists')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', user.id);

        // Get contact counts
        const { data: lists } = await supabase
            .from('contact_lists')
            .select('contact_count')
            .eq('user_id', user.id);

        const totalContacts = lists?.reduce((sum, list) => sum + (list.contact_count || 0), 0) || 0;

        // Get status counts (approximation - would need to query all contacts for exact counts)
        const { data: allContacts } = await supabase
            .from('contact_list_contacts')
            .select('status, contact_list_id')
            .in('contact_list_id', lists?.map(l => l.id) || []);

        const newContacts = allContacts?.filter(c => c.status === 'new').length || 0;
        const contacted = allContacts?.filter(c => c.status === 'contacted').length || 0;
        const replied = allContacts?.filter(c => c.status === 'replied').length || 0;
        const converted = allContacts?.filter(c => c.status === 'converted').length || 0;

        return {
            total_lists: listCount || 0,
            total_contacts: totalContacts,
            new_contacts: newContacts,
            contacted,
            replied,
            converted,
        };
    }

    async getListStats(id: string): Promise<ContactStats> {
        const { data: contacts, error } = await supabase
            .from('contact_list_contacts')
            .select('status, priority, quality_score')
            .eq('contact_list_id', id);

        if (error) throw new Error(error.message);

        const stats: ContactStats = {
            total_contacts: contacts?.length || 0,
            by_status: {
                new: 0,
                contacted: 0,
                replied: 0,
                interested: 0,
                converted: 0,
                not_interested: 0,
                unresponsive: 0,
            },
            by_priority: {
                low: 0,
                medium: 0,
                high: 0,
                urgent: 0,
            },
            avg_quality_score: 0,
        };

        if (contacts && contacts.length > 0) {
            let totalQuality = 0;
            contacts.forEach(contact => {
                if (contact.status) stats.by_status[contact.status]++;
                if (contact.priority) stats.by_priority[contact.priority]++;
                totalQuality += contact.quality_score || 0;
            });
            stats.avg_quality_score = totalQuality / contacts.length;
        }

        return stats;
    }

    // ==================== INTERACTIONS ====================

    async getContactInteractions(
        listId: string,
        contactId: string
    ): Promise<ContactInteraction[]> {
        const { data, error } = await supabase
            .from('contact_interactions')
            .select('*')
            .eq('contact_id', contactId)
            .order('created_at', { ascending: false });

        if (error) throw new Error(error.message);
        return data || [];
    }

    async addContactInteraction(
        listId: string,
        contactId: string,
        data: {
            interaction_type: ContactInteraction['interaction_type'];
            content?: string;
            metadata?: Record<string, any>;
        }
    ): Promise<ContactInteraction> {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('Not authenticated');

        const { data: interaction, error } = await supabase
            .from('contact_interactions')
            .insert({
                contact_id: contactId,
                user_id: user.id,
                interaction_type: data.interaction_type,
                content: data.content || null,
                metadata: data.metadata || {},
            })
            .select()
            .single();

        if (error) throw new Error(error.message);
        return interaction;
    }

    // ==================== HELPER METHODS ====================

    downloadCSV(blob: Blob, filename: string) {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
    }

    async exportAndDownload(listId: string, listName: string, format: 'csv' | 'json' = 'csv') {
        const result = await this.exportList(listId, format);

        if (format === 'csv') {
            const filename = `${listName.replace(/[^a-z0-9]/gi, '_')}_${Date.now()}.csv`;
            this.downloadCSV(result, filename);
        } else {
            const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
            const filename = `${listName.replace(/[^a-z0-9]/gi, '_')}_${Date.now()}.json`;
            this.downloadCSV(blob, filename);
        }
    }
}

// Export class and singleton instance
export { ContactListsAPI };
export const contactListsApi = new ContactListsAPI();
