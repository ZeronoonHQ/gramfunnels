import React, { useState, useEffect } from 'react';
import { X, Plus, Users, Check } from 'lucide-react';
import type { ContactList } from '../../utils/contactListsApi';
import { contactListsApi } from '../../utils/contactListsApi';
import { useToast } from '../../contexts/ToastContext';

interface AddToContactListModalProps {
    isOpen: boolean;
    onClose: () => void;
    selectedLeadIds: string[];
    scrapingCampaignId?: string;
    onSuccess?: () => void;
}

const PRESET_COLORS = [
    { name: 'Blue', value: '#1D9BF0' },
    { name: 'Green', value: '#00C853' },
    { name: 'Purple', value: '#9C27B0' },
    { name: 'Orange', value: '#FF9800' },
];

export const AddToContactListModal: React.FC<AddToContactListModalProps> = ({
    isOpen,
    onClose,
    selectedLeadIds,
    scrapingCampaignId,
    onSuccess,
}) => {
    const [mode, setMode] = useState<'existing' | 'new'>('existing');
    const [contactLists, setContactLists] = useState<ContactList[]>([]);
    const [selectedListId, setSelectedListId] = useState<string>('');
    const [newListName, setNewListName] = useState('');
    const [newListColor, setNewListColor] = useState('#1D9BF0');
    const [skipDuplicates, setSkipDuplicates] = useState(true);
    const [loading, setLoading] = useState(false);
    const toast = useToast();

    useEffect(() => {
        if (isOpen) {
            fetchContactLists();
        }
    }, [isOpen]);

    const fetchContactLists = async () => {
        try {
            const lists = await contactListsApi.getLists();
            setContactLists(lists);
            if (lists.length > 0 && !selectedListId) {
                setSelectedListId(lists[0].id);
            }
        } catch (error) {
            console.error('Error fetching contact lists:', error);
            toast.error('Failed to load contact lists');
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (mode === 'existing' && !selectedListId) {
            toast.error('Please select a contact list');
            return;
        }

        if (mode === 'new' && !newListName.trim()) {
            toast.error('Please enter a list name');
            return;
        }

        setLoading(true);
        try {
            const result = await contactListsApi.addFromScraping({
                name: mode === 'new' ? newListName.trim() : undefined,
                target_list_id: mode === 'existing' ? selectedListId : undefined,
                scraping_campaign_id: scrapingCampaignId,
                lead_ids: selectedLeadIds,
                skip_duplicates: skipDuplicates,
                color: mode === 'new' ? newListColor : undefined,
                icon: 'users',
            });

            toast.success(
                `Added ${result.contacts_added} contact${result.contacts_added !== 1 ? 's' : ''} to ${
                    mode === 'new' ? newListName : contactLists.find((l) => l.id === selectedListId)?.name
                }${result.contacts_skipped > 0 ? ` (${result.contacts_skipped} duplicates skipped)` : ''}`
            );

            // Reset form
            setNewListName('');
            setNewListColor('#1D9BF0');
            setMode('existing');

            onSuccess?.();
            onClose();
        } catch (error: any) {
            console.error('Error adding to contact list:', error);
            toast.error(error.message || 'Failed to add contacts to list');
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-2xl w-full max-w-lg mx-4 shadow-2xl">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-[#2A2A2A]">
                    <div>
                        <h2 className="text-xl font-bold text-[#F5F5F5]">Add to Contact List</h2>
                        <p className="text-sm text-[#808080] mt-1">
                            {selectedLeadIds.length} lead{selectedLeadIds.length !== 1 ? 's' : ''} selected
                        </p>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-1 hover:bg-[#2A2A2A] rounded-lg transition-colors"
                    >
                        <X size={20} className="text-[#808080]" />
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="p-6">
                    {/* Tabs */}
                    <div className="flex gap-2 mb-6">
                        <button
                            type="button"
                            onClick={() => setMode('existing')}
                            className={`flex-1 px-4 py-2 rounded-lg font-medium transition-colors ${
                                mode === 'existing'
                                    ? 'bg-[#0D47A1] text-white'
                                    : 'bg-[#2A2A2A] text-[#808080] hover:bg-[#333]'
                            }`}
                        >
                            <Users size={16} className="inline mr-2" />
                            Existing List
                        </button>
                        <button
                            type="button"
                            onClick={() => setMode('new')}
                            className={`flex-1 px-4 py-2 rounded-lg font-medium transition-colors ${
                                mode === 'new'
                                    ? 'bg-[#0D47A1] text-white'
                                    : 'bg-[#2A2A2A] text-[#808080] hover:bg-[#333]'
                            }`}
                        >
                            <Plus size={16} className="inline mr-2" />
                            New List
                        </button>
                    </div>

                    {/* Existing List Mode */}
                    {mode === 'existing' && (
                        <div className="mb-6">
                            <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                Select Contact List
                            </label>
                            {contactLists.length === 0 ? (
                                <div className="p-4 bg-[#121212] border border-[#2A2A2A] rounded-lg text-center">
                                    <p className="text-[#808080] text-sm mb-3">No contact lists yet</p>
                                    <button
                                        type="button"
                                        onClick={() => setMode('new')}
                                        className="text-[#0D47A1] text-sm hover:underline"
                                    >
                                        Create your first list
                                    </button>
                                </div>
                            ) : (
                                <select
                                    value={selectedListId}
                                    onChange={(e) => setSelectedListId(e.target.value)}
                                    className="w-full px-4 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1]"
                                >
                                    {contactLists.map((list) => (
                                        <option key={list.id} value={list.id}>
                                            {list.name} ({list.contact_count} contacts)
                                        </option>
                                    ))}
                                </select>
                            )}
                        </div>
                    )}

                    {/* New List Mode */}
                    {mode === 'new' && (
                        <>
                            <div className="mb-4">
                                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                    List Name <span className="text-[#EF4444]">*</span>
                                </label>
                                <input
                                    type="text"
                                    value={newListName}
                                    onChange={(e) => setNewListName(e.target.value)}
                                    placeholder="e.g., Campaign #1 Leads"
                                    className="w-full px-4 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1]"
                                    required={mode === 'new'}
                                />
                            </div>

                            <div className="mb-6">
                                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                    Color
                                </label>
                                <div className="flex gap-2">
                                    {PRESET_COLORS.map((color) => (
                                        <button
                                            key={color.value}
                                            type="button"
                                            onClick={() => setNewListColor(color.value)}
                                            className={`w-10 h-10 rounded-lg transition-all ${
                                                newListColor === color.value
                                                    ? 'ring-2 ring-white ring-offset-2 ring-offset-[#1E1E1E] scale-110'
                                                    : 'hover:scale-105'
                                            }`}
                                            style={{ backgroundColor: color.value }}
                                            title={color.name}
                                        />
                                    ))}
                                </div>
                            </div>
                        </>
                    )}

                    {/* Duplicate Handling */}
                    <div className="mb-6 p-4 bg-[#121212] border border-[#2A2A2A] rounded-lg">
                        <label className="flex items-start gap-3 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={skipDuplicates}
                                onChange={(e) => setSkipDuplicates(e.target.checked)}
                                className="mt-1 w-4 h-4 rounded bg-[#2A2A2A] border-[#3A3A3A] text-[#0D47A1] focus:ring-[#0D47A1] focus:ring-offset-0"
                            />
                            <div>
                                <div className="text-sm font-medium text-[#F5F5F5]">
                                    Skip duplicates
                                </div>
                                <div className="text-xs text-[#808080] mt-1">
                                    Don't add contacts that are already in this list
                                </div>
                            </div>
                        </label>
                    </div>

                    {/* Summary */}
                    <div className="mb-6 p-4 bg-[#0D47A1]/10 border border-[#0D47A1]/30 rounded-lg">
                        <div className="text-sm text-[#F5F5F5]">
                            <div className="flex items-center gap-2 mb-2">
                                <Check size={16} className="text-[#0D47A1]" />
                                <span className="font-medium">Ready to add:</span>
                            </div>
                            <ul className="ml-6 space-y-1 text-[#B0B0B0]">
                                <li>• {selectedLeadIds.length} lead{selectedLeadIds.length !== 1 ? 's' : ''}</li>
                                <li>
                                    • To:{' '}
                                    {mode === 'existing'
                                        ? contactLists.find((l) => l.id === selectedListId)?.name || 'Select a list'
                                        : newListName || 'New list'}
                                </li>
                                <li>• Duplicates: {skipDuplicates ? 'Skip' : 'Allow'}</li>
                            </ul>
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 px-4 py-2 bg-[#2A2A2A] hover:bg-[#333] text-[#F5F5F5] rounded-lg transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={
                                loading ||
                                (mode === 'existing' && !selectedListId) ||
                                (mode === 'new' && !newListName.trim())
                            }
                            className="flex-1 px-4 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {loading ? 'Adding...' : 'Add to List'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
