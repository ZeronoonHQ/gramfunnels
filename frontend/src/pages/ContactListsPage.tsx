import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, ArrowLeft, Search, Filter, Download, RefreshCw } from 'lucide-react';
import type { ContactList, OverallStats } from '../utils/contactListsApi';
import { contactListsApi } from '../utils/contactListsApi';
import { ContactListGrid } from '../components/contact-lists/ContactListGrid';
import { CreateContactListModal } from '../components/contact-lists/CreateContactListModal';
import { useToast } from '../contexts/ToastContext';

export const ContactListsPage: React.FC = () => {
    const navigate = useNavigate();
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [contactLists, setContactLists] = useState<ContactList[]>([]);
    const [stats, setStats] = useState<OverallStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const toast = useToast();

    // Fetch contact lists on mount
    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            setRefreshing(true);
            const [lists, statsData] = await Promise.all([
                contactListsApi.getLists(),
                contactListsApi.getOverallStats()
            ]);
            setContactLists(lists);
            setStats(statsData);
        } catch (error) {
            console.error('Error fetching contact lists:', error);
            toast.error('Failed to load contact lists');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const handleCreateList = async (data: {
        name: string;
        description?: string;
        color?: string;
        icon?: string;
    }) => {
        try {
            await contactListsApi.createList(data);
            toast.success('Contact list created successfully');
            setShowCreateModal(false);
            fetchData();
        } catch (error) {
            console.error('Error creating list:', error);
            toast.error('Failed to create contact list');
        }
    };

    const handleDeleteList = async (listId: string) => {
        if (!confirm('Are you sure you want to delete this contact list? All contacts in this list will be removed.')) {
            return;
        }

        try {
            await contactListsApi.deleteList(listId);
            toast.success('Contact list deleted successfully');
            fetchData();
        } catch (error) {
            console.error('Error deleting list:', error);
            toast.error('Failed to delete contact list');
        }
    };

    const handleToggleFavorite = async (listId: string, is_favorite: boolean) => {
        try {
            await contactListsApi.toggleFavorite(listId, !is_favorite);
            fetchData();
        } catch (error) {
            console.error('Error toggling favorite:', error);
            toast.error('Failed to update favorite status');
        }
    };

    const handleExportAll = async () => {
        try {
            // Export all lists as JSON
            const allData = {
                lists: contactLists,
                stats,
                exported_at: new Date().toISOString()
            };
            const blob = new Blob([JSON.stringify(allData, null, 2)], { type: 'application/json' });
            contactListsApi.downloadCSV(blob, `all_contact_lists_${Date.now()}.json`);
            showToast('Contact lists exported successfully', 'success');
        } catch (error) {
            console.error('Error exporting lists:', error);
            showToast('Failed to export contact lists', 'error');
        }
    };

    // Main grid view
    return (
        <div className="flex flex-col">
            {/* Action Buttons */}
            <div className="flex justify-end items-center mb-6">
                <div className="flex items-center gap-3">
                    <button
                        onClick={fetchData}
                        disabled={refreshing}
                        className="px-4 py-2 bg-[#2A2A2A] hover:bg-[#333] text-[#F5F5F5] rounded-lg flex items-center gap-2 transition-colors"
                    >
                        <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
                        Refresh
                    </button>

                    <button
                        onClick={handleExportAll}
                        className="px-4 py-2 bg-[#2A2A2A] hover:bg-[#333] text-[#F5F5F5] rounded-lg flex items-center gap-2 transition-colors"
                    >
                        <Download size={16} />
                        Export All
                    </button>

                    <button
                        onClick={() => setShowCreateModal(true)}
                        className="px-4 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg flex items-center gap-2 transition-colors"
                    >
                        <Plus size={16} />
                        New Contact List
                    </button>
                </div>
            </div>

            {/* Stats Overview */}
            {stats && (
                <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
                    <div className="bg-[#121212] border border-[#2A2A2A] rounded-xl p-4">
                        <div className="text-[#808080] text-xs uppercase tracking-wide mb-1">Total Lists</div>
                        <div className="text-2xl font-bold text-[#F5F5F5]">{stats.total_lists}</div>
                    </div>
                    <div className="bg-[#121212] border border-[#2A2A2A] rounded-xl p-4">
                        <div className="text-[#808080] text-xs uppercase tracking-wide mb-1">Total Contacts</div>
                        <div className="text-2xl font-bold text-[#F5F5F5]">{stats.total_contacts}</div>
                    </div>
                    <div className="bg-[#121212] border border-[#2A2A2A] rounded-xl p-4">
                        <div className="text-[#808080] text-xs uppercase tracking-wide mb-1">New</div>
                        <div className="text-2xl font-bold text-[#3B82F6]">{stats.new_contacts}</div>
                    </div>
                    <div className="bg-[#121212] border border-[#2A2A2A] rounded-xl p-4">
                        <div className="text-[#808080] text-xs uppercase tracking-wide mb-1">Contacted</div>
                        <div className="text-2xl font-bold text-[#FACC15]">{stats.contacted}</div>
                    </div>
                    <div className="bg-[#121212] border border-[#2A2A2A] rounded-xl p-4">
                        <div className="text-[#808080] text-xs uppercase tracking-wide mb-1">Converted</div>
                        <div className="text-2xl font-bold text-[#00C853]">{stats.converted}</div>
                    </div>
                </div>
            )}

            {/* Contact Lists Grid */}
            {loading ? (
                <div className="flex items-center justify-center h-64">
                    <RefreshCw className="animate-spin text-[#0D47A1]" size={32} />
                </div>
            ) : (
                <ContactListGrid
                    lists={contactLists}
                    onSelectList={(listId) => navigate(`/dashboard/contact-lists/${listId}`)}
                    onDeleteList={handleDeleteList}
                    onToggleFavorite={handleToggleFavorite}
                    onRefresh={fetchData}
                />
            )}

            {/* Create Modal */}
            <CreateContactListModal
                isOpen={showCreateModal}
                onClose={() => setShowCreateModal(false)}
                onSubmit={handleCreateList}
            />
        </div>
    );
};

export default ContactListsPage;
