import React, { useState, useEffect, useCallback } from 'react';
import { Send, X, Plus, Image as ImageIcon, Link as LinkIcon, AtSign, Loader2, AlertCircle, Bot, Zap, ExternalLink } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../contexts/ToastContext';
import { apiClient } from '../utils/apiClient';
import type { SocialAccount } from '../utils/apiClient';
import DashboardPageLayout from '../components/DashboardPageLayout';

interface Mention {
    name: string;
    profile_id: string;
    is_company?: boolean;
}

const CreateLinkedInPost: React.FC = () => {
    const navigate = useNavigate();
    const toast = useToast();
    const [activePage, setActivePage] = useState('create-post');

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
        } catch (error: any) {
            console.error('Failed to create post:', error);
            toast?.error(error.message || 'Failed to create post');
        } finally {
            setLoading(false);
        }
    };

    const charCount = postText.length;
    const charLimit = 3000;
    const charCountColor = charCount > charLimit ? '#D32F2F' : charCount > charLimit * 0.9 ? '#FFB300' : '#808080';

    if (loadingAccounts) {
        return (
            <DashboardPageLayout
                title="Create LinkedIn Post"
                subtitle="Share content with your professional network"
                activePage={activePage}
                setActivePage={setActivePage}
            >
                <div className="flex items-center justify-center py-24">
                    <Loader2 className="w-6 h-6 text-[#0D47A1] animate-spin" />
                </div>
            </DashboardPageLayout>
        );
    }

    if (accounts.length === 0) {
        return (
            <DashboardPageLayout
                title="Create LinkedIn Post"
                subtitle="Share content with your professional network"
                activePage={activePage}
                setActivePage={setActivePage}
            >
                <div className="flex flex-col items-center justify-center py-16 text-center">
                    <div className="w-16 h-16 rounded-full bg-[#1E1E1E] border border-[#2A2A2A] flex items-center justify-center mb-4">
                        <AlertCircle className="w-8 h-8 text-[#FFB300]" />
                    </div>
                    <h3 className="text-lg font-semibold text-[#F5F5F5] mb-1">No LinkedIn Accounts Connected</h3>
                    <p className="text-sm text-[#808080] max-w-md mb-6">
                        Please connect a LinkedIn account before creating posts.
                    </p>
                    <button
                        onClick={() => navigate('/dashboard?page=social-accounts')}
                        className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150 inline-flex items-center space-x-2"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Connect LinkedIn Account</span>
                    </button>
                </div>
            </DashboardPageLayout>
        );
    }

    return (
        <DashboardPageLayout
            title="Create LinkedIn Post"
            subtitle="Share content with your professional network"
            activePage={activePage}
            setActivePage={setActivePage}
        >
            <div className="space-y-6">
                {/* OpenClaw Automation Banner */}
                <div id="openclaw-banner" className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg p-6 relative overflow-hidden">
                    {/* Subtle blue accent gradient */}
                    <div className="absolute inset-0 bg-gradient-to-r from-[#0D47A1]/10 to-transparent pointer-events-none"></div>

                    <div className="relative flex items-start gap-4">
                        <div className="flex-shrink-0">
                            <div className="w-12 h-12 rounded-lg bg-[#0D47A1]/20 border border-[#0D47A1]/30 flex items-center justify-center">
                                <Bot className="w-6 h-6 text-[#1976D2]" />
                            </div>
                        </div>
                        <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                                <Zap className="w-5 h-5 text-[#FFB300]" />
                                <h3 className="text-lg font-semibold text-[#F5F5F5]">Automate This with OpenClaw</h3>
                            </div>
                            <p className="text-[#B0B0B0] mb-4 leading-relaxed text-sm">
                                Tired of manually posting? <span className="text-[#F5F5F5] font-medium">Schedule LinkedIn posts using natural language</span> with your OpenClaw AI assistant. Just say: "Post to LinkedIn tomorrow at 9am: [your content]" and OpenClaw handles the rest.
                            </p>
                            <div className="bg-[#121212] rounded-lg p-3 mb-4 border border-[#2A2A2A]">
                                <p className="text-xs font-mono text-[#B0B0B0] mb-1">
                                    <span className="text-[#808080]">You:</span> <span className="text-[#F5F5F5]">"Post to LinkedIn every Monday at 9am: Weekly industry insights"</span>
                                </p>
                                <p className="text-xs font-mono text-[#B0B0B0]">
                                    <span className="text-[#808080]">OpenClaw:</span> <span className="text-[#00C853]">"I'll schedule that for you!"</span>
                                </p>
                            </div>
                            <button
                                onClick={() => navigate('/settings/openclaw-guide')}
                                className="inline-flex items-center gap-2 px-4 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg text-sm font-medium transition-colors"
                            >
                                <span>View 5-Minute Setup Guide</span>
                                <ExternalLink className="w-4 h-4" />
                            </button>
                        </div>
                        <button
                            onClick={() => {
                                const banner = document.getElementById('openclaw-banner');
                                if (banner) banner.style.display = 'none';
                            }}
                            className="flex-shrink-0 text-[#808080] hover:text-[#F5F5F5] transition-colors"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* Header with Publish Button */}
                <div className="flex items-center justify-end">
                    <button
                        onClick={handleSubmit}
                        disabled={loading || !selectedAccountId || !postText.trim()}
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0D47A1] hover:bg-[#1976D2] text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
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

                {/* Main Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Left Column - Main Content */}
                    <div className="lg:col-span-8 space-y-4">
                        {/* Account Selection */}
                        <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-4">
                            <div className="flex items-center space-x-3">
                                <div className="w-10 h-10 rounded-full bg-[#0D47A1] flex items-center justify-center text-white font-semibold text-sm">
                                    {accounts.find(a => a.id === selectedAccountId)?.username.charAt(0).toUpperCase()}
                                </div>
                                <select
                                    value={selectedAccountId}
                                    onChange={(e) => setSelectedAccountId(e.target.value)}
                                    className="flex-1 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] text-sm focus:outline-none focus:border-[#0D47A1] transition-colors"
                                >
                                    {accounts.map(account => (
                                        <option key={account.id} value={account.id}>
                                            {account.username}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            {errors.account && (
                                <p className="text-xs text-[#D32F2F] mt-2">{errors.account}</p>
                            )}
                        </div>

                        {/* Post Content */}
                        <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-4">
                            <textarea
                                placeholder="What do you want to talk about?"
                                value={postText}
                                onChange={(e) => setPostText(e.target.value)}
                                className={`w-full bg-[#1E1E1E] border rounded-lg px-4 py-3 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none transition-colors resize-none ${
                                    errors.text ? 'border-[#D32F2F]' : 'border-[#2A2A2A] focus:border-[#0D47A1]'
                                }`}
                                rows={10}
                            />
                            {errors.text && (
                                <p className="text-xs text-[#D32F2F] mt-2">{errors.text}</p>
                            )}
                            <div className="flex justify-end mt-2">
                                <span className="text-xs" style={{ color: charCountColor }}>
                                    {charCount} / {charLimit}
                                </span>
                            </div>
                        </div>

                        {/* Media Preview */}
                        {filePreviews.length > 0 && (
                            <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-4">
                                <div className="grid grid-cols-4 gap-3">
                                    {filePreviews.map((preview, index) => (
                                        <div key={index} className="relative group">
                                            <img
                                                src={preview}
                                                alt={`Preview ${index + 1}`}
                                                className="w-full h-20 object-cover rounded-lg border border-[#2A2A2A]"
                                            />
                                            <button
                                                onClick={() => removeFile(index)}
                                                className="absolute top-1 right-1 bg-[#D32F2F] hover:bg-[#B71C1C] p-1 rounded transition-all opacity-0 group-hover:opacity-100"
                                            >
                                                <X className="w-3 h-3 text-white" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Mentions List */}
                        {mentions.length > 0 && (
                            <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-4">
                                <p className="text-xs font-semibold text-[#808080] uppercase tracking-wide mb-2">
                                    Mentions
                                </p>
                                <div className="space-y-2">
                                    {mentions.map((mention, index) => (
                                        <div key={index} className="flex items-center justify-between text-sm bg-[#1E1E1E] rounded-lg p-2 border border-[#2A2A2A]">
                                            <span className="text-[#F5F5F5]">@{mention.name}</span>
                                            <button
                                                onClick={() => removeMention(index)}
                                                className="text-[#808080] hover:text-[#D32F2F] transition-colors"
                                            >
                                                <X className="w-4 h-4" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Right Column - Actions */}
                    <div className="lg:col-span-4 space-y-4">
                        {/* Add Media */}
                        <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-4">
                            <h3 className="text-xs font-semibold text-[#808080] uppercase tracking-wide mb-3">
                                Add Media
                            </h3>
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
                                className={`flex items-center justify-center gap-2 w-full p-3 border border-dashed rounded-lg transition-colors text-sm cursor-pointer ${
                                    files.length >= 10
                                        ? 'border-[#2A2A2A] text-[#808080] opacity-50 cursor-not-allowed'
                                        : 'border-[#2A2A2A] text-[#808080] hover:border-[#0D47A1] hover:text-[#F5F5F5]'
                                }`}
                            >
                                <ImageIcon className="w-4 h-4" />
                                <span>Upload Media</span>
                            </label>
                            {errors.files && (
                                <p className="text-xs text-[#D32F2F] mt-2">{errors.files}</p>
                            )}
                            <p className="text-[10px] text-[#808080] mt-2">
                                {files.length}/10 files • Max 10MB each
                            </p>
                        </div>

                        {/* Add Link */}
                        <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-4">
                            <h3 className="text-xs font-semibold text-[#808080] uppercase tracking-wide mb-3">
                                External Link
                            </h3>
                            <input
                                type="url"
                                placeholder="https://example.com"
                                value={externalLink}
                                onChange={(e) => setExternalLink(e.target.value)}
                                className={`w-full bg-[#1E1E1E] border rounded-lg px-3 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none transition-colors ${
                                    errors.externalLink ? 'border-[#D32F2F]' : 'border-[#2A2A2A] focus:border-[#0D47A1]'
                                }`}
                            />
                            {errors.externalLink && (
                                <p className="text-xs text-[#D32F2F] mt-2">{errors.externalLink}</p>
                            )}
                        </div>

                        {/* Add Mention */}
                        <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-4">
                            <h3 className="text-xs font-semibold text-[#808080] uppercase tracking-wide mb-3">
                                Tag People
                            </h3>
                            {!showMentionForm ? (
                                <button
                                    onClick={() => setShowMentionForm(true)}
                                    className="flex items-center justify-center gap-2 w-full p-3 border border-dashed border-[#2A2A2A] rounded-lg hover:border-[#0D47A1] hover:text-[#F5F5F5] transition-colors text-sm text-[#808080]"
                                >
                                    <AtSign className="w-4 h-4" />
                                    <span>Add Mention</span>
                                </button>
                            ) : (
                                <div className="space-y-3">
                                    <input
                                        type="text"
                                        placeholder="Name"
                                        value={mentionName}
                                        onChange={(e) => setMentionName(e.target.value)}
                                        className="w-full bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors"
                                    />
                                    <input
                                        type="text"
                                        placeholder="Profile ID"
                                        value={mentionProfileId}
                                        onChange={(e) => setMentionProfileId(e.target.value)}
                                        className="w-full bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors"
                                    />
                                    <label className="flex items-center gap-2 text-[#F5F5F5] text-sm cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={mentionIsCompany}
                                            onChange={(e) => setMentionIsCompany(e.target.checked)}
                                            className="w-4 h-4 rounded border-[#2A2A2A]"
                                        />
                                        <span>Company</span>
                                    </label>
                                    {errors.mentions && (
                                        <p className="text-xs text-[#D32F2F]">{errors.mentions}</p>
                                    )}
                                    <div className="flex gap-2">
                                        <button
                                            onClick={addMention}
                                            className="flex-1 bg-[#0D47A1] hover:bg-[#1976D2] text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors"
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
                                            className="text-[#B0B0B0] hover:text-[#F5F5F5] px-3 py-2 rounded-lg text-sm transition-colors"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </DashboardPageLayout>
    );
};

export default CreateLinkedInPost;
