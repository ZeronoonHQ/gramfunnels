import React, { useState, useEffect } from 'react';
import {
    X,
    Search,
    Users,
    Database,
    TrendingUp,
    BarChart3,
    Play,
    Pause,
    Edit3,
    Trash2,
    Download,
    Clock,
    Calendar,
    Activity,
    CheckCircle2,
    AlertCircle,
    Filter,
    Target,
    Globe,
    Copy,
    UserPlus
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import ScrapingCampaignForm from '../pages/components/ScrapingCampaignForm';
import { useToast } from '../contexts/ToastContext';
import { AddToContactListModal } from './contact-lists/AddToContactListModal';

interface ScrapingCampaign {
    id: string;
    name: string;
    status: string;
    target_count: number;
    leads_collected: number;
    sources?: any;
    filters?: any;
    error_message?: string;
    created_at: string;
    updated_at: string;
    started_at?: string;
    completed_at?: string;
    progress_data?: any;
    social_account?: {
        username: string;
    };
    lead_list?: {
        id: string;
        name: string;
        lead_count: number;
    };
}

interface ScrapingLead {
    id: string;
    username: string;
    source_type?: string;
    source_value?: string;
    profile_data: any;
    is_filtered: boolean;
    filter_reason?: string;
    collected_at: string;
    status?: string;
}

interface ScrapingCampaignDetailModalProps {
    campaignId: string;
    isOpen: boolean;
    onClose: () => void;
    onCampaignCreated?: () => void;
}

const StatusBadge = ({ status }: { status: string }) => {
    const styles = {
        'running': 'bg-[#00C853] text-white',
        'active': 'bg-[#00C853] text-white',
        'queued': 'bg-[#808080] text-white',
        'draft': 'bg-[#808080] text-white',
        'completed': 'bg-[#0D47A1] text-white',
        'paused': 'bg-[#FF9800] text-white',
        'error': 'bg-[#D32F2F] text-white',
        'failed': 'bg-[#D32F2F] text-white'
    };

    return (
        <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${styles[status as keyof typeof styles] || 'bg-[#2A2A2A] text-[#B0B0B0]'}`}>
            {status}
        </span>
    );
};

const ScrapingCampaignDetailModal: React.FC<ScrapingCampaignDetailModalProps> = ({ campaignId, isOpen, onClose, onCampaignCreated }) => {
    const { success: showSuccessToast } = useToast();
    const [campaign, setCampaign] = useState<ScrapingCampaign | null>(null);
    const [leads, setLeads] = useState<ScrapingLead[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('overview');
    const [leadsFilter, setLeadsFilter] = useState('all');
    const [showReuseCampaignForm, setShowReuseCampaignForm] = useState(false);
    const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
    const [showAddToContactListModal, setShowAddToContactListModal] = useState(false);

    useEffect(() => {
        if (isOpen && campaignId) {
            fetchCampaignDetails();
        }
    }, [isOpen, campaignId]);

    // Polling for running campaigns (every 10 seconds)
    useEffect(() => {
        if (!isOpen || !campaign || campaign.status !== 'running') {
            return; // Only poll when modal is open and campaign is running
        }

        const pollInterval = setInterval(() => {
            console.log('Polling for campaign progress updates...');
            fetchCampaignDetails();
        }, 10000); // Poll every 10 seconds

        return () => clearInterval(pollInterval);
    }, [isOpen, campaign?.status]);

    const fetchCampaignDetails = async () => {
        try {
            setLoading(true);
            
            // Fetch scraping campaign details
            const { data: campaignData, error: campaignError } = await supabase
                .from('scraping_campaigns')
                .select(`
                    *,
                    social_account:social_accounts(username),
                    lead_list:lead_lists(id, name, lead_count)
                `)
                .eq('id', campaignId)
                .single();

            if (campaignError) throw campaignError;

            // Fetch scraping campaign leads
            const { data: leadsData, error: leadsError } = await supabase
                .from('scraping_campaign_leads')
                .select('*')
                .eq('scraping_campaign_id', campaignId)
                .order('collected_at', { ascending: false })
                .limit(500);

            if (leadsError) throw leadsError;

            setCampaign(campaignData);
            setLeads(leadsData || []);
        } catch (error) {
            console.error('Error fetching scraping campaign details:', error);
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const getSuccessRate = () => {
        if (!campaign || campaign.target_count === 0) return 0;
        return (campaign.leads_collected / campaign.target_count) * 100;
    };

    const getFilteredLeads = () => {
        if (leadsFilter === 'all') return leads;
        if (leadsFilter === 'active') return leads.filter(lead => !lead.is_filtered);
        if (leadsFilter === 'filtered') return leads.filter(lead => lead.is_filtered);
        return leads;
    };

    const getSourceTypes = () => {
        const sources = leads.reduce((acc, lead) => {
            if (lead.source_type) {
                acc[lead.source_type] = (acc[lead.source_type] || 0) + 1;
            }
            return acc;
        }, {} as Record<string, number>);
        return sources;
    };

    if (!isOpen) return null;

    const copiedCampaignData = campaign ? {
        name: `${campaign.name} (Copy)`,
        source_type: campaign.sources?.type || 'keyword_search',
        source_value: campaign.sources?.value || '',
        target_count: campaign.target_count,
        searchConfig: {
            keywords: (campaign as any).searchConfig?.keywords ||
                     (campaign.sources?.value && Array.isArray(campaign.sources.value)
                         ? campaign.sources.value
                         : campaign.sources?.value
                             ? [campaign.sources.value]
                             : []) ||
                     [],
            matchLogic: (campaign as any).searchConfig?.matchLogic || 'any',
            includeHashtags: (campaign as any).searchConfig?.includeHashtags || false,
            includeMentions: (campaign as any).searchConfig?.includeMentions || false,
            advancedFilters: (campaign as any).searchConfig?.advancedFilters || {
                lang: '',
                minFaves: null,
                verified: false,
                hasLinks: false,
                noRetweets: true
            }
        },
        filters: campaign.filters || {
            min_followers: 0,
            max_followers: null,
            verified_only: false,
            has_bio: false,
            exclude_business: false
        }
    } : undefined;

    return (
        <>
            {showReuseCampaignForm && (
                <ScrapingCampaignForm
                    isOpen={showReuseCampaignForm}
                    onClose={() => {
                        setShowReuseCampaignForm(false);
                        onClose();
                    }}
                    onSuccess={() => {
                        setShowReuseCampaignForm(false);
                        if (onCampaignCreated) onCampaignCreated();
                    }}
                    prefillData={copiedCampaignData}
                />
            )}
            <div className="fixed inset-0 bg-black bg-opacity-75 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-[#1E1E1E] rounded-xl border border-[#2A2A2A] w-full max-w-6xl max-h-[90vh] overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-[#2A2A2A]">
                    <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-[#0D47A1] rounded-lg flex items-center justify-center">
                            <Search className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <h2 className="text-xl font-semibold text-[#F5F5F5]">
                                {loading ? 'Loading...' : campaign?.name}
                            </h2>
                            <p className="text-sm text-[#808080]">Lead Scraping Campaign</p>
                        </div>
                    </div>
                    <div className="flex items-center space-x-2">
                        {!loading && campaign && (
                            <button
                                onClick={() => {
                                    setShowReuseCampaignForm(true);
                                    showSuccessToast('Campaign settings copied! Review and modify as needed.', {
                                        title: 'Campaign Copied',
                                        duration: 3000
                                    });
                                }}
                                className="flex items-center space-x-1.5 px-3 py-1.5 text-sm bg-[#2A2A2A] hover:bg-[#333333] text-[#F5F5F5] rounded-lg transition-colors border border-[#404040]"
                            >
                                <Copy className="w-3.5 h-3.5" />
                                <span>Copy Campaign</span>
                            </button>
                        )}
                        <button
                            onClick={onClose}
                            className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors duration-150"
                        >
                            <X className="w-5 h-5 text-[#808080]" />
                        </button>
                    </div>
                </div>

                {/* Content */}
                <div className="flex flex-col h-[calc(90vh-120px)]">
                    {/* Tabs */}
                    <div className="flex border-b border-[#2A2A2A] px-6">
                        {[
                            { key: 'overview', label: 'Overview', icon: Activity },
                            { key: 'leads', label: 'Collected Leads', icon: Users },
                            { key: 'sources', label: 'Sources', icon: Globe },
                            { key: 'analytics', label: 'Analytics', icon: BarChart3 }
                        ].map((tab) => (
                            <button
                                key={tab.key}
                                onClick={() => setActiveTab(tab.key)}
                                className={`flex items-center space-x-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors duration-150 ${
                                    activeTab === tab.key
                                        ? 'text-[#0D47A1] border-[#0D47A1]'
                                        : 'text-[#808080] border-transparent hover:text-[#F5F5F5]'
                                }`}
                            >
                                <tab.icon className="w-4 h-4" />
                                <span>{tab.label}</span>
                            </button>
                        ))}
                    </div>

                    {/* Tab Content */}
                    <div className="flex-1 overflow-auto">
                        {loading ? (
                            <div className="flex items-center justify-center h-full">
                                <div className="text-center">
                                    <div className="w-8 h-8 border-2 border-[#0D47A1] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                                    <p className="text-[#808080]">Loading campaign details...</p>
                                </div>
                            </div>
                        ) : !campaign ? (
                            <div className="flex items-center justify-center h-full">
                                <div className="text-center">
                                    <AlertCircle className="w-12 h-12 text-[#D32F2F] mx-auto mb-4" />
                                    <p className="text-[#808080]">Campaign not found</p>
                                </div>
                            </div>
                        ) : (
                            <div className="p-6">
                                {activeTab === 'overview' && (
                                    <div className="space-y-6">
                                        {/* Stats Cards */}
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                            <div className="bg-[#121212] rounded-xl p-4 border border-[#2A2A2A]">
                                                <div className="flex items-center justify-between mb-2">
                                                    <Target className="w-5 h-5 text-[#0D47A1]" />
                                                    <StatusBadge status={campaign.status} />
                                                </div>
                                                <div className="text-2xl font-semibold text-[#F5F5F5]">{campaign.target_count.toLocaleString()}</div>
                                                <div className="text-sm text-[#808080]">Target Count</div>
                                            </div>
                                            <div className="bg-[#121212] rounded-xl p-4 border border-[#2A2A2A]">
                                                <div className="flex items-center justify-between mb-2">
                                                    <Database className="w-5 h-5 text-[#00C853]" />
                                                </div>
                                                <div className="text-2xl font-semibold text-[#F5F5F5]">
                                                    {campaign.leads_collected.toLocaleString()}
                                                </div>
                                                <div className="text-sm text-[#808080]">Leads Collected</div>
                                            </div>
                                            <div className="bg-[#121212] rounded-xl p-4 border border-[#2A2A2A]">
                                                <div className="flex items-center justify-between mb-2">
                                                    <Users className="w-5 h-5 text-[#00C853]" />
                                                </div>
                                                <div className="text-2xl font-semibold text-[#F5F5F5]">
                                                    {campaign.leads_collected.toLocaleString()}
                                                </div>
                                                <div className="text-sm text-[#808080]">Valid Leads</div>
                                            </div>
                                            <div className="bg-[#121212] rounded-xl p-4 border border-[#2A2A2A]">
                                                <div className="flex items-center justify-between mb-2">
                                                    <BarChart3 className="w-5 h-5 text-[#FFB300]" />
                                                </div>
                                                <div className="text-2xl font-semibold text-[#F5F5F5]">{getSuccessRate().toFixed(1)}%</div>
                                                <div className="text-sm text-[#808080]">Success Rate</div>
                                            </div>
                                        </div>

                                        {/* Campaign Info */}
                                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                            <div className="bg-[#121212] rounded-xl p-6 border border-[#2A2A2A]">
                                                <h3 className="text-lg font-medium text-[#F5F5F5] mb-4">Campaign Information</h3>
                                                <div className="space-y-4">
                                                    <div>
                                                        <label className="text-sm font-medium text-[#808080]">Account</label>
                                                        <p className="text-[#F5F5F5]">@{campaign.social_account?.username || 'N/A'}</p>
                                                    </div>
                                                    <div>
                                                        <label className="text-sm font-medium text-[#808080]">Platform</label>
                                                        <p className="text-[#F5F5F5]">Multi-Platform</p>
                                                    </div>
                                                    <div>
                                                        <label className="text-sm font-medium text-[#808080]">Progress</label>
                                                        <div className="mt-1">
                                                            {campaign.status === 'running' && campaign.progress_data && (
                                                                <div className="mb-2">
                                                                    <p className="text-xs text-[#0D47A1] font-medium mb-1">
                                                                        {campaign.progress_data.message || 'Processing...'}
                                                                    </p>
                                                                </div>
                                                            )}
                                                            <div className="w-full bg-[#2A2A2A] rounded-full h-2">
                                                                <div
                                                                    className="bg-[#0D47A1] h-2 rounded-full transition-all duration-300"
                                                                    style={{
                                                                        width: `${Math.min(
                                                                            (campaign.leads_collected / campaign.target_count) * 100,
                                                                            100
                                                                        )}%`
                                                                    }}
                                                                />
                                                            </div>
                                                            <p className="text-sm text-[#808080] mt-1">
                                                                {campaign.leads_collected} / {campaign.target_count.toLocaleString()}
                                                                ({((campaign.leads_collected / campaign.target_count) * 100).toFixed(1)}%)
                                                            </p>
                                                        </div>
                                                    </div>
                                                    {campaign.lead_list && (
                                                        <div>
                                                            <label className="text-sm font-medium text-[#808080]">Lead List</label>
                                                            <p className="text-[#F5F5F5]">{campaign.lead_list.name}</p>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="bg-[#121212] rounded-xl p-6 border border-[#2A2A2A]">
                                                <h3 className="text-lg font-medium text-[#F5F5F5] mb-4">Timeline</h3>
                                                <div className="space-y-4">
                                                    <div>
                                                        <label className="text-sm font-medium text-[#808080]">Created</label>
                                                        <p className="text-[#F5F5F5]">{formatDate(campaign.created_at)}</p>
                                                    </div>
                                                    {campaign.started_at && (
                                                        <div>
                                                            <label className="text-sm font-medium text-[#808080]">Started</label>
                                                            <p className="text-[#F5F5F5]">{formatDate(campaign.started_at)}</p>
                                                        </div>
                                                    )}
                                                    {campaign.completed_at && (
                                                        <div>
                                                            <label className="text-sm font-medium text-[#808080]">Completed</label>
                                                            <p className="text-[#F5F5F5]">{formatDate(campaign.completed_at)}</p>
                                                        </div>
                                                    )}
                                                    <div>
                                                        <label className="text-sm font-medium text-[#808080]">Last Updated</label>
                                                        <p className="text-[#F5F5F5]">{formatDate(campaign.updated_at)}</p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Error Message */}
                                        {campaign.error_message && (
                                            <div className="bg-[#2A1A1A] border border-[#D32F2F] rounded-xl p-4">
                                                <div className="flex items-center space-x-2 mb-2">
                                                    <AlertCircle className="w-5 h-5 text-[#D32F2F]" />
                                                    <h4 className="text-sm font-medium text-[#D32F2F]">Error</h4>
                                                </div>
                                                <p className="text-sm text-[#F5F5F5]">{campaign.error_message}</p>
                                            </div>
                                        )}

                                        {/* Sources Configuration */}
                                        {campaign.sources && Object.keys(campaign.sources).length > 0 && (
                                            <div className="bg-[#121212] rounded-xl p-6 border border-[#2A2A2A]">
                                                <h3 className="text-lg font-medium text-[#F5F5F5] mb-4">Scraping Sources</h3>
                                                <div className="space-y-3">
                                                    {Object.entries(campaign.sources).map(([key, value]) => (
                                                        <div key={key} className="bg-[#1A1A1A] rounded-lg p-3">
                                                            <div className="flex items-center justify-between">
                                                                <span className="text-[#F5F5F5] font-medium capitalize">{key.replace('_', ' ')}</span>
                                                                <span className="text-[#808080] text-sm">{String(value)}</span>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {activeTab === 'leads' && (
                                    <div className="space-y-4">
                                        <div className="flex items-center justify-between">
                                            <h3 className="text-lg font-medium text-[#F5F5F5]">
                                                Collected Leads ({getFilteredLeads().length.toLocaleString()})
                                                {selectedLeadIds.length > 0 && (
                                                    <span className="ml-2 text-sm text-[#0D47A1]">
                                                        ({selectedLeadIds.length} selected)
                                                    </span>
                                                )}
                                            </h3>
                                            <div className="flex items-center space-x-3">
                                                {selectedLeadIds.length > 0 && (
                                                    <button
                                                        onClick={() => setShowAddToContactListModal(true)}
                                                        className="flex items-center space-x-2 px-4 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg text-sm font-medium transition-colors"
                                                    >
                                                        <UserPlus className="w-4 h-4" />
                                                        <span>Add to Contact List ({selectedLeadIds.length})</span>
                                                    </button>
                                                )}
                                                <select
                                                    value={leadsFilter}
                                                    onChange={(e) => setLeadsFilter(e.target.value)}
                                                    className="bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg px-3 py-1.5 text-sm text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1]"
                                                >
                                                    <option value="all">All Leads</option>
                                                    <option value="active">Active Only</option>
                                                    <option value="filtered">Filtered Only</option>
                                                </select>
                                            </div>
                                        </div>
                                        <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] overflow-hidden">
                                            {getFilteredLeads().length === 0 ? (
                                                <div className="p-8 text-center">
                                                    <Users className="w-12 h-12 text-[#808080] mx-auto mb-4" />
                                                    <p className="text-[#808080]">No leads found</p>
                                                </div>
                                            ) : (
                                                <>
                                                    <div className="grid grid-cols-[auto_1fr_1fr_1fr_1fr_1fr] gap-4 p-4 border-b border-[#2A2A2A] bg-[#1A1A1A] text-sm font-medium text-[#808080]">
                                                        <div className="flex items-center">
                                                            <input
                                                                type="checkbox"
                                                                checked={selectedLeadIds.length === getFilteredLeads().length && getFilteredLeads().length > 0}
                                                                onChange={(e) => {
                                                                    if (e.target.checked) {
                                                                        setSelectedLeadIds(getFilteredLeads().map(l => l.id));
                                                                    } else {
                                                                        setSelectedLeadIds([]);
                                                                    }
                                                                }}
                                                                className="w-4 h-4 rounded bg-[#2A2A2A] border-[#3A3A3A] text-[#0D47A1] focus:ring-[#0D47A1] focus:ring-offset-0"
                                                            />
                                                        </div>
                                                        <div>Username</div>
                                                        <div>Status</div>
                                                        <div>Source</div>
                                                        <div>Filter Reason</div>
                                                        <div>Collected</div>
                                                    </div>
                                                    <div className="max-h-96 overflow-auto">
                                                        {getFilteredLeads().map((lead) => (
                                                            <div key={lead.id} className="grid grid-cols-[auto_1fr_1fr_1fr_1fr_1fr] gap-4 p-4 border-b border-[#2A2A2A] hover:bg-[#1A1A1A] transition-colors">
                                                                <div className="flex items-center">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={selectedLeadIds.includes(lead.id)}
                                                                        onChange={(e) => {
                                                                            if (e.target.checked) {
                                                                                setSelectedLeadIds([...selectedLeadIds, lead.id]);
                                                                            } else {
                                                                                setSelectedLeadIds(selectedLeadIds.filter(id => id !== lead.id));
                                                                            }
                                                                        }}
                                                                        className="w-4 h-4 rounded bg-[#2A2A2A] border-[#3A3A3A] text-[#0D47A1] focus:ring-[#0D47A1] focus:ring-offset-0"
                                                                    />
                                                                </div>
                                                                <div className="text-[#F5F5F5]">@{lead.username}</div>
                                                                <div>
                                                                    {lead.is_filtered ? (
                                                                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-[#D32F2F] text-white">
                                                                            Filtered
                                                                        </span>
                                                                    ) : (
                                                                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-[#00C853] text-white">
                                                                            Active
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div className="text-[#808080] text-sm">
                                                                    {lead.source_type || 'Auto'}
                                                                    {lead.source_value && ` • ${lead.source_value}`}
                                                                </div>
                                                                <div className="text-[#808080] text-sm">
                                                                    {lead.filter_reason || '—'}
                                                                </div>
                                                                <div className="text-[#808080] text-sm">{formatDate(lead.collected_at)}</div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {activeTab === 'sources' && (
                                    <div className="space-y-6">
                                        <h3 className="text-lg font-medium text-[#F5F5F5]">Lead Sources</h3>
                                        
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                            {Object.entries(getSourceTypes()).map(([sourceType, count]) => (
                                                <div key={sourceType} className="bg-[#121212] rounded-xl p-4 border border-[#2A2A2A]">
                                                    <div className="flex items-center space-x-3 mb-3">
                                                        <Globe className="w-5 h-5 text-[#0D47A1]" />
                                                        <h4 className="text-[#F5F5F5] font-medium capitalize">{sourceType.replace('_', ' ')}</h4>
                                                    </div>
                                                    <div className="text-2xl font-semibold text-[#F5F5F5] mb-1">{count.toLocaleString()}</div>
                                                    <div className="text-sm text-[#808080]">
                                                        {((count / leads.length) * 100).toFixed(1)}% of total
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        {Object.keys(getSourceTypes()).length === 0 && (
                                            <div className="bg-[#121212] rounded-xl p-8 border border-[#2A2A2A] text-center">
                                                <Globe className="w-12 h-12 text-[#808080] mx-auto mb-4" />
                                                <p className="text-[#808080]">No source data available</p>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {activeTab === 'analytics' && (
                                    <div className="space-y-6">
                                        <h3 className="text-lg font-medium text-[#F5F5F5]">Scraping Analytics</h3>
                                        
                                        {/* Performance Metrics */}
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                            <div className="bg-[#121212] rounded-xl p-4 border border-[#2A2A2A]">
                                                <div className="text-sm text-[#808080] mb-1">Collection Rate</div>
                                                <div className="text-2xl font-semibold text-[#F5F5F5]">
                                                    {((campaign.leads_collected / campaign.target_count) * 100).toFixed(1)}%
                                                </div>
                                            </div>
                                            <div className="bg-[#121212] rounded-xl p-4 border border-[#2A2A2A]">
                                                <div className="text-sm text-[#808080] mb-1">Quality Score</div>
                                                <div className="text-2xl font-semibold text-[#F5F5F5]">
                                                    {getSuccessRate().toFixed(1)}%
                                                </div>
                                            </div>
                                            <div className="bg-[#121212] rounded-xl p-4 border border-[#2A2A2A]">
                                                <div className="text-sm text-[#808080] mb-1">Avg. per Hour</div>
                                                <div className="text-2xl font-semibold text-[#F5F5F5]">
                                                    {campaign.started_at ?
                                                        Math.round(campaign.leads_collected / Math.max(1, (Date.now() - new Date(campaign.started_at).getTime()) / (1000 * 60 * 60)))
                                                        : 'N/A'
                                                    }
                                                </div>
                                            </div>
                                        </div>

                                        {/* Collection Timeline */}
                                        <div className="bg-[#121212] rounded-xl p-6 border border-[#2A2A2A]">
                                            <h4 className="text-md font-medium text-[#F5F5F5] mb-4">Collection Summary</h4>
                                            <div className="space-y-4">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[#808080]">Total Collected</span>
                                                    <span className="text-[#F5F5F5] font-medium">{campaign.leads_collected.toLocaleString()}</span>
                                                </div>
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[#808080]">Valid Leads</span>
                                                    <span className="text-[#00C853] font-medium">
                                                        {campaign.leads_collected.toLocaleString()}
                                                    </span>
                                                </div>
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[#808080]">Filtered Out</span>
                                                    <span className="text-[#D32F2F] font-medium">
                                                        0
                                                    </span>
                                                </div>
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[#808080]">Remaining Target</span>
                                                    <span className="text-[#FFB300] font-medium">
                                                        {Math.max(0, campaign.target_count - campaign.leads_collected).toLocaleString()}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Recent Collections */}
                                        <div className="bg-[#121212] rounded-xl p-6 border border-[#2A2A2A]">
                                            <h4 className="text-md font-medium text-[#F5F5F5] mb-4">Recent Collections</h4>
                                            <div className="space-y-3">
                                                {leads.slice(0, 10).map((lead) => (
                                                    <div key={lead.id} className="flex items-center space-x-3 p-3 bg-[#1A1A1A] rounded-lg">
                                                        {lead.is_filtered ? (
                                                            <AlertCircle className="w-4 h-4 text-[#D32F2F]" />
                                                        ) : (
                                                            <CheckCircle2 className="w-4 h-4 text-[#00C853]" />
                                                        )}
                                                        <div className="flex-1">
                                                            <p className="text-sm text-[#F5F5F5]">
                                                                @{lead.username} {lead.is_filtered ? '(filtered)' : '(valid)'}
                                                            </p>
                                                            <p className="text-xs text-[#808080]">{formatDate(lead.collected_at)}</p>
                                                        </div>
                                                        {lead.source_type && (
                                                            <span className="text-xs text-[#808080] bg-[#2A2A2A] px-2 py-1 rounded">
                                                                {lead.source_type}
                                                            </span>
                                                        )}
                                                    </div>
                                                ))}
                                                {leads.length === 0 && (
                                                    <p className="text-[#808080] text-center py-4">No leads collected yet</p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Add to Contact List Modal */}
            <AddToContactListModal
                isOpen={showAddToContactListModal}
                onClose={() => {
                    setShowAddToContactListModal(false);
                    setSelectedLeadIds([]);
                }}
                selectedLeadIds={selectedLeadIds}
                scrapingCampaignId={campaignId}
                onSuccess={() => {
                    setShowAddToContactListModal(false);
                    setSelectedLeadIds([]);
                }}
            />
        </div>
        </>
    );
};

export default ScrapingCampaignDetailModal;