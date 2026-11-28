import React, { useState, useEffect } from 'react';
import {
    ArrowLeft,
    ArrowRight,
    CheckCircle,
    Settings,
    Users,
    Target,
    Filter,
    Play,
    Save,
    AlertTriangle,
    Info,
    Clock,
    Loader2,
    X,
    Instagram,
    Twitter,
    Hash,
    Search
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { API_BASE_URL } from '../../config/api';
import { useToast } from '../../contexts/ToastContext';

/**
 * Credit costs for different scraping methods
 * 1 credit = 1 lead for all APIFY features
 */
const CREDIT_COSTS = {
    // Unipile features - FREE
    followers: { cost: 0, per: 'lead', badge: 'FREE', provider: 'unipile' },
    following: { cost: 0, per: 'lead', badge: 'FREE', provider: 'unipile' },
    post_comments: { cost: 0, per: 'lead', badge: 'FREE', provider: 'unipile' },

    // Twitter features - FREE (using containerized workers)
    keyword_search: { cost: 0, per: 'lead', badge: 'FREE', provider: 'twitter' },
    advanced_search: { cost: 0, per: 'lead', badge: 'FREE', provider: 'twitter' },

    // APIFY features - PAID (1 credit = 1 lead)
    apify_hashtag: { cost: 1, per: 'lead', badge: 'PREMIUM', provider: 'apify' },
    apify_profile: { cost: 1, per: 'lead', badge: 'PREMIUM', provider: 'apify' }
} as const;

interface SocialAccount {
    id: string;
    username: string;
    platform_name: string;
    platform_display_name: string;
    status: string;
}

interface ScrapingCampaignFormProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
    prefillData?: {
        name: string;
        source_type: string;
        source_value: string;
        target_count: number;
        searchConfig: {
            keywords: string[];
            matchLogic: 'any' | 'all';
            includeHashtags: boolean;
            includeMentions: boolean;
            advancedFilters: {
                lang: string;
                minFaves: number | null;
                verified: boolean;
                hasLinks: boolean;
                noRetweets: boolean;
            };
        };
        filters: {
            min_followers: number;
            max_followers: number | null;
            verified_only: boolean;
            has_bio: boolean;
            exclude_business: boolean;
        };
    };
}

const ScrapingCampaignForm: React.FC<ScrapingCampaignFormProps> = ({ isOpen, onClose, onSuccess, prefillData }) => {
    const { success: showSuccessToast, error: showErrorToast } = useToast();
    const [currentStep, setCurrentStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const [loadingAccounts, setLoadingAccounts] = useState(false);
    const [socialAccounts, setSocialAccounts] = useState<SocialAccount[]>([]);
    const [selectedAccount, setSelectedAccount] = useState<SocialAccount | null>(null);
    const [isPrefilled, setIsPrefilled] = useState(false);
    const [creditBalance, setCreditBalance] = useState<{
        available: number;
        total: number;
    } | null>(null);
    const [loadingCredits, setLoadingCredits] = useState(false);

    const [formData, setFormData] = useState({
        name: '',
        account_id: '',
        source_type: 'keyword_search', // Changed from 'followers' to 'keyword_search'
        source_value: '',
        target_count: 200,
        keywords: [] as string[], // For keyword search
        searchConfig: {
            keywords: [] as string[],
            matchLogic: 'any' as 'any' | 'all',
            includeHashtags: false,
            includeMentions: false,
            advancedFilters: {
                lang: '',
                minFaves: null as number | null,
                verified: false,
                hasLinks: false,
                noRetweets: true
            }
        },
        filters: {
            min_followers: 0,
            max_followers: null as number | null,
            verified_only: false,
            has_bio: false,
            exclude_business: false
        }
    });

    const steps = [
        { id: 1, title: 'Setup', icon: Settings, description: 'Campaign name and account' },
        { id: 2, title: 'Source', icon: Users, description: 'Lead scraping source' },
        // { id: 3, title: 'Filters', icon: Filter, description: 'Lead quality filters' },
        { id: 3, title: 'Review', icon: CheckCircle, description: 'Review and create' }
    ];

    useEffect(() => {
        if (isOpen) {
            fetchAccounts();
            fetchCreditBalance();
            // If prefillData is provided, populate the form and start at first step (only once)
            if (prefillData && !isPrefilled) {
                setFormData({
                    name: prefillData.name,
                    account_id: '',
                    source_type: prefillData.source_type,
                    source_value: prefillData.source_value,
                    target_count: prefillData.target_count,
                    keywords: prefillData.searchConfig?.keywords || [],
                    searchConfig: prefillData.searchConfig || {
                        keywords: [],
                        matchLogic: 'any',
                        includeHashtags: false,
                        includeMentions: false,
                        advancedFilters: {
                            lang: '',
                            minFaves: null,
                            verified: false,
                            hasLinks: false,
                            noRetweets: true
                        }
                    },
                    filters: prefillData.filters
                });
                setCurrentStep(1); // Start at the first step
                setIsPrefilled(true);
            }
        } else {
            // Reset when modal closes
            setIsPrefilled(false);
            setCurrentStep(1);
        }
    }, [isOpen, prefillData, isPrefilled]);

    const fetchAccounts = async () => {
        setLoadingAccounts(true);
        try {
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            const response = await fetch(`${API_BASE_URL}/social-accounts`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const accountsData = await response.json();
                const activeAccounts = accountsData.filter((acc: any) => acc.status === 'active');
                setSocialAccounts(activeAccounts);
            }
        } catch (error) {
            console.error('Error fetching accounts:', error);
        } finally {
            setLoadingAccounts(false);
        }
    };

    const fetchCreditBalance = async () => {
        setLoadingCredits(true);
        try {
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            const response = await fetch(`${API_BASE_URL}/lead-scraping/credits`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const balance = await response.json();
                setCreditBalance(balance);
            }
        } catch (error) {
            console.error('Error fetching credit balance:', error);
        } finally {
            setLoadingCredits(false);
        }
    };

    const handleAccountSelect = (accountId: string) => {
        const account = socialAccounts.find(acc => acc.id === accountId);
        setSelectedAccount(account || null);

        // Set default source_type based on platform
        let defaultSourceType = formData.source_type;
        if (account) {
            if (account.platform_name === 'instagram' || account.platform_name === 'linkedin') {
                // Instagram/LinkedIn only support followers and following
                defaultSourceType = 'followers';
            } else if (account.platform_name === 'twitter') {
                // Twitter defaults to keyword_search
                if (formData.source_type !== 'keyword_search' && formData.source_type !== 'advanced_search' &&
                    formData.source_type !== 'followers' && formData.source_type !== 'following' && formData.source_type !== 'hashtag') {
                    defaultSourceType = 'keyword_search';
                }
            }
        }

        setFormData({ ...formData, account_id: accountId, source_type: defaultSourceType });
    };

    const handleSubmit = async () => {
        setLoading(true);

        try {
            // Check credit balance for APIFY features before submission
            if ((formData.source_type === 'apify_hashtag' || formData.source_type === 'apify_profile')
                && creditBalance && creditBalance.available < formData.target_count) {
                showErrorToast(`Insufficient credits. You have ${creditBalance.available} but need ${formData.target_count}.`, {
                    title: 'Insufficient Credits'
                });
                setLoading(false);
                return;
            }

            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            // Build payload based on source type
            const isSearchType = formData.source_type === 'keyword_search' || formData.source_type === 'advanced_search';

            const campaignPayload: any = {
                name: formData.name,
                account_id: formData.account_id,
                sources: {
                    type: formData.source_type,
                    value: isSearchType ? JSON.stringify(formData.searchConfig.keywords) : formData.source_value
                },
                target_count: formData.target_count,
                filters: formData.filters
            };

            // Include searchConfig for keyword/advanced search
            if (isSearchType) {
                campaignPayload.searchConfig = formData.searchConfig;
            }

            const response = await fetch(`${API_BASE_URL}/lead-scraping/campaigns`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(campaignPayload)
            });

            if (response.ok) {
                showSuccessToast('Scraping campaign created successfully!', {
                    title: '🎉 Campaign Created',
                    duration: 4000
                });
                onSuccess();
                onClose();
                // Reset form
                setFormData({
                    name: '',
                    account_id: '',
                    source_type: 'keyword_search',
                    source_value: '',
                    target_count: 200,
                    keywords: [],
                    searchConfig: {
                        keywords: [],
                        matchLogic: 'any',
                        includeHashtags: false,
                        includeMentions: false,
                        advancedFilters: {
                            lang: '',
                            minFaves: null,
                            verified: false,
                            hasLinks: false,
                            noRetweets: true
                        }
                    },
                    filters: {
                        min_followers: 0,
                        max_followers: null,
                        verified_only: false,
                        has_bio: false,
                        exclude_business: false
                    }
                });
                setCurrentStep(1);
                setSelectedAccount(null);
            } else {
                const error = await response.json();
                showErrorToast(error.error || 'Failed to create campaign. Please try again.', {
                    title: 'Campaign Creation Failed'
                });
            }
        } catch (error) {
            console.error('Error creating campaign:', error);
            showErrorToast('Failed to create campaign. Please try again.', {
                title: 'Error'
            });
        } finally {
            setLoading(false);
        }
    };

    const canProceed = (step: number) => {
        switch (step) {
            case 1:
                return formData.name && formData.account_id;
            case 2:
                // For keyword search, check keywords; for others, check source_value
                if (formData.source_type === 'keyword_search' || formData.source_type === 'advanced_search') {
                    return formData.searchConfig.keywords.length > 0;
                }
                if (formData.source_type === 'post_comments') {
                    // Basic validation - at least 6 characters
                    return formData.source_value && formData.source_value.trim().length >= 6;
                }
                // APIFY features validation - at least 3 characters
                if (formData.source_type === 'apify_hashtag' || formData.source_type === 'apify_profile') {
                    return formData.source_value && formData.source_value.trim().length >= 3;
                }
                return formData.source_value;
            case 3:
                return true; // Filters are optional
            default:
                return false;
        }
    };

    const getPlatformIcon = (platform: string) => {
        switch (platform) {
            case 'instagram':
                return <Instagram className="w-4 h-4" />;
            case 'twitter':
                return <Twitter className="w-4 h-4" />;
            default:
                return <Users className="w-4 h-4" />;
        }
    };

    const getSourceIcon = (sourceType: string) => {
        switch (sourceType) {
            case 'hashtag':
                return <Hash className="w-4 h-4" />;
            case 'keyword':
                return <Search className="w-4 h-4" />;
            default:
                return <Users className="w-4 h-4" />;
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
            <div className="bg-[#1A1A1A] border border-[#333333] rounded-xl w-full max-w-5xl max-h-[95vh] overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-[#333333]">
                    <div>
                        <h2 className="text-xl font-semibold text-white">Create Scraping Campaign</h2>
                        <p className="text-sm text-[#808080] mt-1">Step {currentStep} of {steps.length}</p>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors"
                    >
                        <X className="w-5 h-5 text-[#808080]" />
                    </button>
                </div>

                {/* Progress Bar */}
                <div className="px-6 py-4 bg-[#151515] border-b border-[#333333]">
                    <div className="flex items-center space-x-4">
                        {steps.map((step, index) => (
                            <React.Fragment key={step.id}>
                                <div className="flex flex-col items-center">
                                    <div className={`
                                        w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium
                                        ${currentStep >= step.id 
                                            ? 'bg-[#1D9BF0] text-white' 
                                            : 'bg-[#2A2A2A] text-[#808080]'
                                        }
                                    `}>
                                        {currentStep > step.id ? (
                                            <CheckCircle className="w-4 h-4" />
                                        ) : (
                                            <step.icon className="w-4 h-4" />
                                        )}
                                    </div>
                                    <span className="text-xs text-[#808080] mt-1 text-center">{step.title}</span>
                                </div>
                                {index < steps.length - 1 && (
                                    <div className={`
                                        flex-1 h-0.5 
                                        ${currentStep > step.id ? 'bg-[#1D9BF0]' : 'bg-[#333333]'}
                                    `} />
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                </div>

                {/* Content */}
                <div className="p-6 overflow-y-auto" style={{ maxHeight: 'calc(95vh - 280px)' }}>
                    {currentStep === 1 && (
                        <div className="space-y-6">
                            <div>
                                <h3 className="text-lg font-medium text-white mb-4">Campaign Setup</h3>
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                            Campaign Name
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.name}
                                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                            placeholder="e.g., Tech Startup Founders"
                                            className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white placeholder-[#808080] focus:border-[#1D9BF0] focus:outline-none"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                            Social Media Account
                                        </label>
                                        {loadingAccounts ? (
                                            <div className="flex items-center justify-center p-4 bg-[#2A2A2A] border border-[#333333] rounded-lg">
                                                <Loader2 className="w-4 h-4 text-[#1D9BF0] animate-spin mr-2" />
                                                <span className="text-sm text-[#808080]">Loading accounts...</span>
                                            </div>
                                        ) : socialAccounts.length === 0 ? (
                                            <div className="p-4 border border-[#D32F2F]/20 bg-[#D32F2F]/10 rounded-lg">
                                                <div className="flex items-center text-[#D32F2F]">
                                                    <AlertTriangle className="w-4 h-4 mr-2" />
                                                    <span className="text-sm">No active accounts found</span>
                                                </div>
                                                <p className="text-xs text-[#808080] mt-1">
                                                    Please add and verify a social media account first.
                                                </p>
                                            </div>
                                        ) : (
                                            <select
                                                value={formData.account_id}
                                                onChange={(e) => handleAccountSelect(e.target.value)}
                                                className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white focus:border-[#1D9BF0] focus:outline-none"
                                            >
                                                <option value="">Select an account</option>
                                                {socialAccounts.map(account => (
                                                    <option key={account.id} value={account.id}>
                                                        @{account.username} ({account.platform_display_name})
                                                    </option>
                                                ))}
                                            </select>
                                        )}
                                    </div>

                                    {selectedAccount && (
                                        <div className="p-4 bg-[#2A2A2A] rounded-lg border border-[#333333]">
                                            <div className="flex items-center">
                                                {getPlatformIcon(selectedAccount.platform_name)}
                                                <span className="ml-2 text-white font-medium">
                                                    @{selectedAccount.username}
                                                </span>
                                                <span className="ml-2 text-xs bg-[#16A34A]/20 text-[#16A34A] px-2 py-1 rounded">
                                                    Active
                                                </span>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {currentStep === 2 && (
                        <div className="space-y-6">
                            <div>
                                <h3 className="text-lg font-medium text-white mb-4">Lead Source</h3>
                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                    {/* Left side - Form inputs */}
                                    <div className="lg:col-span-2 space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                            Scraping Method
                                        </label>
                                        <select
                                            value={formData.source_type}
                                            onChange={(e) => setFormData({ ...formData, source_type: e.target.value })}
                                            className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white focus:border-[#1D9BF0] focus:outline-none"
                                        >
                                            {/* Twitter: All scraping methods available */}
                                            {selectedAccount?.platform_name === 'twitter' && (
                                                <>
                                                    <option value="keyword_search">🔥 Keyword Search (Recommended)</option>
                                                    <option value="advanced_search">⚡ Advanced Search</option>
                                                    <option value="followers">👥 Followers (⚠️ Limited Results)</option>
                                                    <option value="following">👥 Following (⚠️ Limited Results)</option>
                                                    <option value="hashtag">Hashtag posts</option>
                                                </>
                                            )}

                                            {/* Instagram/LinkedIn: Only followers and following via Unipile */}
                                            {(selectedAccount?.platform_name === 'instagram' || selectedAccount?.platform_name === 'linkedin') && (
                                                <>
                                                    <option value="followers">👥 Followers</option>
                                                    <option value="following">👥 Following</option>
                                                    {selectedAccount?.platform_name === 'instagram' && (
                                                        <>
                                                            <option value="post_comments">💬 Post Comments</option>
                                                            <option value="apify_hashtag">🔥 Hashtag Search (Premium)</option>
                                                            <option value="apify_profile">🔍 Profile/Username Search (Premium)</option>
                                                        </>
                                                    )}
                                                </>
                                            )}
                                        </select>

                                        {/* Credit cost display for APIFY features */}
                                        {(formData.source_type === 'apify_hashtag' || formData.source_type === 'apify_profile') && (
                                            <div className="mt-2 p-3 bg-[#1D9BF0]/10 border border-[#1D9BF0]/30 rounded-lg">
                                                <div className="flex items-start gap-2">
                                                    <Info className="w-4 h-4 text-[#1D9BF0] flex-shrink-0 mt-0.5" />
                                                    <div className="text-sm">
                                                        <p className="text-[#1D9BF0] font-medium">
                                                            Premium Feature - Cost: 1 credit per lead
                                                        </p>
                                                        <p className="text-[#808080] mt-1">
                                                            Estimated cost for {formData.target_count} leads: <span className="font-semibold text-white">{formData.target_count} credits</span>
                                                        </p>
                                                        {creditBalance && (
                                                            <p className="text-[#808080] mt-1">
                                                                Available credits: <span className={`font-semibold ${creditBalance.available >= formData.target_count ? 'text-[#16A34A]' : 'text-[#D32F2F]'}`}>
                                                                    {creditBalance.available} / {creditBalance.total}
                                                                </span>
                                                            </p>
                                                        )}
                                                        {creditBalance && creditBalance.available < formData.target_count && (
                                                            <p className="text-[#D32F2F] mt-2 text-xs font-medium">
                                                                ⚠️ Insufficient credits. You need {formData.target_count - creditBalance.available} more credits.
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Keyword Search UI */}
                                    {(formData.source_type === 'keyword_search' || formData.source_type === 'advanced_search') ? (
                                        <div className="space-y-4">
                                            <div>
                                                <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                                    Keywords
                                                </label>
                                                <div className="flex items-center gap-2">
                                                    <input
                                                        type="text"
                                                        placeholder="Enter keyword and press Enter"
                                                        className="flex-1 px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white placeholder-[#808080] focus:border-[#1D9BF0] focus:outline-none"
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Enter' && e.currentTarget.value.trim()) {
                                                                e.preventDefault();
                                                                const newKeyword = e.currentTarget.value.trim();
                                                                const updatedKeywords = [...formData.searchConfig.keywords, newKeyword];
                                                                setFormData({
                                                                    ...formData,
                                                                    searchConfig: {
                                                                        ...formData.searchConfig,
                                                                        keywords: updatedKeywords
                                                                    }
                                                                });
                                                                e.currentTarget.value = '';
                                                            }
                                                        }}
                                                    />
                                                </div>
                                                <p className="text-xs text-[#808080] mt-1">
                                                    Type a keyword and press Enter to add (e.g., "AI consultant", "startup founder")
                                                </p>

                                                {/* Keyword chips */}
                                                {formData.searchConfig.keywords.length > 0 && (
                                                    <div className="flex flex-wrap gap-2 mt-3">
                                                        {formData.searchConfig.keywords.map((keyword, index) => (
                                                            <div key={index} className="inline-flex items-center gap-1 px-3 py-1 bg-[#1D9BF0]/20 text-[#1D9BF0] rounded-full text-sm">
                                                                <span>{keyword}</span>
                                                                <button
                                                                    onClick={() => {
                                                                        const updatedKeywords = formData.searchConfig.keywords.filter((_, i) => i !== index);
                                                                        setFormData({
                                                                            ...formData,
                                                                            searchConfig: {
                                                                                ...formData.searchConfig,
                                                                                keywords: updatedKeywords
                                                                            }
                                                                        });
                                                                    }}
                                                                    className="text-[#1D9BF0] hover:text-white"
                                                                >
                                                                    <X className="w-3 h-3" />
                                                                </button>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>

                                            {/* Match Logic */}
                                            <div>
                                                <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                                    Match Logic
                                                </label>
                                                <div className="flex items-center gap-4">
                                                    <label className="flex items-center cursor-pointer">
                                                        <input
                                                            type="radio"
                                                            checked={formData.searchConfig.matchLogic === 'any'}
                                                            onChange={() => setFormData({
                                                                ...formData,
                                                                searchConfig: {
                                                                    ...formData.searchConfig,
                                                                    matchLogic: 'any'
                                                                }
                                                            })}
                                                            className="w-4 h-4 text-[#1D9BF0] bg-[#2A2A2A] border-[#333333]"
                                                        />
                                                        <span className="ml-2 text-sm text-white">Match Any</span>
                                                    </label>
                                                    <label className="flex items-center cursor-pointer">
                                                        <input
                                                            type="radio"
                                                            checked={formData.searchConfig.matchLogic === 'all'}
                                                            onChange={() => setFormData({
                                                                ...formData,
                                                                searchConfig: {
                                                                    ...formData.searchConfig,
                                                                    matchLogic: 'all'
                                                                }
                                                            })}
                                                            className="w-4 h-4 text-[#1D9BF0] bg-[#2A2A2A] border-[#333333]"
                                                        />
                                                        <span className="ml-2 text-sm text-white">Match All</span>
                                                    </label>
                                                </div>
                                            </div>

                                            {/* Auto-include options */}
                                            <div className="space-y-2">
                                                <label className="flex items-center cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.searchConfig.includeHashtags}
                                                        onChange={(e) => setFormData({
                                                            ...formData,
                                                            searchConfig: {
                                                                ...formData.searchConfig,
                                                                includeHashtags: e.target.checked
                                                            }
                                                        })}
                                                        className="w-4 h-4 bg-[#2A2A2A] border border-[#333333] rounded text-[#1D9BF0] focus:ring-[#1D9BF0]"
                                                    />
                                                    <span className="ml-2 text-sm text-white">Auto-include Hashtags</span>
                                                </label>
                                                <label className="flex items-center cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.searchConfig.includeMentions}
                                                        onChange={(e) => setFormData({
                                                            ...formData,
                                                            searchConfig: {
                                                                ...formData.searchConfig,
                                                                includeMentions: e.target.checked
                                                            }
                                                        })}
                                                        className="w-4 h-4 bg-[#2A2A2A] border border-[#333333] rounded text-[#1D9BF0] focus:ring-[#1D9BF0]"
                                                    />
                                                    <span className="ml-2 text-sm text-white">Auto-include Mentions</span>
                                                </label>
                                            </div>

                                            {/* Advanced Filters (for advanced_search only) */}
                                            {formData.source_type === 'advanced_search' && (
                                                <details className="mt-4">
                                                    <summary className="text-sm font-medium text-[#1D9BF0] cursor-pointer mb-3">
                                                        Advanced Filters (Optional)
                                                    </summary>
                                                    <div className="space-y-3 pl-4 border-l-2 border-[#1D9BF0]/30">
                                                        <div className="grid grid-cols-2 gap-3">
                                                            <div>
                                                                <label className="block text-xs text-[#CCCCCC] mb-1">Language</label>
                                                                <select
                                                                    value={formData.searchConfig.advancedFilters.lang}
                                                                    onChange={(e) => setFormData({
                                                                        ...formData,
                                                                        searchConfig: {
                                                                            ...formData.searchConfig,
                                                                            advancedFilters: {
                                                                                ...formData.searchConfig.advancedFilters,
                                                                                lang: e.target.value
                                                                            }
                                                                        }
                                                                    })}
                                                                    className="w-full px-2 py-1 text-sm bg-[#2A2A2A] border border-[#333333] rounded text-white"
                                                                >
                                                                    <option value="">Any</option>
                                                                    <option value="en">English</option>
                                                                    <option value="es">Spanish</option>
                                                                    <option value="fr">French</option>
                                                                    <option value="de">German</option>
                                                                </select>
                                                            </div>
                                                            <div>
                                                                <label className="block text-xs text-[#CCCCCC] mb-1">Min Likes</label>
                                                                <input
                                                                    type="number"
                                                                    min="0"
                                                                    value={formData.searchConfig.advancedFilters.minFaves || ''}
                                                                    onChange={(e) => setFormData({
                                                                        ...formData,
                                                                        searchConfig: {
                                                                            ...formData.searchConfig,
                                                                            advancedFilters: {
                                                                                ...formData.searchConfig.advancedFilters,
                                                                                minFaves: e.target.value ? parseInt(e.target.value) : null
                                                                            }
                                                                        }
                                                                    })}
                                                                    placeholder="0"
                                                                    className="w-full px-2 py-1 text-sm bg-[#2A2A2A] border border-[#333333] rounded text-white"
                                                                />
                                                            </div>
                                                        </div>
                                                        <div className="space-y-2">
                                                            <label className="flex items-center cursor-pointer">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={formData.searchConfig.advancedFilters.verified}
                                                                    onChange={(e) => setFormData({
                                                                        ...formData,
                                                                        searchConfig: {
                                                                            ...formData.searchConfig,
                                                                            advancedFilters: {
                                                                                ...formData.searchConfig.advancedFilters,
                                                                                verified: e.target.checked
                                                                            }
                                                                        }
                                                                    })}
                                                                    className="w-4 h-4 bg-[#2A2A2A] border border-[#333333] rounded text-[#1D9BF0]"
                                                                />
                                                                <span className="ml-2 text-xs text-white">Verified only</span>
                                                            </label>
                                                            <label className="flex items-center cursor-pointer">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={formData.searchConfig.advancedFilters.hasLinks}
                                                                    onChange={(e) => setFormData({
                                                                        ...formData,
                                                                        searchConfig: {
                                                                            ...formData.searchConfig,
                                                                            advancedFilters: {
                                                                                ...formData.searchConfig.advancedFilters,
                                                                                hasLinks: e.target.checked
                                                                            }
                                                                        }
                                                                    })}
                                                                    className="w-4 h-4 bg-[#2A2A2A] border border-[#333333] rounded text-[#1D9BF0]"
                                                                />
                                                                <span className="ml-2 text-xs text-white">Has links</span>
                                                            </label>
                                                            <label className="flex items-center cursor-pointer">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={formData.searchConfig.advancedFilters.noRetweets}
                                                                    onChange={(e) => setFormData({
                                                                        ...formData,
                                                                        searchConfig: {
                                                                            ...formData.searchConfig,
                                                                            advancedFilters: {
                                                                                ...formData.searchConfig.advancedFilters,
                                                                                noRetweets: e.target.checked
                                                                            }
                                                                        }
                                                                    })}
                                                                    className="w-4 h-4 bg-[#2A2A2A] border border-[#333333] rounded text-[#1D9BF0]"
                                                                />
                                                                <span className="ml-2 text-xs text-white">No retweets</span>
                                                            </label>
                                                        </div>
                                                    </div>
                                                </details>
                                            )}
                                        </div>
                                    ) : formData.source_type === 'post_comments' ? (
                                        /* Post Comments UI */
                                        <div>
                                            <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                                Instagram Post URL or ID
                                            </label>
                                            <div className="relative">
                                                <div className="absolute left-3 top-2.5">
                                                    <Hash className="w-4 h-4 text-[#808080]" />
                                                </div>
                                                <input
                                                    type="text"
                                                    value={formData.source_value}
                                                    onChange={(e) => setFormData({ ...formData, source_value: e.target.value })}
                                                    placeholder="instagram.com/p/ABC123def456 or ABC123def456"
                                                    className="w-full pl-10 pr-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white placeholder-[#808080] focus:border-[#1D9BF0] focus:outline-none"
                                                />
                                            </div>
                                            <p className="text-xs text-[#808080] mt-1">
                                                Paste the Instagram post URL or just the post ID to scrape comment authors
                                            </p>
                                        </div>
                                    ) : formData.source_type === 'apify_profile' ? (
                                        /* APIFY Profile Search UI */
                                        <div>
                                            <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                                Username or Search Term
                                            </label>
                                            <div className="relative">
                                                <div className="absolute left-3 top-2.5">
                                                    <Search className="w-4 h-4 text-[#808080]" />
                                                </div>
                                                <input
                                                    type="text"
                                                    value={formData.source_value}
                                                    onChange={(e) => setFormData({ ...formData, source_value: e.target.value })}
                                                    placeholder="elonmusk or tech entrepreneur"
                                                    className="w-full pl-10 pr-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white placeholder-[#808080] focus:border-[#1D9BF0] focus:outline-none"
                                                />
                                            </div>
                                            <p className="text-xs text-[#808080] mt-1">
                                                Enter Instagram username (without @) or search keyword
                                            </p>
                                        </div>
                                    ) : formData.source_type === 'apify_hashtag' ? (
                                        /* APIFY Hashtag Search UI */
                                        <div>
                                            <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                                Hashtag
                                            </label>
                                            <div className="relative">
                                                <div className="absolute left-3 top-2.5">
                                                    <Hash className="w-4 h-4 text-[#808080]" />
                                                </div>
                                                <input
                                                    type="text"
                                                    value={formData.source_value}
                                                    onChange={(e) => setFormData({ ...formData, source_value: e.target.value })}
                                                    placeholder="startup"
                                                    className="w-full pl-10 pr-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white placeholder-[#808080] focus:border-[#1D9BF0] focus:outline-none"
                                                />
                                            </div>
                                            <p className="text-xs text-[#808080] mt-1">
                                                Enter hashtag without # symbol
                                            </p>
                                        </div>
                                    ) : (
                                        /* Traditional source value input for followers/following/hashtag */
                                        <div>
                                            <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                                {formData.source_type === 'hashtag' ? 'Hashtag' : 'Target Username'}
                                            </label>
                                            <div className="relative">
                                                <div className="absolute left-3 top-2.5">
                                                    {getSourceIcon(formData.source_type)}
                                                </div>
                                                <input
                                                    type="text"
                                                    value={formData.source_value}
                                                    onChange={(e) => setFormData({ ...formData, source_value: e.target.value })}
                                                    placeholder={
                                                        formData.source_type === 'hashtag' ? 'startup' : 'elonmusk'
                                                    }
                                                    className="w-full pl-10 pr-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white placeholder-[#808080] focus:border-[#1D9BF0] focus:outline-none"
                                                />
                                            </div>
                                            <p className="text-xs text-[#808080] mt-1">
                                                {formData.source_type === 'hashtag' ? 'Enter without #' : 'Enter without @ symbol'}
                                            </p>
                                            {/*{(formData.source_type === 'followers' || formData.source_type === 'following') && (*/}
                                            {/*    <div className="mt-2 p-2 bg-[#F59E0B]/10 border border-[#F59E0B]/20 rounded">*/}
                                            {/*        <p className="text-xs text-[#F59E0B]">*/}
                                            {/*            ⚠️ Limited to ~100-500 results due to Twitter scroll limitations. Use Keyword Search for larger campaigns.*/}
                                            {/*        </p>*/}
                                            {/*    </div>*/}
                                            {/*)}*/}
                                        </div>
                                    )}

                                    <div>
                                        <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                            Lead Limit
                                        </label>
                                        <input
                                            type="number"
                                            min="200"
                                            max="10000"
                                            value={formData.target_count}
                                            onChange={(e) => setFormData({ ...formData, target_count: parseInt(e.target.value) || 200 })}
                                            className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white focus:border-[#1D9BF0] focus:outline-none"
                                        />
                                        <p className="text-xs text-[#808080] mt-1">
                                            Maximum number of leads to collect (200-10,000)
                                        </p>
                                    </div>
                                    </div>

                                    {/* Right side - Funnel Visualization */}
                                    {(formData.source_type === 'keyword_search' || formData.source_type === 'advanced_search') && (
                                        <div className="lg:col-span-1">
                                            <div className="sticky top-0 bg-[#2A2A2A] border border-[#333333] rounded-lg p-4">
                                                <h4 className="text-sm font-medium text-[#CCCCCC] mb-4 text-center">Lead Estimate</h4>

                                                {/* Funnel Container */}
                                                <div className="relative h-56 flex items-center justify-center mb-3">
                                                    {/* Single SVG for entire funnel - 3D style */}
                                                    <svg viewBox="0 0 280 240" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
                                                        <defs>
                                                            {/* Brand blue gradient - solid fill */}
                                                            <linearGradient id="brandBlueGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                                                                <stop offset="0%" stopColor="#1D9BF0" stopOpacity="1" />
                                                                <stop offset="50%" stopColor="#1A8CD8" stopOpacity="1" />
                                                                <stop offset="100%" stopColor="#1780C6" stopOpacity="1" />
                                                            </linearGradient>

                                                            {/* Light reflection gradient - lighter brand blue */}
                                                            <linearGradient id="lightReflection" x1="0%" y1="0%" x2="100%" y2="0%">
                                                                <stop offset="0%" stopColor="#5FB9F7" stopOpacity="0.6" />
                                                                <stop offset="50%" stopColor="#3BAAF5" stopOpacity="0.7" />
                                                                <stop offset="100%" stopColor="#1D9BF0" stopOpacity="0.4" />
                                                            </linearGradient>

                                                            {/* Dark shadow gradient - darker brand blue */}
                                                            <linearGradient id="darkShadow" x1="100%" y1="0%" x2="0%" y2="0%">
                                                                <stop offset="0%" stopColor="#0C5A8F" stopOpacity="0.7" />
                                                                <stop offset="100%" stopColor="#1470B0" stopOpacity="0.5" />
                                                            </linearGradient>

                                                            {/* Funnel outer gradient - dark background */}
                                                            <linearGradient id="funnelOuter" x1="0%" y1="0%" x2="100%" y2="0%">
                                                                <stop offset="0%" stopColor="#262626" />
                                                                <stop offset="50%" stopColor="#1F1F1F" />
                                                                <stop offset="100%" stopColor="#171717" />
                                                            </linearGradient>

                                                            {/* Clip path for wider rounded funnel shape */}
                                                            <clipPath id="funnelClip">
                                                                {/* Top wider hexagon-like shape */}
                                                                <path d="M 40 20 L 70 10 L 210 10 L 240 20 L 200 120 C 192 126, 182 132, 172 136 L 108 136 C 98 132, 88 126, 80 120 Z" />
                                                                {/* Rounded bottom tube */}
                                                                <ellipse cx="140" cy="136" rx="36" ry="9" />
                                                                <rect x="104" y="136" width="72" height="90" />
                                                                <ellipse cx="140" cy="226" rx="32" ry="8" />
                                                            </clipPath>
                                                        </defs>

                                                        {/* Funnel shell - background */}
                                                        <g>
                                                            {/* Main body with 3D effect - wider */}
                                                            <path
                                                                d="M 40 20 L 70 10 L 210 10 L 240 20 L 200 120 C 192 126, 182 132, 172 136 L 108 136 C 98 132, 88 126, 80 120 Z"
                                                                fill="url(#funnelOuter)"
                                                                stroke="#404040"
                                                                strokeWidth="2"
                                                            />

                                                            {/* Top ellipse - 3D opening - wider */}
                                                            <ellipse cx="140" cy="15" rx="80" ry="13" fill="#1A1A1A" stroke="#404040" strokeWidth="2" />

                                                            {/* Middle transition ellipse */}
                                                            <ellipse cx="140" cy="136" rx="36" ry="9" fill="#1F1F1F" stroke="#404040" strokeWidth="1.5" />

                                                            {/* Bottom tube */}
                                                            <rect x="104" y="136" width="72" height="90" fill="url(#funnelOuter)" stroke="#404040" strokeWidth="2" />

                                                            {/* Bottom opening */}
                                                            <ellipse cx="140" cy="226" rx="32" ry="8" fill="#151515" stroke="#404040" strokeWidth="2" />
                                                        </g>

                                                        {/* Fill with brand blue */}
                                                        <g clipPath="url(#funnelClip)">
                                                            {(() => {
                                                                const estimatedLeadsPerKeyword = 50;
                                                                const totalEstimated = formData.searchConfig.keywords.length * estimatedLeadsPerKeyword;
                                                                const percentage = Math.min((totalEstimated / formData.target_count) * 100, 100);

                                                                // Calculate fill height from bottom (226) to top (15)
                                                                const totalHeight = 211; // 226 - 15
                                                                const fillHeight = (percentage / 100) * totalHeight;
                                                                const fillTop = 226 - fillHeight;

                                                                return percentage > 0 ? (
                                                                    <>
                                                                        {/* Main fill body */}
                                                                        <rect
                                                                            x="0"
                                                                            y={fillTop}
                                                                            width="280"
                                                                            height={fillHeight + 15}
                                                                            fill="url(#brandBlueGradient)"
                                                                            className="transition-all duration-700 ease-out"
                                                                        />

                                                                        {/* Left highlight for 3D effect */}
                                                                        <rect
                                                                            x="40"
                                                                            y={fillTop}
                                                                            width="50"
                                                                            height={fillHeight + 15}
                                                                            fill="url(#lightReflection)"
                                                                            className="transition-all duration-700 ease-out"
                                                                        />

                                                                        {/* Right shadow for 3D depth */}
                                                                        <rect
                                                                            x="190"
                                                                            y={fillTop}
                                                                            width="50"
                                                                            height={fillHeight + 15}
                                                                            fill="url(#darkShadow)"
                                                                            className="transition-all duration-700 ease-out"
                                                                        />

                                                                        {/* Surface ellipse when not full */}
                                                                        {percentage < 100 && (
                                                                            <ellipse
                                                                                cx="140"
                                                                                cy={fillTop}
                                                                                rx="85"
                                                                                ry="7"
                                                                                fill="#5FB9F7"
                                                                                opacity="0.4"
                                                                                className="transition-all duration-700 ease-out"
                                                                            />
                                                                        )}
                                                                    </>
                                                                ) : null;
                                                            })()}
                                                        </g>

                                                        {/* Outer rim highlights for polish */}
                                                        <g>
                                                            {/* Left edge highlight */}
                                                            <path
                                                                d="M 40 20 L 70 10 L 73 13 L 44 24 L 83 122 C 86 127, 90 131, 95 134 L 92 137 C 87 133, 83 128, 80 123 Z"
                                                                fill="#404040"
                                                                opacity="0.3"
                                                            />
                                                            {/* Right edge shadow */}
                                                            <path
                                                                d="M 240 20 L 210 10 L 207 13 L 236 24 L 197 122 C 194 127, 190 131, 185 134 L 188 137 C 193 133, 197 128, 200 123 Z"
                                                                fill="#000000"
                                                                opacity="0.4"
                                                            />
                                                        </g>
                                                    </svg>
                                                </div>

                                                {/* Stats */}
                                                <div className="space-y-2">
                                                    {(() => {
                                                        const estimatedLeadsPerKeyword = 50;
                                                        const totalEstimated = formData.searchConfig.keywords.length * estimatedLeadsPerKeyword;
                                                        const percentage = Math.min((totalEstimated / formData.target_count) * 100, 100);

                                                        return (
                                                            <>
                                                                <div className="flex justify-between items-center text-sm">
                                                                    <span className="text-[#808080]">Estimated:</span>
                                                                    <span className={`font-medium ${percentage >= 100 ? 'text-[#16A34A]' : 'text-[#1D9BF0]'}`}>
                                                                        ~{totalEstimated.toLocaleString()}
                                                                    </span>
                                                                </div>

                                                                <div className="flex justify-between items-center text-sm">
                                                                    <span className="text-[#808080]">Target:</span>
                                                                    <span className="text-white font-medium">
                                                                        {formData.target_count.toLocaleString()}
                                                                    </span>
                                                                </div>

                                                                {/* Progress bar */}
                                                                <div className="w-full bg-[#333333] rounded-full h-2 overflow-hidden">
                                                                    <div
                                                                        className={`h-full transition-all duration-500 ${
                                                                            percentage >= 100 ? 'bg-[#16A34A]' : 'bg-[#1D9BF0]'
                                                                        }`}
                                                                        style={{ width: `${percentage}%` }}
                                                                    />
                                                                </div>

                                                                <div className="text-center">
                                                                    <span className={`text-2xl font-bold ${
                                                                        percentage >= 100 ? 'text-[#16A34A]' : percentage > 50 ? 'text-[#1D9BF0]' : 'text-[#F59E0B]'
                                                                    }`}>
                                                                        {percentage.toFixed(0)}%
                                                                    </span>
                                                                </div>

                                                                {/* Status message */}
                                                                <div className={`text-xs text-center p-2 rounded ${
                                                                    percentage >= 100
                                                                        ? 'bg-[#16A34A]/10 text-[#16A34A]'
                                                                        : percentage > 50
                                                                        ? 'bg-[#1D9BF0]/10 text-[#1D9BF0]'
                                                                        : 'bg-[#F59E0B]/10 text-[#F59E0B]'
                                                                }`}>
                                                                    {percentage >= 100
                                                                        ? 'Target likely to be reached!'
                                                                        : percentage > 50
                                                                        ? 'Getting closer! Add more keywords'
                                                                        : formData.searchConfig.keywords.length === 0
                                                                        ? 'Start adding keywords'
                                                                        : 'Add more keywords to reach target'}
                                                                </div>

                                                                {/* Keywords count */}
                                                                <div className="text-xs text-center text-[#808080] pt-2 border-t border-[#333333]">
                                                                    {formData.searchConfig.keywords.length} keyword{formData.searchConfig.keywords.length !== 1 ? 's' : ''} added
                                                                </div>
                                                            </>
                                                        );
                                                    })()}
                                                </div>

                                                {/* Info note */}
                                                <div className="mt-3 pt-3 border-t border-[#333333]">
                                                    <p className="text-xs text-[#808080] text-center">
                                                        <Info className="w-3 h-3 inline mr-1" />
                                                        Estimates are approximate
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {currentStep === 0 && (
                        <div className="space-y-6">
                            <div>
                                <h3 className="text-lg font-medium text-white mb-4">Lead Filters</h3>
                                <p className="text-sm text-[#808080] mb-6">Optional filters to improve lead quality</p>
                                
                                <div className="space-y-4">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                                Minimum Followers
                                            </label>
                                            <input
                                                type="number"
                                                min="0"
                                                value={formData.filters.min_followers}
                                                onChange={(e) => setFormData({
                                                    ...formData,
                                                    filters: { ...formData.filters, min_followers: parseInt(e.target.value) || 0 }
                                                })}
                                                className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white focus:border-[#1D9BF0] focus:outline-none"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                                Maximum Followers
                                            </label>
                                            <input
                                                type="number"
                                                min="0"
                                                value={formData.filters.max_followers || ''}
                                                onChange={(e) => setFormData({
                                                    ...formData,
                                                    filters: { ...formData.filters, max_followers: e.target.value ? parseInt(e.target.value) : null }
                                                })}
                                                placeholder="No limit"
                                                className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white placeholder-[#808080] focus:border-[#1D9BF0] focus:outline-none"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-3">
                                        <label className="flex items-center cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={formData.filters.verified_only}
                                                onChange={(e) => setFormData({
                                                    ...formData,
                                                    filters: { ...formData.filters, verified_only: e.target.checked }
                                                })}
                                                className="w-4 h-4 bg-[#2A2A2A] border border-[#333333] rounded text-[#1D9BF0] focus:ring-[#1D9BF0]"
                                            />
                                            <span className="ml-2 text-sm text-white">
                                                Verified accounts only
                                            </span>
                                        </label>

                                        <label className="flex items-center cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={formData.filters.has_bio}
                                                onChange={(e) => setFormData({
                                                    ...formData,
                                                    filters: { ...formData.filters, has_bio: e.target.checked }
                                                })}
                                                className="w-4 h-4 bg-[#2A2A2A] border border-[#333333] rounded text-[#1D9BF0] focus:ring-[#1D9BF0]"
                                            />
                                            <span className="ml-2 text-sm text-white">
                                                Must have bio/description
                                            </span>
                                        </label>

                                        {/*<label className="flex items-center cursor-pointer">*/}
                                        {/*    <input*/}
                                        {/*        type="checkbox"*/}
                                        {/*        checked={formData.filters.exclude_business}*/}
                                        {/*        onChange={(e) => setFormData({*/}
                                        {/*            ...formData,*/}
                                        {/*            filters: { ...formData.filters, exclude_business: e.target.checked }*/}
                                        {/*        })}*/}
                                        {/*        className="w-4 h-4 bg-[#2A2A2A] border border-[#333333] rounded text-[#1D9BF0] focus:ring-[#1D9BF0]"*/}
                                        {/*    />*/}
                                        {/*    <span className="ml-2 text-sm text-white">*/}
                                        {/*        Exclude business accounts*/}
                                        {/*    </span>*/}
                                        {/*</label>*/}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {currentStep === 3 && (
                        <div className="space-y-6">
                            <div>
                                <h3 className="text-lg font-medium text-white mb-4">Review Campaign</h3>
                                
                                <div className="space-y-4">
                                    <div className="bg-[#2A2A2A] p-4 rounded-lg border border-[#333333]">
                                        <h4 className="font-medium text-white mb-2">Campaign Details</h4>
                                        <div className="space-y-2 text-sm">
                                            <div className="flex justify-between">
                                                <span className="text-[#808080]">Name:</span>
                                                <span className="text-white">{formData.name}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-[#808080]">Account:</span>
                                                <span className="text-white">@{selectedAccount?.username}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-[#808080]">Platform:</span>
                                                <span className="text-white">{selectedAccount?.platform_display_name}</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="bg-[#2A2A2A] p-4 rounded-lg border border-[#333333]">
                                        <h4 className="font-medium text-white mb-2">Source Configuration</h4>
                                        <div className="space-y-2 text-sm">
                                            <div className="flex justify-between">
                                                <span className="text-[#808080]">Method:</span>
                                                <span className="text-white capitalize">{formData.source_type.replace('_', ' ')}</span>
                                            </div>

                                            {(formData.source_type === 'keyword_search' || formData.source_type === 'advanced_search') ? (
                                                <div>
                                                    <span className="text-[#808080]">Keywords:</span>
                                                    <div className="flex flex-wrap gap-1 mt-2">
                                                        {formData.searchConfig.keywords.map((keyword, index) => (
                                                            <span key={index} className="inline-block px-2 py-1 text-xs bg-[#1D9BF0]/20 text-[#1D9BF0] rounded">
                                                                {keyword}
                                                            </span>
                                                        ))}
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="flex justify-between">
                                                    <span className="text-[#808080]">
                                                        {formData.source_type === 'post_comments' ? 'Post ID:' : 'Target:'}
                                                    </span>
                                                    <span className="text-white">{formData.source_value}</span>
                                                </div>
                                            )}

                                            <div className="flex justify-between">
                                                <span className="text-[#808080]">Lead Limit:</span>
                                                <span className="text-white">{formData.target_count.toLocaleString()}</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="bg-[#2A2A2A] p-4 rounded-lg border border-[#333333]">
                                        <h4 className="font-medium text-white mb-2">Filters Applied</h4>
                                        <div className="space-y-2 text-sm">
                                            {formData.filters.min_followers > 0 && (
                                                <div className="flex justify-between">
                                                    <span className="text-[#808080]">Min Followers:</span>
                                                    <span className="text-white">{formData.filters.min_followers.toLocaleString()}</span>
                                                </div>
                                            )}
                                            {formData.filters.max_followers && (
                                                <div className="flex justify-between">
                                                    <span className="text-[#808080]">Max Followers:</span>
                                                    <span className="text-white">{formData.filters.max_followers.toLocaleString()}</span>
                                                </div>
                                            )}
                                            {(formData.filters.verified_only || formData.filters.has_bio || formData.filters.exclude_business) && (
                                                <div>
                                                    <span className="text-[#808080]">Special Filters:</span>
                                                    <div className="mt-1 space-x-2">
                                                        {formData.filters.verified_only && (
                                                            <span className="inline-block px-2 py-1 text-xs bg-[#1D9BF0]/20 text-[#1D9BF0] rounded">
                                                                Verified Only
                                                            </span>
                                                        )}
                                                        {formData.filters.has_bio && (
                                                            <span className="inline-block px-2 py-1 text-xs bg-[#16A34A]/20 text-[#16A34A] rounded">
                                                                Has Bio
                                                            </span>
                                                        )}
                                                        {formData.filters.exclude_business && (
                                                            <span className="inline-block px-2 py-1 text-xs bg-[#F59E0B]/20 text-[#F59E0B] rounded">
                                                                No Business
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <div className="bg-[#1D9BF0]/10 border border-[#1D9BF0]/20 p-4 rounded-lg">
                                        <div className="flex items-start">
                                            <Info className="w-4 h-4 text-[#1D9BF0] mt-0.5 mr-2 flex-shrink-0" />
                                            <div className="text-sm">
                                                <p className="text-[#1D9BF0] font-medium">Campaign will be created in pending status</p>
                                                <p className="text-[#808080] mt-1">
                                                    You can start the campaign manually after creation from the campaigns list.
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 py-4 bg-[#151515] border-t border-[#333333] flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                        {currentStep > 1 && (
                            <button
                                onClick={() => setCurrentStep(currentStep - 1)}
                                className="flex items-center space-x-2 px-4 py-2 text-[#808080] hover:text-white hover:bg-[#2A2A2A] rounded-lg transition-colors"
                            >
                                <ArrowLeft className="w-4 h-4" />
                                <span>Back</span>
                            </button>
                        )}
                    </div>

                    <div className="flex items-center space-x-3">
                        <button
                            onClick={onClose}
                            className="px-4 py-2 text-[#808080] hover:text-white hover:bg-[#2A2A2A] rounded-lg transition-colors"
                        >
                            Cancel
                        </button>

                        {currentStep < steps.length ? (
                            <button
                                onClick={() => setCurrentStep(currentStep + 1)}
                                disabled={!canProceed(currentStep)}
                                className="flex items-center space-x-2 px-4 py-2 bg-[#1D9BF0] hover:bg-[#1A8CD8] disabled:bg-[#333333] disabled:text-[#808080] text-white rounded-lg transition-colors"
                            >
                                <span>Next</span>
                                <ArrowRight className="w-4 h-4" />
                            </button>
                        ) : (
                            <button
                                onClick={handleSubmit}
                                disabled={loading || socialAccounts.length === 0}
                                className="flex items-center space-x-2 px-4 py-2 bg-[#16A34A] hover:bg-[#15803D] disabled:bg-[#333333] disabled:text-[#808080] text-white rounded-lg transition-colors"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>Creating...</span>
                                    </>
                                ) : (
                                    <>
                                        <Save className="w-4 h-4" />
                                        <span>Create Campaign</span>
                                    </>
                                )}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ScrapingCampaignForm;