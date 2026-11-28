/**
 * Create Infinite Outreach Campaign Wizard
 * Multi-step wizard for campaign creation
 */

import React, { useState, useEffect, useRef } from 'react';
import { X, Settings, Hash, MessageSquare, Eye, ChevronRight, ChevronLeft, Loader, Plus, Info } from 'lucide-react';
import infiniteOutreachApi from '../utils/infiniteOutreachApi';
import type { CreateCampaignData, AudienceSource } from '../types/infiniteOutreach';
import type { ContactList } from '../utils/contactListsApi';
import { ContactListsAPI } from '../utils/contactListsApi';
import { useToast } from '../contexts/ToastContext';
import DashboardSidebar from './DashboardSidebar';
import { supabase } from '../lib/supabase';

const contactListsApi = new ContactListsAPI();

// Helper function to calculate time until credit reset
const getTimeUntilReset = (resetDate: string | undefined): string => {
    if (!resetDate) return 'Unknown';

    const now = new Date();
    const reset = new Date(resetDate);
    const diff = reset.getTime() - now.getTime();

    if (diff <= 0) return 'Soon';

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

    if (days > 0) {
        return `${days} day${days !== 1 ? 's' : ''}`;
    } else if (hours > 0) {
        return `${hours} hour${hours !== 1 ? 's' : ''}`;
    } else {
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        return `${minutes} minute${minutes !== 1 ? 's' : ''}`;
    }
};

interface CreateInfiniteOutreachWizardProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

interface SocialAccount {
    id: string;
    platform?: string;
    platform_name?: string;
    username: string;
}

const CreateInfiniteOutreachWizard: React.FC<CreateInfiniteOutreachWizardProps> = ({
    isOpen,
    onClose,
    onSuccess
}) => {
    const [currentStep, setCurrentStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const [accounts, setAccounts] = useState<SocialAccount[]>([]);
    const [loadingAccounts, setLoadingAccounts] = useState(true);
    const [contactLists, setContactLists] = useState<ContactList[]>([]);
    const [loadingContactLists, setLoadingContactLists] = useState(false);
    const [creditBalance, setCreditBalance] = useState<{
        total: number;
        available: number;
        reset_date?: string;
        billing_period?: string;
    } | null>(null);
    const [loadingCredits, setLoadingCredits] = useState(false);
    const { success, error } = useToast();

    const [formData, setFormData] = useState<CreateCampaignData>({
        name: '',
        account_ids: [],        // NEW: Multi-account support (1-5 accounts)
        account_id: undefined,  // Legacy: will be set to first account in array
        daily_dm_target: 50,
        seed_sources: [
            { type: 'followers', value: '', targetAccount: '' },
            { type: 'following', value: '', targetAccount: '' },
            { type: 'contact_list', value: '', contactListId: '' }
        ],
        dm_templates: [''], // NEW: Start with 1 empty template
        max_ai_keywords: 20,
        enable_ai_qualification: true,
        ai_target_description: "Profiles with booking links or 'DM me' offers, actively selling or posting about clients, leads, or automation. Avoid students or 'aspiring' profiles."
    });

    const [errors, setErrors] = useState<Record<string, string>>({});

    // Variable insertion modal state
    const [showVariableModal, setShowVariableModal] = useState(false);
    const [activeTemplateIndex, setActiveTemplateIndex] = useState<number>(0);
    const [selectedVariable, setSelectedVariable] = useState<'firstname' | 'fullname' | 'displayname' | 'username' | 'bio'>('firstname');
    const [fallbackText, setFallbackText] = useState('');
    const textareaRefs = useRef<(HTMLTextAreaElement | null)[]>([]);

    // Load social accounts, contact lists, and credit balance
    useEffect(() => {
        if (isOpen) {
            loadAccounts();
            loadContactLists();
            loadCreditBalance();
        }
    }, [isOpen]);

    const loadAccounts = async () => {
        try {
            setLoadingAccounts(true);
            const data = await infiniteOutreachApi.getSocialAccounts();
            const instagramAccounts = Array.isArray(data)
                ? data.filter(acc => acc.platform_name === 'instagram' || acc.platform === 'instagram')
                : [];
            setAccounts(instagramAccounts);
        } catch (err) {
            console.error('Failed to load accounts:', err);
            error('Failed to load Instagram accounts');
        } finally {
            setLoadingAccounts(false);
        }
    };

    const loadContactLists = async () => {
        try {
            setLoadingContactLists(true);
            const lists = await contactListsApi.getLists();
            setContactLists(lists);
        } catch (err) {
            console.error('Failed to load contact lists:', err);
            // Non-critical - don't show error toast
        } finally {
            setLoadingContactLists(false);
        }
    };

    const loadCreditBalance = async () => {
        try {
            setLoadingCredits(true);

            // Get auth token from Supabase session
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            if (!token) {
                console.warn('No auth token available for credit balance');
                return;
            }

            const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/lead-scraping/credits`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                credentials: 'include'
            });

            if (response.ok) {
                const balance = await response.json();
                console.log('Credit balance loaded:', balance);
                setCreditBalance(balance);
            } else {
                console.error('Failed to load credit balance:', response.status, response.statusText);
            }
        } catch (err) {
            console.error('Failed to load credit balance:', err);
            // Non-critical - don't show error toast
        } finally {
            setLoadingCredits(false);
        }
    };

    const steps = [
        { id: 1, title: 'Basic Details', icon: Settings },
        { id: 2, title: 'Audience Planner', icon: Hash },
        { id: 3, title: 'DM Template', icon: MessageSquare },
        { id: 4, title: 'Review', icon: Eye }
    ];

    const validateStep = (step: number): boolean => {
        const newErrors: Record<string, string> = {};

        if (step === 1) {
            if (!formData.name.trim()) {
                newErrors.name = 'Campaign name is required';
            }
            if (!formData.account_id) {
                newErrors.account_id = 'Instagram account is required';
            }
            if (formData.daily_dm_target < 1 || formData.daily_dm_target > 200) {
                newErrors.daily_dm_target = 'Daily target must be between 1 and 200';
            }
        }

        if (step === 2) {
            const validSources = formData.seed_sources.filter(s => s.value.trim());
            if (validSources.length < 1) {
                newErrors.seed_sources = 'At least 1 audience source is required';
            }
            if (validSources.length > 10) {
                newErrors.seed_sources = 'Maximum 10 audience sources allowed';
            }
            if (formData.enable_ai_qualification && !formData.ai_target_description.trim()) {
                newErrors.ai_target_description = 'Target audience description is required when AI qualification is enabled';
            }
            if (formData.enable_ai_qualification && formData.ai_target_description.trim().length < 20) {
                newErrors.ai_target_description = 'Please provide a more detailed description (at least 20 characters)';
            }
        }

        if (step === 3) {
            const validTemplates = formData.dm_templates?.filter(t => t.trim()) || [];

            if (validTemplates.length < 1) {
                newErrors.dm_templates = 'At least 1 DM template is required';
            }
            if (validTemplates.length > 5) {
                newErrors.dm_templates = 'Maximum 5 DM templates allowed';
            }

            const tooShort = validTemplates.filter(t => t.length < 10);
            if (tooShort.length > 0) {
                newErrors.dm_templates = 'Each DM template must be at least 10 characters';
            }
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleNext = () => {
        if (validateStep(currentStep)) {
            setCurrentStep(prev => Math.min(prev + 1, 4));
        }
    };

    const handleBack = () => {
        setCurrentStep(prev => Math.max(prev - 1, 1));
    };

    const handleSubmit = async () => {
        if (!validateStep(4)) return;

        try {
            setLoading(true);

            // Filter out empty sources and templates
            const cleanedData = {
                ...formData,
                seed_sources: formData.seed_sources.filter(s => s.value.trim()),
                dm_templates: formData.dm_templates?.filter(t => t.trim())
            };

            await infiniteOutreachApi.createCampaign(cleanedData);
            success('Campaign created successfully!');
            onSuccess();
            onClose();

            // Reset form
            setFormData({
                name: '',
                account_ids: [],
                account_id: undefined,
                daily_dm_target: 50,
                seed_sources: [
                    { type: 'followers', value: '', targetAccount: '' },
                    { type: 'following', value: '', targetAccount: '' },
                    { type: 'contact_list', value: '', contactListId: '' }
                ],
                dm_templates: [''],
                max_ai_keywords: 20,
                enable_ai_qualification: true,
                ai_target_description: "Profiles with booking links or 'DM me' offers, actively selling or posting about clients, leads, or automation. Avoid students or 'aspiring' profiles."
            });
            setCurrentStep(1);
        } catch (err: any) {
            console.error('Failed to create campaign:', err);
            error(err.message || 'Failed to create campaign');
        } finally {
            setLoading(false);
        }
    };

    const addSource = () => {
        if (formData.seed_sources.length < 10) {
            setFormData(prev => ({
                ...prev,
                seed_sources: [...prev.seed_sources, { type: 'hashtag', value: '' }]
            }));
        }
    };

    const removeSource = (index: number) => {
        if (formData.seed_sources.length > 1) {
            setFormData(prev => ({
                ...prev,
                seed_sources: prev.seed_sources.filter((_, i) => i !== index)
            }));
        }
    };

    const updateSourceType = (index: number, type: 'hashtag' | 'followers' | 'following' | 'contact_list') => {
        setFormData(prev => ({
            ...prev,
            seed_sources: prev.seed_sources.map((s, i) =>
                i === index ? {
                    type,
                    value: '',
                    targetAccount: (type === 'followers' || type === 'following') ? '' : undefined,
                    contactListId: type === 'contact_list' ? '' : undefined
                } : s
            )
        }));
    };

    const insertVariable = () => {
        const textarea = textareaRefs.current[activeTemplateIndex];
        if (!textarea) return;

        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const currentTemplate = formData.dm_templates?.[activeTemplateIndex] || '';

        // Build variable string with optional fallback
        const variableString = fallbackText.trim()
            ? `{${selectedVariable}:${fallbackText.trim()}}`
            : `{${selectedVariable}}`;

        // Insert variable at cursor position
        const newValue = currentTemplate.substring(0, start) + variableString + currentTemplate.substring(end);

        // Update the template
        const newTemplates = [...(formData.dm_templates || [])];
        newTemplates[activeTemplateIndex] = newValue;
        setFormData(prev => ({ ...prev, dm_templates: newTemplates }));

        // Close modal and reset state
        setShowVariableModal(false);
        setFallbackText('');
        setSelectedVariable('firstname');

        // Set cursor position after inserted variable
        setTimeout(() => {
            textarea.focus();
            textarea.setSelectionRange(start + variableString.length, start + variableString.length);
        }, 0);
    };

    const updateSourceValue = (index: number, value: string) => {
        setFormData(prev => ({
            ...prev,
            seed_sources: prev.seed_sources.map((s, i) => {
                if (i !== index) return s;

                if (s.type === 'contact_list') {
                    // For contact list, value is the list ID, find the list name
                    const list = contactLists.find(l => l.id === value);
                    return {
                        ...s,
                        value: list?.name || '',
                        contactListId: value
                    };
                } else if (s.type === 'followers' || s.type === 'following') {
                    return { ...s, value, targetAccount: value };
                } else {
                    return { ...s, value };
                }
            })
        }));
    };

    if (!isOpen) return null;

    return (
        <>
            <DashboardSidebar activePage="infinite-outreach" setActivePage={() => {}} />
            <div className="fixed left-0 lg:left-72 right-0 top-0 bottom-0 bg-[#121212] p-2 sm:pl-4 sm:pr-6 lg:pl-2 lg:pr-6 py-4 sm:py-6">
                <div className="bg-[#1E1E1E] rounded-2xl shadow-2xl h-full flex flex-col overflow-hidden">
                    {/* Header */}
                    <div className="flex items-center justify-between p-6 border-b border-[#2A2A2A]">
                    <h2 className="text-2xl font-bold text-[#F5F5F5]">
                        Create Infinite Outreach Campaign
                    </h2>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={handleBack}
                            disabled={currentStep === 1}
                            className="flex items-center gap-2 px-4 py-2 bg-[#2A2A2A] text-[#F5F5F5] rounded-lg hover:bg-[#3A3A3A] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <ChevronLeft size={18} />
                            Back
                        </button>

                        {currentStep < 4 ? (
                            <button
                                onClick={handleNext}
                                className="flex items-center gap-2 px-6 py-2 bg-[#0D47A1] text-white rounded-lg hover:bg-[#1565C0] transition-colors"
                            >
                                Next
                                <ChevronRight size={18} />
                            </button>
                        ) : (
                            <button
                                onClick={handleSubmit}
                                disabled={loading}
                                className="flex items-center gap-2 px-6 py-2 bg-[#00C853] text-white rounded-lg hover:bg-[#00E676] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {loading ? (
                                    <>
                                        <Loader size={18} className="animate-spin" />
                                        Creating...
                                    </>
                                ) : (
                                    'Create Campaign'
                                )}
                            </button>
                        )}


                    </div>
                </div>

                    {/* Progress Steps - Only show for non-full-screen steps */}
                    {currentStep !== 2 && (
                        <div className="px-6 pt-6 pb-4 border-b border-[#2A2A2A]">
                            <div className="flex items-center justify-between">
                        {steps.map((step, index) => {
                            const Icon = step.icon;
                            const isActive = currentStep === step.id;
                            const isCompleted = currentStep > step.id;

                            return (
                                <React.Fragment key={step.id}>
                                    <div className="flex flex-col items-center flex-1">
                                        <div className={`
                                            w-10 h-10 rounded-full flex items-center justify-center mb-2 transition-all
                                            ${isActive ? 'bg-[#0D47A1] text-white' :
                                              isCompleted ? 'bg-[#00C853] text-white' :
                                              'bg-[#2A2A2A] text-[#808080]'}
                                        `}>
                                            <Icon size={18} />
                                        </div>
                                        <span className={`text-xs font-medium ${
                                            isActive ? 'text-[#0D47A1]' :
                                            isCompleted ? 'text-[#00C853]' :
                                            'text-[#808080]'
                                        }`}>
                                            {step.title}
                                        </span>
                                    </div>
                                    {index < steps.length - 1 && (
                                        <div className={`flex-1 h-0.5 mx-2 transition-all ${
                                            currentStep > step.id ? 'bg-[#00C853]' : 'bg-[#2A2A2A]'
                                        }`} />
                                    )}
                                </React.Fragment>
                            );
                        })}
                        </div>
                    </div>
                )}

                {/* Step Content */}
                <div className="flex-1 overflow-auto p-6">
                    {/* Step 1: Basic Details */}
                    {currentStep === 1 && (
                        <div className="space-y-6">
                            <div>
                                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                    Campaign Name *
                                </label>
                                <input
                                    type="text"
                                    value={formData.name}
                                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                                    placeholder="e.g., Fitness Coaches Outreach"
                                    className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-3 text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1] transition-colors"
                                />
                                {errors.name && (
                                    <p className="text-red-400 text-sm mt-1">{errors.name}</p>
                                )}
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                    Instagram Accounts * (1-5 accounts)
                                </label>
                                <div className="text-sm text-[#808080] mb-3">
                                    Select 1-5 accounts. DMs will be distributed evenly using round-robin rotation.
                                </div>

                                {loadingAccounts ? (
                                    <div className="flex items-center justify-center py-8 text-[#808080] text-sm">
                                        <Loader size={18} className="animate-spin mr-2" />
                                        Loading accounts...
                                    </div>
                                ) : accounts.length === 0 ? (
                                    <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-4 text-yellow-500 text-sm">
                                        No Instagram accounts found. Please connect an account first.
                                    </div>
                                ) : (
                                    <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-3">
                                        <div className="space-y-2.5 max-h-64 overflow-y-auto custom-scrollbar">
                                            {accounts.map((acc, idx) => {
                                            const isSelected = formData.account_ids?.includes(acc.id);
                                            const canSelect = !isSelected && (formData.account_ids?.length || 0) < 5;
                                            const position = isSelected ? (formData.account_ids || []).indexOf(acc.id) + 1 : null;

                                            return (
                                                <div
                                                    key={acc.id}
                                                    onClick={() => {
                                                        if (isSelected || canSelect) {
                                                            const newAccountIds = isSelected
                                                                ? (formData.account_ids || []).filter(id => id !== acc.id)
                                                                : [...(formData.account_ids || []), acc.id];

                                                            setFormData(prev => ({
                                                                ...prev,
                                                                account_ids: newAccountIds,
                                                                account_id: newAccountIds[0] || undefined
                                                            }));
                                                        }
                                                    }}
                                                    className={`
                                                        relative group cursor-pointer rounded-xl transition-all duration-200
                                                        ${isSelected
                                                            ? 'bg-gradient-to-r from-[#0D47A1]/20 to-[#1565C0]/10 border-2 border-[#0D47A1] shadow-lg shadow-[#0D47A1]/20'
                                                            : canSelect
                                                                ? 'bg-[#1E1E1E] border-2 border-[#2A2A2A] hover:border-[#0D47A1]/50 hover:bg-[#252525]'
                                                                : 'bg-[#1A1A1A] border-2 border-[#222222] opacity-40 cursor-not-allowed'
                                                        }
                                                    `}
                                                >
                                                    <div className="flex items-center p-4">
                                                        {/* Custom Checkbox */}
                                                        <div className={`
                                                            relative flex-shrink-0 w-6 h-6 rounded-lg border-2 transition-all duration-200
                                                            flex items-center justify-center
                                                            ${isSelected
                                                                ? 'bg-[#0D47A1] border-[#0D47A1] shadow-md shadow-[#0D47A1]/30'
                                                                : 'bg-[#121212] border-[#3A3A3A] group-hover:border-[#0D47A1]/50'
                                                            }
                                                        `}>
                                                            {isSelected && (
                                                                <svg
                                                                    className="w-4 h-4 text-white"
                                                                    fill="none"
                                                                    stroke="currentColor"
                                                                    viewBox="0 0 24 24"
                                                                >
                                                                    <path
                                                                        strokeLinecap="round"
                                                                        strokeLinejoin="round"
                                                                        strokeWidth={3}
                                                                        d="M5 13l4 4L19 7"
                                                                    />
                                                                </svg>
                                                            )}
                                                        </div>

                                                        {/* Account Info */}
                                                        <div className="flex-1 ml-4">
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-[#F5F5F5] font-semibold text-base">
                                                                    @{acc.username}
                                                                </span>
                                                                {isSelected && position && (
                                                                    <span className="px-2 py-0.5 bg-[#0D47A1]/30 text-[#64B5F6] text-xs font-bold rounded-full border border-[#0D47A1]/40">
                                                                        #{position}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            {isSelected && (
                                                                <div className="text-xs text-[#64B5F6] mt-1 font-medium">
                                                                    Active in rotation
                                                                </div>
                                                            )}
                                                        </div>

                                                        {/* Status Badge */}
                                                        {isSelected && (
                                                            <div className="flex-shrink-0 ml-3">
                                                                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0D47A1] rounded-lg">
                                                                    <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                                                                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                                                    </svg>
                                                                    <span className="text-white text-xs font-bold">SELECTED</span>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Animated border glow for selected items */}
                                                    {isSelected && (
                                                        <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#0D47A1]/0 via-[#0D47A1]/10 to-[#0D47A1]/0 animate-pulse pointer-events-none" />
                                                    )}
                                                </div>
                                            );
                                        })}
                                        </div>
                                    </div>
                                )}

                                <div className="text-xs text-[#808080] mt-2">
                                    {formData.account_ids?.length || 0} account(s) selected
                                    {(formData.account_ids?.length || 0) > 0 && (
                                        <span className="ml-2 text-[#0D47A1]">
                                            • Round-robin rotation enabled
                                        </span>
                                    )}
                                </div>

                                {errors.account_ids && (
                                    <p className="text-red-400 text-sm mt-1">{errors.account_ids}</p>
                                )}
                                {errors.account_id && (
                                    <p className="text-red-400 text-sm mt-1">{errors.account_id}</p>
                                )}
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                    Daily DM Target *
                                </label>
                                <input
                                    type="number"
                                    value={formData.daily_dm_target}
                                    onChange={(e) => setFormData(prev => ({ ...prev, daily_dm_target: parseInt(e.target.value) || 0 }))}
                                    min="1"
                                    max="200"
                                    className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-3 text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1] transition-colors"
                                />
                                <p className="text-[#808080] text-sm mt-1">
                                    Number of DMs per account per day (1-200)
                                    {(formData.account_ids?.length || 0) > 0 && (
                                        <span className="ml-2 text-[#0D47A1] font-semibold">
                                            • Total: {formData.daily_dm_target * (formData.account_ids?.length || 0)} DMs/day across {formData.account_ids?.length} account{(formData.account_ids?.length || 0) > 1 ? 's' : ''}
                                        </span>
                                    )}
                                </p>
                                {errors.daily_dm_target && (
                                    <p className="text-red-400 text-sm mt-1">{errors.daily_dm_target}</p>
                                )}
                            </div>

                             {/*Auto-Scheduling Info*/}
                            {/*<div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-4">*/}
                            {/*    <div className="flex items-start gap-3">*/}
                            {/*        <span className="text-blue-400 text-xl">⚡</span>*/}
                            {/*        <div>*/}
                            {/*            <p className="text-sm font-semibold text-blue-400 mb-1">*/}
                            {/*                Intelligent Auto-Scheduling*/}
                            {/*            </p>*/}
                            {/*            <p className="text-sm text-blue-300/80">*/}
                            {/*                Cycle timing is automatically optimized based on your daily target and campaign performance. The system will adjust intervals to efficiently meet your goals.*/}
                            {/*            </p>*/}
                            {/*        </div>*/}
                            {/*    </div>*/}
                            {/*</div>*/}
                        </div>
                    )}

                    {/* Step 2: Audience Sources */}
                    {currentStep === 2 && (
                        <div className="w-full max-w-3xl mx-auto space-y-6">
                                {/* Header */}
                                <div className="text-center mb-8">
                                    <h3 className="text-2xl font-bold text-[#F5F5F5] mb-2">
                                        Audience Sources
                                    </h3>
                                    <p className="text-[#808080] text-sm">
                                        Define 1-10 audience sources: hashtags, follower/following targets, or contact lists
                                    </p>
                                </div>

                                {/* Sources List */}
                                <div className="space-y-4">
                                    {formData.seed_sources.map((source, index) => (
                                        <div key={index} className="space-y-2">
                                            <div className="flex gap-2">
                                                {/* Source Type Dropdown */}
                                                <select
                                                    value={source.type}
                                                    onChange={(e) => updateSourceType(index, e.target.value as 'hashtag' | 'followers' | 'following' | 'contact_list')}
                                                    className="w-48 bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-3 text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1] transition-colors"
                                                >
                                                    <option value="hashtag">Hashtag</option>
                                                    <option value="followers">Followers of</option>
                                                    <option value="following">Following of</option>
                                                    <option value="contact_list">Contact List</option>
                                                </select>

                                                {/* Source Value Input/Selector */}
                                                {source.type === 'contact_list' ? (
                                                    <select
                                                        value={source.contactListId || ''}
                                                        onChange={(e) => updateSourceValue(index, e.target.value)}
                                                        className="flex-1 bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-3 text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1] transition-colors"
                                                        disabled={loadingContactLists}
                                                    >
                                                        <option value="">
                                                            {loadingContactLists ? 'Loading lists...' : 'Select a contact list'}
                                                        </option>
                                                        {contactLists.map(list => (
                                                            <option key={list.id} value={list.id}>
                                                                {list.name} ({list.contact_count} contacts)
                                                            </option>
                                                        ))}
                                                    </select>
                                                ) : (
                                                    <input
                                                        type="text"
                                                        value={source.value}
                                                        onChange={(e) => updateSourceValue(index, e.target.value)}
                                                        placeholder={source.type === 'hashtag' ? 'e.g., fitness' : 'e.g., @nike'}
                                                        className="flex-1 bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-3 text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1] transition-colors placeholder:text-[#505050]"
                                                    />
                                                )}

                                                {/* Remove Button */}
                                                {formData.seed_sources.length > 1 && (
                                                    <button
                                                        onClick={() => removeSource(index)}
                                                        className="px-3 py-3 bg-red-500/10 text-red-400 rounded-lg hover:bg-red-500/20 transition-colors border border-red-500/20"
                                                    >
                                                        <X size={18} />
                                                    </button>
                                                )}
                                            </div>

                                            {/* Credit Cost Indicator for Hashtag Sources */}
                                            {source.type === 'hashtag' && (
                                                <div className="ml-2 p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                                                    <div className="flex items-start gap-2">
                                                        <Info className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
                                                        <div className="text-sm flex-1">
                                                            <div className="flex items-center justify-between">
                                                                <p className="text-blue-400 font-medium">
                                                                    Premium Feature - Cost: 1 credit per lead
                                                                </p>
                                                                {creditBalance && (
                                                                    <div className="relative group ml-3">
                                                                        <div className="text-xs cursor-help">
                                                                            <span className="text-gray-400">Balance: </span>
                                                                            <span className={`font-bold ${creditBalance.available >= 100 ? 'text-green-400' : creditBalance.available >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>
                                                                                {creditBalance.available}
                                                                            </span>
                                                                            <span className="text-gray-500"> / {creditBalance.total}</span>
                                                                        </div>
                                                                        {/* Tooltip */}
                                                                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-[#1E1E1E] border border-[#0D47A1] rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 whitespace-nowrap z-50">
                                                                            <div className="text-xs text-[#F5F5F5] font-medium">
                                                                                Resets in {getTimeUntilReset(creditBalance.reset_date)}
                                                                            </div>
                                                                            {creditBalance.reset_date && (
                                                                                <div className="text-xs text-gray-400 mt-0.5">
                                                                                    {new Date(creditBalance.reset_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                                                                </div>
                                                                            )}
                                                                            {/* Arrow */}
                                                                            <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px">
                                                                                <div className="border-4 border-transparent border-t-[#0D47A1]"></div>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                )}
                                                                {loadingCredits && (
                                                                    <span className="text-gray-400 text-xs ml-3">Loading...</span>
                                                                )}
                                                            </div>
                                                            <p className="text-gray-400 mt-1">
                                                                Credits charged when hashtag is scraped during campaign cycles
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>

                                {/* Add Source Button */}
                                {/*{formData.seed_sources.length < 10 && (*/}
                                {/*    <button*/}
                                {/*        onClick={addSource}*/}
                                {/*        className="w-full px-4 py-3 bg-[#0D47A1]/10 text-[#0D47A1] text-sm font-medium rounded-lg hover:bg-[#0D47A1]/20 transition-colors border border-[#0D47A1]/20"*/}
                                {/*    >*/}
                                {/*        + Add Source ({formData.seed_sources.length}/10)*/}
                                {/*    </button>*/}
                                {/*)}*/}

                                {errors.seed_sources && (
                                    <div className="text-center">
                                        <p className="text-red-400 text-sm">{errors.seed_sources}</p>
                                    </div>
                                )}

                                {/* AI Lead Qualification */}
                                <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4 mt-6">
                                    <div className="flex items-start justify-between mb-3">
                                        <div className="flex-1">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <h4 className="text-sm font-semibold text-[#F5F5F5]">AI Lead Qualification (Recommended)</h4>
                                                    <p className="text-xs text-[#808080] mt-1">
                                                        Filter leads before sending DMs using AI
                                                    </p>
                                                </div>
                                                <div className="flex items-center gap-3 mr-3">
                                                    {creditBalance ? (
                                                        <div className="relative group">
                                                            <div className="text-xs whitespace-nowrap cursor-help">
                                                                <span className="text-gray-400">Credits: </span>
                                                                <span className={`font-bold ${creditBalance.available >= 100 ? 'text-green-400' : creditBalance.available >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>
                                                                    {creditBalance.available}
                                                                </span>
                                                                <span className="text-gray-500"> / {creditBalance.total}</span>
                                                            </div>
                                                            {/* Tooltip */}
                                                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-[#1E1E1E] border border-[#0D47A1] rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 whitespace-nowrap z-50">
                                                                <div className="text-xs text-[#F5F5F5] font-medium">
                                                                    Resets in {getTimeUntilReset(creditBalance.reset_date)}
                                                                </div>
                                                                {creditBalance.reset_date && (
                                                                    <div className="text-xs text-gray-400 mt-0.5">
                                                                        {new Date(creditBalance.reset_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                                                    </div>
                                                                )}
                                                                {/* Arrow */}
                                                                <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px">
                                                                    <div className="border-4 border-transparent border-t-[#0D47A1]"></div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    ) : loadingCredits ? (
                                                        <span className="text-gray-400 text-xs">Loading...</span>
                                                    ) : null}
                                                </div>
                                            </div>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer flex-shrink-0 ml-3 group">
                                            <input
                                                type="checkbox"
                                                checked={formData.enable_ai_qualification}
                                                onChange={(e) => setFormData(prev => ({ ...prev, enable_ai_qualification: e.target.checked }))}
                                                className="sr-only peer"
                                            />
                                            <div className="relative w-14 h-7 bg-[#2A2A2A] rounded-full peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-[#0D47A1]/20 transition-all duration-300 border-2 border-[#3A3A3A] peer-checked:bg-gradient-to-r peer-checked:from-[#0D47A1] peer-checked:to-[#1565C0] peer-checked:border-[#1565C0] peer-checked:shadow-lg peer-checked:shadow-[#0D47A1]/50 group-hover:border-[#0D47A1]/50">
                                                <div className={`absolute top-0.5 left-0.5 bg-white rounded-full h-5 w-5 transition-all duration-300 shadow-md flex items-center justify-center ${formData.enable_ai_qualification ? 'translate-x-7 scale-110' : ''}`}>
                                                    {formData.enable_ai_qualification && (
                                                        <svg className="w-3 h-3 text-[#0D47A1]" fill="currentColor" viewBox="0 0 20 20">
                                                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                                        </svg>
                                                    )}
                                                </div>
                                            </div>
                                        </label>
                                    </div>

                                    {formData.enable_ai_qualification && (
                                        <div className="mt-4 pt-4 border-t border-[#2A2A2A]">
                                            <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                                Describe Your Target Audience *
                                            </label>
                                            <textarea
                                                value={formData.ai_target_description}
                                                onChange={(e) => setFormData(prev => ({ ...prev, ai_target_description: e.target.value }))}
                                                placeholder="Example: SaaS founders, agency owners, and service providers actively selling..."
                                                className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] text-sm resize-none focus:outline-none focus:border-blue-500"
                                                rows={5}
                                            />
                                            <p className="text-xs text-blue-400 mt-2 flex items-start gap-1">
                                                <span>💡</span>
                                                <span>AI will analyze each lead's bio, follower count, and profile to match your criteria before sending DMs</span>
                                            </p>
                                            {errors.ai_target_description && (
                                                <p className="text-red-400 text-sm mt-1">{errors.ai_target_description}</p>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Tips Section */}
                                <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4 mt-6">
                                    <p className="text-sm text-[#F5F5F5] font-semibold mb-2">
                                        💡 Pro Tips
                                    </p>
                                    <ul className="text-sm text-[#808080] space-y-1.5">
                                        <li className="flex items-start gap-2">
                                            <span className="text-[#0D47A1] mt-0.5">•</span>
                                            <span>Hashtags: Use without # symbol (e.g., "fitness", not "#fitness")</span>
                                        </li>
                                        <li className="flex items-start gap-2">
                                            <span className="text-[#0D47A1] mt-0.5">•</span>
                                            <span>Followers: Enter target account with @ (e.g., "@nike")</span>
                                        </li>
                                        <li className="flex items-start gap-2">
                                            <span className="text-[#0D47A1] mt-0.5">•</span>
                                            <span>Contact Lists: Select from your saved contact lists (FREE)</span>
                                        </li>
                                        <li className="flex items-start gap-2">
                                            <span className="text-[#0D47A1] mt-0.5">•</span>
                                            <span>Deduplication: Followers of @nike tracked separately from @adidas</span>
                                        </li>
                                        <li className="flex items-start gap-2">
                                            <span className="text-[#0D47A1] mt-0.5">•</span>
                                            <span>AI expansion: Only applies to hashtag sources</span>
                                        </li>
                                    </ul>
                                </div>
                        </div>
                    )}

                    {/* Step 3: DM Templates */}
                    {currentStep === 3 && (
                        <div className="space-y-6">
                            <div>
                                <h3 className="text-lg font-semibold text-[#F5F5F5] mb-2">
                                    DM Templates
                                </h3>
                                <p className="text-[#808080] text-sm mb-4">
                                    Create 1-5 message templates. One will be randomly selected for each DM.
                                </p>
                            </div>

                            {/* Template List */}
                            <div className="space-y-4">
                                {(formData.dm_templates || []).map((template, index) => (
                                    <div key={index} className="relative">
                                        <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                            Template {index + 1} *
                                        </label>
                                        <div className="relative">
                                            <textarea
                                                ref={(el) => textareaRefs.current[index] = el}
                                                value={template}
                                                onChange={(e) => {
                                                    const newTemplates = [...(formData.dm_templates || [])];
                                                    newTemplates[index] = e.target.value;
                                                    setFormData(prev => ({ ...prev, dm_templates: newTemplates }));
                                                }}
                                                placeholder="Hey {firstname:friend}! I noticed you're into [niche]..."
                                                rows={6}
                                                className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-3 text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1] transition-colors resize-none"
                                            />

                                            {/* Remove button (show if more than 1 template) */}
                                            {(formData.dm_templates?.length || 0) > 1 && (
                                                <button
                                                    onClick={() => {
                                                        const newTemplates = formData.dm_templates?.filter((_, i) => i !== index) || [];
                                                        setFormData(prev => ({ ...prev, dm_templates: newTemplates }));
                                                    }}
                                                    className="absolute top-2 right-2 p-2 bg-red-500/10 text-red-400 rounded-lg hover:bg-red-500/20 transition-colors border border-red-500/20"
                                                >
                                                    <X size={16} />
                                                </button>
                                            )}
                                        </div>
                                        <div className="flex items-center justify-between mt-2">
                                            <p className="text-[#808080] text-sm">
                                                {template.length} characters
                                            </p>
                                            <button
                                                onClick={() => {
                                                    setActiveTemplateIndex(index);
                                                    setShowVariableModal(true);
                                                }}
                                                className="flex items-center gap-1 px-3 py-1 bg-[#0D47A1]/10 text-[#0D47A1] text-xs font-medium rounded hover:bg-[#0D47A1]/20 transition-colors border border-[#0D47A1]/20"
                                            >
                                                <Plus size={14} />
                                                Insert Variable
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Add Template Button */}
                            {(formData.dm_templates?.length || 0) < 5 && (
                                <button
                                    onClick={() => {
                                        const newTemplates = [...(formData.dm_templates || []), ''];
                                        setFormData(prev => ({ ...prev, dm_templates: newTemplates }));
                                    }}
                                    className="w-full px-4 py-3 bg-[#0D47A1]/10 text-[#0D47A1] text-sm font-medium rounded-lg hover:bg-[#0D47A1]/20 transition-colors border border-[#0D47A1]/20"
                                >
                                    + Add Template ({(formData.dm_templates?.length || 0)}/5)
                                </button>
                            )}

                            {errors.dm_templates && (
                                <p className="text-red-400 text-sm">{errors.dm_templates}</p>
                            )}

                            {/* Help Section */}
                            <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4">
                                <p className="text-sm text-[#F5F5F5] font-semibold mb-2">
                                    Available Variables
                                </p>
                                <ul className="text-sm text-[#808080] space-y-1.5">
                                    <li><code className="text-[#F5F5F5]">{'{username}'}</code> - Instagram username (always available)</li>
                                    <li><code className="text-[#F5F5F5]">{'{fullname:friend}'}</code> - Full name from profile or "friend"</li>
                                    <li><code className="text-[#F5F5F5]">{'{firstname:there}'}</code> - First name extracted from full name or "there"</li>
                                    <li><code className="text-[#F5F5F5]">{'{displayname:buddy}'}</code> - Display name or "buddy"</li>
                                    <li><code className="text-[#F5F5F5]">{'{bio:your work}'}</code> - Instagram bio or "your work"</li>
                                </ul>
                                <p className="text-xs text-blue-400 mt-3">
                                    💡 Profile data (names, bio) is fetched from Instagram when sending DMs
                                </p>
                            </div>

                            <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4">
                                <p className="text-sm text-[#808080]">
                                    <strong className="text-[#F5F5F5]">Best Practices:</strong>
                                </p>
                                <ul className="text-sm text-[#808080] list-disc list-inside mt-2 space-y-1">
                                    <li>Keep it personal and conversational</li>
                                    <li>Avoid spammy language or excessive links</li>
                                    <li>Make it relevant to your target audience</li>
                                    <li>Create variations to A/B test messaging</li>
                                </ul>
                            </div>
                        </div>
                    )}

                    {/* Step 4: Review & Create */}
                    {currentStep === 4 && (
                        <div className="space-y-6">
                            <div>
                                <h3 className="text-lg font-semibold text-[#F5F5F5] mb-2">
                                    Review Campaign
                                </h3>
                                <p className="text-[#808080] text-sm mb-4">
                                    Please review your campaign details before creating.
                                </p>
                            </div>

                            <div className="space-y-4">
                                <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4">
                                    <h4 className="text-sm font-semibold text-[#F5F5F5] mb-3">Basic Details</h4>
                                    <div className="space-y-2 text-sm">
                                        <div className="flex justify-between">
                                            <span className="text-[#808080]">Campaign Name:</span>
                                            <span className="text-[#F5F5F5] font-medium">{formData.name}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-[#808080]">Instagram Account:</span>
                                            <span className="text-[#F5F5F5] font-medium">
                                                @{accounts.find(a => a.id === formData.account_id)?.username || 'N/A'}
                                            </span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-[#808080]">Daily DM Target:</span>
                                            <span className="text-[#F5F5F5] font-medium">
                                                {formData.daily_dm_target} DMs/account
                                                {(formData.account_ids?.length || 0) > 1 && (
                                                    <span className="text-[#0D47A1] ml-2">
                                                        ({formData.daily_dm_target * (formData.account_ids?.length || 0)} total)
                                                    </span>
                                                )}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4">
                                    <h4 className="text-sm font-semibold text-[#F5F5F5] mb-3">Audience Sources</h4>
                                    <div className="flex flex-wrap gap-2">
                                        {formData.seed_sources.filter(s => s.value.trim()).map((source, index) => (
                                            <span key={index} className="px-3 py-1 bg-[#0D47A1]/10 text-[#0D47A1] rounded-full text-sm border border-[#0D47A1]/20">
                                                {source.type === 'hashtag' ? `#${source.value}` :
                                                 source.type === 'contact_list' ? `List: ${source.value}` :
                                                 `${source.type} of ${source.value}`}
                                            </span>
                                        ))}
                                    </div>
                                </div>

                                <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4">
                                    <h4 className="text-sm font-semibold text-[#F5F5F5] mb-3">
                                        DM Templates ({formData.dm_templates?.filter(t => t.trim()).length || 0})
                                    </h4>
                                    <div className="space-y-3">
                                        {formData.dm_templates?.filter(t => t.trim()).map((template, index) => (
                                            <div key={index} className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg p-3">
                                                <p className="text-xs text-[#808080] mb-1">Template {index + 1}</p>
                                                <p className="text-sm text-[#F5F5F5] whitespace-pre-wrap">{template}</p>
                                            </div>
                                        ))}
                                    </div>
                                    <p className="text-xs text-[#808080] mt-2">
                                        One template will be randomly selected for each DM
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
                </div>
            </div>

            {/* Variable Insertion Modal */}
            {showVariableModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999]">
                    <div className="bg-[#1E1E1E] rounded-lg border border-[#2A2A2A] w-full max-w-md mx-4">
                        {/* Modal Header */}
                        <div className="flex items-center justify-between p-4 border-b border-[#2A2A2A]">
                            <h3 className="text-lg font-semibold text-[#F5F5F5]">Insert Variable</h3>
                            <button
                                onClick={() => {
                                    setShowVariableModal(false);
                                    setFallbackText('');
                                    setSelectedVariable('firstname');
                                }}
                                className="text-[#808080] hover:text-[#F5F5F5] transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="p-4 space-y-4">
                            {/* Variable Type Selector */}
                            <div>
                                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                    Variable Type
                                </label>
                                <div className="grid grid-cols-3 gap-2">
                                    <button
                                        onClick={() => setSelectedVariable('username')}
                                        className={`px-3 py-2 text-sm rounded-lg border transition-colors ${
                                            selectedVariable === 'username'
                                                ? 'bg-[#0D47A1] text-white border-[#0D47A1]'
                                                : 'bg-[#121212] text-[#F5F5F5] border-[#2A2A2A] hover:border-[#0D47A1]'
                                        }`}
                                    >
                                        Username
                                    </button>
                                    <button
                                        onClick={() => setSelectedVariable('fullname')}
                                        className={`px-3 py-2 text-sm rounded-lg border transition-colors ${
                                            selectedVariable === 'fullname'
                                                ? 'bg-[#0D47A1] text-white border-[#0D47A1]'
                                                : 'bg-[#121212] text-[#F5F5F5] border-[#2A2A2A] hover:border-[#0D47A1]'
                                        }`}
                                    >
                                        Full Name
                                    </button>
                                    <button
                                        onClick={() => setSelectedVariable('firstname')}
                                        className={`px-3 py-2 text-sm rounded-lg border transition-colors ${
                                            selectedVariable === 'firstname'
                                                ? 'bg-[#0D47A1] text-white border-[#0D47A1]'
                                                : 'bg-[#121212] text-[#F5F5F5] border-[#2A2A2A] hover:border-[#0D47A1]'
                                        }`}
                                    >
                                        First Name
                                    </button>
                                </div>
                                <div className="grid grid-cols-2 gap-2 mt-2">
                                    <button
                                        onClick={() => setSelectedVariable('displayname')}
                                        className={`px-3 py-2 text-sm rounded-lg border transition-colors ${
                                            selectedVariable === 'displayname'
                                                ? 'bg-[#0D47A1] text-white border-[#0D47A1]'
                                                : 'bg-[#121212] text-[#F5F5F5] border-[#2A2A2A] hover:border-[#0D47A1]'
                                        }`}
                                    >
                                        Display Name
                                    </button>
                                    <button
                                        onClick={() => setSelectedVariable('bio')}
                                        className={`px-3 py-2 text-sm rounded-lg border transition-colors ${
                                            selectedVariable === 'bio'
                                                ? 'bg-[#0D47A1] text-white border-[#0D47A1]'
                                                : 'bg-[#121212] text-[#F5F5F5] border-[#2A2A2A] hover:border-[#0D47A1]'
                                        }`}
                                    >
                                        Bio
                                    </button>
                                </div>
                            </div>

                            {/* Fallback Text Input */}
                            <div>
                                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                    Fallback Text <span className="text-[#808080] font-normal">(optional)</span>
                                </label>
                                <input
                                    type="text"
                                    value={fallbackText}
                                    onChange={(e) => setFallbackText(e.target.value)}
                                    placeholder={
                                        selectedVariable === 'username' ? 'you' :
                                        selectedVariable === 'bio' ? 'your work' :
                                        'friend'
                                    }
                                    className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] text-sm focus:outline-none focus:border-[#0D47A1] transition-colors"
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            insertVariable();
                                        }
                                    }}
                                />
                                <p className="text-xs text-[#808080] mt-1">
                                    Used when {
                                        selectedVariable === 'username' ? 'username' :
                                        selectedVariable === 'fullname' ? 'full name' :
                                        selectedVariable === 'firstname' ? 'first name' :
                                        selectedVariable === 'displayname' ? 'display name' :
                                        'bio'
                                    } is unavailable
                                </p>
                            </div>

                            {/* Quick Suggestions */}
                            <div>
                                <label className="block text-xs font-medium text-[#808080] mb-2">
                                    Quick suggestions:
                                </label>
                                <div className="flex flex-wrap gap-2">
                                    {selectedVariable === 'bio' ? (
                                        <>
                                            <button
                                                onClick={() => setFallbackText('your work')}
                                                className="px-2 py-1 text-xs bg-[#121212] text-[#F5F5F5] rounded border border-[#2A2A2A] hover:border-[#0D47A1] transition-colors"
                                            >
                                                your work
                                            </button>
                                            <button
                                                onClick={() => setFallbackText('what you do')}
                                                className="px-2 py-1 text-xs bg-[#121212] text-[#F5F5F5] rounded border border-[#2A2A2A] hover:border-[#0D47A1] transition-colors"
                                            >
                                                what you do
                                            </button>
                                            <button
                                                onClick={() => setFallbackText('your profile')}
                                                className="px-2 py-1 text-xs bg-[#121212] text-[#F5F5F5] rounded border border-[#2A2A2A] hover:border-[#0D47A1] transition-colors"
                                            >
                                                your profile
                                            </button>
                                        </>
                                    ) : selectedVariable === 'username' ? (
                                        <>
                                            <button
                                                onClick={() => setFallbackText('you')}
                                                className="px-2 py-1 text-xs bg-[#121212] text-[#F5F5F5] rounded border border-[#2A2A2A] hover:border-[#0D47A1] transition-colors"
                                            >
                                                you
                                            </button>
                                            <button
                                                onClick={() => setFallbackText('friend')}
                                                className="px-2 py-1 text-xs bg-[#121212] text-[#F5F5F5] rounded border border-[#2A2A2A] hover:border-[#0D47A1] transition-colors"
                                            >
                                                friend
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <button
                                                onClick={() => setFallbackText('friend')}
                                                className="px-2 py-1 text-xs bg-[#121212] text-[#F5F5F5] rounded border border-[#2A2A2A] hover:border-[#0D47A1] transition-colors"
                                            >
                                                friend
                                            </button>
                                            <button
                                                onClick={() => setFallbackText('there')}
                                                className="px-2 py-1 text-xs bg-[#121212] text-[#F5F5F5] rounded border border-[#2A2A2A] hover:border-[#0D47A1] transition-colors"
                                            >
                                                there
                                            </button>
                                            <button
                                                onClick={() => setFallbackText('buddy')}
                                                className="px-2 py-1 text-xs bg-[#121212] text-[#F5F5F5] rounded border border-[#2A2A2A] hover:border-[#0D47A1] transition-colors"
                                            >
                                                buddy
                                            </button>
                                            <button
                                                onClick={() => setFallbackText('hey')}
                                                className="px-2 py-1 text-xs bg-[#121212] text-[#F5F5F5] rounded border border-[#2A2A2A] hover:border-[#0D47A1] transition-colors"
                                            >
                                                hey
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>

                            {/* Preview */}
                            <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-3">
                                <p className="text-xs text-[#808080] mb-1">Preview:</p>
                                <code className="text-sm text-[#0D47A1] font-mono">
                                    {fallbackText.trim()
                                        ? `{${selectedVariable}:${fallbackText.trim()}}`
                                        : `{${selectedVariable}}`}
                                </code>
                            </div>
                        </div>

                        {/* Modal Footer */}
                        <div className="flex items-center justify-end gap-2 p-4 border-t border-[#2A2A2A]">
                            <button
                                onClick={() => {
                                    setShowVariableModal(false);
                                    setFallbackText('');
                                    setSelectedVariable('firstname');
                                }}
                                className="px-3 py-2 text-sm bg-[#2A2A2A] text-[#F5F5F5] rounded-lg hover:bg-[#3A3A3A] transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={insertVariable}
                                className="px-3 py-2 text-sm bg-[#0D47A1] text-white rounded-lg hover:bg-[#1565C0] transition-colors"
                            >
                                Insert
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default CreateInfiniteOutreachWizard;
