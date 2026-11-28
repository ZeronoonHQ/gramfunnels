import React, { useState, useEffect } from 'react';
import {
    ArrowLeft,
    ArrowRight,
    CheckCircle,
    Settings,
    Users,
    MessageSquare,
    Calendar,
    Play,
    Save,
    AlertCircle,
    Info,
    Target,
    Clock,
    Zap,
    Copy,
    Shuffle,
    Eye
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { API_BASE_URL } from '../config/api';
import { createCampaign } from '../utils/campaignQueries';
import { fetchUserLeadLists } from '../utils/scrapingQueries';
import { fetchUserSocialAccounts } from '../utils/platformQueries';

// Premium UI Components
import { 
    Button, 
    Card, 
    StatsCard,
    LoadingSpinner,
    StatusBadge,
    PlatformBadge,
    Input
} from './ui';
import { theme } from '../config/theme';
import LeadScrapingManager from "./LeadScrapingManager.tsx";
import LeadListManager from "./LeadListManager.tsx";
import CampaignManager from "./CampaignManager.tsx";
import PlatformAccountManager from "./PlatformAccountManager.tsx";

interface LeadList {
    id: string;
    name: string;
    lead_count: number;
    source_type: string;
    status: string;
    created_at: string;
    scraping_campaign?: {
        id: string;
        name: string;
        platform_name: string;
        platform_display_name: string;
        account_username: string;
        source_type: string;
        source_value: string;
        collected_count: number;
        target_count: number;
        status: string;
        created_at: string;
    };
}

interface SocialAccount {
    id: string;
    username: string;
    platform_name: string;
    platform_display_name: string;
    status: string;
    warmup?: {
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

interface FullPageCampaignCreatorProps {
    onBack: () => void;
    onSuccess: (campaign: any) => void;
}

const FullPageCampaignCreator: React.FC<FullPageCampaignCreatorProps> = ({ onBack, onSuccess }) => {
    const [currentStep, setCurrentStep] = useState(1);
    const [isCreating, setIsCreating] = useState(false);
    const [leadLists, setLeadLists] = useState<LeadList[]>([]);
    const [socialAccounts, setSocialAccounts] = useState<SocialAccount[]>([]);
    const [selectedLeadList, setSelectedLeadList] = useState<LeadList | null>(null);

    const [campaignData, setCampaignData] = useState({
        name: '',
        account_id: '',
        lead_list_id: '',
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
        run_immediately: 'false',
        daily_message_limit: 50
    });

    const steps = [
        { id: 1, title: 'Setup', icon: Settings, description: 'Basic campaign configuration' },
        { id: 2, title: 'Lead Source', icon: Users, description: 'Choose from your scraping campaigns' },
        { id: 3, title: 'Messages', icon: MessageSquare, description: 'Create message sequences' },
        { id: 4, title: 'Schedule', icon: Calendar, description: 'Set campaign timing and limits' },
        { id: 5, title: 'Review', icon: Eye, description: 'Review and launch campaign' }
    ];

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const [leadListsData, accountsData] = await Promise.all([
                fetchUserLeadLists(),
                fetchUserSocialAccounts()
            ]);

            console.log('Raw accounts data from API:', accountsData);

            // Get actual lead counts from the database to avoid showing empty lists
            const leadListsWithActualCounts = await Promise.all(
                leadListsData.map(async (list: any) => {
                    if (!list.scraping_campaign_id) {
                        // No scraping campaign linked, use stored lead_count
                        return { ...list, actual_lead_count: list.lead_count };
                    }
                    
                    // Get actual count from scraping_campaign_leads table
                    const { count, error } = await supabase
                        .from('scraping_campaign_leads')
                        .select('*', { count: 'exact', head: true })
                        .eq('scraping_campaign_id', list.scraping_campaign_id)
                        .eq('is_filtered', false);
                    
                    if (error) {
                        console.error('Error getting lead count for list:', list.id, error);
                        return { ...list, actual_lead_count: list.lead_count };
                    }
                    
                    return { ...list, actual_lead_count: count || 0 };
                })
            );

            // Filter for lead lists that actually have leads
            const leadListsWithLeads = leadListsWithActualCounts.filter((list: any) => 
                list.actual_lead_count > 0
            );
            
            // Transform lead lists to match component interface
            const transformedLeadLists = leadListsWithLeads.map(list => ({
                id: list.id,
                name: list.name,
                lead_count: list.actual_lead_count || list.lead_count, // Use actual count from DB
                source_type: list.source_type,
                status: list.status,
                created_at: list.created_at,
                scraping_campaign: undefined // Would need to be fetched separately if needed
            }));
            
            setLeadLists(transformedLeadLists);
            console.log('Loaded lead lists:', transformedLeadLists);

            // Transform social accounts to match component interface
            const transformedAccounts = accountsData
                .filter((a: any) => a.status === 'active')
                .map(account => {
                    // Get platform data (Supabase join returns it in 'platforms' field)
                    const platformData = account.platforms;
                    
                    return {
                        id: account.id,
                        username: account.username,
                        platform_name: platformData?.name || 'unknown',
                        platform_display_name: platformData?.display_name || 'Unknown Platform',
                        status: account.status,
                        warmup: undefined // Would need to be fetched separately if needed
                    };
                });
            
            setSocialAccounts(transformedAccounts);
            console.log('Loaded social accounts:', transformedAccounts);
        } catch (error) {
            console.error('Error fetching data:', error);
        }
    };

    const handleInputChange = (section: string, field: string, value: any, index?: number) => {
        setCampaignData(prev => {
            if (section === 'root') {
                // When lead list changes, also update the account
                if (field === 'lead_list_id') {
                    const leadList = leadLists.find(l => l.id === value);
                    setSelectedLeadList(leadList || null);
                    
                    // Find matching account using scraping campaign data (if available)
                    const scrapingCampaign = leadList?.scraping_campaign;
                    let matchingAccount = null;
                    
                    if (scrapingCampaign) {
                        matchingAccount = socialAccounts.find(acc => 
                            acc.username === scrapingCampaign?.account_username && 
                            acc.platform_name === scrapingCampaign?.platform_name
                        );
                    }
                    
                    return { 
                        ...prev, 
                        [field]: value,
                        // Only update account_id if we found a matching account, otherwise keep the existing one
                        account_id: matchingAccount?.id || prev.account_id,
                        name: prev.name || `${leadList?.name} Outreach Campaign`
                    };
                }
                // Log account selection for debugging
                if (field === 'account_id') {
                    console.log('Account selection changed:', value);
                    const account = socialAccounts.find(a => a.id === value);
                    console.log('Selected account details:', account);
                }
                return { ...prev, [field]: value };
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
        console.log(`Validating step ${step}:`, campaignData);
        switch (step) {
            case 1:
                const step1Valid = !!(campaignData.name && campaignData.account_id);
                console.log(`Step 1 validation - name: "${campaignData.name}", account_id: "${campaignData.account_id}", valid: ${step1Valid}`);
                return step1Valid;
            case 2:
                const step2Valid = !!(campaignData.lead_list_id);
                console.log(`Step 2 validation - lead_list_id: "${campaignData.lead_list_id}", valid: ${step2Valid}`);
                return step2Valid;
            case 3:
                const step3Valid = campaignData.sequences?.messages?.some(msg => msg.trim().length > 0) || false;
                console.log(`Step 3 validation - messages: ${campaignData.sequences?.messages}, valid: ${step3Valid}`);
                return step3Valid;
            case 4:
                const step4Valid = !!(campaignData.schedule.timeFrom && campaignData.schedule.timeTo && campaignData.daily_message_limit > 0);
                console.log(`Step 4 validation - schedule: ${JSON.stringify(campaignData.schedule)}, daily_limit: ${campaignData.daily_message_limit}, valid: ${step4Valid}`);
                return step4Valid;
            case 5:
                return true; // Review step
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
        if (!validateStep(4)) return; // Validate all required steps

        // Additional validation before submission
        if (!campaignData.name?.trim()) {
            alert('Campaign name is required');
            return;
        }
        
        if (!campaignData.account_id?.trim()) {
            alert('Please select a sending account');
            return;
        }

        const selectedAccount = getSelectedAccount();
        if (!selectedAccount) {
            alert('Selected account not found');
            return;
        }

        setIsCreating(true);
        try {
            // First try the original API approach for reliability
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            // Ensure platform field is properly set
            let platformValue = 'unknown';
            if (selectedAccount?.platform_name && selectedAccount.platform_name !== 'unknown') {
                platformValue = selectedAccount.platform_name;
            } else if (selectedAccount?.platform_display_name && selectedAccount.platform_display_name !== 'Unknown Platform') {
                platformValue = selectedAccount.platform_display_name;
            }

            const payload: any = {
                ...campaignData,
                platform: platformValue
            };

            // For Twitter campaigns, we need to get the scraping_campaign_id from the lead list
            if (platformValue === 'twitter' && campaignData.lead_list_id) {
                const { data: leadList } = await supabase
                    .from('lead_lists')
                    .select('scraping_campaign_id')
                    .eq('id', campaignData.lead_list_id)
                    .single();
                    
                if (leadList?.scraping_campaign_id) {
                    payload.scraping_campaign_id = leadList.scraping_campaign_id;
                }
            }

            console.log('=== Campaign Creation Debug ===');
            console.log('Campaign data:', campaignData);
            console.log('Campaign data account_id:', campaignData.account_id);
            console.log('Selected account:', selectedAccount);
            console.log('Social accounts:', socialAccounts);
            console.log('Final payload:', payload);
            console.log('Payload validation:');
            console.log('- name:', payload.name ? '✓' : '✗', payload.name);
            console.log('- account_id:', payload.account_id ? '✓' : '✗', payload.account_id);
            console.log('- platform:', payload.platform ? '✓' : '✗', payload.platform);
            console.log('- scraping_campaign_id:', payload.scraping_campaign_id ? '✓' : '✗', payload.scraping_campaign_id);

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

    const getSelectedAccount = () => {
        return socialAccounts.find(a => a.id === campaignData.account_id);
    };

    const renderStepContent = () => {
        switch (currentStep) {
            case 1:
                return (
                    <div className="max-w-2xl mx-auto space-y-8">
                        <div className="text-center">
                            <h2 className="text-2xl font-bold text-gray-900 mb-2">Campaign Setup</h2>
                            <p className="text-gray-600">Configure the basic settings for your outreach campaign</p>
                        </div>

                        <div className="space-y-6">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Campaign Name *
                                </label>
                                <input
                                    type="text"
                                    value={campaignData.name}
                                    onChange={(e) => handleInputChange('root', 'name', e.target.value)}
                                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    placeholder="Enter a descriptive campaign name"
                                />
                                <p className="mt-2 text-sm text-gray-500">
                                    Choose a name that describes your target audience or campaign goal
                                </p>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Sending Account *
                                </label>
                                <select
                                    value={campaignData.account_id}
                                    onChange={(e) => handleInputChange('root', 'account_id', e.target.value)}
                                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                >
                                    <option value="">Select the account to send messages from</option>
                                    {socialAccounts.map(account => (
                                        <option key={account.id} value={account.id}>
                                            @{account.username} ({account.platform_display_name})
                                            {account.warmup && account.warmup.remainingLimits?.messages && ` - ${account.warmup.remainingLimits.messages} msgs left today`}
                                        </option>
                                    ))}
                                </select>
                                
                                {getSelectedAccount()?.warmup && (
                                    <div className="mt-3 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                                        <div className="flex items-center">
                                            <Info className="h-5 w-5 text-blue-600 mr-2" />
                                            <span className="text-sm font-medium text-blue-800">Account Status</span>
                                        </div>
                                        <div className="mt-2 grid grid-cols-3 gap-4 text-sm text-blue-700">
                                            <div>
                                                <span className="font-medium">Daily Limit:</span><br/>
                                                {getSelectedAccount()?.warmup?.dailyLimits?.messages || 'N/A'} messages
                                            </div>
                                            <div>
                                                <span className="font-medium">Remaining:</span><br/>
                                                {getSelectedAccount()?.warmup?.remainingLimits?.messages || 'N/A'} messages
                                            </div>
                                            <div>
                                                <span className="font-medium">Trust Score:</span><br/>
                                                {Math.round((getSelectedAccount()?.warmup?.trustScore || 0) * 100)}%
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                );

            case 2:
                return (
                    <div className="max-w-4xl mx-auto space-y-8">
                        <div className="text-center">
                            <h2 className="text-2xl font-bold text-gray-900 mb-2">Choose Lead Source</h2>
                            <p className="text-gray-600">Select from your completed lead scraping campaigns</p>
                        </div>

                        {leadLists.length === 0 ? (
                            <div className="text-center py-12 bg-gray-50 rounded-lg">
                                <Users className="mx-auto h-16 w-16 text-gray-400 mb-4" />
                                <h3 className="text-lg font-medium text-gray-900 mb-2">No Lead Lists Available</h3>
                                <p className="text-gray-600 mb-4">
                                    You need to complete lead scraping campaigns first to create outreach campaigns.
                                </p>
                                <button
                                    onClick={onBack}
                                    className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
                                >
                                    Go to Lead Scraping
                                </button>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {leadLists.map((leadList) => (
                                    <div
                                        key={leadList.id}
                                        className={`p-6 border-2 rounded-lg cursor-pointer transition-all ${
                                            campaignData.lead_list_id === leadList.id
                                                ? 'border-blue-500 bg-blue-50 shadow-md'
                                                : 'border-gray-200 hover:border-gray-300 hover:shadow-sm'
                                        }`}
                                        onClick={() => handleInputChange('root', 'lead_list_id', leadList.id)}
                                    >
                                        <div className="flex items-start justify-between mb-4">
                                            <div className="flex items-center">
                                                <Target className="h-8 w-8 text-blue-600 mr-3" />
                                                <div>
                                                    <h3 className="font-medium text-gray-900">{leadList.name}</h3>
                                                    <p className="text-sm text-gray-500 capitalize">
                                                        {leadList.scraping_campaign?.platform_display_name || leadList.source_type}
                                                        {leadList.scraping_campaign?.account_username && ` • @${leadList.scraping_campaign?.account_username}`}
                                                    </p>
                                                </div>
                                            </div>
                                            {campaignData.lead_list_id === leadList.id && (
                                                <CheckCircle className="h-6 w-6 text-blue-600" />
                                            )}
                                        </div>

                                        <div className="space-y-3">
                                            <div className="flex justify-between text-sm">
                                                <span className="text-gray-600">Source:</span>
                                                <span className="font-medium text-gray-900">
                                                    {leadList.scraping_campaign?.source_type || leadList.source_type}
                                                    {leadList.scraping_campaign?.source_value && ` from @${leadList.scraping_campaign?.source_value}`}
                                                </span>
                                            </div>
                                            <div className="flex justify-between text-sm">
                                                <span className="text-gray-600">Leads collected:</span>
                                                <span className="font-medium text-green-600">
                                                    {leadList.lead_count.toLocaleString()}
                                                </span>
                                            </div>
                                            <div className="flex justify-between text-sm">
                                                <span className="text-gray-600">Created:</span>
                                                <span className="text-gray-900">
                                                    {new Date(leadList.created_at).toLocaleDateString()}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="mt-4">
                                            <div className="w-full bg-gray-200 rounded-full h-2">
                                                <div 
                                                    className="bg-green-500 h-2 rounded-full" 
                                                    style={{ width: `${Math.min((leadList.lead_count / (leadList.scraping_campaign?.target_count || leadList.lead_count)) * 100, 100)}%` }}
                                                ></div>
                                            </div>
                                            <p className="text-xs text-gray-500 mt-1">
                                                {((leadList.lead_count / (leadList.scraping_campaign?.target_count || leadList.lead_count)) * 100).toFixed(1)}% of target collected
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {selectedLeadList && (
                            <div className="mt-8 p-6 bg-green-50 border border-green-200 rounded-lg">
                                <div className="flex items-center mb-3">
                                    <CheckCircle className="h-5 w-5 text-green-600 mr-2" />
                                    <span className="font-medium text-green-800">Selected Lead List</span>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                                    <div>
                                        <span className="text-green-700 font-medium">List Name:</span><br/>
                                        {selectedLeadList.name}
                                    </div>
                                    <div>
                                        <span className="text-green-700 font-medium">Leads Available:</span><br/>
                                        {selectedLeadList.lead_count.toLocaleString()} leads
                                    </div>
                                    <div>
                                        <span className="text-green-700 font-medium">Platform:</span><br/>
                                        {selectedLeadList.scraping_campaign?.platform_display_name}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                );

            case 3:
                return (
                    <div className="max-w-3xl mx-auto space-y-8">
                        <div className="text-center">
                            <h2 className="text-2xl font-bold text-gray-900 mb-2">Message Templates</h2>
                            <p className="text-gray-600">Create engaging message variations for your outreach</p>
                        </div>

                        <div className="space-y-6">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-4">
                                    Initial Message Variations *
                                </label>
                                {campaignData.sequences?.messages?.map((message, index) => (
                                    <div key={index} className="mb-6">
                                        <div className="flex items-center justify-between mb-2">
                                            <label className="text-sm font-medium text-gray-600">
                                                Message Variation {index + 1}
                                            </label>
                                            <div className="flex space-x-2">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        // Copy to clipboard functionality
                                                        navigator.clipboard.writeText(message);
                                                    }}
                                                    className="text-gray-400 hover:text-gray-600"
                                                >
                                                    <Copy className="h-4 w-4" />
                                                </button>
                                            </div>
                                        </div>
                                        <textarea
                                            value={message}
                                            onChange={(e) => handleInputChange('sequences', 'messages', e.target.value, index)}
                                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            rows={4}
                                            placeholder={`Hi {firstname}, I noticed your content about...`}
                                        />
                                    </div>
                                ))}
                                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                                    <div className="flex items-start">
                                        <Info className="h-5 w-5 text-blue-600 mr-2 mt-0.5" />
                                        <div className="text-sm text-blue-800">
                                            <p className="font-medium mb-1">Personalization Tips:</p>
                                            <ul className="space-y-1 text-blue-700">
                                                <li>• Use <code className="bg-blue-100 px-1 rounded">{`{firstname}`}</code> for the person's first name</li>
                                                <li>• Use <code className="bg-blue-100 px-1 rounded">{`{username}`}</code> for their social media username</li>
                                                <li>• Keep messages personal and relevant to avoid being marked as spam</li>
                                                <li>• Different variations help improve deliverability and engagement</li>
                                            </ul>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Fallback Message (No First Name)
                                </label>
                                <textarea
                                    value={campaignData.sequences?.noFirstnameMessage || ''}
                                    onChange={(e) => handleInputChange('sequences', 'noFirstnameMessage', e.target.value)}
                                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    rows={3}
                                    placeholder="Hi {username}, I noticed your content about..."
                                />
                                <p className="mt-2 text-sm text-gray-500">
                                    This message will be used when no first name is available for personalization
                                </p>
                            </div>

                            <div className="border rounded-lg p-6">
                                <div className="flex items-center justify-between mb-4">
                                    <h4 className="font-medium text-gray-900">Follow-up Messages</h4>
                                    <label className="flex items-center">
                                        <input
                                            type="checkbox"
                                            checked={campaignData.sequences?.followUpEnabled || false}
                                            onChange={(e) => handleInputChange('sequences', 'followUpEnabled', e.target.checked)}
                                            className="rounded border-gray-300"
                                        />
                                        <span className="ml-2 text-sm text-gray-700">Enable Follow-ups</span>
                                    </label>
                                </div>

                                {campaignData.sequences?.followUpEnabled && (
                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                                Send follow-up after (days)
                                            </label>
                                            <input
                                                type="number"
                                                value={campaignData.sequences?.followUpDays || 3}
                                                onChange={(e) => handleInputChange('sequences', 'followUpDays', parseInt(e.target.value) || 3)}
                                                className="w-32 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                min="1"
                                                max="30"
                                            />
                                        </div>

                                        {campaignData.sequences?.followUpMessages?.map((message, index) => (
                                            <div key={index}>
                                                <label className="block text-sm font-medium text-gray-600 mb-1">
                                                    Follow-up Message {index + 1}
                                                </label>
                                                <textarea
                                                    value={message}
                                                    onChange={(e) => handleInputChange('sequences', 'followUpMessages', e.target.value, index)}
                                                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                    rows={3}
                                                    placeholder="Hey {firstname}, just wanted to follow up..."
                                                />
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                );

            case 4:
                return (
                    <div className="max-w-2xl mx-auto space-y-8">
                        <div className="text-center">
                            <h2 className="text-2xl font-bold text-gray-900 mb-2">Schedule & Limits</h2>
                            <p className="text-gray-600">Configure when and how your campaign should run</p>
                        </div>

                        <div className="space-y-6">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-3">
                                    Campaign Execution
                                </label>
                                <div className="space-y-3">
                                    <label className="flex items-center">
                                        <input
                                            type="radio"
                                            name="runType"
                                            checked={campaignData.run_immediately === 'true'}
                                            onChange={() => handleInputChange('root', 'run_immediately', 'true')}
                                            className="text-blue-600"
                                        />
                                        <span className="ml-3">
                                            <span className="font-medium text-gray-900">Run Immediately</span>
                                            <span className="block text-sm text-gray-500">Start sending messages right away</span>
                                        </span>
                                    </label>
                                    <label className="flex items-center">
                                        <input
                                            type="radio"
                                            name="runType"
                                            checked={campaignData.run_immediately !== 'true'}
                                            onChange={() => handleInputChange('root', 'run_immediately', 'false')}
                                            className="text-blue-600"
                                        />
                                        <span className="ml-3">
                                            <span className="font-medium text-gray-900">Schedule Campaign</span>
                                            <span className="block text-sm text-gray-500">Set specific hours and days</span>
                                        </span>
                                    </label>
                                </div>
                            </div>

                            {campaignData.run_immediately !== 'true' && (
                                <div className="border rounded-lg p-6 space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                            Timezone
                                        </label>
                                        <select
                                            value={campaignData.schedule.timezone}
                                            onChange={(e) => handleInputChange('schedule', 'timezone', e.target.value)}
                                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        >
                                            <option value="UTC">UTC (Coordinated Universal Time)</option>
                                            <option value="America/New_York">Eastern Time (ET)</option>
                                            <option value="America/Chicago">Central Time (CT)</option>
                                            <option value="America/Denver">Mountain Time (MT)</option>
                                            <option value="America/Los_Angeles">Pacific Time (PT)</option>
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
                                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-3">
                                            Active Days
                                        </label>
                                        <div className="grid grid-cols-4 gap-3">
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
                                                    <span className="ml-2 text-sm text-gray-700 capitalize">
                                                        {day.slice(0, 3)}
                                                    </span>
                                                </label>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Daily Message Limit *
                                </label>
                                <input
                                    type="number"
                                    value={campaignData.daily_message_limit}
                                    onChange={(e) => handleInputChange('root', 'daily_message_limit', parseInt(e.target.value) || 50)}
                                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    min="1"
                                    max="500"
                                />
                                <div className="mt-2 text-sm text-gray-500">
                                    <p>Recommended limits based on account age:</p>
                                    <ul className="list-disc list-inside mt-1 space-y-1">
                                        <li>New accounts: 20-50 messages per day</li>
                                        <li>Aged accounts: 100-300 messages per day</li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                    </div>
                );

            case 5:
                return (
                    <div className="max-w-3xl mx-auto space-y-8">
                        <div className="text-center">
                            <h2 className="text-2xl font-bold text-gray-900 mb-2">Review & Launch</h2>
                            <p className="text-gray-600">Review your campaign settings before launching</p>
                        </div>

                        <div className="bg-gray-50 rounded-lg p-8 space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="bg-white rounded-lg p-6">
                                    <h3 className="font-medium text-gray-900 mb-4 flex items-center">
                                        <Settings className="h-5 w-5 mr-2" />
                                        Campaign Setup
                                    </h3>
                                    <div className="space-y-3 text-sm">
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Name:</span>
                                            <span className="font-medium text-gray-900">{campaignData.name}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Account:</span>
                                            <span className="font-medium text-gray-900">
                                                @{getSelectedAccount()?.username}
                                            </span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Daily Limit:</span>
                                            <span className="font-medium text-gray-900">{campaignData.daily_message_limit} messages</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Execution:</span>
                                            <span className="font-medium text-gray-900">
                                                {campaignData.run_immediately === 'true' ? 'Immediate' : 'Scheduled'}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="bg-white rounded-lg p-6">
                                    <h3 className="font-medium text-gray-900 mb-4 flex items-center">
                                        <Users className="h-5 w-5 mr-2" />
                                        Lead Source
                                    </h3>
                                    <div className="space-y-3 text-sm">
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Lead List:</span>
                                            <span className="font-medium text-gray-900">{selectedLeadList?.name}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Leads:</span>
                                            <span className="font-medium text-green-600">
                                                {selectedLeadList?.lead_count.toLocaleString()}
                                            </span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Platform:</span>
                                            <span className="font-medium text-gray-900">{selectedLeadList?.scraping_campaign?.platform_display_name}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Source:</span>
                                            <span className="font-medium text-gray-900">
                                                {selectedLeadList?.scraping_campaign?.source_type}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-white rounded-lg p-6">
                                <h3 className="font-medium text-gray-900 mb-4 flex items-center">
                                    <MessageSquare className="h-5 w-5 mr-2" />
                                    Message Preview
                                </h3>
                                <div className="space-y-4">
                                    <div>
                                        <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                                            Primary Messages ({campaignData.sequences?.messages?.filter(m => m.trim()).length || 0} variations)
                                        </label>
                                        <div className="mt-2 space-y-2">
                                            {campaignData.sequences?.messages?.filter(m => m.trim()).map((message, index) => (
                                                <div key={index} className="p-3 bg-gray-50 rounded border-l-4 border-blue-500 text-sm">
                                                    {message}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    
                                    {campaignData.sequences?.followUpEnabled && (
                                        <div>
                                            <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                                                Follow-up (after {campaignData.sequences?.followUpDays || 3} days)
                                            </label>
                                            <div className="mt-2 space-y-2">
                                                {campaignData.sequences?.followUpMessages?.filter(m => m.trim()).map((message, index) => (
                                                    <div key={index} className="p-3 bg-gray-50 rounded border-l-4 border-green-500 text-sm">
                                                        {message}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                                <div className="flex items-start">
                                    <AlertCircle className="h-5 w-5 text-yellow-600 mr-2 mt-0.5" />
                                    <div className="text-sm">
                                        <p className="font-medium text-yellow-800 mb-1">Ready to Launch</p>
                                        <p className="text-yellow-700">
                                            Your campaign will start {campaignData.run_immediately === 'true' ? 'immediately' : 'according to your schedule'} and send up to {campaignData.daily_message_limit} messages per day to leads from "{selectedLeadList?.name}".
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                );

            default:
                return null;
        }
    };

    return (
        <div style={{ minHeight: '100vh', background: theme.colors.charcoalBlack }}>
            {/* Header */}
            <div style={{
                background: theme.colors.dark.surface,
                borderBottom: `1px solid ${theme.colors.dark.border}`,
                position: 'sticky',
                top: 0,
                zIndex: 10,
                backdropFilter: 'blur(12px)'
            }}>
                <div style={{
                    maxWidth: '1280px',
                    margin: '0 auto',
                    padding: `0 ${theme.spacing.md}`
                }}>
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        height: '64px'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center' }}>
                            <Button
                                variant="secondary"
                                onClick={onBack}
                                leftIcon={<ArrowLeft size={16} />}
                                size="sm"
                            >
                                Back to Campaigns
                            </Button>
                            <div style={{ marginLeft: theme.spacing.md }}>
                                <h1 style={{
                                    fontSize: theme.typography.fontSize.xl,
                                    fontWeight: theme.typography.fontWeight.semibold,
                                    color: theme.colors.dark.textPrimary,
                                    margin: 0
                                }}>
                                    Create New Campaign
                                </h1>
                                <p style={{
                                    fontSize: theme.typography.fontSize.sm,
                                    color: theme.colors.dark.textMuted,
                                    margin: 0
                                }}>
                                    Step {currentStep} of {steps.length}
                                </p>
                            </div>
                        </div>
                        <div style={{
                            fontSize: theme.typography.fontSize.sm,
                            color: theme.colors.dark.textMuted
                        }}>
                            {steps.find(s => s.id === currentStep)?.description}
                        </div>
                    </div>
                </div>
            </div>

            {/* Progress Bar */}
            <Card variant="glass" style={{ margin: theme.spacing.md }}>
                <div style={{ padding: theme.spacing.md }}>
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: theme.spacing.md,
                        flexWrap: 'wrap'
                    }}>
                        {steps.map((step, index) => {
                            const Icon = step.icon;
                            const isActive = currentStep === step.id;
                            const isCompleted = currentStep > step.id;
                            const isValid = validateStep(step.id);

                            return (
                                <div key={step.id} style={{ 
                                    display: 'flex', 
                                    alignItems: 'center',
                                    flex: index < steps.length - 1 ? '1' : 'auto'
                                }}>
                                    <div style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        width: '48px',
                                        height: '48px',
                                        borderRadius: theme.borderRadius.full,
                                        border: `2px solid ${
                                            isActive 
                                                ? theme.colors.twitterBlue
                                                : isCompleted
                                                ? theme.colors.successGreen
                                                : theme.colors.dark.border
                                        }`,
                                        background: isActive || isCompleted
                                            ? (isActive ? theme.colors.twitterBlue : theme.colors.successGreen)
                                            : 'transparent',
                                        color: isActive || isCompleted ? 'white' : theme.colors.dark.textMuted,
                                        transition: `all ${theme.animation.duration.normal} ${theme.animation.easing.easeInOut}`
                                    }}>
                                        {isCompleted ? (
                                            <CheckCircle size={24} />
                                        ) : (
                                            <Icon size={24} />
                                        )}
                                    </div>
                                    <div style={{ marginLeft: theme.spacing.sm }}>
                                        <p style={{
                                            fontSize: theme.typography.fontSize.sm,
                                            fontWeight: theme.typography.fontWeight.medium,
                                            color: isActive 
                                                ? theme.colors.twitterBlue 
                                                : isCompleted 
                                                ? theme.colors.successGreen 
                                                : theme.colors.dark.textMuted,
                                            margin: 0
                                        }}>
                                            {step.title}
                                        </p>
                                    </div>
                                    {index < steps.length - 1 && (
                                        <div style={{
                                            flex: 1,
                                            height: '2px',
                                            margin: `0 ${theme.spacing.md}`,
                                            background: isCompleted ? theme.colors.successGreen : theme.colors.dark.border,
                                            borderRadius: theme.borderRadius.full,
                                            transition: `all ${theme.animation.duration.normal} ${theme.animation.easing.easeInOut}`
                                        }} />
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            </Card>

            {/* Content */}
            <div style={{
                maxWidth: '1280px',
                margin: '0 auto',
                padding: `0 ${theme.spacing.md} ${theme.spacing.xl}`
            }}>
                {renderStepContent()}
            </div>

            {/* Footer */}
            <div style={{
                background: theme.colors.dark.surface,
                borderTop: `1px solid ${theme.colors.dark.border}`,
                position: 'sticky',
                bottom: 0,
                backdropFilter: 'blur(12px)'
            }}>
                <div style={{
                    maxWidth: '1280px',
                    margin: '0 auto',
                    padding: `0 ${theme.spacing.md}`
                }}>
                    <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: `${theme.spacing.md} 0`
                    }}>
                        <Button
                            variant="secondary"
                            onClick={prevStep}
                            disabled={currentStep === 1}
                            leftIcon={<ArrowLeft size={16} />}
                        >
                            Previous
                        </Button>

                        <div style={{ display: 'flex', gap: theme.spacing.sm }}>
                            {currentStep < steps.length ? (
                                <Button
                                    variant="primary"
                                    onClick={nextStep}
                                    disabled={!validateStep(currentStep)}
                                    rightIcon={<ArrowRight size={16} />}
                                >
                                    Next
                                </Button>
                            ) : (
                                <Button
                                    variant="primary"
                                    onClick={handleSubmit}
                                    disabled={isCreating}
                                    loading={isCreating}
                                    leftIcon={!isCreating ? <Play size={16} /> : undefined}
                                    style={{
                                        background: theme.colors.successGreen,
                                        borderColor: theme.colors.successGreen
                                    }}
                                >
                                    {isCreating ? 'Creating Campaign...' : 'Launch Campaign'}
                                </Button>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default FullPageCampaignCreator;