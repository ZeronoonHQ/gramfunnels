// WorkflowSetupForm.tsx - Simplified workflow creation wizard
import React, { useState, useEffect } from 'react';
import {
    X,
    ArrowRight,
    ArrowLeft,
    CheckCircle,
    Settings,
    Hash,
    MessageSquare,
    Eye,
    Sparkles,
    Users,
    Calendar,
    Zap,
    Plus,
    Trash2,
    Repeat
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { API_BASE_URL } from '../config/api';
import { useToast } from '../contexts/ToastContext';
import type { WorkflowTemplate } from './workflow-canvas/TemplatesPanel';
import { SequenceTemplateSelector } from './SequenceTemplateSelector';
import type { SequenceTemplate } from '../types/sequence';

interface SocialAccount {
    id: string;
    username: string;
    platform_name: string;
    platform_display_name: string;
    status: string;
}

interface WorkflowSetupFormProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: (workflow?: any) => void;
    template?: WorkflowTemplate | null;
}

const WorkflowSetupForm: React.FC<WorkflowSetupFormProps> = ({ isOpen, onClose, onSuccess, template }) => {
    const { success: showSuccessToast, error: showErrorToast } = useToast();
    const [currentStep, setCurrentStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const [loadingAccounts, setLoadingAccounts] = useState(false);
    const [socialAccounts, setSocialAccounts] = useState<SocialAccount[]>([]);
    const [runnerLimits, setRunnerLimits] = useState<{ current: number; max: number } | null>(null);

    const [formData, setFormData] = useState({
        name: '',
        account_id: '',
        initial_keywords: [] as string[],
        target_leads_min: 150,
        target_leads_max: 250,
        target_period: 'daily' as 'daily' | 'weekly',
        start_date: new Date().toISOString().split('T')[0],
        end_date: null as string | null,
        filters: {
            min_followers: 0,
            max_followers: null as number | null,
            verified_only: false,
            has_bio: false
        },
        outreach_mode: 'dm' as 'dm' | 'sequence',
        sequence_template_id: null as string | null,
        sequence_template: null as SequenceTemplate | null,
        auto_enroll_enabled: true,
        dm_config: {
            enabled: true,
            start_after_leads: 50,
            message_templates: [''],
            schedule: {
                timezone: 'UTC',
                timeFrom: '09:00',
                timeTo: '17:00',
                activeDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']
            },
            daily_limit: 50,
            exclude_previously_messaged: true,
            exclude_scope: 'account' as 'account' | 'user'
        }
    });

    const steps = [
        { id: 1, title: 'Basic Setup', icon: Settings, description: 'Name and account' },
        { id: 2, title: 'Keywords & Targets', icon: Hash, description: 'Lead generation config' },
        { id: 3, title: 'Outreach', icon: formData.outreach_mode === 'sequence' ? Repeat : MessageSquare, description: formData.outreach_mode === 'sequence' ? 'Sequence automation' : 'DM templates' },
        { id: 4, title: 'Review', icon: Eye, description: 'Review and launch' }
    ];

    const daysOfWeek = [
        { id: 'monday', label: 'Mon' },
        { id: 'tuesday', label: 'Tue' },
        { id: 'wednesday', label: 'Wed' },
        { id: 'thursday', label: 'Thu' },
        { id: 'friday', label: 'Fri' },
        { id: 'saturday', label: 'Sat' },
        { id: 'sunday', label: 'Sun' }
    ];

    useEffect(() => {
        if (isOpen) {
            fetchAccounts();
            fetchRunnerLimits();

            // If template provided, prefill form
            if (template) {
                setFormData(prev => ({
                    ...prev,
                    name: template.name,
                    initial_keywords: template.config.keywords || [],
                    target_leads_min: template.config.targetLeadsMin || 150,
                    target_leads_max: template.config.targetLeadsMax || 250,
                    dm_config: {
                        ...prev.dm_config,
                        start_after_leads: template.config.targetLeadsMin || 50
                    }
                }));
            }
        }
    }, [isOpen, template]);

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
                const data = await response.json();
                setSocialAccounts(data.filter((acc: SocialAccount) => acc.status === 'active'));
            }
        } catch (error) {
            console.error('Error fetching accounts:', error);
            showErrorToast('Failed to load accounts');
        } finally {
            setLoadingAccounts(false);
        }
    };

    const fetchRunnerLimits = async () => {
        try {
            const { data: { session } } = await supabase.auth.getSession();
            const userId = session?.user?.id;

            if (!userId) return;

            // Get user's subscription runner limit
            const { data: subscription } = await supabase
                .from('subscriptions')
                .select('runners')
                .eq('user_id', userId)
                .eq('status', 'active')
                .single();

            const maxRunners = subscription?.runners || 1;

            // Count active workflows
            const { count: activeWorkflows } = await supabase
                .from('workflows')
                .select('id', { count: 'exact', head: true })
                .eq('user_id', userId)
                .in('status', ['draft', 'running', 'paused']);

            setRunnerLimits({
                current: activeWorkflows || 0,
                max: maxRunners
            });
        } catch (error) {
            console.error('Error fetching runner limits:', error);
        }
    };

    const handleInputChange = (field: string, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const handleNestedChange = (parent: string, field: string, value: any) => {
        setFormData(prev => ({
            ...prev,
            [parent]: {
                ...prev[parent as keyof typeof prev],
                [field]: value
            }
        }));
    };

    const addKeyword = () => {
        setFormData(prev => ({
            ...prev,
            initial_keywords: [...prev.initial_keywords, '']
        }));
    };

    const removeKeyword = (index: number) => {
        setFormData(prev => ({
            ...prev,
            initial_keywords: prev.initial_keywords.filter((_, i) => i !== index)
        }));
    };

    const updateKeyword = (index: number, value: string) => {
        setFormData(prev => ({
            ...prev,
            initial_keywords: prev.initial_keywords.map((kw, i) => i === index ? value : kw)
        }));
    };

    const addMessage = () => {
        setFormData(prev => ({
            ...prev,
            dm_config: {
                ...prev.dm_config,
                message_templates: [...prev.dm_config.message_templates, '']
            }
        }));
    };

    const removeMessage = (index: number) => {
        setFormData(prev => ({
            ...prev,
            dm_config: {
                ...prev.dm_config,
                message_templates: prev.dm_config.message_templates.filter((_, i) => i !== index)
            }
        }));
    };

    const updateMessage = (index: number, value: string) => {
        setFormData(prev => ({
            ...prev,
            dm_config: {
                ...prev.dm_config,
                message_templates: prev.dm_config.message_templates.map((msg, i) => i === index ? value : msg)
            }
        }));
    };

    const toggleDay = (day: string) => {
        setFormData(prev => ({
            ...prev,
            dm_config: {
                ...prev.dm_config,
                schedule: {
                    ...prev.dm_config.schedule,
                    activeDays: prev.dm_config.schedule.activeDays.includes(day)
                        ? prev.dm_config.schedule.activeDays.filter(d => d !== day)
                        : [...prev.dm_config.schedule.activeDays, day]
                }
            }
        }));
    };

    const validateStep = (step: number): boolean => {
        if (step === 1) {
            if (!formData.name.trim() || !formData.account_id) {
                showErrorToast('Please fill in all required fields');
                return false;
            }
        }
        if (step === 2) {
            const validKeywords = formData.initial_keywords.filter(kw => kw.trim().length > 0);
            if (validKeywords.length === 0) {
                showErrorToast('Please add at least one keyword');
                return false;
            }
            if (formData.target_leads_min < 1 || formData.target_leads_max < formData.target_leads_min) {
                showErrorToast('Invalid lead targets');
                return false;
            }
        }
        if (step === 3) {
            if (formData.outreach_mode === 'dm') {
                const validMessages = formData.dm_config.message_templates.filter(msg => msg.trim().length > 0);
                if (validMessages.length === 0) {
                    showErrorToast('Please add at least one message template');
                    return false;
                }
            } else if (formData.outreach_mode === 'sequence') {
                if (!formData.sequence_template_id) {
                    showErrorToast('Please select a sequence template');
                    return false;
                }
            }
        }
        return true;
    };

    const nextStep = () => {
        if (validateStep(currentStep)) {
            setCurrentStep(prev => Math.min(prev + 1, steps.length));
        }
    };

    const prevStep = () => {
        setCurrentStep(prev => Math.max(prev - 1, 1));
    };

    const handleSubmit = async () => {
        if (!validateStep(currentStep)) return;

        setLoading(true);
        try {
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;
            const userId = session?.user?.id;

            // Check runner limit before creating workflow
            if (userId) {
                // Get user's subscription and check runners limit
                const { data: subscription } = await supabase
                    .from('subscriptions')
                    .select('runners')
                    .eq('user_id', userId)
                    .eq('status', 'active')
                    .single();

                const maxRunners = subscription?.runners || 1;

                // Count active workflows for this user
                const { count: activeWorkflows } = await supabase
                    .from('workflows')
                    .select('id', { count: 'exact', head: true })
                    .eq('user_id', userId)
                    .in('status', ['draft', 'running', 'paused']);

                if (activeWorkflows >= maxRunners) {
                    showErrorToast(`You've reached your workflow limit (${maxRunners} runner${maxRunners > 1 ? 's' : ''}). Please upgrade your plan or delete an existing workflow.`);
                    setLoading(false);
                    return;
                }
            }

            // Clean up keywords and messages
            const cleanedKeywords = formData.initial_keywords.filter(kw => kw.trim().length > 0);
            const cleanedMessages = formData.dm_config.message_templates.filter(msg => msg.trim().length > 0);

            // If template exists, populate canvas nodes with form data
            let canvas_data = null;
            if (template) {
                const updatedNodes = template.nodes.map(node => {
                    if (node.type === 'scrape' || node.data?.actionType === 'scrape') {
                        // Populate scrape node with form data
                        return {
                            ...node,
                            data: {
                                ...node.data,
                                config: {
                                    ...(node.data?.config || {}),
                                    keywords: cleanedKeywords,
                                    dailyTarget: Math.round((formData.target_leads_min + formData.target_leads_max) / 2),
                                    minFollowers: formData.filters.min_followers,
                                    maxFollowers: formData.filters.max_followers,
                                    verifiedOnly: formData.filters.verified_only,
                                    hasBio: formData.filters.has_bio,
                                    excludeBusiness: false
                                }
                            }
                        };
                    } else if (node.type === 'dm' || node.data?.actionType === 'dm') {
                        // Populate DM node with form data
                        return {
                            ...node,
                            data: {
                                ...node.data,
                                config: {
                                    ...(node.data?.config || {}),
                                    messages: cleanedMessages,
                                    dailyLimit: formData.dm_config.daily_limit,
                                    schedule: formData.dm_config.schedule,
                                    startAfterLeads: formData.dm_config.start_after_leads,
                                    excludePrevious: formData.dm_config.exclude_previously_messaged,
                                    excludeScope: formData.dm_config.exclude_scope
                                }
                            }
                        };
                    }
                    return node;
                });

                canvas_data = {
                    nodes: updatedNodes,
                    edges: template.edges
                };
            }

            const workflowData = {
                name: formData.name,
                account_id: formData.account_id,
                platform: 'twitter',
                initial_keywords: cleanedKeywords,
                target_leads_min: formData.target_leads_min,
                target_leads_max: formData.target_leads_max,
                target_period: formData.target_period,
                start_date: formData.start_date,
                end_date: formData.end_date,
                ai_enabled: true,
                max_keywords: 20,
                filters: formData.filters,
                // Sequence Engine fields
                sequence_enabled: formData.outreach_mode === 'sequence',
                sequence_template_id: formData.outreach_mode === 'sequence' ? formData.sequence_template_id : null,
                auto_enroll_enabled: formData.outreach_mode === 'sequence' ? formData.auto_enroll_enabled : false,
                dm_config: {
                    ...formData.dm_config,
                    enabled: formData.outreach_mode === 'dm',
                    message_templates: cleanedMessages
                },
                // Include canvas data with populated form data
                canvas_data: canvas_data
            };

            const response = await fetch(`${API_BASE_URL}/workflows`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(workflowData)
            });

            if (response.ok) {
                const createdWorkflow = await response.json();
                showSuccessToast('Workflow created successfully!');
                onSuccess(createdWorkflow); // Pass the created workflow to parent
                onClose();
                resetForm();
            } else {
                const errorData = await response.json();
                // Show both error and details if available
                const errorMessage = errorData.details
                    ? `${errorData.error}: ${errorData.details}`
                    : errorData.error || 'Failed to create workflow';
                throw new Error(errorMessage);
            }
        } catch (error: any) {
            console.error('Error creating workflow:', error);
            showErrorToast(error.message || 'Failed to create workflow');
        } finally {
            setLoading(false);
        }
    };

    const resetForm = () => {
        setCurrentStep(1);
        setFormData({
            name: '',
            account_id: '',
            initial_keywords: [],
            target_leads_min: 150,
            target_leads_max: 250,
            target_period: 'daily',
            start_date: new Date().toISOString().split('T')[0],
            end_date: null,
            filters: {
                min_followers: 0,
                max_followers: null,
                verified_only: false,
                has_bio: false
            },
            outreach_mode: 'dm',
            sequence_template_id: null,
            sequence_template: null,
            auto_enroll_enabled: true,
            dm_config: {
                enabled: true,
                start_after_leads: 50,
                message_templates: [''],
                schedule: {
                    timezone: 'UTC',
                    timeFrom: '09:00',
                    timeTo: '17:00',
                    activeDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']
                },
                daily_limit: 50,
                exclude_previously_messaged: true,
                exclude_scope: 'account'
            }
        });
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-[#1E1E1E] rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
                {/* Header */}
                <div className="px-6 py-4 border-b border-[#2A2A2A] flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                        <div className="p-2 bg-[#A855F7]/10 rounded-lg">
                            <Zap className="w-5 h-5 text-[#A855F7]" />
                        </div>
                        <div>
                            <h2 className="text-xl font-semibold text-white">Create Autonomous Workflow</h2>
                            <div className="flex items-center gap-3">
                                <p className="text-sm text-gray-400">Continuous lead generation & outreach</p>
                                {runnerLimits && (
                                    <span className={`text-xs font-medium px-2 py-1 rounded ${
                                        runnerLimits.current >= runnerLimits.max
                                            ? 'bg-red-500/10 text-red-400'
                                            : 'bg-blue-500/10 text-blue-400'
                                    }`}>
                                        {runnerLimits.current}/{runnerLimits.max} Runner{runnerLimits.max > 1 ? 's' : ''}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                    <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
                        <X className="w-6 h-6" />
                    </button>
                </div>

                {/* Progress Steps */}
                <div className="px-6 py-4 border-b border-[#2A2A2A]">
                    <div className="flex items-center justify-between">
                        {steps.map((step, index) => (
                            <React.Fragment key={step.id}>
                                <div className="flex flex-col items-center flex-1">
                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                                        currentStep >= step.id
                                            ? 'bg-[#A855F7] text-white'
                                            : 'bg-[#2A2A2A] text-gray-400'
                                    }`}>
                                        {currentStep > step.id ? (
                                            <CheckCircle className="w-5 h-5" />
                                        ) : (
                                            <step.icon className="w-5 h-5" />
                                        )}
                                    </div>
                                    <p className={`text-xs mt-2 ${
                                        currentStep >= step.id ? 'text-white' : 'text-gray-400'
                                    }`}>
                                        {step.title}
                                    </p>
                                </div>
                                {index < steps.length - 1 && (
                                    <div className={`flex-1 h-0.5 mx-2 ${
                                        currentStep > step.id ? 'bg-[#A855F7]' : 'bg-[#2A2A2A]'
                                    }`} />
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto px-6 py-6">
                    {/* Step 1: Basic Setup */}
                    {currentStep === 1 && (
                        <div className="space-y-6">
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    Workflow Name
                                </label>
                                <input
                                    type="text"
                                    value={formData.name}
                                    onChange={(e) => handleInputChange('name', e.target.value)}
                                    placeholder="e.g., Fitness Influencer Outreach"
                                    className="w-full px-4 py-3 bg-[#121212] border border-[#2A2A2A] rounded-lg text-white focus:border-[#A855F7] focus:outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    Social Account
                                </label>
                                {loadingAccounts ? (
                                    <div className="text-gray-400 text-sm">Loading accounts...</div>
                                ) : (
                                    <select
                                        value={formData.account_id}
                                        onChange={(e) => handleInputChange('account_id', e.target.value)}
                                        className="w-full px-4 py-3 bg-[#121212] border border-[#2A2A2A] rounded-lg text-white focus:border-[#A855F7] focus:outline-none"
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

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">
                                        Start Date
                                    </label>
                                    <input
                                        type="date"
                                        value={formData.start_date}
                                        onChange={(e) => handleInputChange('start_date', e.target.value)}
                                        className="w-full px-4 py-3 bg-[#121212] border border-[#2A2A2A] rounded-lg text-white focus:border-[#A855F7] focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">
                                        End Date (Optional)
                                    </label>
                                    <input
                                        type="date"
                                        value={formData.end_date || ''}
                                        onChange={(e) => handleInputChange('end_date', e.target.value || null)}
                                        className="w-full px-4 py-3 bg-[#121212] border border-[#2A2A2A] rounded-lg text-white focus:border-[#A855F7] focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div className="bg-[#A855F7]/10 border border-[#A855F7]/20 rounded-lg p-4">
                                <div className="flex items-start space-x-3">
                                    <Sparkles className="w-5 h-5 text-[#A855F7] flex-shrink-0 mt-0.5" />
                                    <div>
                                        <p className="text-sm text-white font-medium">Continuous Automation</p>
                                        <p className="text-xs text-gray-400 mt-1">
                                            Leave end date empty for continuous operation. The workflow will run daily,
                                            scraping leads, generating keywords, and sending DMs automatically.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Step 2: Keywords & Targets - CONTINUED IN NEXT MESSAGE DUE TO LENGTH */}
                    {currentStep === 2 && (
                        <div className="space-y-6">
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    Initial Keywords
                                </label>
                                <p className="text-xs text-gray-400 mb-3">
                                    AI will generate more keywords based on performance
                                </p>
                                <div className="space-y-2">
                                    {formData.initial_keywords.map((keyword, index) => (
                                        <div key={index} className="flex items-center space-x-2">
                                            <input
                                                type="text"
                                                value={keyword}
                                                onChange={(e) => updateKeyword(index, e.target.value)}
                                                placeholder="#fitness, fitness coach, etc."
                                                className="flex-1 px-4 py-3 bg-[#121212] border border-[#2A2A2A] rounded-lg text-white focus:border-[#A855F7] focus:outline-none"
                                            />
                                            {formData.initial_keywords.length > 1 && (
                                                <button
                                                    onClick={() => removeKeyword(index)}
                                                    className="p-3 bg-red-500/10 text-red-500 rounded-lg hover:bg-red-500/20 transition-colors"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                    <button
                                        onClick={addKeyword}
                                        className="w-full px-4 py-3 bg-[#2A2A2A] text-gray-300 rounded-lg hover:bg-[#3A3A3A] transition-colors flex items-center justify-center space-x-2"
                                    >
                                        <Plus className="w-4 h-4" />
                                        <span>Add Keyword</span>
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    Daily Lead Target Range
                                </label>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <input
                                            type="number"
                                            value={formData.target_leads_min}
                                            onChange={(e) => handleInputChange('target_leads_min', parseInt(e.target.value))}
                                            placeholder="Min"
                                            className="w-full px-4 py-3 bg-[#121212] border border-[#2A2A2A] rounded-lg text-white focus:border-[#A855F7] focus:outline-none"
                                        />
                                        <p className="text-xs text-gray-400 mt-1">Minimum</p>
                                    </div>
                                    <div>
                                        <input
                                            type="number"
                                            value={formData.target_leads_max}
                                            onChange={(e) => handleInputChange('target_leads_max', parseInt(e.target.value))}
                                            placeholder="Max"
                                            className="w-full px-4 py-3 bg-[#121212] border border-[#2A2A2A] rounded-lg text-white focus:border-[#A855F7] focus:outline-none"
                                        />
                                        <p className="text-xs text-gray-400 mt-1">Maximum</p>
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    Lead Filters (Optional)
                                </label>
                                <div className="grid grid-cols-2 gap-4">
                                    <input
                                        type="number"
                                        value={formData.filters.min_followers}
                                        onChange={(e) => handleNestedChange('filters', 'min_followers', parseInt(e.target.value) || 0)}
                                        placeholder="Min followers (e.g., 1000)"
                                        className="w-full px-4 py-3 bg-[#121212] border border-[#2A2A2A] rounded-lg text-white focus:border-[#A855F7] focus:outline-none"
                                    />
                                    <input
                                        type="number"
                                        value={formData.filters.max_followers || ''}
                                        onChange={(e) => handleNestedChange('filters', 'max_followers', e.target.value ? parseInt(e.target.value) : null)}
                                        placeholder="Max followers (optional)"
                                        className="w-full px-4 py-3 bg-[#121212] border border-[#2A2A2A] rounded-lg text-white focus:border-[#A855F7] focus:outline-none"
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Step 3: Outreach Mode */}
                    {currentStep === 3 && (
                        <div className="space-y-6">
                            {/* Mode Selector */}
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-3">
                                    Outreach Mode
                                </label>
                                <div className="grid grid-cols-2 gap-4">
                                    <button
                                        type="button"
                                        onClick={() => setFormData(prev => ({ ...prev, outreach_mode: 'dm' }))}
                                        className={`p-4 rounded-lg border-2 transition-all ${
                                            formData.outreach_mode === 'dm'
                                                ? 'border-[#A855F7] bg-[#A855F7]/10'
                                                : 'border-[#2A2A2A] bg-[#121212] hover:border-[#3A3A3A]'
                                        }`}
                                    >
                                        <div className="flex items-center justify-center mb-2">
                                            <MessageSquare className={`w-6 h-6 ${formData.outreach_mode === 'dm' ? 'text-[#A855F7]' : 'text-gray-400'}`} />
                                        </div>
                                        <div className="text-center">
                                            <p className={`font-medium ${formData.outreach_mode === 'dm' ? 'text-white' : 'text-gray-300'}`}>
                                                DM Mode
                                            </p>
                                            <p className="text-xs text-gray-400 mt-1">
                                                Single-message outreach
                                            </p>
                                        </div>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFormData(prev => ({ ...prev, outreach_mode: 'sequence' }))}
                                        className={`p-4 rounded-lg border-2 transition-all ${
                                            formData.outreach_mode === 'sequence'
                                                ? 'border-[#A855F7] bg-[#A855F7]/10'
                                                : 'border-[#2A2A2A] bg-[#121212] hover:border-[#3A3A3A]'
                                        }`}
                                    >
                                        <div className="flex items-center justify-center mb-2">
                                            <Repeat className={`w-6 h-6 ${formData.outreach_mode === 'sequence' ? 'text-[#A855F7]' : 'text-gray-400'}`} />
                                        </div>
                                        <div className="text-center">
                                            <p className={`font-medium ${formData.outreach_mode === 'sequence' ? 'text-white' : 'text-gray-300'}`}>
                                                Sequence Mode
                                            </p>
                                            <p className="text-xs text-gray-400 mt-1">
                                                Multi-step automation
                                            </p>
                                        </div>
                                    </button>
                                </div>
                            </div>

                            {/* DM Mode Configuration */}
                            {formData.outreach_mode === 'dm' && (
                                <div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-300 mb-2">
                                            DM Message Templates
                                        </label>
                                        <p className="text-xs text-gray-400 mb-3">
                                            System will use these templates when sending DMs automatically
                                        </p>
                                <div className="space-y-3">
                                    {formData.dm_config.message_templates.map((message, index) => (
                                        <div key={index} className="space-y-2">
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs text-gray-400">Template {index + 1}</span>
                                                {formData.dm_config.message_templates.length > 1 && (
                                                    <button
                                                        onClick={() => removeMessage(index)}
                                                        className="text-xs text-red-500 hover:text-red-400"
                                                    >
                                                        Remove
                                                    </button>
                                                )}
                                            </div>
                                            <textarea
                                                value={message}
                                                onChange={(e) => updateMessage(index, e.target.value)}
                                                placeholder="Hi {firstname}, I noticed..."
                                                rows={4}
                                                className="w-full px-4 py-3 bg-[#121212] border border-[#2A2A2A] rounded-lg text-white focus:border-[#A855F7] focus:outline-none resize-none"
                                            />
                                        </div>
                                    ))}
                                    <button
                                        onClick={addMessage}
                                        className="w-full px-4 py-3 bg-[#2A2A2A] text-gray-300 rounded-lg hover:bg-[#3A3A3A] transition-colors flex items-center justify-center space-x-2"
                                    >
                                        <Plus className="w-4 h-4" />
                                        <span>Add Variation</span>
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    Schedule
                                </label>
                                <div className="grid grid-cols-2 gap-4 mb-3">
                                    <div>
                                        <label className="text-xs text-gray-400">Time From</label>
                                        <input
                                            type="time"
                                            value={formData.dm_config.schedule.timeFrom}
                                            onChange={(e) => setFormData(prev => ({
                                                ...prev,
                                                dm_config: {
                                                    ...prev.dm_config,
                                                    schedule: { ...prev.dm_config.schedule, timeFrom: e.target.value }
                                                }
                                            }))}
                                            className="w-full px-4 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-white focus:border-[#A855F7] focus:outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs text-gray-400">Time To</label>
                                        <input
                                            type="time"
                                            value={formData.dm_config.schedule.timeTo}
                                            onChange={(e) => setFormData(prev => ({
                                                ...prev,
                                                dm_config: {
                                                    ...prev.dm_config,
                                                    schedule: { ...prev.dm_config.schedule, timeTo: e.target.value }
                                                }
                                            }))}
                                            className="w-full px-4 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-white focus:border-[#A855F7] focus:outline-none"
                                        />
                                    </div>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                    {daysOfWeek.map(day => (
                                        <button
                                            key={day.id}
                                            onClick={() => toggleDay(day.id)}
                                            className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                                                formData.dm_config.schedule.activeDays.includes(day.id)
                                                    ? 'bg-[#A855F7] text-white'
                                                    : 'bg-[#2A2A2A] text-gray-400'
                                            }`}
                                        >
                                            {day.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-300 mb-2">
                                            Daily DM Limit
                                        </label>
                                        <input
                                            type="number"
                                            value={formData.dm_config.daily_limit}
                                            onChange={(e) => setFormData(prev => ({
                                                ...prev,
                                                dm_config: { ...prev.dm_config, daily_limit: parseInt(e.target.value) }
                                            }))}
                                            className="w-full px-4 py-3 bg-[#121212] border border-[#2A2A2A] rounded-lg text-white focus:border-[#A855F7] focus:outline-none"
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Sequence Mode Configuration */}
                            {formData.outreach_mode === 'sequence' && (
                                <div>
                                    <SequenceTemplateSelector
                                        platform="linkedin"
                                        selectedTemplateId={formData.sequence_template_id}
                                        onSelect={(templateId, template) => {
                                            setFormData(prev => ({
                                                ...prev,
                                                sequence_template_id: templateId,
                                                sequence_template: template
                                            }));
                                        }}
                                    />

                                    <div className="mt-4 bg-[#A855F7]/10 border border-[#A855F7]/20 rounded-lg p-4">
                                        <div className="flex items-start space-x-3">
                                            <Sparkles className="w-5 h-5 text-[#A855F7] flex-shrink-0 mt-0.5" />
                                            <div>
                                                <p className="text-sm text-white font-medium">Multi-Step Automation</p>
                                                <p className="text-xs text-gray-400 mt-1">
                                                    Sequences automate connection requests, follow-ups, and messages over multiple days.
                                                    The system automatically detects replies and stops the sequence.
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Step 4: Review */}
                    {currentStep === 4 && (
                        <div className="space-y-6">
                            <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4 space-y-4">
                                <div>
                                    <p className="text-xs text-gray-400">Workflow Name</p>
                                    <p className="text-white font-medium">{formData.name}</p>
                                </div>
                                <div>
                                    <p className="text-xs text-gray-400">Keywords</p>
                                    <div className="flex flex-wrap gap-2 mt-1">
                                        {formData.initial_keywords.filter(kw => kw.trim()).map((kw, i) => (
                                            <span key={i} className="px-2 py-1 bg-[#A855F7]/20 text-[#A855F7] text-xs rounded">
                                                {kw}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                                <div>
                                    <p className="text-xs text-gray-400">Daily Target</p>
                                    <p className="text-white">{formData.target_leads_min}-{formData.target_leads_max} leads</p>
                                </div>
                                <div>
                                    <p className="text-xs text-gray-400">Outreach Mode</p>
                                    <p className="text-white capitalize">{formData.outreach_mode === 'dm' ? 'DM Mode' : 'Sequence Mode'}</p>
                                </div>
                                {formData.outreach_mode === 'dm' ? (
                                    <>
                                        <div>
                                            <p className="text-xs text-gray-400">Message Templates</p>
                                            <p className="text-white">{formData.dm_config.message_templates.filter(m => m.trim()).length} variations</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-gray-400">Schedule</p>
                                            <p className="text-white">
                                                {formData.dm_config.schedule.timeFrom} - {formData.dm_config.schedule.timeTo}
                                                {' '}({formData.dm_config.schedule.activeDays.length} days/week)
                                            </p>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <div>
                                            <p className="text-xs text-gray-400">Sequence Template</p>
                                            <p className="text-white">{formData.sequence_template?.name || 'Not selected'}</p>
                                        </div>
                                        {formData.sequence_template && (
                                            <div>
                                                <p className="text-xs text-gray-400">Steps</p>
                                                <p className="text-white">{formData.sequence_template.steps.length} automation steps</p>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>

                            <div className="bg-[#16A34A]/10 border border-[#16A34A]/20 rounded-lg p-4">
                                <div className="flex items-start space-x-3">
                                    <Zap className="w-5 h-5 text-[#16A34A] flex-shrink-0 mt-0.5" />
                                    <div>
                                        <p className="text-sm text-white font-medium">Ready to Launch</p>
                                        <p className="text-xs text-gray-400 mt-1">
                                            {formData.outreach_mode === 'dm'
                                                ? 'This workflow will run continuously, automatically scraping leads, generating keywords with AI, and sending DMs. You can pause or stop it anytime.'
                                                : 'This workflow will run continuously, automatically scraping leads, enrolling them in your sequence, and executing multi-step outreach. The system detects replies and stops sequences automatically. You can pause or stop it anytime.'}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 py-4 border-t border-[#2A2A2A] flex items-center justify-between">
                    <button
                        onClick={prevStep}
                        disabled={currentStep === 1}
                        className="px-4 py-2 bg-[#2A2A2A] text-white rounded-lg hover:bg-[#3A3A3A] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Back</span>
                    </button>

                    {currentStep < steps.length ? (
                        <button
                            onClick={nextStep}
                            className="px-6 py-2 bg-[#A855F7] text-white rounded-lg hover:bg-[#9333EA] transition-colors flex items-center space-x-2"
                        >
                            <span>Continue</span>
                            <ArrowRight className="w-4 h-4" />
                        </button>
                    ) : (
                        <button
                            onClick={handleSubmit}
                            disabled={loading}
                            className="px-6 py-2 bg-[#16A34A] text-white rounded-lg hover:bg-[#15803D] transition-colors disabled:opacity-50 flex items-center space-x-2"
                        >
                            {loading ? (
                                <>
                                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                                    <span>Creating...</span>
                                </>
                            ) : (
                                <>
                                    <Zap className="w-4 h-4" />
                                    <span>Launch Workflow</span>
                                </>
                            )}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default WorkflowSetupForm;
