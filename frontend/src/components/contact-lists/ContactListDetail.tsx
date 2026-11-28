import React, { useState, useEffect } from 'react';
import {
    ArrowLeft,
    Search,
    Filter,
    Download,
    RefreshCw,
    Edit3,
    Trash2,
    Tag,
    Star,
    CheckSquare,
    Square,
    MoreVertical,
    User,
    UserPlus,
    Upload
} from 'lucide-react';
import type { Contact, ContactList, ContactStats } from '../../utils/contactListsApi';
import { contactListsApi } from '../../utils/contactListsApi';
import { useToast } from '../../contexts/ToastContext';
import { AddManualContactModal } from './AddManualContactModal';
import { BulkImportContactsModal } from './BulkImportContactsModal';

interface ContactListDetailProps {
    listId: string;
    onBack: () => void;
    onRefresh: () => void;
}

const STATUS_COLORS = {
    new: { bg: 'bg-blue-500/10', text: 'text-blue-500', label: 'New' },
    contacted: { bg: 'bg-yellow-500/10', text: 'text-yellow-500', label: 'Contacted' },
    replied: { bg: 'bg-green-500/10', text: 'text-green-500', label: 'Replied' },
    interested: { bg: 'bg-emerald-500/10', text: 'text-emerald-500', label: 'Interested' },
    converted: { bg: 'bg-green-600/10', text: 'text-green-600', label: 'Converted' },
    not_interested: { bg: 'bg-red-500/10', text: 'text-red-500', label: 'Not Interested' },
    unresponsive: { bg: 'bg-gray-500/10', text: 'text-gray-500', label: 'Unresponsive' },
};

const PRIORITY_COLORS = {
    low: { bg: 'bg-gray-500/10', text: 'text-gray-500', label: 'Low' },
    medium: { bg: 'bg-blue-500/10', text: 'text-blue-500', label: 'Medium' },
    high: { bg: 'bg-orange-500/10', text: 'text-orange-500', label: 'High' },
    urgent: { bg: 'bg-red-500/10', text: 'text-red-500', label: 'Urgent' },
};

export const ContactListDetail: React.FC<ContactListDetailProps> = ({
    listId,
    onBack,
    onRefresh,
}) => {
    const [list, setList] = useState<ContactList | null>(null);
    const [contacts, setContacts] = useState<Contact[]>([]);
    const [stats, setStats] = useState<ContactStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [selectedContacts, setSelectedContacts] = useState<Set<string>>(new Set());
    const [isManualContactModalOpen, setIsManualContactModalOpen] = useState(false);
    const [isBulkImportModalOpen, setIsBulkImportModalOpen] = useState(false);

    // Filters
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [priorityFilter, setPriorityFilter] = useState('');

    // Pagination
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);

    const toast = useToast();

    useEffect(() => {
        fetchData();
    }, [listId, page, search, statusFilter, priorityFilter]);

    const fetchData = async () => {
        try {
            setLoading(true);
            const [listData, contactsData, statsData] = await Promise.all([
                contactListsApi.getList(listId),
                contactListsApi.getContacts(listId, {
                    page,
                    limit: 50,
                    search,
                    status: statusFilter,
                    priority: priorityFilter,
                }),
                contactListsApi.getListStats(listId),
            ]);

            setList(listData);
            setContacts(contactsData.contacts);
            setTotalPages(contactsData.pagination.totalPages);
            setStats(statsData);
        } catch (error) {
            console.error('Error fetching contact list detail:', error);
            toast.error('Failed to load contact list');
        } finally {
            setLoading(false);
        }
    };

    const handleSelectAll = () => {
        if (selectedContacts.size === contacts.length) {
            setSelectedContacts(new Set());
        } else {
            setSelectedContacts(new Set(contacts.map((c) => c.id)));
        }
    };

    const handleSelectContact = (contactId: string) => {
        const newSelected = new Set(selectedContacts);
        if (newSelected.has(contactId)) {
            newSelected.delete(contactId);
        } else {
            newSelected.add(contactId);
        }
        setSelectedContacts(newSelected);
    };

    const handleBulkUpdateStatus = async (status: Contact['status']) => {
        if (selectedContacts.size === 0) return;

        try {
            await contactListsApi.bulkUpdateContacts(listId, Array.from(selectedContacts), { status });
            toast.success(`Updated ${selectedContacts.size} contacts`);
            setSelectedContacts(new Set());
            fetchData();
        } catch (error) {
            console.error('Error bulk updating contacts:', error);
            toast.error('Failed to update contacts');
        }
    };

    const handleBulkDelete = async () => {
        if (selectedContacts.size === 0) return;

        if (!confirm(`Are you sure you want to remove ${selectedContacts.size} contacts from this list?`)) {
            return;
        }

        try {
            await Promise.all(
                Array.from(selectedContacts).map((id) => contactListsApi.deleteContact(listId, id))
            );
            toast.success(`Removed ${selectedContacts.size} contacts`);
            setSelectedContacts(new Set());
            fetchData();
            onRefresh();
        } catch (error) {
            console.error('Error deleting contacts:', error);
            toast.error('Failed to delete contacts');
        }
    };

    const handleExport = async () => {
        if (!list) return;
        try {
            await contactListsApi.exportAndDownload(list.id, list.name, 'csv');
            toast.success('Contact list exported successfully');
        } catch (error) {
            console.error('Error exporting list:', error);
            toast.error('Failed to export contact list');
        }
    };

    const getQualityScoreColor = (score: number) => {
        if (score >= 80) return 'text-[#00C853]';
        if (score >= 60) return 'text-[#0D47A1]';
        if (score >= 40) return 'text-[#FACC15]';
        return 'text-[#EF4444]';
    };

    if (!list) {
        return (
            <div className="flex items-center justify-center h-full">
                <RefreshCw className="animate-spin text-[#0D47A1]" size={32} />
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col bg-[#1E1E1E]">
            {/* Header */}
            <div className="p-6 border-b border-[#2A2A2A]">
                <div className="flex items-center gap-4 mb-4">
                    <button
                        onClick={onBack}
                        className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors"
                    >
                        <ArrowLeft size={20} className="text-[#F5F5F5]" />
                    </button>
                    <div
                        className="w-12 h-12 rounded-full flex items-center justify-center"
                        style={{ backgroundColor: `${list.color}20` }}
                    >
                        <User size={24} style={{ color: list.color }} />
                    </div>
                    <div className="flex-1">
                        <h1 className="text-2xl font-bold text-[#F5F5F5]">{list.name}</h1>
                        {list.description && (
                            <p className="text-sm text-[#808080] mt-1">{list.description}</p>
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setIsBulkImportModalOpen(true)}
                            className="px-4 py-2 bg-[#00C853] hover:bg-[#00B050] text-white rounded-lg flex items-center gap-2"
                        >
                            <Upload size={16} />
                            Bulk Import
                        </button>
                        <button
                            onClick={() => setIsManualContactModalOpen(true)}
                            className="px-4 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg flex items-center gap-2 text-sm font-medium transition-colors duration-150"
                        >
                            <UserPlus size={16} />
                            Add Contact
                        </button>
                        <button
                            onClick={fetchData}
                            className="px-4 py-2 bg-[#2A2A2A] hover:bg-[#333] text-[#F5F5F5] rounded-lg flex items-center gap-2"
                        >
                            <RefreshCw size={16} />
                            Refresh
                        </button>
                        <button
                            onClick={handleExport}
                            className="px-4 py-2 bg-[#2A2A2A] hover:bg-[#333] text-[#F5F5F5] rounded-lg flex items-center gap-2"
                        >
                            <Download size={16} />
                            Export
                        </button>
                    </div>
                </div>

                {/* Stats */}
                {stats && (
                    <div className="grid grid-cols-6 gap-4">
                        <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-3">
                            <div className="text-xs text-[#808080] mb-1">Total</div>
                            <div className="text-xl font-bold text-[#F5F5F5]">{stats.total_contacts}</div>
                        </div>
                        <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-3">
                            <div className="text-xs text-[#808080] mb-1">New</div>
                            <div className="text-xl font-bold text-[#3B82F6]">{stats.by_status.new}</div>
                        </div>
                        <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-3">
                            <div className="text-xs text-[#808080] mb-1">Contacted</div>
                            <div className="text-xl font-bold text-[#FACC15]">{stats.by_status.contacted}</div>
                        </div>
                        <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-3">
                            <div className="text-xs text-[#808080] mb-1">Replied</div>
                            <div className="text-xl font-bold text-[#10B981]">{stats.by_status.replied}</div>
                        </div>
                        <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-3">
                            <div className="text-xs text-[#808080] mb-1">Converted</div>
                            <div className="text-xl font-bold text-[#00C853]">{stats.by_status.converted}</div>
                        </div>
                        <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-3">
                            <div className="text-xs text-[#808080] mb-1">Avg Score</div>
                            <div className={`text-xl font-bold ${getQualityScoreColor(stats.avg_quality_score)}`}>
                                {stats.avg_quality_score.toFixed(0)}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Filters & Bulk Actions */}
            <div className="p-6 border-b border-[#2A2A2A]">
                <div className="flex items-center gap-4">
                    {/* Search */}
                    <div className="flex-1 relative">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#808080]" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setPage(1);
                            }}
                            placeholder="Search contacts..."
                            className="w-full pl-10 pr-4 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1]"
                        />
                    </div>

                    {/* Status Filter */}
                    <select
                        value={statusFilter}
                        onChange={(e) => {
                            setStatusFilter(e.target.value);
                            setPage(1);
                        }}
                        className="px-4 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1]"
                    >
                        <option value="">All Status</option>
                        {Object.entries(STATUS_COLORS).map(([key, { label }]) => (
                            <option key={key} value={key}>{label}</option>
                        ))}
                    </select>

                    {/* Priority Filter */}
                    <select
                        value={priorityFilter}
                        onChange={(e) => {
                            setPriorityFilter(e.target.value);
                            setPage(1);
                        }}
                        className="px-4 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1]"
                    >
                        <option value="">All Priority</option>
                        {Object.entries(PRIORITY_COLORS).map(([key, { label }]) => (
                            <option key={key} value={key}>{label}</option>
                        ))}
                    </select>
                </div>

                {/* Bulk Actions */}
                {selectedContacts.size > 0 && (
                    <div className="mt-4 p-4 bg-[#0D47A1]/10 border border-[#0D47A1]/30 rounded-lg flex items-center justify-between">
                        <span className="text-[#F5F5F5] font-medium">
                            {selectedContacts.size} contact{selectedContacts.size !== 1 ? 's' : ''} selected
                        </span>
                        <div className="flex items-center gap-2">
                            <select
                                onChange={(e) => {
                                    if (e.target.value) {
                                        handleBulkUpdateStatus(e.target.value as Contact['status']);
                                        e.target.value = '';
                                    }
                                }}
                                className="px-3 py-1.5 bg-[#121212] border border-[#2A2A2A] rounded-lg text-sm text-[#F5F5F5]"
                            >
                                <option value="">Update Status</option>
                                {Object.entries(STATUS_COLORS).map(([key, { label }]) => (
                                    <option key={key} value={key}>{label}</option>
                                ))}
                            </select>
                            <button
                                onClick={handleBulkDelete}
                                className="px-3 py-1.5 bg-[#EF4444] hover:bg-[#DC2626] text-white rounded-lg text-sm flex items-center gap-2"
                            >
                                <Trash2 size={14} />
                                Remove
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Contacts Table */}
            <div className="flex-1 overflow-auto p-6">
                {loading ? (
                    <div className="flex items-center justify-center h-64">
                        <RefreshCw className="animate-spin text-[#0D47A1]" size={32} />
                    </div>
                ) : contacts.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-64">
                        <User size={48} className="text-[#808080] mb-4" />
                        <h3 className="text-lg font-semibold text-[#F5F5F5] mb-2">No Contacts Found</h3>
                        <p className="text-sm text-[#808080]">
                            {search || statusFilter || priorityFilter
                                ? 'Try adjusting your filters'
                                : 'Add contacts from scraping campaigns'}
                        </p>
                    </div>
                ) : (
                    <div className="bg-[#121212] border border-[#2A2A2A] rounded-xl overflow-hidden">
                        <table className="w-full">
                            <thead className="bg-[#1A1A1A]">
                                <tr>
                                    <th className="p-4 text-left">
                                        <button onClick={handleSelectAll}>
                                            {selectedContacts.size === contacts.length ? (
                                                <CheckSquare size={18} className="text-[#0D47A1]" />
                                            ) : (
                                                <Square size={18} className="text-[#808080]" />
                                            )}
                                        </button>
                                    </th>
                                    <th className="p-4 text-left text-xs uppercase tracking-wide text-[#808080]">Contact</th>
                                    <th className="p-4 text-left text-xs uppercase tracking-wide text-[#808080]">Followers</th>
                                    <th className="p-4 text-left text-xs uppercase tracking-wide text-[#808080]">Quality</th>
                                    <th className="p-4 text-left text-xs uppercase tracking-wide text-[#808080]">Priority</th>
                                    <th className="p-4 text-left text-xs uppercase tracking-wide text-[#808080]">Status</th>
                                    <th className="p-4 text-left text-xs uppercase tracking-wide text-[#808080]">Tags</th>
                                    <th className="p-4 text-left text-xs uppercase tracking-wide text-[#808080]">Added</th>
                                </tr>
                            </thead>
                            <tbody>
                                {contacts.map((contact) => (
                                    <tr
                                        key={contact.id}
                                        className="border-t border-[#2A2A2A] hover:bg-[#1A1A1A] transition-colors"
                                    >
                                        <td className="p-4">
                                            <button onClick={() => handleSelectContact(contact.id)}>
                                                {selectedContacts.has(contact.id) ? (
                                                    <CheckSquare size={18} className="text-[#0D47A1]" />
                                                ) : (
                                                    <Square size={18} className="text-[#808080]" />
                                                )}
                                            </button>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex items-center gap-3">
                                                <img
                                                    src={
                                                        contact.profile_image_url ||
                                                        contact.profile_data?.raw?.profile_picture_url ||
                                                        contact.profile_data?.profileImage ||
                                                        `https://ui-avatars.com/api/?name=${encodeURIComponent(contact.username)}&background=0D47A1&color=fff`
                                                    }
                                                    alt={contact.username}
                                                    className="w-10 h-10 rounded-full object-cover bg-[#2A2A2A]"
                                                    onError={(e) => {
                                                        e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(contact.username)}&background=0D47A1&color=fff`;
                                                    }}
                                                />
                                                <div>
                                                    <div className="font-medium text-[#F5F5F5] flex items-center gap-1">
                                                        {contact.display_name || contact.username}
                                                        {contact.is_verified && (
                                                            <span className="text-[#1D9BF0]">✓</span>
                                                        )}
                                                    </div>
                                                    <div className="text-sm text-[#808080]">@{contact.username}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-4 text-[#F5F5F5]">
                                            {contact.followers_count.toLocaleString()}
                                        </td>
                                        <td className="p-4">
                                            <span className={`font-bold ${getQualityScoreColor(contact.quality_score)}`}>
                                                {contact.quality_score.toFixed(0)}
                                            </span>
                                        </td>
                                        <td className="p-4">
                                            <span
                                                className={`px-2 py-1 rounded-full text-xs font-medium ${
                                                    PRIORITY_COLORS[contact.priority].bg
                                                } ${PRIORITY_COLORS[contact.priority].text}`}
                                            >
                                                {PRIORITY_COLORS[contact.priority].label}
                                            </span>
                                        </td>
                                        <td className="p-4">
                                            <span
                                                className={`px-2 py-1 rounded-full text-xs font-medium ${
                                                    STATUS_COLORS[contact.status].bg
                                                } ${STATUS_COLORS[contact.status].text}`}
                                            >
                                                {STATUS_COLORS[contact.status].label}
                                            </span>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex gap-1">
                                                {contact.tags.slice(0, 2).map((tag, i) => (
                                                    <span
                                                        key={i}
                                                        className="px-2 py-1 bg-[#2A2A2A] text-[#B0B0B0] rounded text-xs"
                                                    >
                                                        {tag}
                                                    </span>
                                                ))}
                                                {contact.tags.length > 2 && (
                                                    <span className="px-2 py-1 bg-[#2A2A2A] text-[#B0B0B0] rounded text-xs">
                                                        +{contact.tags.length - 2}
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="p-4 text-sm text-[#808080]">
                                            {new Date(contact.created_at).toLocaleDateString()}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Pagination */}
                {totalPages > 1 && (
                    <div className="flex items-center justify-center gap-2 mt-6">
                        <button
                            onClick={() => setPage(Math.max(1, page - 1))}
                            disabled={page === 1}
                            className="px-4 py-2 bg-[#2A2A2A] hover:bg-[#333] text-[#F5F5F5] rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Previous
                        </button>
                        <span className="text-[#F5F5F5] px-4">
                            Page {page} of {totalPages}
                        </span>
                        <button
                            onClick={() => setPage(Math.min(totalPages, page + 1))}
                            disabled={page === totalPages}
                            className="px-4 py-2 bg-[#2A2A2A] hover:bg-[#333] text-[#F5F5F5] rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Next
                        </button>
                    </div>
                )}
            </div>

            {/* Add Manual Contact Modal */}
            <AddManualContactModal
                isOpen={isManualContactModalOpen}
                onClose={() => setIsManualContactModalOpen(false)}
                listId={listId}
                listName={list?.name || ''}
                onSuccess={() => {
                    fetchData();
                    onRefresh();
                    toast.success('Contact added successfully');
                }}
            />

            {/* Bulk Import Modal */}
            <BulkImportContactsModal
                isOpen={isBulkImportModalOpen}
                onClose={() => setIsBulkImportModalOpen(false)}
                listId={listId}
                listName={list?.name || ''}
                onSuccess={() => {
                    fetchData();
                    onRefresh();
                }}
            />
        </div>
    );
};
