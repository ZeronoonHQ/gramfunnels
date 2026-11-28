import React from 'react';
import { Users, Star, Download, Trash2, MoreVertical, Eye } from 'lucide-react';
import type { ContactList } from '../../utils/contactListsApi';
import { contactListsApi } from '../../utils/contactListsApi';
import { useToast } from '../../contexts/ToastContext';

interface ContactListGridProps {
    lists: ContactList[];
    onSelectList: (listId: string) => void;
    onDeleteList: (listId: string) => void;
    onToggleFavorite: (listId: string, isFavorite: boolean) => void;
    onRefresh: () => void;
}

export const ContactListGrid: React.FC<ContactListGridProps> = ({
    lists,
    onSelectList,
    onDeleteList,
    onToggleFavorite,
    onRefresh,
}) => {
    const toast = useToast();

    const handleExport = async (list: ContactList, e: React.MouseEvent) => {
        e.stopPropagation();
        try {
            await contactListsApi.exportAndDownload(list.id, list.name, 'csv');
            toast.success(`Exported ${list.name} successfully`);
        } catch (error) {
            console.error('Error exporting list:', error);
            toast.error('Failed to export contact list');
        }
    };

    const handleDelete = (listId: string, e: React.MouseEvent) => {
        e.stopPropagation();
        onDeleteList(listId);
    };

    const handleToggleFavorite = (listId: string, isFavorite: boolean, e: React.MouseEvent) => {
        e.stopPropagation();
        onToggleFavorite(listId, isFavorite);
    };

    if (lists.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center h-64 text-center">
                <Users size={48} className="text-[#808080] mb-4" />
                <h3 className="text-lg font-semibold text-[#F5F5F5] mb-2">
                    No Contact Lists Yet
                </h3>
                <p className="text-sm text-[#808080] max-w-md">
                    Create your first contact list to start organizing your leads.
                    You can add contacts from scraping campaigns or manually.
                </p>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {lists.map((list) => (
                <div
                    key={list.id}
                    onClick={() => onSelectList(list.id)}
                    className="p-4 bg-[#121212] rounded-lg cursor-pointer hover:bg-[#252525] transition-colors border border-transparent hover:border-[#2A2A2A] group"
                >
                    {/* Header */}
                    <div className="flex items-start space-x-3 mb-3">
                        <div
                            className="p-2 rounded-lg flex-shrink-0 mt-0.5"
                            style={{ backgroundColor: `${list.color}15`, color: list.color }}
                        >
                            <Users size={20} />
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-1">
                                <h3 className="text-sm text-white font-medium group-hover:text-[#1D9BF0] transition-colors truncate">
                                    {list.name}
                                </h3>
                                <button
                                    onClick={(e) => handleToggleFavorite(list.id, list.is_favorite, e)}
                                    className="flex-shrink-0 ml-2"
                                >
                                    <Star
                                        size={16}
                                        className="transition-colors"
                                        fill={list.is_favorite ? '#FACC15' : 'none'}
                                        color={list.is_favorite ? '#FACC15' : '#808080'}
                                    />
                                </button>
                            </div>
                            <div className="text-xs text-gray-400">
                                {list.contact_count} contact{list.contact_count !== 1 ? 's' : ''}
                            </div>
                        </div>
                    </div>

                    {/* Description */}
                    {list.description && (
                        <p className="text-xs text-gray-400 leading-relaxed mb-3 line-clamp-2">
                            {list.description}
                        </p>
                    )}

                    {/* Stats as metadata tags */}
                    {list.stats && (
                        <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 mb-3">
                            <div className="flex items-center space-x-1 whitespace-nowrap">
                                <div className="w-2 h-2 rounded-full bg-[#3B82F6]"></div>
                                <span>{list.stats.new_count} new</span>
                            </div>
                            <div className="flex items-center space-x-1 whitespace-nowrap">
                                <div className="w-2 h-2 rounded-full bg-[#FACC15]"></div>
                                <span>{list.stats.contacted_count} contacted</span>
                            </div>
                            <div className="flex items-center space-x-1 whitespace-nowrap">
                                <div className="w-2 h-2 rounded-full bg-[#00C853]"></div>
                                <span>{list.stats.converted_count} converted</span>
                            </div>
                        </div>
                    )}

                    {/* Actions */}
                    <div className="flex gap-2 pt-3 border-t border-[#1A1A1A]">
                        <button
                            onClick={() => onSelectList(list.id)}
                            className="flex-1 px-3 py-1.5 bg-[#0D47A1]/10 hover:bg-[#0D47A1] text-[#0D47A1] hover:text-white rounded text-xs font-medium transition-colors flex items-center justify-center gap-1.5"
                        >
                            <Eye size={12} />
                            View
                        </button>
                        <button
                            onClick={(e) => handleExport(list, e)}
                            className="px-2.5 py-1.5 hover:bg-[#2A2A2A] text-gray-400 hover:text-white rounded transition-colors"
                            title="Export"
                        >
                            <Download size={12} />
                        </button>
                        <button
                            onClick={(e) => handleDelete(list.id, e)}
                            className="px-2.5 py-1.5 hover:bg-[#EF4444] text-gray-400 hover:text-white rounded transition-colors"
                            title="Delete"
                        >
                            <Trash2 size={12} />
                        </button>
                    </div>
                </div>
            ))}
        </div>
    );
};
