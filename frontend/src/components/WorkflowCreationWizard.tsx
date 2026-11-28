// WorkflowCreationWizard.tsx - Step-by-step workflow creation wizard
import React, { useState, useEffect } from 'react';
import {
    X,
    ArrowRight,
    ArrowLeft,
    Check,
    Zap,
    Settings,
    Hash,
    Target,
    Calendar,
    Eye,
    Loader2,
    Plus,
    Trash2,
    Sparkles
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { API_BASE_URL } from '../config/api';
import { useToast } from '../contexts/ToastContext';

interface SocialAccount {
    id: string;
    username: string;
    platform_name: string;
    platform_display_name: string;
    status: string;
    platforms: {
        name: string;
        display_name: string;
    };
}

interface WorkflowCreationWizardProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

const WorkflowCreationWizard: React.FC<WorkflowCreationWizardProps> = ({
    isOpen,
    onClose,
    onSuccess
}) => {
    const { success: showSuccessToast, error: showErrorToast } = useToast();
    const [currentStep, setCurrentStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const [loadingAccounts, setLoadingAccounts] = useState(false);
    const [socialAccounts, setSocialAccounts] = useState<SocialAccount[]>([]);

    // Form data
    const [formData, setFormData] = useState({
        name: '',
        account_id: '',
        platform: 'twitter',
        initial_keywords: [''],
        target_leads_min: 50,
        target_leads_max: 100,
        target_period: 'daily' as 'daily' | 'weekly',
        start_date: new Date().toISOString().split('T')[0],
        end_date: '',
        ai_enabled: true,
        max_keywords: 20,
        keyword_rotation_strategy: 'performance' as 'performance' | 'round_robin'
    });

    const steps = [
        { id: 1, title: 'Basic Info', icon: Settings, description: 'Name and account' },
        { id: 2, title: 'Keywords & AI', icon: Hash, description: 'Starting keywords' },
        { id: 3, title: 'Lead Targets', icon: Target, description: 'Daily/weekly goals' },
        { id: 4, title: 'Duration', icon: Calendar, description: 'Start and end dates' },
        { id: 5, title: 'Review', icon: Eye, description: 'Review and launch' }
    ];

    // Fetch social accounts
    useEffect(() => {
        if (isOpen) {
            fetchSocialAccounts();
        }
    }, [isOpen]);

    const fetchSocialAccounts = async () => {
        try {
            setLoadingAccounts(true);
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            const response = await fetch(`${API_BASE_URL}/social-accounts`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const accounts = await response.json();
                const activeAccounts = accounts.filter((acc: SocialAccount) => acc.status === 'active');
                setSocialAccounts(activeAccounts);

                // Auto-select first account if available
                if (activeAccounts.length > 0 && !formData.account_id) {
                    setFormData(prev => ({
                        ...prev,
                        account_id: activeAccounts[0].id,
                        platform: activeAccounts[0].platforms?.name || 'twitter'
                    }));
                }
            }
        } catch (error) {
            console.error('Error fetching accounts:', error);
        } finally {
            setLoadingAccounts(false);
        }
    };

    const handleInputChange = (field: string, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const handleKeywordChange = (index: number, value: string) => {
        const newKeywords = [...formData.initial_keywords];
        newKeywords[index] = value;
        setFormData(prev => ({ ...prev, initial_keywords: newKeywords }));
    };

    const addKeyword = () => {
        if (formData.initial_keywords.length < 5) {
            setFormData(prev => ({
                ...prev,
                initial_keywords: [...prev.initial_keywords, '']
            }));
        }
    };

    const removeKeyword = (index: number) => {
        if (formData.initial_keywords.length > 1) {
            const newKeywords = formData.initial_keywords.filter((_, i) => i !== index);
            setFormData(prev => ({ ...prev, initial_keywords: newKeywords }));
        }
    };

    const canProceed = (step: number) => {
        switch (step) {
            case 1:
                return formData.name.trim() && formData.account_id;
            case 2:
                return formData.initial_keywords.some(kw => kw.trim().length > 0);
            case 3:
                return formData.target_leads_min > 0 && formData.target_leads_max >= formData.target_leads_min;
            case 4:
                return formData.start_date;
            case 5:
                return true;
            default:
                return false;
        }
    };

    const handleSubmit = async () => {
        try {
            setLoading(true);

            // Clean up keywords (remove empty ones)
            const cleanedKeywords = formData.initial_keywords
                .map(kw => kw.trim().toLowerCase())
                .filter(kw => kw.length > 0);

            if (cleanedKeywords.length === 0) {
                showErrorToast('Please add at least one keyword');
                return;
            }

            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            const payload = {
                ...formData,
                initial_keywords: cleanedKeywords,
                end_date: formData.end_date || null
            };

            const response = await fetch(`${API_BASE_URL}/workflows`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            if (response.ok) {
                const data = await response.json();
                showSuccessToast('Workflow created successfully!', {
                    title: 'Workflow Created',
                    duration: 4000
                });
                onSuccess();
            } else {
                const error = await response.json();
                throw new Error(error.error || 'Failed to create workflow');
            }
        } catch (error: any) {
            console.error('Error creating workflow:', error);
            showErrorToast(error.message || 'Failed to create workflow');
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    const selectedAccount = socialAccounts.find(acc => acc.id === formData.account_id);

    return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
            <div className="bg-[#1A1A1A] border border-[#333333] rounded-xl w-full max-w-3xl max-h-[90vh] overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-[#333333]">
                    <div>
                        <h2 className="text-xl font-semibold text-white flex items-center space-x-2">
                            <Zap className="w-5 h-5 text-[#1D9BF0]" />
                            <span>Create AI Workflow</span>
                        </h2>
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
                    <div className="flex items-center space-x-2">
                        {steps.map((step, index) => (
                            <React.Fragment key={step.id}>
                                <div className="flex flex-col items-center flex-1">
                                    <div className={`
                                        w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all
                                        ${currentStep >= step.id
                                            ? 'bg-[#1D9BF0] text-white'
                                            : 'bg-[#2A2A2A] text-[#808080]'
                                        }
                                    `}>
                                        {currentStep > step.id ? (
                                            <Check className="w-4 h-4" />
                                        ) : (
                                            <step.icon className="w-4 h-4" />
                                        )}
                                    </div>
                                    <span className="text-[10px] text-[#808080] mt-1 text-center hidden sm:block">{step.title}</span>
                                </div>
                                {index < steps.length - 1 && (
                                    <div className={`
                                        flex-1 h-0.5 transition-all
                                        ${currentStep > step.id ? 'bg-[#1D9BF0]' : 'bg-[#333333]'}
                                    `} />
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                </div>

                {/* Content */}
                <div className="p-6 overflow-y-auto" style={{ maxHeight: 'calc(90vh - 240px)' }}>
                    {/* Step 1: Basic Info */}
                    {currentStep === 1 && (
                        <div className="space-y-4">
                            <h3 className="text-lg font-medium text-white mb-4">Basic Information</h3>

                            <div>
                                <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                    Workflow Name
                                </label>
                                <input
                                    type="text"
                                    value={formData.name}
                                    onChange={(e) => handleInputChange('name', e.target.value)}
                                    placeholder="e.g., Fitness Influencers Outreach"
                                    className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white placeholder-[#808080] focus:border-[#1D9BF0] focus:outline-none"
                                />
                                <p className="text-xs text-[#808080] mt-1">
                                    Give your workflow a descriptive name
                                </p>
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
                                        <p className="text-sm text-[#D32F2F]">
                                            No active accounts found. Please add a social media account first.
                                        </p>
                                    </div>
                                ) : (
                                    <select
                                        value={formData.account_id}
                                        onChange={(e) => {
                                            const account = socialAccounts.find(acc => acc.id === e.target.value);
                                            handleInputChange('account_id', e.target.value);
                                            if (account) {
                                                handleInputChange('platform', account.platforms?.name || 'twitter');
                                            }
                                        }}
                                        className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white focus:border-[#1D9BF0] focus:outline-none"
                                    >
                                        {socialAccounts.map(account => (
                                            <option key={account.id} value={account.id}>
                                                @{account.username} ({account.platforms?.display_name || account.platform_display_name || 'Twitter'})
                                            </option>
                                        ))}
                                    </select>
                                )}
                                <p className="text-xs text-[#808080] mt-1">
                                    Select which account will run this workflow
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Step 2: Keywords */}
                    {currentStep === 2 && (
                        <div className="space-y-4">
                            <div className="flex items-start justify-between mb-4">
                                <div>
                                    <h3 className="text-lg font-medium text-white">Keywords & AI</h3>
                                    <p className="text-sm text-[#808080] mt-1">Add 1-5 starting keywords for your workflow</p>
                                </div>
                                <div className="flex items-center space-x-2 px-3 py-1 bg-[#1D9BF0]/10 border border-[#1D9BF0]/20 rounded-lg">
                                    <Sparkles className="w-4 h-4 text-[#1D9BF0]" />
                                    <span className="text-sm text-[#1D9BF0]">AI Enabled</span>
                                </div>
                            </div>

                            <div className="space-y-3">
                                {formData.initial_keywords.map((keyword, index) => (
                                    <div key={index} className="flex items-center space-x-2">
                                        <div className="flex-1">
                                            <input
                                                type="text"
                                                value={keyword}
                                                onChange={(e) => handleKeywordChange(index, e.target.value)}
                                                placeholder={`Keyword ${index + 1} (e.g., ${index === 0 ? 'fitness influencer' : index === 1 ? 'personal trainer' : 'gym coach'})`}
                                                className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white placeholder-[#808080] focus:border-[#1D9BF0] focus:outline-none"
                                            />
                                        </div>
                                        {formData.initial_keywords.length > 1 && (
                                            <button
                                                onClick={() => removeKeyword(index)}
                                                className="p-2 text-[#D32F2F] hover:bg-[#D32F2F]/10 rounded-lg transition-colors"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                ))}

                                {formData.initial_keywords.length < 5 && (
                                    <button
                                        onClick={addKeyword}
                                        className="flex items-center space-x-2 px-3 py-2 text-[#1D9BF0] hover:bg-[#1D9BF0]/10 rounded-lg transition-colors w-full justify-center border border-[#1D9BF0]/20"
                                    >
                                        <Plus className="w-4 h-4" />
                                        <span className="text-sm">Add Another Keyword</span>
                                    </button>
                                )}
                            </div>

                            <div className="p-4 bg-[#1D9BF0]/10 border border-[#1D9BF0]/20 rounded-lg">
                                <div className="flex items-start space-x-2">
                                    <Sparkles className="w-5 h-5 text-[#1D9BF0] flex-shrink-0 mt-0.5" />
                                    <div>
                                        <p className="text-sm font-medium text-white">AI will generate more keywords</p>
                                        <p className="text-xs text-[#808080] mt-1">
                                            Based on performance, AI will automatically generate up to {formData.max_keywords} related keywords to keep your workflow running with fresh leads.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Step 3: Lead Targets */}
                    {currentStep === 3 && (
                        <div className="space-y-4">
                            <h3 className="text-lg font-medium text-white mb-4">Lead Collection Targets</h3>

                            <div>
                                <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                    Target Period
                                </label>
                                <div className="grid grid-cols-2 gap-3">
                                    <button
                                        onClick={() => handleInputChange('target_period', 'daily')}
                                        className={`
                                            p-4 rounded-lg border-2 transition-all
                                            ${formData.target_period === 'daily'
                                                ? 'border-[#1D9BF0] bg-[#1D9BF0]/10'
                                                : 'border-[#333333] bg-[#2A2A2A] hover:border-[#1D9BF0]/50'
                                            }
                                        `}
                                    >
                                        <p className="font-medium text-white">Daily</p>
                                        <p className="text-xs text-[#808080] mt-1">Collect leads every day</p>
                                    </button>

                                    <button
                                        onClick={() => handleInputChange('target_period', 'weekly')}
                                        className={`
                                            p-4 rounded-lg border-2 transition-all
                                            ${formData.target_period === 'weekly'
                                                ? 'border-[#1D9BF0] bg-[#1D9BF0]/10'
                                                : 'border-[#333333] bg-[#2A2A2A] hover:border-[#1D9BF0]/50'
                                            }
                                        `}
                                    >
                                        <p className="font-medium text-white">Weekly</p>
                                        <p className="text-xs text-[#808080] mt-1">Collect leads per week</p>
                                    </button>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                        Minimum Leads
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        value={formData.target_leads_min}
                                        onChange={(e) => handleInputChange('target_leads_min', parseInt(e.target.value) || 1)}
                                        className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white focus:border-[#1D9BF0] focus:outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                        Maximum Leads
                                    </label>
                                    <input
                                        type="number"
                                        min={formData.target_leads_min}
                                        value={formData.target_leads_max}
                                        onChange={(e) => handleInputChange('target_leads_max', parseInt(e.target.value) || formData.target_leads_min)}
                                        className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white focus:border-[#1D9BF0] focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div className="p-4 bg-[#2A2A2A] rounded-lg">
                                <p className="text-sm text-[#CCCCCC]">
                                    <span className="font-medium text-white">Target: </span>
                                    {formData.target_leads_min} - {formData.target_leads_max} leads per {formData.target_period === 'daily' ? 'day' : 'week'}
                                </p>
                                <p className="text-xs text-[#808080] mt-1">
                                    AI will automatically adjust campaign intensity to hit these targets
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Step 4: Duration */}
                    {currentStep === 4 && (
                        <div className="space-y-4">
                            <h3 className="text-lg font-medium text-white mb-4">Campaign Duration</h3>

                            <div>
                                <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                    Start Date
                                </label>
                                <input
                                    type="date"
                                    value={formData.start_date}
                                    min={new Date().toISOString().split('T')[0]}
                                    onChange={(e) => handleInputChange('start_date', e.target.value)}
                                    className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white focus:border-[#1D9BF0] focus:outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-[#CCCCCC] mb-2 flex items-center space-x-2">
                                    <span>End Date</span>
                                    <span className="text-xs text-[#808080] font-normal">(Optional - leave empty for no end date)</span>
                                </label>
                                <input
                                    type="date"
                                    value={formData.end_date}
                                    min={formData.start_date}
                                    onChange={(e) => handleInputChange('end_date', e.target.value)}
                                    className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white focus:border-[#1D9BF0] focus:outline-none"
                                />
                                <p className="text-xs text-[#808080] mt-1">
                                    Leave blank to run the workflow forever (until you stop it manually)
                                </p>
                            </div>

                            <div className="p-4 bg-[#16A34A]/10 border border-[#16A34A]/20 rounded-lg">
                                <div className="flex items-start space-x-2">
                                    <Zap className="w-5 h-5 text-[#16A34A] flex-shrink-0 mt-0.5" />
                                    <div>
                                        <p className="text-sm font-medium text-white">Evergreen Campaign</p>
                                        <p className="text-xs text-[#808080] mt-1">
                                            {formData.end_date
                                                ? `Your workflow will run until ${new Date(formData.end_date).toLocaleDateString()}`
                                                : 'Your workflow will run continuously until you stop it manually'
                                            }
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Step 5: Review */}
                    {currentStep === 5 && (
                        <div className="space-y-4">
                            <h3 className="text-lg font-medium text-white mb-4">Review Your Workflow</h3>

                            <div className="space-y-3">
                                <div className="bg-[#2A2A2A] rounded-lg p-4">
                                    <h4 className="font-medium text-white mb-2">Basic Information</h4>
                                    <div className="space-y-2 text-sm">
                                        <div className="flex justify-between">
                                            <span className="text-[#808080]">Name:</span>
                                            <span className="text-white">{formData.name}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-[#808080]">Account:</span>
                                            <span className="text-white">@{selectedAccount?.username}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="bg-[#2A2A2A] rounded-lg p-4">
                                    <h4 className="font-medium text-white mb-2">Keywords ({formData.initial_keywords.filter(kw => kw.trim()).length})</h4>
                                    <div className="flex flex-wrap gap-2">
                                        {formData.initial_keywords.filter(kw => kw.trim()).map((kw, i) => (
                                            <span key={i} className="px-2 py-1 bg-[#1D9BF0]/10 border border-[#1D9BF0]/20 text-[#1D9BF0] rounded text-xs">
                                                {kw}
                                            </span>
                                        ))}
                                    </div>
                                    {formData.ai_enabled && (
                                        <p className="text-xs text-[#808080] mt-2 flex items-center space-x-1">
                                            <Sparkles className="w-3 h-3" />
                                            <span>AI will generate up to {formData.max_keywords} more keywords</span>
                                        </p>
                                    )}
                                </div>

                                <div className="bg-[#2A2A2A] rounded-lg p-4">
                                    <h4 className="font-medium text-white mb-2">Lead Targets</h4>
                                    <p className="text-sm text-white">
                                        {formData.target_leads_min} - {formData.target_leads_max} leads per {formData.target_period === 'daily' ? 'day' : 'week'}
                                    </p>
                                </div>

                                <div className="bg-[#2A2A2A] rounded-lg p-4">
                                    <h4 className="font-medium text-white mb-2">Duration</h4>
                                    <div className="space-y-1 text-sm">
                                        <div className="flex justify-between">
                                            <span className="text-[#808080]">Starts:</span>
                                            <span className="text-white">{new Date(formData.start_date).toLocaleDateString()}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-[#808080]">Ends:</span>
                                            <span className="text-white">
                                                {formData.end_date ? new Date(formData.end_date).toLocaleDateString() : 'No end date (runs forever)'}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 py-4 bg-[#151515] border-t border-[#333333] flex items-center justify-between">
                    <div>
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
                                disabled={loading || !canProceed(currentStep)}
                                className="flex items-center space-x-2 px-4 py-2 bg-[#16A34A] hover:bg-[#15803D] disabled:bg-[#333333] disabled:text-[#808080] text-white rounded-lg transition-colors"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>Creating...</span>
                                    </>
                                ) : (
                                    <>
                                        <Check className="w-4 h-4" />
                                        <span>Create Workflow</span>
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

export default WorkflowCreationWizard;
