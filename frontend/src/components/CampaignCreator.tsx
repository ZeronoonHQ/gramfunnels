import React, { useState, useEffect } from 'react';
import {
    Plus,
    Send,
    Users,
    Target,
    MessageSquare,
    Clock,
    Calendar,
    Settings,
    Play,
    Save,
    ArrowRight,
    ArrowLeft,
    CheckCircle,
    AlertCircle,
    Info,
    X,
    Copy,
    Shuffle
} from 'lucide-react';
import { supabase } from '../lib/supabase';

// API Configuration
import { API_BASE_URL } from '../config/api';
import { createCampaign } from '../utils/campaignQueries';

interface Platform {
    id: string;
    name: string;
    display_name: string;
    is_active: boolean;
    coming_soon: boolean;
}

interface SocialAccount {
    id: string;
    username: string;
    platform_name: string;
    platform_display_name: string;
    status: string;
    warmup?: {
        phase: number;
        phaseName: string;
        dailyLimits: {
            messages: number;
        };
        remainingLimits: {
            messages: number;
            canSendMore: boolean;
        };
        trustScore: number;
        isAgedAccount: boolean;
    };
}

interface LeadSource {
    id: string;
    source_type: string;
    display_name: string;
    description: string;
}

interface CampaignFilter {
    id: string;
    filter_type: string;
    display_name: string;
    input_type: 'number_range' | 'text' | 'boolean' | 'select';
}

const CampaignCreator = ({ isOpen, onClose, onSuccess }: {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: (campaign: any) => void;
}) => {
    const [currentStep, setCurrentStep] = useState(1);
    const [isCreating, setIsCreating] = useState(false);
    const [platforms, setPlatforms] = useState<Platform[]>([]);
    const [accounts, setAccounts] = useState<SocialAccount[]>([]);
    const [leadSources, setLeadSources] = useState<LeadSource[]>([]);
    const [campaignFilters, setCampaignFilters] = useState<CampaignFilter[]>([]);

    const [campaignData, setCampaignData] = useState({
        name: '',
        account_id: '',
        platform: '',
        target_count: 100,
        lead_source_type: '',
        lead_source_value: '',
        filters: {},
        sequences: {
            messages: ['', '', ''],
            noFirstnameMessage: '',
            followUpEnabled: false,
            followUpMessages: [''],
            followUpDays: 3
        },
        schedule: {
            timezone: 'UTC',
            timeFrom: '09:00',
            timeTo: '17:00',
            activeDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']
        },
        run_immediately: false
    });

    const steps = [
        { id: 1, title: 'Setup', icon: Settings },
        { id: 2, title: 'Lead Source', icon: Target },
        { id: 3, title: 'Filters', icon: Users },
        { id: 4, title: 'Messages', icon: MessageSquare },
        { id: 5, title: 'Schedule', icon: Calendar }
    ];

    useEffect(() => {
        if (isOpen) {
            fetchInitialData();
        }
    }, [isOpen]);

    useEffect(() => {
        if (campaignData.platform) {
            fetchPlatformData(campaignData.platform);
        }
    }, [campaignData.platform]);

    const fetchInitialData = async () => {
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            const headers = {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            };

            const [platformsRes, accountsRes] = await Promise.all([
                fetch(`${API_BASE_URL}/social-accounts/platforms`, { headers }),
                fetch(`${API_BASE_URL}/social-accounts`, { headers })
            ]);

            if (platformsRes.ok && accountsRes.ok) {
                const platformsData = await platformsRes.json();
                const accountsData = await accountsRes.json();

                setPlatforms(platformsData.filter((p: Platform) => p.is_active && !p.coming_soon));
                setAccounts(accountsData.filter((a: SocialAccount) => a.status === 'active'));
            }
        } catch (error) {
            console.error('Error fetching initial data:', error);
        }
    };

    const fetchPlatformData = async (platform: string) => {
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            const headers = {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            };

            const [sourcesRes, filtersRes] = await Promise.all([
                fetch(`${API_BASE_URL}/lead-scraping/sources/${platform}`, { headers }),
                fetch(`${API_BASE_URL}/lead-scraping/filters/${platform}`, { headers })
            ]);

            if (sourcesRes.ok && filtersRes.ok) {
                const sourcesData = await sourcesRes.json();
                const filtersData = await filtersRes.json();

                setLeadSources(sourcesData);
                setCampaignFilters(filtersData);
            }
        } catch (error) {
            console.error('Error fetching platform data:', error);
        }
    };

    const handleInputChange = (section: string, field: string, value: any, index?: number) => {
        setCampaignData(prev => {
            if (section === 'root') {
                return { ...prev, [field]: value };
            }
            
            if (section === 'filters') {
                return {
                    ...prev,
                    filters: {
                        ...prev.filters,
                        [field]: value
                    }
                };
            }

            if (section === 'sequences') {
                if (field === 'messages' && index !== undefined) {
                    const newMessages = [...prev.sequences.messages];
                    newMessages[index] = value;
                    return {
                        ...prev,
                        sequences: {
                            ...prev.sequences,
                            messages: newMessages
                        }
                    };
                }
                
                if (field === 'followUpMessages' && index !== undefined) {
                    const newMessages = [...prev.sequences.followUpMessages];
                    newMessages[index] = value;
                    return {
                        ...prev,
                        sequences: {
                            ...prev.sequences,
                            followUpMessages: newMessages
                        }
                    };
                }

                return {
                    ...prev,
                    sequences: {
                        ...prev.sequences,
                        [field]: value
                    }
                };
            }

            if (section === 'schedule') {
                return {
                    ...prev,
                    schedule: {
                        ...prev.schedule,
                        [field]: value
                    }
                };
            }

            return prev;
        });
    };

    const validateStep = (step: number): boolean => {
        switch (step) {
            case 1:
                return !!(campaignData.name && campaignData.account_id && campaignData.platform);
            case 2:
                return !!(campaignData.lead_source_type && campaignData.lead_source_value);
            case 3:
                return true; // Filters are optional
            case 4:
                return campaignData.sequences.messages.some(msg => msg.trim().length > 0);
            case 5:
                return !!(campaignData.schedule.timeFrom && campaignData.schedule.timeTo);
            default:
                return false;
        }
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

        setIsCreating(true);
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            // For Twitter campaigns, we need to get the scraping_campaign_id from the lead list
            let payload = { ...campaignData };
            if (campaignData.platform === 'twitter' && campaignData.lead_list_id) {
                const { data: leadList } = await supabase
                    .from('lead_lists')
                    .select('scraping_campaign_id')
                    .eq('id', campaignData.lead_list_id)
                    .single();
                    
                if (leadList?.scraping_campaign_id) {
                    payload.scraping_campaign_id = leadList.scraping_campaign_id;
                }
            }

            const response = await fetch(`${API_BASE_URL}/v2/campaigns`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            if (response.ok) {
                const campaign = await response.json();
                onSuccess(campaign);
                onClose();
                resetForm();
            } else {
                const error = await response.json();
                alert(`Failed to create campaign: ${error.error}`);
            }
        } catch (error) {
            console.error('Error creating campaign:', error);
            alert('Failed to create campaign. Please try again.');
        } finally {
            setIsCreating(false);
        }
    };

    const resetForm = () => {
        setCurrentStep(1);
        setCampaignData({
            name: '',
            account_id: '',
            platform: '',
            target_count: 100,
            lead_source_type: '',
            lead_source_value: '',
            filters: {},
            sequences: {
                messages: ['', '', ''],
                noFirstnameMessage: '',
                followUpEnabled: false,
                followUpMessages: [''],
                followUpDays: 3
            },
            schedule: {
                timezone: 'UTC',
                timeFrom: '09:00',
                timeTo: '17:00',
                activeDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']
            },
            run_immediately: false
        });
    };

    const getSelectedAccount = () => {
        return accounts.find(a => a.id === campaignData.account_id);
    };

    const renderStepContent = () => {
        switch (currentStep) {
            case 1:
                return renderSetupStep();
            case 2:
                return renderLeadSourceStep();
            case 3:
                return renderFiltersStep();
            case 4:
                return renderMessagesStep();
            case 5:
                return renderScheduleStep();
            default:
                return null;
        }
    };

    const renderSetupStep = () => (
        <div className="space-y-6">
            <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                    Campaign Name *
                </label>
                <input
                    type="text"
                    value={campaignData.name}
                    onChange={(e) => handleInputChange('root', 'name', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter campaign name"
                />
            </div>

            <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                    Platform *
                </label>
                <select
                    value={campaignData.platform}
                    onChange={(e) => {
                        handleInputChange('root', 'platform', e.target.value);
                        handleInputChange('root', 'account_id', ''); // Reset account selection
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                    <option value="">Select Platform</option>
                    {platforms.map(platform => (
                        <option key={platform.id} value={platform.name}>
                            {platform.display_name}
                        </option>
                    ))}
                </select>
            </div>

            {campaignData.platform && (
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        Account *
                    </label>
                    <select
                        value={campaignData.account_id}
                        onChange={(e) => handleInputChange('root', 'account_id', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                        <option value="">Select Account</option>
                        {accounts
                            .filter(account => account.platform_name === campaignData.platform)
                            .map(account => (
                                <option key={account.id} value={account.id}>
                                    @{account.username}
                                    {account.warmup && ` (${account.warmup.remainingLimits.messages} msgs left today)`}
                                </option>
                            ))}
                    </select>
                    
                    {getSelectedAccount()?.warmup && (
                        <div className="mt-3 p-3 border rounded-md" style={{
                            backgroundColor: getSelectedAccount()?.warmup?.isAgedAccount ? '#f3f4f6' : 
                                            (getSelectedAccount()?.warmup?.phase || 1) < 3 ? '#fef3c7' : '#f3f4f6',
                            borderColor: getSelectedAccount()?.warmup?.isAgedAccount ? '#8B5CF6' : 
                                        (getSelectedAccount()?.warmup?.phase || 1) < 3 ? '#F59E0B' : '#6B7280'
                        }}>
                            <div className="flex items-center justify-between">
                                <div className="flex items-center">
                                    <Info className="h-4 w-4 mr-2" style={{
                                        color: getSelectedAccount()?.warmup?.isAgedAccount ? '#8B5CF6' : 
                                               (getSelectedAccount()?.warmup?.phase || 1) < 3 ? '#F59E0B' : '#6B7280'
                                    }} />
                                    <span className="text-sm font-medium" style={{
                                        color: getSelectedAccount()?.warmup?.isAgedAccount ? '#8B5CF6' : 
                                               (getSelectedAccount()?.warmup?.phase || 1) < 3 ? '#F59E0B' : '#374151'
                                    }}>
                                        {getSelectedAccount()?.warmup?.isAgedAccount ? 'Fully Trusted Account' :
                                         (getSelectedAccount()?.warmup?.phase || 1) < 3 ? 'Account Warming Up' : 'Account Ready'}
                                    </span>
                                </div>
                                {(getSelectedAccount()?.warmup?.phase || 1) < 3 && !getSelectedAccount()?.warmup?.isAgedAccount && (
                                    <span className="text-xs px-2 py-1 rounded-full" style={{
                                        backgroundColor: 'rgba(245, 158, 11, 0.2)',
                                        color: '#F59E0B',
                                        fontWeight: '500'
                                    }}>
                                        Phase {getSelectedAccount()?.warmup?.phase || 1}
                                    </span>
                                )}
                                {getSelectedAccount()?.warmup?.isAgedAccount && (
                                    <span className="text-xs px-2 py-1 rounded-full" style={{
                                        backgroundColor: 'rgba(139, 92, 246, 0.2)',
                                        color: '#8B5CF6',
                                        fontWeight: '500'
                                    }}>
                                        Aged Account
                                    </span>
                                )}
                            </div>
                            <div className="mt-2 grid grid-cols-3 gap-4 text-xs">
                                <div>
                                    <p className="text-gray-600">Daily Limit</p>
                                    <p className="font-semibold text-gray-800">
                                        {getSelectedAccount()?.warmup?.dailyLimits.messages || 0} messages
                                    </p>
                                </div>
                                <div>
                                    <p className="text-gray-600">Remaining Today</p>
                                    <p className="font-semibold" style={{
                                        color: getSelectedAccount()?.warmup?.remainingLimits?.canSendMore ? '#10B981' : '#F59E0B'
                                    }}>
                                        {getSelectedAccount()?.warmup?.remainingLimits.messages || 0} left
                                    </p>
                                </div>
                                <div>
                                    <p className="text-gray-600">Trust Score</p>
                                    <p className="font-semibold text-gray-800">
                                        {Math.round((getSelectedAccount()?.warmup?.trustScore || 0) * 100)}%
                                    </p>
                                </div>
                            </div>
                            {(getSelectedAccount()?.warmup?.phase || 1) < 3 && !getSelectedAccount()?.warmup?.isAgedAccount && (
                                <div className="mt-2 text-xs" style={{ color: '#F59E0B' }}>
                                    ⚡ This account is building trust. Daily limits will increase over time as the account matures.
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                    Target Lead Count
                </label>
                <input
                    type="number"
                    value={campaignData.target_count}
                    onChange={(e) => handleInputChange('root', 'target_count', parseInt(e.target.value) || 100)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    min="1"
                    max="10000"
                />
                <p className="mt-1 text-xs text-gray-500">
                    Number of leads to collect for this campaign
                </p>
            </div>
        </div>
    );

    const renderLeadSourceStep = () => (
        <div className="space-y-6">
            <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                    Lead Source Type *
                </label>
                <select
                    value={campaignData.lead_source_type}
                    onChange={(e) => handleInputChange('root', 'lead_source_type', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                    <option value="">Select Source Type</option>
                    {leadSources.map(source => (
                        <option key={source.id} value={source.source_type}>
                            {source.display_name}
                        </option>
                    ))}
                </select>
                
                {campaignData.lead_source_type && (
                    <div className="mt-2 p-3 bg-gray-50 border border-gray-200 rounded-md">
                        <p className="text-sm text-gray-600">
                            {leadSources.find(s => s.source_type === campaignData.lead_source_type)?.description}
                        </p>
                    </div>
                )}
            </div>

            {campaignData.lead_source_type && (
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        Target Account Username *
                    </label>
                    <div className="flex">
                        <span className="inline-flex items-center px-3 py-2 rounded-l-md border border-r-0 border-gray-300 bg-gray-50 text-gray-500 text-sm">
                            @
                        </span>
                        <input
                            type="text"
                            value={campaignData.lead_source_value}
                            onChange={(e) => handleInputChange('root', 'lead_source_value', e.target.value)}
                            className="flex-1 px-3 py-2 border border-gray-300 rounded-r-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="username"
                        />
                    </div>
                    <p className="mt-1 text-xs text-gray-500">
                        The {campaignData.platform} account to collect {campaignData.lead_source_type} from
                    </p>
                </div>
            )}
        </div>
    );

    const renderFiltersStep = () => (
        <div className="space-y-6">
            <div className="border-b border-gray-200 pb-4">
                <h3 className="text-lg font-medium text-gray-900">Lead Filters</h3>
                <p className="text-sm text-gray-500">Apply filters to target specific audiences (optional)</p>
            </div>

            {campaignFilters.map(filter => (
                <div key={filter.id}>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        {filter.display_name}
                    </label>
                    
                    {filter.input_type === 'number_range' && (
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <input
                                    type="number"
                                    placeholder="Min"
                                    value={campaignData.filters[filter.filter_type]?.min || ''}
                                    onChange={(e) => handleInputChange('filters', filter.filter_type, {
                                        ...campaignData.filters[filter.filter_type],
                                        min: parseInt(e.target.value) || undefined
                                    })}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                            <div>
                                <input
                                    type="number"
                                    placeholder="Max"
                                    value={campaignData.filters[filter.filter_type]?.max || ''}
                                    onChange={(e) => handleInputChange('filters', filter.filter_type, {
                                        ...campaignData.filters[filter.filter_type],
                                        max: parseInt(e.target.value) || undefined
                                    })}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                        </div>
                    )}

                    {filter.input_type === 'text' && (
                        <input
                            type="text"
                            value={campaignData.filters[filter.filter_type] || ''}
                            onChange={(e) => handleInputChange('filters', filter.filter_type, e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder={`Enter ${filter.display_name.toLowerCase()}`}
                        />
                    )}

                    {filter.input_type === 'boolean' && (
                        <select
                            value={campaignData.filters[filter.filter_type] || ''}
                            onChange={(e) => handleInputChange('filters', filter.filter_type, 
                                e.target.value === '' ? undefined : e.target.value === 'true'
                            )}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="">Any</option>
                            <option value="true">Yes</option>
                            <option value="false">No</option>
                        </select>
                    )}
                </div>
            ))}

            {campaignFilters.length === 0 && (
                <div className="text-center py-8">
                    <Users className="mx-auto h-12 w-12 text-gray-400" />
                    <h3 className="mt-2 text-sm font-medium text-gray-900">No filters available</h3>
                    <p className="mt-1 text-sm text-gray-500">
                        All leads from the source will be collected
                    </p>
                </div>
            )}
        </div>
    );

    const renderMessagesStep = () => (
        <div className="space-y-6">
            <div className="border-b border-gray-200 pb-4">
                <h3 className="text-lg font-medium text-gray-900">Message Templates</h3>
                <p className="text-sm text-gray-500">Create message variations for your campaign</p>
            </div>

            <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                    Message Variations (3 required) *
                </label>
                {campaignData.sequences.messages.map((message, index) => (
                    <div key={index} className="mb-4">
                        <label className="block text-sm font-medium text-gray-600 mb-1">
                            Message {index + 1}
                        </label>
                        <textarea
                            value={message}
                            onChange={(e) => handleInputChange('sequences', 'messages', e.target.value, index)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            rows={3}
                            placeholder="Hi {firstname}, I noticed your content about..."
                        />
                    </div>
                ))}
                <p className="text-xs text-gray-500">
                    Use {`{firstname}`} and {`{username}`} as placeholders
                </p>
            </div>

            <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                    No Firstname Fallback Message
                </label>
                <textarea
                    value={campaignData.sequences.noFirstnameMessage}
                    onChange={(e) => handleInputChange('sequences', 'noFirstnameMessage', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    rows={3}
                    placeholder="Hi {username}, I noticed your content about..."
                />
                <p className="text-xs text-gray-500">
                    Used when no first name is available
                </p>
            </div>

            <div className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-4">
                    <h4 className="font-medium text-gray-900">Follow-up Messages</h4>
                    <label className="flex items-center">
                        <input
                            type="checkbox"
                            checked={campaignData.sequences.followUpEnabled}
                            onChange={(e) => handleInputChange('sequences', 'followUpEnabled', e.target.checked)}
                            className="rounded border-gray-300"
                        />
                        <span className="ml-2 text-sm text-gray-700">Enable Follow-ups</span>
                    </label>
                </div>

                {campaignData.sequences.followUpEnabled && (
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Send follow-up after (days)
                            </label>
                            <input
                                type="number"
                                value={campaignData.sequences.followUpDays}
                                onChange={(e) => handleInputChange('sequences', 'followUpDays', parseInt(e.target.value) || 3)}
                                className="w-24 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                min="1"
                                max="30"
                            />
                        </div>

                        {campaignData.sequences.followUpMessages.map((message, index) => (
                            <div key={index}>
                                <label className="block text-sm font-medium text-gray-600 mb-1">
                                    Follow-up {index + 1}
                                </label>
                                <textarea
                                    value={message}
                                    onChange={(e) => handleInputChange('sequences', 'followUpMessages', e.target.value, index)}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    rows={3}
                                    placeholder="Hey {firstname}, just wanted to follow up..."
                                />
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );

    const renderScheduleStep = () => (
        <div className="space-y-6">
            <div className="border-b border-gray-200 pb-4">
                <h3 className="text-lg font-medium text-gray-900">Schedule Settings</h3>
                <p className="text-sm text-gray-500">Configure when your campaign should run</p>
            </div>

            <div className="flex items-center space-x-4">
                <label className="flex items-center">
                    <input
                        type="radio"
                        name="runType"
                        checked={campaignData.run_immediately}
                        onChange={() => handleInputChange('root', 'run_immediately', true)}
                        className="text-blue-600"
                    />
                    <span className="ml-2 text-sm font-medium text-gray-700">Run Immediately</span>
                </label>
                <label className="flex items-center">
                    <input
                        type="radio"
                        name="runType"
                        checked={!campaignData.run_immediately}
                        onChange={() => handleInputChange('root', 'run_immediately', false)}
                        className="text-blue-600"
                    />
                    <span className="ml-2 text-sm font-medium text-gray-700">Schedule Campaign</span>
                </label>
            </div>

            {!campaignData.run_immediately && (
                <>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Timezone
                        </label>
                        <select
                            value={campaignData.schedule.timezone}
                            onChange={(e) => handleInputChange('schedule', 'timezone', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="UTC">UTC (Coordinated Universal Time)</option>
                            <option value="America/New_York">Eastern Time (ET)</option>
                            <option value="America/Chicago">Central Time (CT)</option>
                            <option value="America/Denver">Mountain Time (MT)</option>
                            <option value="America/Los_Angeles">Pacific Time (PT)</option>
                            <option value="Europe/London">London (GMT)</option>
                            <option value="Europe/Berlin">Berlin (CET)</option>
                            <option value="Asia/Dubai">Dubai (GST)</option>
                            <option value="Asia/Kolkata">India (IST)</option>
                            <option value="Asia/Singapore">Singapore (SGT)</option>
                            <option value="Asia/Tokyo">Tokyo (JST)</option>
                            <option value="Australia/Sydney">Sydney (AEST)</option>
                        </select>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Active From
                            </label>
                            <input
                                type="time"
                                value={campaignData.schedule.timeFrom}
                                onChange={(e) => handleInputChange('schedule', 'timeFrom', e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Active To
                            </label>
                            <input
                                type="time"
                                value={campaignData.schedule.timeTo}
                                onChange={(e) => handleInputChange('schedule', 'timeTo', e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Active Days
                        </label>
                        <div className="grid grid-cols-4 gap-2">
                            {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(day => (
                                <label key={day} className="flex items-center">
                                    <input
                                        type="checkbox"
                                        checked={campaignData.schedule.activeDays.includes(day)}
                                        onChange={(e) => {
                                            const newDays = e.target.checked
                                                ? [...campaignData.schedule.activeDays, day]
                                                : campaignData.schedule.activeDays.filter(d => d !== day);
                                            handleInputChange('schedule', 'activeDays', newDays);
                                        }}
                                        className="rounded border-gray-300"
                                    />
                                    <span className="ml-1 text-sm text-gray-700 capitalize">
                                        {day.slice(0, 3)}
                                    </span>
                                </label>
                            ))}
                        </div>
                    </div>
                </>
            )}
        </div>
    );

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
            <div className="relative top-10 mx-auto p-5 border w-full max-w-4xl shadow-lg rounded-md bg-white mb-10">
                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                    <h2 className="text-xl font-bold text-gray-900">Create New Campaign</h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                        <X className="h-6 w-6" />
                    </button>
                </div>

                {/* Progress Steps */}
                <div className="mb-8">
                    <div className="flex items-center justify-between">
                        {steps.map((step, index) => {
                            const Icon = step.icon;
                            const isActive = currentStep === step.id;
                            const isCompleted = currentStep > step.id;
                            const isValid = validateStep(step.id);

                            return (
                                <div key={step.id} className="flex items-center">
                                    <div className={`flex items-center justify-center w-10 h-10 rounded-full border-2 ${
                                        isActive 
                                            ? 'border-blue-600 bg-blue-600 text-white' 
                                            : isCompleted
                                            ? 'border-green-600 bg-green-600 text-white'
                                            : 'border-gray-300 bg-white text-gray-400'
                                    }`}>
                                        {isCompleted ? (
                                            <CheckCircle className="h-5 w-5" />
                                        ) : (
                                            <Icon className="h-5 w-5" />
                                        )}
                                    </div>
                                    <div className="ml-3">
                                        <p className={`text-sm font-medium ${
                                            isActive ? 'text-blue-600' : isCompleted ? 'text-green-600' : 'text-gray-500'
                                        }`}>
                                            {step.title}
                                        </p>
                                    </div>
                                    {index < steps.length - 1 && (
                                        <div className={`flex-1 h-0.5 mx-4 ${
                                            isCompleted ? 'bg-green-600' : 'bg-gray-300'
                                        }`} />
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Step Content */}
                <div className="min-h-96">
                    {renderStepContent()}
                </div>

                {/* Footer */}
                <div className="flex justify-between items-center pt-6 border-t">
                    <button
                        onClick={prevStep}
                        disabled={currentStep === 1}
                        className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <ArrowLeft className="h-4 w-4 mr-2" />
                        Previous
                    </button>

                    <div className="flex space-x-3">
                        {currentStep < steps.length ? (
                            <button
                                onClick={nextStep}
                                disabled={!validateStep(currentStep)}
                                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                Next
                                <ArrowRight className="h-4 w-4 ml-2" />
                            </button>
                        ) : (
                            <button
                                onClick={handleSubmit}
                                disabled={!validateStep(currentStep) || isCreating}
                                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isCreating ? (
                                    <>
                                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                                        Creating...
                                    </>
                                ) : (
                                    <>
                                        <Send className="h-4 w-4 mr-2" />
                                        Create Campaign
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

export default CampaignCreator;