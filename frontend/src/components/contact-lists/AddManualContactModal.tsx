import React, { useState } from 'react';
import { X, UserPlus, AlertCircle } from 'lucide-react';
import { contactListsApi, type Contact } from '../../utils/contactListsApi';

interface AddManualContactModalProps {
    isOpen: boolean;
    onClose: () => void;
    listId: string;
    listName: string;
    onSuccess: () => void;
}

interface ContactFormData {
    username: string;
    display_name: string;
    bio: string;
    followers_count: string;
    following_count: string;
    is_verified: boolean;
    tags: string;
    notes: string;
}

const calculateQualityScore = (
    followersCount: number,
    followingCount: number,
    isVerified: boolean,
    bio: string
): number => {
    let score = 50;
    if (followersCount > 100000) score += 15;
    else if (followersCount > 10000) score += 10;
    else if (followersCount > 1000) score += 5;
    if (isVerified) score += 15;
    if (bio.length > 100) score += 10;
    else if (bio.length > 20) score += 5;
    if (followingCount > 0 && followersCount / followingCount > 1) score += 5;
    return Math.min(100, score);
};

export const AddManualContactModal: React.FC<AddManualContactModalProps> = ({
    isOpen,
    onClose,
    listId,
    listName,
    onSuccess,
}) => {
    const [formData, setFormData] = useState<ContactFormData>({
        username: '',
        display_name: '',
        bio: '',
        followers_count: '0',
        following_count: '0',
        is_verified: false,
        tags: '',
        notes: '',
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value, type } = e.target;
        const checked = (e.target as HTMLInputElement).checked;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value,
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (!formData.username.trim()) {
            setError('Username is required');
            return;
        }

        setIsSubmitting(true);

        try {
            const followersCount = parseInt(formData.followers_count) || 0;
            const followingCount = parseInt(formData.following_count) || 0;
            const tags = formData.tags
                .split(',')
                .map(t => t.trim())
                .filter(t => t.length > 0);

            const qualityScore = calculateQualityScore(
                followersCount,
                followingCount,
                formData.is_verified,
                formData.bio
            );

            const contact: Partial<Contact> = {
                username: formData.username.trim(),
                platform_username: formData.username.trim().toLowerCase(),
                display_name: formData.display_name.trim() || formData.username.trim(),
                bio: formData.bio.trim() || null,
                followers_count: followersCount,
                following_count: followingCount,
                is_verified: formData.is_verified,
                tags: tags,
                notes: formData.notes.trim() || null,
                quality_score: qualityScore,
                priority: 'medium',
                engagement_level: 'unknown',
                status: 'new',
                source_type: 'manual',
                profile_data: {},
                interaction_history: {
                    messages_sent: 0,
                    messages_received: 0,
                    last_message_sent_at: null,
                    last_message_received_at: null,
                    reply_rate: 0,
                    campaigns: [],
                },
            };

            await contactListsApi.addContacts(listId, [contact]);

            setFormData({
                username: '',
                display_name: '',
                bio: '',
                followers_count: '0',
                following_count: '0',
                is_verified: false,
                tags: '',
                notes: '',
            });

            onSuccess();
            onClose();
        } catch (err: any) {
            console.error('Error adding manual contact:', err);
            setError(err.message || 'Failed to add contact. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-xl w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-[#2A2A2A]">
                    <div className="flex items-center space-x-3">
                        <div className="p-2 bg-[#0D47A1]/20 rounded-lg">
                            <UserPlus className="w-5 h-5 text-[#0D47A1]" />
                        </div>
                        <div>
                            <h2 className="text-xl font-semibold text-[#F5F5F5]">Add Manual Contact</h2>
                            <p className="text-sm text-[#808080]">Adding to: <span className="text-[#0D47A1]">{listName}</span></p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-1 hover:bg-[#2A2A2A] rounded transition-colors duration-150"
                        disabled={isSubmitting}
                    >
                        <X className="w-4 h-4 text-[#808080]" />
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    {error && (
                        <div className="flex items-start space-x-3 p-4 bg-[#D32F2F]/10 border border-[#D32F2F]/30 rounded-lg">
                            <AlertCircle className="w-5 h-5 text-[#D32F2F] mt-0.5 flex-shrink-0" />
                            <p className="text-sm text-[#D32F2F]">{error}</p>
                        </div>
                    )}

                    {/* Username (Required) */}
                    <div>
                        <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                            Username <span className="text-[#D32F2F]">*</span>
                        </label>
                        <input
                            type="text"
                            name="username"
                            value={formData.username}
                            onChange={handleInputChange}
                            placeholder="e.g., @johndoe or johndoe"
                            className="w-full bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150"
                            required
                            disabled={isSubmitting}
                        />
                    </div>

                    {/* Display Name */}
                    <div>
                        <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                            Display Name
                        </label>
                        <input
                            type="text"
                            name="display_name"
                            value={formData.display_name}
                            onChange={handleInputChange}
                            placeholder="e.g., John Doe"
                            className="w-full bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150"
                            disabled={isSubmitting}
                        />
                        <p className="text-xs text-[#808080] mt-1">
                            If empty, username will be used as display name
                        </p>
                    </div>

                    {/* Bio */}
                    <div>
                        <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                            Bio
                        </label>
                        <textarea
                            name="bio"
                            value={formData.bio}
                            onChange={handleInputChange}
                            placeholder="Brief description or bio..."
                            rows={3}
                            className="w-full bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150 resize-none"
                            disabled={isSubmitting}
                        />
                    </div>

                    {/* Followers & Following */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                                Followers Count
                            </label>
                            <input
                                type="number"
                                name="followers_count"
                                value={formData.followers_count}
                                onChange={handleInputChange}
                                min="0"
                                className="w-full bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150"
                                disabled={isSubmitting}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                                Following Count
                            </label>
                            <input
                                type="number"
                                name="following_count"
                                value={formData.following_count}
                                onChange={handleInputChange}
                                min="0"
                                className="w-full bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150"
                                disabled={isSubmitting}
                            />
                        </div>
                    </div>

                    {/* Verified Checkbox */}
                    <div className="flex items-center space-x-3">
                        <input
                            type="checkbox"
                            name="is_verified"
                            id="is_verified"
                            checked={formData.is_verified}
                            onChange={handleInputChange}
                            className="w-4 h-4 text-[#0D47A1] bg-[#1E1E1E] border-[#2A2A2A] rounded focus:ring-[#0D47A1] focus:ring-2"
                            disabled={isSubmitting}
                        />
                        <label htmlFor="is_verified" className="text-sm font-medium text-[#B0B0B0]">
                            Verified Account
                        </label>
                    </div>

                    {/* Tags */}
                    <div>
                        <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                            Tags
                        </label>
                        <input
                            type="text"
                            name="tags"
                            value={formData.tags}
                            onChange={handleInputChange}
                            placeholder="e.g., influencer, potential-client, high-priority"
                            className="w-full bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150"
                            disabled={isSubmitting}
                        />
                        <p className="text-xs text-[#808080] mt-1">
                            Separate multiple tags with commas
                        </p>
                    </div>

                    {/* Notes */}
                    <div>
                        <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                            Notes
                        </label>
                        <textarea
                            name="notes"
                            value={formData.notes}
                            onChange={handleInputChange}
                            placeholder="Any additional notes or context..."
                            rows={3}
                            className="w-full bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150 resize-none"
                            disabled={isSubmitting}
                        />
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center justify-end space-x-3 pt-4 border-t border-[#2A2A2A]">
                        <button
                            type="button"
                            onClick={onClose}
                            className="text-[#B0B0B0] hover:text-[#F5F5F5] hover:bg-[#2A2A2A] px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150"
                            disabled={isSubmitting}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting || !formData.username.trim()}
                            className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
                        >
                            <UserPlus className="w-4 h-4" />
                            <span>{isSubmitting ? 'Adding Contact...' : 'Add Contact'}</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
