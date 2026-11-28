import React, { useState, useEffect } from 'react';
import {
    ArrowLeft,
    ArrowRight,
    CheckCircle,
    Settings,
    Users,
    MessageSquare,
    Calendar,
    Eye,
    Play,
    Save,
    AlertTriangle,
    Info,
    Clock,
    Loader2,
    X,
    Copy,
    Shuffle,
    Plus,
    Trash2,
    FileText,
    Target,
    Zap,
    Upload
} from 'lucide-react';
import Papa from 'papaparse';
import { supabase } from '../../lib/supabase';
import { API_BASE_URL } from '../../config/api';
import { useToast } from '../../contexts/ToastContext';

interface ScrapingCampaign {
    id: string;
    name: string;
    collected_count: number;
    status: string;
    platform_name: string;
    created_at: string;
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

interface CampaignCreatorFormProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
    prefillData?: {
        name: string;
        account_id: string;
        scraping_campaign_id: string;
        sequences: {
            messages: string[];
            noFirstnameMessage: string;
            followUpEnabled: boolean;
            followUpMessages: string[];
            followUpDays: number;
        };
        schedule: {
            timezone: string;
            timeFrom: string;
            timeTo: string;
            activeDays: string[];
        };
        daily_message_limit: number;
        exclude_previously_messaged: boolean;
        exclude_scope: string;
    };
}

const CampaignCreatorForm: React.FC<CampaignCreatorFormProps> = ({ isOpen, onClose, onSuccess, prefillData }) => {
    const { success: showSuccessToast, error: showErrorToast } = useToast();
    const [currentStep, setCurrentStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const [loadingData, setLoadingData] = useState(false);
    const [scrapingCampaigns, setScrapingCampaigns] = useState<ScrapingCampaign[]>([]);
    const [socialAccounts, setSocialAccounts] = useState<SocialAccount[]>([]);
    const [selectedScrapingCampaign, setSelectedScrapingCampaign] = useState<ScrapingCampaign | null>(null);
    const [selectedAccount, setSelectedAccount] = useState<SocialAccount | null>(null);
    const [isPrefilled, setIsPrefilled] = useState(false);
    const [selectedPlatform, setSelectedPlatform] = useState<'twitter' | 'instagram'>('twitter');

    // Lead upload states
    const [leadSourceType, setLeadSourceType] = useState<'scraping' | 'manual_upload'>('scraping');
    const [uploadedLeads, setUploadedLeads] = useState<string[]>([]);
    const [leadListId, setLeadListId] = useState<string | null>(null);
    const [manualPasteText, setManualPasteText] = useState('');
    const [uploadFile, setUploadFile] = useState<File | null>(null);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [uploadLoading, setUploadLoading] = useState(false);

    const [campaignData, setCampaignData] = useState({
        name: '',
        account_id: '',
        scraping_campaign_id: '',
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
        run_immediately: true,
        daily_message_limit: 50,
        exclude_previously_messaged: false,
        exclude_scope: 'account'
    });

    const steps = [
        { id: 1, title: 'Setup', icon: Settings, description: 'Basic campaign configuration' },
        { id: 2, title: 'Lead Source', icon: Users, description: 'Choose from your lead lists' },
        { id: 3, title: 'Messages', icon: MessageSquare, description: 'Create message sequences' },
        { id: 4, title: 'Review', icon: Eye, description: 'Review and launch campaign' }
    ];

    const daysOfWeek = [
        { id: 'monday', label: 'Monday' },
        { id: 'tuesday', label: 'Tuesday' },
        { id: 'wednesday', label: 'Wednesday' },
        { id: 'thursday', label: 'Thursday' },
        { id: 'friday', label: 'Friday' },
        { id: 'saturday', label: 'Saturday' },
        { id: 'sunday', label: 'Sunday' }
    ];

    useEffect(() => {
        if (isOpen) {
            if (prefillData && !isPrefilled) {
                // Fetch data first, then populate the form (only once)
                fetchData().then(() => {
                    setCampaignData({
                        name: prefillData.name,
                        account_id: prefillData.account_id,
                        scraping_campaign_id: prefillData.scraping_campaign_id,
                        sequences: prefillData.sequences,
                        schedule: prefillData.schedule,
                        run_immediately: true,
                        daily_message_limit: prefillData.daily_message_limit,
                        exclude_previously_messaged: prefillData.exclude_previously_messaged,
                        exclude_scope: prefillData.exclude_scope
                    });
                    setCurrentStep(1); // Start at the first step
                    setIsPrefilled(true);
                });
            } else if (!prefillData) {
                fetchData();
                resetForm();
            }
        } else {
            // Reset when modal closes
            setIsPrefilled(false);
            setCurrentStep(1);
        }
    }, [isOpen, prefillData, isPrefilled]);

    // Update selected items when campaign data changes
    useEffect(() => {
        if (campaignData.account_id && socialAccounts.length > 0) {
            const account = socialAccounts.find(a => a.id === campaignData.account_id);
            setSelectedAccount(account || null);
        }
        if (campaignData.scraping_campaign_id && scrapingCampaigns.length > 0) {
            const campaign = scrapingCampaigns.find(c => c.id === campaignData.scraping_campaign_id);
            setSelectedScrapingCampaign(campaign || null);
        }
    }, [campaignData.account_id, campaignData.scraping_campaign_id, socialAccounts, scrapingCampaigns]);

    const fetchData = async () => {
        setLoadingData(true);
        try {
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            // Fetch scraping campaigns and social accounts
            const [scrapingCampaignsResponse, accountsResponse] = await Promise.all([
                fetch(`${API_BASE_URL}/lead-scraping/campaigns`, {
                    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
                }),
                fetch(`${API_BASE_URL}/social-accounts`, {
                    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
                })
            ]);

            if (scrapingCampaignsResponse.ok) {
                const scrapingCampaignsData = await scrapingCampaignsResponse.json();
                // Filter for campaigns with leads (any status)
                const campaignsWithLeads = scrapingCampaignsData.filter((campaign: any) =>
                    campaign.collected_count > 0
                );

                // Sort campaigns: completed first, then others by lead count
                const sortedCampaigns = campaignsWithLeads.sort((a: any, b: any) => {
                    // Prioritize completed campaigns
                    if (a.status === 'completed' && b.status !== 'completed') return -1;
                    if (a.status !== 'completed' && b.status === 'completed') return 1;

                    // If both same status, sort by lead count descending
                    return b.collected_count - a.collected_count;
                });

                setScrapingCampaigns(sortedCampaigns);
            }

            if (accountsResponse.ok) {
                const accountsData = await accountsResponse.json();
                // Filter for active accounts
                const activeAccounts = accountsData.filter((acc: any) => acc.status === 'active');
                setSocialAccounts(activeAccounts);
            }
        } catch (error) {
            console.error('Error fetching data:', error);
        } finally {
            setLoadingData(false);
        }
    };

    const resetForm = () => {
        setCampaignData({
            name: '',
            account_id: '',
            scraping_campaign_id: '',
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
            run_immediately: true,
            daily_message_limit: 50,
            exclude_previously_messaged: false,
            exclude_scope: 'account'
        });
        setSelectedScrapingCampaign(null);
        setSelectedAccount(null);
        setCurrentStep(1);
        setLeadSourceType('scraping');
        setUploadedLeads([]);
        setLeadListId(null);
        setManualPasteText('');
        setUploadFile(null);
        setUploadError(null);
    };

    // Helper function to validate and clean username
    const cleanUsername = (username: string): string | null => {
        // Remove @ symbol and trim whitespace
        let cleaned = username.trim().replace(/^@/, '');

        // Instagram username validation: alphanumeric, underscore, dot, 1-30 chars
        const instagramUsernameRegex = /^[a-zA-Z0-9_.]{1,30}$/;

        if (instagramUsernameRegex.test(cleaned)) {
            return cleaned;
        }
        return null;
    };

    // Parse leads from text (manual paste or TXT file)
    const parseLeadsFromText = (text: string): string[] => {
        const lines = text.split(/[\r\n]+/);
        const validUsernames: string[] = [];

        for (const line of lines) {
            const cleaned = cleanUsername(line);
            if (cleaned) {
                validUsernames.push(cleaned);
            }
        }

        // Deduplicate
        return Array.from(new Set(validUsernames));
    };

    // Parse leads from CSV file
    const parseLeadsFromCSV = (file: File): Promise<string[]> => {
        return new Promise((resolve, reject) => {
            Papa.parse(file, {
                complete: (results) => {
                    const validUsernames: string[] = [];

                    // Handle CSV with or without headers
                    for (const row of results.data as any[]) {
                        if (Array.isArray(row)) {
                            // Row is an array - take first column
                            const value = row[0];
                            if (value) {
                                const cleaned = cleanUsername(String(value));
                                if (cleaned) validUsernames.push(cleaned);
                            }
                        } else if (typeof row === 'object' && row !== null) {
                            // Row is an object (has headers)
                            // Try common header names
                            const usernameField = row['username'] || row['Username'] || row['user'] || row['handle'];
                            if (usernameField) {
                                const cleaned = cleanUsername(String(usernameField));
                                if (cleaned) validUsernames.push(cleaned);
                            } else {
                                // No recognized header, take first value
                                const firstValue = Object.values(row)[0];
                                if (firstValue) {
                                    const cleaned = cleanUsername(String(firstValue));
                                    if (cleaned) validUsernames.push(cleaned);
                                }
                            }
                        }
                    }

                    // Deduplicate
                    resolve(Array.from(new Set(validUsernames)));
                },
                error: (error) => {
                    reject(error);
                }
            });
        });
    };

    // Handle file upload
    const handleFileUpload = async (file: File) => {
        setUploadError(null);
        setUploadLoading(true);

        try {
            let leads: string[] = [];

            if (file.name.endsWith('.csv')) {
                leads = await parseLeadsFromCSV(file);
            } else if (file.name.endsWith('.txt')) {
                const text = await file.text();
                leads = parseLeadsFromText(text);
            } else {
                setUploadError('Invalid file type. Please upload CSV or TXT files only.');
                setUploadLoading(false);
                return;
            }

            if (leads.length === 0) {
                setUploadError('No valid usernames found in file.');
                setUploadLoading(false);
                return;
            }

            if (leads.length > 10000) {
                setUploadError('Too many usernames. Maximum is 10,000 per upload.');
                setUploadLoading(false);
                return;
            }

            setUploadedLeads(leads);
            setUploadFile(file);
        } catch (error) {
            console.error('Error parsing file:', error);
            setUploadError('Failed to parse file. Please check the format and try again.');
        } finally {
            setUploadLoading(false);
        }
    };

    // Handle manual paste
    const handleManualPaste = () => {
        setUploadError(null);

        if (!manualPasteText.trim()) {
            setUploadError('Please enter at least one username.');
            return;
        }

        const leads = parseLeadsFromText(manualPasteText);

        if (leads.length === 0) {
            setUploadError('No valid usernames found. Please check the format.');
            return;
        }

        if (leads.length > 10000) {
            setUploadError('Too many usernames. Maximum is 10,000 per upload.');
            return;
        }

        setUploadedLeads(leads);
    };

    // Upload leads to backend and create lead list
    const createLeadList = async (): Promise<string | null> => {
        if (uploadedLeads.length === 0) return null;

        try {
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            const leadListName = campaignData.name
                ? `${campaignData.name} - Leads`
                : `Manual Upload ${new Date().toLocaleDateString()}`;

            const response = await fetch(`${API_BASE_URL}/lead-lists`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    name: leadListName,
                    leads: uploadedLeads,
                    source_type: 'manual_upload'
                })
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Failed to create lead list');
            }

            const data = await response.json();
            return data.id;
        } catch (error) {
            console.error('Error creating lead list:', error);
            throw error;
        }
    };

    const handleInputChange = (section: string, field: string, value: any, index?: number) => {
        setCampaignData(prev => {
            if (section === 'root') {
                if (field === 'scraping_campaign_id') {
                    const scrapingCampaign = scrapingCampaigns.find(c => c.id === value);
                    setSelectedScrapingCampaign(scrapingCampaign || null);
                    
                    // Auto-generate campaign name if empty
                    return { 
                        ...prev, 
                        [field]: value,
                        name: prev.name || `${scrapingCampaign?.name} DM Campaign`
                    };
                }
                if (field === 'account_id') {
                    const account = socialAccounts.find(a => a.id === value);
                    setSelectedAccount(account || null);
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

    const addMessage = (type: 'messages' | 'followUpMessages') => {
        setCampaignData(prev => ({
            ...prev,
            sequences: {
                ...prev.sequences,
                [type]: [...prev.sequences[type], '']
            }
        }));
    };

    const removeMessage = (type: 'messages' | 'followUpMessages', index: number) => {
        setCampaignData(prev => ({
            ...prev,
            sequences: {
                ...prev.sequences,
                [type]: prev.sequences[type].filter((_, i) => i !== index)
            }
        }));
    };

    const handleSubmit = async () => {
        setLoading(true);

        try {
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            // If manual upload, create lead list first
            let finalLeadListId = leadListId;
            if (leadSourceType === 'manual_upload' && uploadedLeads.length > 0 && !leadListId) {
                try {
                    finalLeadListId = await createLeadList();
                    setLeadListId(finalLeadListId);
                } catch (error: any) {
                    showErrorToast(error.message || 'Failed to create lead list. Please try again.', {
                        title: 'Lead Upload Failed'
                    });
                    setLoading(false);
                    return;
                }
            }

            const campaignPayload = {
                name: campaignData.name,
                account_id: campaignData.account_id,
                platform: selectedPlatform,
                scraping_campaign_id: leadSourceType === 'scraping' ? campaignData.scraping_campaign_id : null,
                lead_list_id: leadSourceType === 'manual_upload' ? finalLeadListId : null,
                lead_source_type: leadSourceType === 'manual_upload' ? 'lead_list' : 'scraping_campaign',
                lead_source_value: leadSourceType === 'manual_upload' ? finalLeadListId : campaignData.scraping_campaign_id,
                sequences: campaignData.sequences,
                schedule: campaignData.schedule,
                run_immediately: campaignData.run_immediately,
                target_count: campaignData.daily_message_limit || 100,
                filters: {
                    exclude_previously_messaged: campaignData.exclude_previously_messaged,
                    exclude_scope: campaignData.exclude_scope
                }
            };

            const response = await fetch(`${API_BASE_URL}/v2/campaigns`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(campaignPayload)
            });

            if (response.ok) {
                showSuccessToast('DM campaign created successfully!', {
                    title: '🎉 Campaign Created',
                    duration: 4000
                });
                onSuccess();
                onClose();
                resetForm();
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
                return campaignData.name && campaignData.account_id;
            case 2:
                // Can proceed if either scraping campaign is selected OR leads are uploaded
                return campaignData.scraping_campaign_id || uploadedLeads.length > 0;
            case 3:
                return campaignData.sequences.messages.some(msg => msg.trim() !== '');
            case 4:
                return true; // Review Step
            default:
                return false;
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
            <div className="bg-[#1A1A1A] border border-[#333333] rounded-xl w-full max-w-4xl max-h-[90vh] overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-[#333333]">
                    <div>
                        <h2 className="text-xl font-semibold text-white">Create New Campaign</h2>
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
                <div className="p-6 overflow-y-auto" style={{ maxHeight: 'calc(90vh - 300px)' }}>
                    {currentStep === 1 && (
                        <div className="space-y-6 mb-6">
                            <div>
                                <h3 className="text-lg font-medium text-white mb-4">Campaign Setup</h3>
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                            Select Platform
                                        </label>
                                        <div className="grid grid-cols-2 gap-4">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setSelectedPlatform('twitter');
                                                    // Reset account selection when platform changes
                                                    if (selectedAccount?.platform_name !== 'twitter') {
                                                        handleInputChange('root', 'account_id', '');
                                                        setSelectedAccount(null);
                                                    }
                                                }}
                                                className={`p-4 border-2 rounded-lg flex items-center justify-center space-x-3 transition-all ${
                                                    selectedPlatform === 'twitter'
                                                        ? 'border-[#1D9BF0] bg-[#1D9BF0]/10'
                                                        : 'border-[#333333] hover:border-[#444444]'
                                                }`}
                                            >
                                                <svg className="w-6 h-6" fill={selectedPlatform === 'twitter' ? '#1D9BF0' : '#808080'} viewBox="0 0 24 24">
                                                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                                                </svg>
                                                <span className={`font-medium ${selectedPlatform === 'twitter' ? 'text-white' : 'text-[#808080]'}`}>
                                                    Twitter
                                                </span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setSelectedPlatform('instagram');
                                                    // Reset account selection when platform changes
                                                    if (selectedAccount?.platform_name !== 'instagram') {
                                                        handleInputChange('root', 'account_id', '');
                                                        setSelectedAccount(null);
                                                    }
                                                }}
                                                className={`p-4 border-2 rounded-lg flex items-center justify-center space-x-3 transition-all ${
                                                    selectedPlatform === 'instagram'
                                                        ? 'border-[#E1306C] bg-[#E1306C]/10'
                                                        : 'border-[#333333] hover:border-[#444444]'
                                                }`}
                                            >
                                                <svg className="w-6 h-6" fill={selectedPlatform === 'instagram' ? '#E1306C' : '#808080'} viewBox="0 0 24 24">
                                                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                                                </svg>
                                                <span className={`font-medium ${selectedPlatform === 'instagram' ? 'text-white' : 'text-[#808080]'}`}>
                                                    Instagram
                                                </span>
                                            </button>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                            Campaign Name
                                        </label>
                                        <input
                                            type="text"
                                            value={campaignData.name}
                                            onChange={(e) => handleInputChange('root', 'name', e.target.value)}
                                            placeholder="e.g., Tech Founders Outreach Q4"
                                            className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white placeholder-[#808080] focus:border-[#1D9BF0] focus:outline-none"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                            Social Media Account
                                        </label>
                                        {loadingData ? (
                                            <div className="flex items-center justify-center p-4 bg-[#2A2A2A] border border-[#333333] rounded-lg">
                                                <Loader2 className="w-4 h-4 text-[#1D9BF0] animate-spin mr-2" />
                                                <span className="text-sm text-[#808080]">Loading accounts...</span>
                                            </div>
                                        ) : socialAccounts.filter(acc => acc.platform_name === selectedPlatform).length === 0 ? (
                                            <div className="p-4 border border-[#D32F2F]/20 bg-[#D32F2F]/10 rounded-lg">
                                                <div className="flex items-center text-[#D32F2F]">
                                                    <AlertTriangle className="w-4 h-4 mr-2" />
                                                    <span className="text-sm">No active {selectedPlatform} accounts found</span>
                                                </div>
                                                <p className="text-xs text-[#808080] mt-1">
                                                    Please add and verify a {selectedPlatform} account first.
                                                </p>
                                            </div>
                                        ) : (
                                            <select
                                                value={campaignData.account_id}
                                                onChange={(e) => handleInputChange('root', 'account_id', e.target.value)}
                                                className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white focus:border-[#1D9BF0] focus:outline-none"
                                            >
                                                <option value="">Select an account</option>
                                                {socialAccounts
                                                    .filter(account => account.platform_name === selectedPlatform)
                                                    .map(account => (
                                                        <option key={account.id} value={account.id}>
                                                            @{account.username} ({account.platform_display_name})
                                                        </option>
                                                    ))}
                                            </select>
                                        )}
                                    </div>

                                    {selectedAccount?.warmup && (
                                        <div className="p-4 bg-[#2A2A2A] rounded-lg border border-[#333333]">
                                            <div className="flex items-center justify-between mb-2">
                                                <h4 className="font-medium text-white">Account Limits</h4>
                                                <span className="text-xs text-[#808080]">
                                                    Trust: {Math.round((selectedAccount.warmup.trustScore || 0) * 100)}%
                                                </span>
                                            </div>
                                            <div className="text-sm text-[#CCCCCC]">
                                                <div className="flex justify-between">
                                                    <span>Daily Messages:</span>
                                                    <span>{selectedAccount.warmup.dailyLimits?.messages || 0}</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span>Remaining Today:</span>
                                                    <span className={selectedAccount.warmup.remainingLimits?.canSendMore ? 'text-[#16A34A]' : 'text-[#F59E0B]'}>
                                                        {selectedAccount.warmup.remainingLimits?.messages || 0}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {currentStep === 2 && (
                        <div className="space-y-6 mb-6">
                            <div>
                                <h3 className="text-lg font-medium text-white mb-4">Choose Lead Source</h3>

                                {/* Lead Source Type Toggle */}
                                <div className="mb-6 flex space-x-2 p-1 bg-[#2A2A2A] rounded-lg border border-[#333333]">
                                    <button
                                        onClick={() => {
                                            setLeadSourceType('scraping');
                                            setUploadedLeads([]);
                                            setUploadError(null);
                                        }}
                                        className={`flex-1 px-4 py-2 rounded-md text-sm font-medium transition-all ${
                                            leadSourceType === 'scraping'
                                                ? 'bg-[#1D9BF0] text-white'
                                                : 'text-[#808080] hover:text-white'
                                        }`}
                                    >
                                        <Users className="w-4 h-4 inline mr-2" />
                                        Scraping Campaign
                                    </button>
                                    <button
                                        onClick={() => {
                                            setLeadSourceType('manual_upload');
                                            setCampaignData(prev => ({ ...prev, scraping_campaign_id: '' }));
                                            setSelectedScrapingCampaign(null);
                                        }}
                                        className={`flex-1 px-4 py-2 rounded-md text-sm font-medium transition-all ${
                                            leadSourceType === 'manual_upload'
                                                ? 'bg-[#1D9BF0] text-white'
                                                : 'text-[#808080] hover:text-white'
                                        }`}
                                    >
                                        <Upload className="w-4 h-4 inline mr-2" />
                                        Upload Leads
                                    </button>
                                </div>

                                {/* Exclude Previously Messaged Users */}
                                {campaignData.account_id && (
                                    <div className="mb-6 p-4 bg-[#2A2A2A] rounded-lg border border-[#333333]">
                                        <div className="space-y-3">
                                            <div className="flex items-start space-x-3">
                                                <input
                                                    type="checkbox"
                                                    id="excludePreviouslyMessaged"
                                                    checked={campaignData.exclude_previously_messaged}
                                                    onChange={(e) => handleInputChange('root', 'exclude_previously_messaged', e.target.checked)}
                                                    className="mt-1 w-4 h-4 bg-[#2A2A2A] border border-[#333333] rounded text-[#1D9BF0] focus:ring-[#1D9BF0]"
                                                />
                                                <div className="flex-1">
                                                    <label htmlFor="excludePreviouslyMessaged" className="text-sm font-medium text-[#CCCCCC] cursor-pointer">
                                                        Exclude users I've messaged before
                                                    </label>
                                                    <p className="text-xs text-[#808080] mt-1">
                                                        Skip leads that have already received messages to avoid duplicate outreach
                                                    </p>
                                                </div>
                                            </div>

                                            {campaignData.exclude_previously_messaged && (
                                                <div className="ml-7 space-y-2">
                                                    <div className="flex items-center space-x-3">
                                                        <input
                                                            type="radio"
                                                            id="excludeAccount"
                                                            name="excludeScope"
                                                            value="account"
                                                            checked={campaignData.exclude_scope === 'account'}
                                                            onChange={(e) => handleInputChange('root', 'exclude_scope', e.target.value)}
                                                            className="w-4 h-4 bg-[#2A2A2A] border border-[#333333] text-[#1D9BF0] focus:ring-[#1D9BF0]"
                                                        />
                                                        <label htmlFor="excludeAccount" className="text-sm text-[#CCCCCC] cursor-pointer">
                                                            From all campaigns using @{selectedAccount?.username}
                                                        </label>
                                                    </div>
                                                    <div className="flex items-center space-x-3">
                                                        <input
                                                            type="radio"
                                                            id="excludeCampaign"
                                                            name="excludeScope"
                                                            value="campaign"
                                                            checked={campaignData.exclude_scope === 'campaign'}
                                                            onChange={(e) => handleInputChange('root', 'exclude_scope', e.target.value)}
                                                            className="w-4 h-4 bg-[#2A2A2A] border border-[#333333] text-[#1D9BF0] focus:ring-[#1D9BF0]"
                                                        />
                                                        <label htmlFor="excludeCampaign" className="text-sm text-[#CCCCCC] cursor-pointer">
                                                            From this lead source only
                                                        </label>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* Scraping Campaign Selection */}
                                {leadSourceType === 'scraping' && (
                                    <>
                                        {scrapingCampaigns.filter(c => c.platform_name === selectedPlatform).length === 0 ? (
                                            <div className="p-8 text-center">
                                                <Target className="w-12 h-12 text-[#808080] mx-auto mb-4" />
                                                <h4 className="text-lg font-medium text-white mb-2">No {selectedPlatform} Scraping Campaigns</h4>
                                                <p className="text-[#808080] mb-4">
                                                    You need to create and complete {selectedPlatform} scraping campaigns to collect leads first.
                                                </p>
                                            </div>
                                        ) : (
                                            <div className="grid gap-4">
                                                {scrapingCampaigns
                                                    .filter(campaign => campaign.platform_name === selectedPlatform)
                                                    .map((campaign) => (
                                                    <div
                                                        key={campaign.id}
                                                        className={`
                                                            p-4 border rounded-lg cursor-pointer transition-all
                                                            ${campaignData.scraping_campaign_id === campaign.id
                                                                ? 'border-[#1D9BF0] bg-[#1D9BF0]/10'
                                                                : 'border-[#333333] bg-[#2A2A2A] hover:border-[#1D9BF0]/50'
                                                            }
                                                        `}
                                                        onClick={() => handleInputChange('root', 'scraping_campaign_id', campaign.id)}
                                                    >
                                                        <div className="flex items-center justify-between">
                                                            <div className="flex items-center space-x-3">
                                                                <Users className="w-5 h-5 text-[#1D9BF0]" />
                                                                <div>
                                                                    <h4 className="font-medium text-white">{campaign.name}</h4>
                                                                    <p className="text-sm text-[#808080]">
                                                                        {campaign.collected_count?.toLocaleString() || 0} leads • {campaign.platform_name}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                            <div className="flex items-center space-x-2">
                                                                <span className={`
                                                                    px-2 py-1 text-xs rounded
                                                                    ${campaign.status === 'completed'
                                                                        ? 'bg-[#16A34A]/20 text-[#16A34A]'
                                                                        : 'bg-[#808080]/20 text-[#808080]'}
                                                                `}>
                                                                    {campaign.status}
                                                                </span>
                                                                {campaignData.scraping_campaign_id === campaign.id && (
                                                                    <CheckCircle className="w-4 h-4 text-[#1D9BF0]" />
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </>
                                )}

                                {/* Manual Upload Section */}
                                {leadSourceType === 'manual_upload' && (
                                    <div className="space-y-4">
                                        {/* Upload Methods Tabs */}
                                        <div className="flex space-x-2 p-1 bg-[#2A2A2A]/50 rounded-lg border border-[#333333]">
                                            <button
                                                onClick={() => setUploadError(null)}
                                                className="flex-1 px-3 py-2 rounded-md text-xs font-medium bg-[#1D9BF0] text-white"
                                            >
                                                File Upload
                                            </button>
                                        </div>

                                        {/* File Upload */}
                                        <div className="border-2 border-dashed border-[#333333] rounded-lg p-6 text-center hover:border-[#1D9BF0]/50 transition-colors">
                                            <input
                                                type="file"
                                                id="leadFileUpload"
                                                accept=".csv,.txt"
                                                onChange={(e) => {
                                                    const file = e.target.files?.[0];
                                                    if (file) handleFileUpload(file);
                                                }}
                                                className="hidden"
                                            />
                                            <label htmlFor="leadFileUpload" className="cursor-pointer">
                                                <Upload className="w-8 h-8 text-[#808080] mx-auto mb-2" />
                                                <p className="text-sm text-white font-medium mb-1">
                                                    Click to upload CSV or TXT file
                                                </p>
                                                <p className="text-xs text-[#808080]">
                                                    Maximum 10,000 usernames • One username per line or CSV format
                                                </p>
                                            </label>
                                        </div>

                                        {/* Manual Paste */}
                                        <div className="space-y-2">
                                            <label className="block text-sm font-medium text-[#CCCCCC]">
                                                Or paste usernames (one per line)
                                            </label>
                                            <textarea
                                                value={manualPasteText}
                                                onChange={(e) => setManualPasteText(e.target.value)}
                                                placeholder={"@username1\nusername2\nusername3"}
                                                rows={6}
                                                className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white placeholder-[#808080] focus:border-[#1D9BF0] focus:outline-none resize-none font-mono text-sm"
                                            />
                                            <button
                                                onClick={handleManualPaste}
                                                disabled={!manualPasteText.trim()}
                                                className="px-4 py-2 bg-[#1D9BF0] hover:bg-[#1A8CD8] disabled:bg-[#333333] disabled:text-[#808080] text-white rounded-lg text-sm font-medium transition-colors"
                                            >
                                                Parse Usernames
                                            </button>
                                        </div>

                                        {/* Upload Error */}
                                        {uploadError && (
                                            <div className="p-3 bg-[#D32F2F]/10 border border-[#D32F2F]/20 rounded-lg flex items-start space-x-2">
                                                <AlertTriangle className="w-4 h-4 text-[#D32F2F] flex-shrink-0 mt-0.5" />
                                                <span className="text-sm text-[#D32F2F]">{uploadError}</span>
                                            </div>
                                        )}

                                        {/* Upload Loading */}
                                        {uploadLoading && (
                                            <div className="p-4 bg-[#2A2A2A] border border-[#333333] rounded-lg flex items-center space-x-3">
                                                <Loader2 className="w-5 h-5 text-[#1D9BF0] animate-spin" />
                                                <span className="text-sm text-[#CCCCCC]">Parsing file...</span>
                                            </div>
                                        )}

                                        {/* Upload Preview */}
                                        {uploadedLeads.length > 0 && (
                                            <div className="p-4 bg-[#16A34A]/10 border border-[#16A34A]/20 rounded-lg">
                                                <div className="flex items-start justify-between mb-3">
                                                    <div className="flex items-center space-x-2">
                                                        <CheckCircle className="w-5 h-5 text-[#16A34A]" />
                                                        <h4 className="font-medium text-white">
                                                            {uploadedLeads.length.toLocaleString()} usernames ready
                                                        </h4>
                                                    </div>
                                                    <button
                                                        onClick={() => {
                                                            setUploadedLeads([]);
                                                            setUploadFile(null);
                                                            setManualPasteText('');
                                                        }}
                                                        className="text-[#808080] hover:text-white"
                                                    >
                                                        <X className="w-4 h-4" />
                                                    </button>
                                                </div>

                                                {/* Preview first 10 usernames */}
                                                <div className="bg-[#2A2A2A] rounded p-3 mb-2">
                                                    <p className="text-xs text-[#808080] mb-2">Preview (first 10):</p>
                                                    <div className="flex flex-wrap gap-2">
                                                        {uploadedLeads.slice(0, 10).map((username, idx) => (
                                                            <span key={idx} className="px-2 py-1 bg-[#1D9BF0]/20 text-[#1D9BF0] text-xs rounded font-mono">
                                                                @{username}
                                                            </span>
                                                        ))}
                                                        {uploadedLeads.length > 10 && (
                                                            <span className="px-2 py-1 text-[#808080] text-xs">
                                                                +{uploadedLeads.length - 10} more
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {currentStep === 3 && (
                        <div className="space-y-6 mb-6">
                            <div>
                                <h3 className="text-lg font-medium text-white mb-4">Message Sequences</h3>
                                
                                {/* Initial Messages */}
                                <div className="space-y-4">
                                    <h4 className="font-medium text-[#CCCCCC]">Initial Message Sequence</h4>
                                    {campaignData.sequences.messages.map((message, index) => (
                                        <div key={index} className="space-y-2">
                                            <div className="flex items-center justify-between">
                                                <label className="text-sm text-[#CCCCCC]">
                                                    Message {index + 1}
                                                </label>
                                                {campaignData.sequences.messages.length > 1 && (
                                                    <button
                                                        onClick={() => removeMessage('messages', index)}
                                                        className="text-[#D32F2F] hover:bg-[#D32F2F]/10 p-1 rounded"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                )}
                                            </div>
                                            <textarea
                                                value={message}
                                                onChange={(e) => handleInputChange('sequences', 'messages', e.target.value, index)}
                                                placeholder="Write your message... Use {username}, {fullname:friend}, {firstname:there}, {bio} for personalization"
                                                rows="3"
                                                className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white placeholder-[#808080] focus:border-[#1D9BF0] focus:outline-none resize-none"
                                            />
                                            <p className="text-xs text-[#808080]">
                                                Characters: {message.length} • Variables: {'{username}'}, {'{fullname:friend}'}, {'{firstname:there}'}, {'{displayname:buddy}'}, {'{bio:your work}'}
                                            </p>
                                        </div>
                                    ))}
                                    
                                    <button
                                        onClick={() => addMessage('messages')}
                                        className="flex items-center space-x-2 px-3 py-2 text-[#1D9BF0] hover:bg-[#1D9BF0]/10 rounded-lg transition-colors"
                                    >
                                        <Plus className="w-4 h-4" />
                                        <span>Add Message</span>
                                    </button>
                                </div>

                                {/* Follow-up Settings */}
                                {/*<div className="space-y-4">*/}
                                {/*    <div className="flex items-center space-x-3">*/}
                                {/*        <input*/}
                                {/*            type="checkbox"*/}
                                {/*            id="followUpEnabled"*/}
                                {/*            checked={campaignData.sequences.followUpEnabled}*/}
                                {/*            onChange={(e) => handleInputChange('sequences', 'followUpEnabled', e.target.checked)}*/}
                                {/*            className="w-4 h-4 bg-[#2A2A2A] border border-[#333333] rounded text-[#1D9BF0] focus:ring-[#1D9BF0]"*/}
                                {/*        />*/}
                                {/*        <label htmlFor="followUpEnabled" className="text-sm text-[#CCCCCC] cursor-pointer">*/}
                                {/*            Enable follow-up messages*/}
                                {/*        </label>*/}
                                {/*    </div>*/}

                                {/*    {campaignData.sequences.followUpEnabled && (*/}
                                {/*        <div className="space-y-4">*/}
                                {/*            <div>*/}
                                {/*                <label className="block text-sm text-[#CCCCCC] mb-2">*/}
                                {/*                    Follow-up after (days)*/}
                                {/*                </label>*/}
                                {/*                <input*/}
                                {/*                    type="number"*/}
                                {/*                    min="1"*/}
                                {/*                    max="30"*/}
                                {/*                    value={campaignData.sequences.followUpDays}*/}
                                {/*                    onChange={(e) => handleInputChange('sequences', 'followUpDays', parseInt(e.target.value) || 3)}*/}
                                {/*                    className="w-20 px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white focus:border-[#1D9BF0] focus:outline-none"*/}
                                {/*                />*/}
                                {/*            </div>*/}

                                {/*            <div className="space-y-4">*/}
                                {/*                <h5 className="font-medium text-[#CCCCCC]">Follow-up Messages</h5>*/}
                                {/*                {campaignData.sequences.followUpMessages.map((message, index) => (*/}
                                {/*                    <div key={index} className="space-y-2">*/}
                                {/*                        <div className="flex items-center justify-between">*/}
                                {/*                            <label className="text-sm text-[#CCCCCC]">*/}
                                {/*                                Follow-up {index + 1}*/}
                                {/*                            </label>*/}
                                {/*                            {campaignData.sequences.followUpMessages.length > 1 && (*/}
                                {/*                                <button*/}
                                {/*                                    onClick={() => removeMessage('followUpMessages', index)}*/}
                                {/*                                    className="text-[#D32F2F] hover:bg-[#D32F2F]/10 p-1 rounded"*/}
                                {/*                                >*/}
                                {/*                                    <Trash2 className="w-4 h-4" />*/}
                                {/*                                </button>*/}
                                {/*                            )}*/}
                                {/*                        </div>*/}
                                {/*                        <textarea*/}
                                {/*                            value={message}*/}
                                {/*                            onChange={(e) => handleInputChange('sequences', 'followUpMessages', e.target.value, index)}*/}
                                {/*                            placeholder="Follow-up message..."*/}
                                {/*                            rows="2"*/}
                                {/*                            className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white placeholder-[#808080] focus:border-[#1D9BF0] focus:outline-none resize-none"*/}
                                {/*                        />*/}
                                {/*                    </div>*/}
                                {/*                ))}*/}
                                {/*                */}
                                {/*                <button*/}
                                {/*                    onClick={() => addMessage('followUpMessages')}*/}
                                {/*                    className="flex items-center space-x-2 px-3 py-2 text-[#1D9BF0] hover:bg-[#1D9BF0]/10 rounded-lg transition-colors"*/}
                                {/*                >*/}
                                {/*                    <Plus className="w-4 h-4" />*/}
                                {/*                    <span>Add Follow-up</span>*/}
                                {/*                </button>*/}
                                {/*            </div>*/}
                                {/*        </div>*/}
                                {/*    )}*/}
                                {/*</div>*/}
                            </div>
                        </div>
                    )}

                    {currentStep === 4 && (
                        <div className="space-y-6 mb-6">
                            <div>
                                <h3 className="text-lg font-medium text-white mb-4">Review Campaign</h3>
                                
                                <div className="space-y-4">
                                    {/* Campaign Overview */}
                                    <div className="bg-[#2A2A2A] p-4 rounded-lg border border-[#333333]">
                                        <h4 className="font-medium text-white mb-2">Campaign Overview</h4>
                                        <div className="space-y-2 text-sm">
                                            <div className="flex justify-between">
                                                <span className="text-[#808080]">Name:</span>
                                                <span className="text-white">{campaignData.name}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-[#808080]">Account:</span>
                                                <span className="text-white">@{selectedAccount?.username}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-[#808080]">Lead Source:</span>
                                                <span className="text-white">
                                                    {leadSourceType === 'scraping'
                                                        ? selectedScrapingCampaign?.name
                                                        : 'Manual Upload'}
                                                </span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-[#808080]">Available Leads:</span>
                                                <span className="text-white">
                                                    {leadSourceType === 'scraping'
                                                        ? selectedScrapingCampaign?.collected_count?.toLocaleString() || 0
                                                        : uploadedLeads.length.toLocaleString()}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Messages */}
                                    <div className="bg-[#2A2A2A] p-4 rounded-lg border border-[#333333]">
                                        <h4 className="font-medium text-white mb-2">Message Sequence</h4>
                                        <div className="space-y-2 text-sm">
                                            <div className="flex justify-between">
                                                <span className="text-[#808080]">Initial Messages:</span>
                                                <span className="text-white">{campaignData.sequences.messages.filter(m => m.trim()).length}</span>
                                            </div>
                                            {campaignData.sequences.followUpEnabled && (
                                                <div className="flex justify-between">
                                                    <span className="text-[#808080]">Follow-ups:</span>
                                                    <span className="text-white">
                                                        {campaignData.sequences.followUpMessages.filter(m => m.trim()).length} 
                                                        (after {campaignData.sequences.followUpDays} days)
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Schedule */}
                                    {/*<div className="bg-[#2A2A2A] p-4 rounded-lg border border-[#333333]">*/}
                                    {/*    <h4 className="font-medium text-white mb-2">Schedule</h4>*/}
                                    {/*    <div className="space-y-2 text-sm">*/}
                                    {/*        <div className="flex justify-between">*/}
                                    {/*            <span className="text-[#808080]">Active Hours:</span>*/}
                                    {/*            <span className="text-white">{campaignData.schedule.timeFrom} - {campaignData.schedule.timeTo}</span>*/}
                                    {/*        </div>*/}
                                    {/*        <div className="flex justify-between">*/}
                                    {/*            <span className="text-[#808080]">Active Days:</span>*/}
                                    {/*            <span className="text-white">{campaignData.schedule.activeDays.length} days</span>*/}
                                    {/*        </div>*/}
                                    {/*        <div className="flex justify-between">*/}
                                    {/*            <span className="text-[#808080]">Daily Limit:</span>*/}
                                    {/*            <span className="text-white">{campaignData.daily_message_limit} messages</span>*/}
                                    {/*        </div>*/}
                                    {/*    </div>*/}
                                    {/*</div>*/}

                                    {/*<div className={`*/}
                                    {/*    p-4 rounded-lg border flex items-start space-x-2*/}
                                    {/*    ${campaignData.run_immediately */}
                                    {/*        ? 'bg-[#F59E0B]/10 border-[#F59E0B]/20' */}
                                    {/*        : 'bg-[#1D9BF0]/10 border-[#1D9BF0]/20'*/}
                                    {/*    }*/}
                                    {/*`}>*/}
                                    {/*    <Info className="w-4 h-4 flex-shrink-0 mt-0.5 text-[#1D9BF0]" />*/}
                                    {/*    <div className="text-sm">*/}
                                    {/*        <p className="text-[#1D9BF0] font-medium">*/}
                                    {/*            {campaignData.run_immediately */}
                                    {/*                ? 'Campaign will start immediately' */}
                                    {/*                : 'Campaign will be created in draft mode'*/}
                                    {/*            }*/}
                                    {/*        </p>*/}
                                    {/*        <p className="text-[#808080] mt-1">*/}
                                    {/*            {campaignData.run_immediately*/}
                                    {/*                ? 'Messages will begin sending according to your schedule.'*/}
                                    {/*                : 'You can start the campaign manually from the campaigns list.'*/}
                                    {/*            }*/}
                                    {/*        </p>*/}
                                    {/*    </div>*/}
                                    {/*</div>*/}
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

export default CampaignCreatorForm;