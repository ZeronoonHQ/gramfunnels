import React, { useState } from 'react';
import { X, Users, Tag } from 'lucide-react';

interface CreateContactListModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (data: {
        name: string;
        description?: string;
        color?: string;
        icon?: string;
    }) => void;
}

const PRESET_COLORS = [
    { name: 'Blue', value: '#1D9BF0' },
    { name: 'Green', value: '#00C853' },
    { name: 'Purple', value: '#9C27B0' },
    { name: 'Orange', value: '#FF9800' },
    { name: 'Red', value: '#EF4444' },
    { name: 'Pink', value: '#EC4899' },
    { name: 'Cyan', value: '#06B6D4' },
    { name: 'Yellow', value: '#FACC15' },
];

export const CreateContactListModal: React.FC<CreateContactListModalProps> = ({
    isOpen,
    onClose,
    onSubmit,
}) => {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [selectedColor, setSelectedColor] = useState('#1D9BF0');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!name.trim()) {
            return;
        }

        setLoading(true);
        try {
            await onSubmit({
                name: name.trim(),
                description: description.trim() || undefined,
                color: selectedColor,
                icon: 'users',
            });

            // Reset form
            setName('');
            setDescription('');
            setSelectedColor('#1D9BF0');
        } catch (error) {
            console.error('Error creating list:', error);
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-2xl w-full max-w-md mx-4 shadow-2xl">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-[#2A2A2A]">
                    <h2 className="text-xl font-bold text-[#F5F5F5]">Create Contact List</h2>
                    <button
                        onClick={onClose}
                        className="p-1 hover:bg-[#2A2A2A] rounded-lg transition-colors"
                    >
                        <X size={20} className="text-[#808080]" />
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="p-6">
                    {/* Name Input */}
                    <div className="mb-4">
                        <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                            List Name <span className="text-[#EF4444]">*</span>
                        </label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g., High Priority Leads"
                            className="w-full px-4 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors"
                            required
                        />
                    </div>

                    {/* Description Input */}
                    <div className="mb-4">
                        <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                            Description (Optional)
                        </label>
                        <textarea
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Add a description for this list..."
                            rows={3}
                            className="w-full px-4 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors resize-none"
                        />
                    </div>

                    {/* Color Picker */}
                    <div className="mb-6">
                        <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                            Color
                        </label>
                        <div className="grid grid-cols-8 gap-2">
                            {PRESET_COLORS.map((color) => (
                                <button
                                    key={color.value}
                                    type="button"
                                    onClick={() => setSelectedColor(color.value)}
                                    className={`w-10 h-10 rounded-lg transition-all ${
                                        selectedColor === color.value
                                            ? 'ring-2 ring-white ring-offset-2 ring-offset-[#1E1E1E] scale-110'
                                            : 'hover:scale-105'
                                    }`}
                                    style={{ backgroundColor: color.value }}
                                    title={color.name}
                                />
                            ))}
                        </div>
                    </div>

                    {/* Preview */}
                    <div className="mb-6 p-4 bg-[#121212] border border-[#2A2A2A] rounded-lg">
                        <div className="text-xs text-[#808080] mb-2 uppercase tracking-wide">Preview</div>
                        <div className="flex items-center gap-3">
                            <div
                                className="w-12 h-12 rounded-full flex items-center justify-center"
                                style={{ backgroundColor: `${selectedColor}20` }}
                            >
                                <Users size={24} style={{ color: selectedColor }} />
                            </div>
                            <div>
                                <div className="font-semibold text-[#F5F5F5]">
                                    {name || 'Contact List Name'}
                                </div>
                                <div className="text-sm text-[#808080]">0 contacts</div>
                            </div>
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
                            disabled={!name.trim() || loading}
                            className="flex-1 px-4 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {loading ? 'Creating...' : 'Create List'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
