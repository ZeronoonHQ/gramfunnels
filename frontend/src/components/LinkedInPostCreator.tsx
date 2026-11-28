import React, { useState, useEffect, useCallback } from 'react';
import { Send, X, Plus, ImageIcon, LinkIcon, AtSign, Loader2, Check, AlertCircle } from 'lucide-react';
import { useToast } from '../contexts/ToastContext';
import { apiClient } from '../utils/apiClient';
import type { SocialAccount } from '../utils/apiClient';

interface Mention {
    name: string;
    profile_id: string;
    is_company?: boolean;
}

interface LinkedInPostCreatorProps {
    onSuccess?: () => void;
}

const LinkedInPostCreator: React.FC<LinkedInPostCreatorProps> = ({ onSuccess }) => {
    // State management
    const [accounts, setAccounts] = useState<SocialAccount[]>([]);
    const [selectedAccountId, setSelectedAccountId] = useState('');
    const [postText, setPostText] = useState('');
    const [mentions, setMentions] = useState<Mention[]>([]);
    const [externalLink, setExternalLink] = useState('');
    const [files, setFiles] = useState<File[]>([]);
    const [filePreviews, setFilePreviews] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [loadingAccounts, setLoadingAccounts] = useState(true);
    const [errors, setErrors] = useState<{
        account?: string;
        text?: string;
        files?: string;
        mentions?: string;
        externalLink?: string;
    }>({});

    // Mention form state
    const [showMentionForm, setShowMentionForm] = useState(false);
    const [mentionName, setMentionName] = useState('');
    const [mentionProfileId, setMentionProfileId] = useState('');
    const [mentionIsCompany, setMentionIsCompany] = useState(false);

    const toast = useToast();

    // Load LinkedIn accounts
    useEffect(() => {
        const loadAccounts = async () => {
            try {
                setLoadingAccounts(true);
                const accountsData = await apiClient.getSocialAccounts();

                // Filter for active LinkedIn accounts only
                const linkedinAccounts = accountsData.filter(
                    (acc: SocialAccount) =>
                        acc.platform_name?.toLowerCase() === 'linkedin' &&
                        acc.status === 'active'
                );

                setAccounts(linkedinAccounts);

                // Auto-select first account if available
                if (linkedinAccounts.length > 0) {
                    setSelectedAccountId(linkedinAccounts[0].id);
                }
            } catch (error) {
                console.error('Failed to load accounts:', error);
                toast?.error('Failed to load LinkedIn accounts');
            } finally {
                setLoadingAccounts(false);
            }
        };

        loadAccounts();
    }, [toast]);

    // Handle file selection
    const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFiles = Array.from(e.target.files || []);

        // Validate file count
        if (files.length + selectedFiles.length > 10) {
            setErrors(prev => ({ ...prev, files: 'Maximum 10 files allowed' }));
            return;
        }

        // Validate file size and type
        const validFiles: File[] = [];
        for (const file of selectedFiles) {
            if (file.size > 10 * 1024 * 1024) {
                setErrors(prev => ({ ...prev, files: 'Each file must be 10MB or less' }));
                continue;
            }
            if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
                setErrors(prev => ({ ...prev, files: 'Only image and video files are allowed' }));
                continue;
            }
            validFiles.push(file);
        }

        // Clear file errors if validation passed
        if (validFiles.length > 0) {
            setErrors(prev => ({ ...prev, files: undefined }));
        }

        // Create previews
        const newPreviews: string[] = [];
        validFiles.forEach(file => {
            const reader = new FileReader();
            reader.onloadend = () => {
                newPreviews.push(reader.result as string);
                if (newPreviews.length === validFiles.length) {
                    setFilePreviews(prev => [...prev, ...newPreviews]);
                }
            };
            reader.readAsDataURL(file);
        });

        setFiles(prev => [...prev, ...validFiles]);
    }, [files.length]);

    // Remove file
    const removeFile = (index: number) => {
        setFiles(prev => prev.filter((_, i) => i !== index));
        setFilePreviews(prev => prev.filter((_, i) => i !== index));
    };

    // Add mention
    const addMention = () => {
        if (!mentionName.trim() || !mentionProfileId.trim()) {
            setErrors(prev => ({ ...prev, mentions: 'Name and Profile ID are required' }));
            return;
        }

        setMentions(prev => [...prev, {
            name: mentionName.trim(),
            profile_id: mentionProfileId.trim(),
            is_company: mentionIsCompany
        }]);

        // Reset form
        setMentionName('');
        setMentionProfileId('');
        setMentionIsCompany(false);
        setShowMentionForm(false);
        setErrors(prev => ({ ...prev, mentions: undefined }));
    };

    // Remove mention
    const removeMention = (index: number) => {
        setMentions(prev => prev.filter((_, i) => i !== index));
    };

    // Validate form
    const validateForm = (): boolean => {
        const newErrors: typeof errors = {};

        if (!selectedAccountId) {
            newErrors.account = 'Please select a LinkedIn account';
        }

        if (!postText.trim()) {
            newErrors.text = 'Post text is required';
        } else if (postText.length > 3000) {
            newErrors.text = 'Post text must be 3000 characters or less';
        }

        if (externalLink && !isValidUrl(externalLink)) {
            newErrors.externalLink = 'Please enter a valid URL';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    // URL validation
    const isValidUrl = (url: string): boolean => {
        try {
            new URL(url);
            return true;
        } catch {
            return false;
        }
    };

    // Submit post
    const handleSubmit = async () => {
        if (!validateForm()) {
            toast?.error('Please fix the errors in the form');
            return;
        }

        try {
            setLoading(true);

            const postData: {
                text: string;
                mentions?: Mention[];
                external_link?: string;
            } = {
                text: postText
            };

            if (mentions.length > 0) {
                postData.mentions = mentions;
            }

            if (externalLink.trim()) {
                postData.external_link = externalLink.trim();
            }

            await apiClient.createLinkedInPost(
                selectedAccountId,
                postData,
                files.length > 0 ? files : undefined
            );

            toast?.success('Post published successfully!');

            // Reset form
            setPostText('');
            setMentions([]);
            setExternalLink('');
            setFiles([]);
            setFilePreviews([]);
            setErrors({});

            onSuccess?.();
        } catch (error: any) {
            console.error('Failed to create post:', error);
            toast?.error(error.message || 'Failed to create post');
        } finally {
            setLoading(false);
        }
    };

    const charCount = postText.length;
    const charLimit = 3000;
    const charCountColor = charCount > charLimit ? '#EF4444' : charCount > charLimit * 0.9 ? '#F59E0B' : '#808080';

    if (loadingAccounts) {
        return (
            <div className="flex items-center justify-center py-16">
                <div className="flex items-center space-x-2">
                    <Loader2 className="w-5 h-5 animate-spin text-[#0D47A1]" />
                    <span className="text-[#B0B0B0]">Loading accounts...</span>
                </div>
            </div>
        );
    }

    if (accounts.length === 0) {
        return (
            <div className="bg-[#1E1E1E] rounded-xl border border-[#2A2A2A] p-8 text-center">
                <AlertCircle className="w-12 h-12 text-[#FFB300] mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-[#F5F5F5] mb-2">No LinkedIn Accounts Connected</h3>
                <p className="text-[#B0B0B0] mb-6">
                    Please connect a LinkedIn account before creating posts.
                </p>
                <button
                    onClick={() => window.location.href = '/dashboard?page=social-accounts'}
                    className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150 inline-flex items-center space-x-2"
                >
                    <Plus className="w-4 h-4" />
                    <span>Connect LinkedIn Account</span>
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Account Selection */}
            <div className="bg-[#1E1E1E] rounded-xl p-6 border border-[#2A2A2A]">
                <h3 className="text-lg font-medium mb-4 text-[#B0B0B0]">Select Account</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {accounts.map(account => (
                        <button
                            key={account.id}
                            onClick={() => setSelectedAccountId(account.id)}
                            className={`bg-[#121212] rounded-xl border p-4 transition-colors duration-150 hover:border-[#0D47A1] ${
                                selectedAccountId === account.id
                                    ? 'border-[#0D47A1]'
                                    : 'border-[#2A2A2A]'
                            }`}
                        >
                            <div className="flex items-center space-x-3">
                                <div className="w-10 h-10 rounded-full bg-[#0D47A1] flex items-center justify-center text-white font-semibold">
                                    {account.username.charAt(0).toUpperCase()}
                                </div>
                                <div className="flex-1 text-left">
                                    <div className="text-[#F5F5F5] font-medium text-sm">{account.username}</div>
                                    <div className="text-xs text-[#808080]">{account.platform_display_name}</div>
                                </div>
                                {selectedAccountId === account.id && (
                                    <Check className="w-4 h-4 text-[#00C853]" />
                                )}
                            </div>
                        </button>
                    ))}
                </div>
                {errors.account && (
                    <p className="text-sm text-[#D32F2F] mt-2">{errors.account}</p>
                )}
            </div>

            {/* Post Content */}
            <div className="bg-[#1E1E1E] rounded-xl p-6 border border-[#2A2A2A]">
                <h3 className="text-lg font-medium mb-4 text-[#B0B0B0]">Post Content</h3>
                <div className="space-y-2">
                    <textarea
                        placeholder="What do you want to talk about?"
                        value={postText}
                        onChange={(e) => setPostText(e.target.value)}
                        className={`w-full bg-[#121212] border rounded-lg px-4 py-3 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none transition-colors duration-150 resize-vertical ${
                            errors.text ? 'border-[#D32F2F]' : 'border-[#2A2A2A] focus:border-[#0D47A1]'
                        }`}
                        style={{ minHeight: '150px' }}
                    />
                    {errors.text && (
                        <p className="text-sm text-[#D32F2F]">{errors.text}</p>
                    )}
                    <div className="flex justify-end">
                        <span className="text-sm" style={{ color: charCountColor }}>
                            {charCount} / {charLimit}
                        </span>
                    </div>
                </div>
            </div>

            {/* Media Attachments */}
            <div className="bg-[#1E1E1E] rounded-xl p-6 border border-[#2A2A2A]">
                <h3 className="text-lg font-medium mb-4 text-[#B0B0B0] flex items-center">
                    <ImageIcon className="w-5 h-5 mr-2" />
                    Media ({files.length}/10)
                </h3>

                {filePreviews.length > 0 && (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                        {filePreviews.map((preview, index) => (
                            <div key={index} className="relative group">
                                <img
                                    src={preview}
                                    alt={`Preview ${index + 1}`}
                                    className="w-full h-32 object-cover rounded-lg border border-[#2A2A2A]"
                                />
                                <button
                                    onClick={() => removeFile(index)}
                                    className="absolute top-2 right-2 bg-[#D32F2F] hover:bg-[#B71C1C] p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-150"
                                >
                                    <X className="w-4 h-4 text-white" />
                                </button>
                            </div>
                        ))}
                    </div>
                )}

                <input
                    type="file"
                    id="file-upload"
                    multiple
                    accept="image/*,video/*"
                    onChange={handleFileSelect}
                    className="hidden"
                    disabled={files.length >= 10}
                />
                <label
                    htmlFor="file-upload"
                    className={`flex items-center justify-center space-x-2 p-4 border-2 border-dashed rounded-lg transition-colors duration-150 ${
                        files.length >= 10
                            ? 'border-[#2A2A2A] opacity-50 cursor-not-allowed'
                            : 'border-[#2A2A2A] hover:border-[#0D47A1] hover:bg-[#0D47A1]/5 cursor-pointer'
                    }`}
                >
                    <Plus className="w-5 h-5 text-[#808080]" />
                    <span className="text-sm text-[#808080]">
                        {files.length >= 10 ? 'Maximum files reached' : 'Add images or videos'}
                    </span>
                </label>
                {errors.files && (
                    <p className="text-sm text-[#D32F2F] mt-2">{errors.files}</p>
                )}
                <p className="text-xs text-[#808080] mt-2">
                    Up to 10 files, 10MB each. Images and videos only.
                </p>
            </div>

            {/* Mentions */}
            <div className="bg-[#1E1E1E] rounded-xl p-6 border border-[#2A2A2A]">
                <h3 className="text-lg font-medium mb-4 text-[#B0B0B0] flex items-center">
                    <AtSign className="w-5 h-5 mr-2" />
                    Mentions
                </h3>

                {mentions.length > 0 && (
                    <div className="space-y-2 mb-4">
                        {mentions.map((mention, index) => (
                            <div
                                key={index}
                                className="flex items-center justify-between p-3 bg-[#121212] rounded-lg border border-[#2A2A2A]"
                            >
                                <div>
                                    <span className="text-[#F5F5F5] font-medium text-sm">{mention.name}</span>
                                    <span className="text-[#808080] text-xs ml-2">
                                        ({mention.profile_id})
                                        {mention.is_company && ' • Company'}
                                    </span>
                                </div>
                                <button
                                    onClick={() => removeMention(index)}
                                    className="p-1 hover:bg-[#2A2A2A] rounded transition-colors duration-150 text-[#D32F2F]"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        ))}
                    </div>
                )}

                {showMentionForm ? (
                    <div className="space-y-3 p-4 bg-[#121212] rounded-lg border border-[#2A2A2A]">
                        <input
                            type="text"
                            placeholder="Name"
                            value={mentionName}
                            onChange={(e) => setMentionName(e.target.value)}
                            className="w-full bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150"
                        />
                        <input
                            type="text"
                            placeholder="Profile ID"
                            value={mentionProfileId}
                            onChange={(e) => setMentionProfileId(e.target.value)}
                            className="w-full bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150"
                        />
                        <label className="flex items-center space-x-2 text-[#F5F5F5] text-sm cursor-pointer">
                            <input
                                type="checkbox"
                                checked={mentionIsCompany}
                                onChange={(e) => setMentionIsCompany(e.target.checked)}
                                className="w-4 h-4 rounded border-[#2A2A2A] bg-[#1E1E1E] text-[#0D47A1] focus:ring-[#0D47A1]"
                            />
                            <span>This is a company</span>
                        </label>
                        {errors.mentions && (
                            <p className="text-sm text-[#D32F2F]">{errors.mentions}</p>
                        )}
                        <div className="flex space-x-2">
                            <button
                                onClick={addMention}
                                className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150"
                            >
                                Add
                            </button>
                            <button
                                onClick={() => {
                                    setShowMentionForm(false);
                                    setMentionName('');
                                    setMentionProfileId('');
                                    setMentionIsCompany(false);
                                    setErrors(prev => ({ ...prev, mentions: undefined }));
                                }}
                                className="text-[#B0B0B0] hover:text-[#F5F5F5] hover:bg-[#2A2A2A] px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                ) : (
                    <button
                        onClick={() => setShowMentionForm(true)}
                        className="flex items-center justify-center space-x-2 px-4 py-3 border-2 border-dashed border-[#2A2A2A] rounded-lg hover:border-[#0D47A1] hover:bg-[#0D47A1]/5 transition-colors duration-150 w-full"
                    >
                        <Plus className="w-4 h-4 text-[#808080]" />
                        <span className="text-sm text-[#808080]">Add mention</span>
                    </button>
                )}
            </div>

            {/* External Link */}
            <div className="bg-[#1E1E1E] rounded-xl p-6 border border-[#2A2A2A]">
                <h3 className="text-lg font-medium mb-4 text-[#B0B0B0] flex items-center">
                    <LinkIcon className="w-5 h-5 mr-2" />
                    External Link
                </h3>
                <input
                    type="url"
                    placeholder="https://example.com"
                    value={externalLink}
                    onChange={(e) => setExternalLink(e.target.value)}
                    className={`w-full bg-[#121212] border rounded-lg px-4 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none transition-colors duration-150 ${
                        errors.externalLink ? 'border-[#D32F2F]' : 'border-[#2A2A2A] focus:border-[#0D47A1]'
                    }`}
                />
                {errors.externalLink && (
                    <p className="text-sm text-[#D32F2F] mt-2">{errors.externalLink}</p>
                )}
                <p className="text-xs text-[#808080] mt-2">
                    Add a link to show a preview card in your post
                </p>
            </div>

            {/* Submit Buttons */}
            <div className="flex justify-end space-x-3">
                <button
                    onClick={() => {
                        setPostText('');
                        setMentions([]);
                        setExternalLink('');
                        setFiles([]);
                        setFilePreviews([]);
                        setErrors({});
                    }}
                    disabled={loading}
                    className="text-[#B0B0B0] hover:text-[#F5F5F5] hover:bg-[#2A2A2A] px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    Clear All
                </button>
                <button
                    onClick={handleSubmit}
                    disabled={loading || !selectedAccountId || !postText.trim()}
                    className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150 flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    {loading ? (
                        <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Publishing...</span>
                        </>
                    ) : (
                        <>
                            <Send className="w-4 h-4" />
                            <span>Publish Post</span>
                        </>
                    )}
                </button>
            </div>
        </div>
    );
};

export default LinkedInPostCreator;
