import React, { useState, useEffect } from 'react';
import {
    X,
    Target,
    Users,
    MessageSquare,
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
    ExternalLink,
    Copy
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import CampaignCreatorForm from '../pages/components/CampaignCreatorForm';
import { useToast } from '../contexts/ToastContext';

interface Campaign {
    id: string;
    name: string;
    status: string;
    target_count: number;
    messages_sent: number;
    response_count: number;
    created_at: string;
    updated_at: string;
    started_at?: string;
    completed_at?: string;
    message_template?: string;
    targeting_description?: string;
    lead_sources?: any;
    sequences?: any;
    schedule?: any;
    filters?: any;
    platform?: {
        name: string;
        display_name: string;
    };
    social_account?: {
        username: string;
    };
    daily_message_limit?: number;
}

interface CampaignLead {
    id: string;
    username: string;
    profile_data: any;
    is_filtered: boolean;
    filter_reason?: string;
    collected_at: string;
    status?: string;
}

interface DmLog {
    id: string;
    target_username: string;
    message_sent?: string;
    status: string;
    sent_at: string;
    error_message?: string;
    message_type: string;
}

interface CampaignDetailModalProps {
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

const CampaignDetailModal: React.FC<CampaignDetailModalProps> = ({ campaignId, isOpen, onClose, onCampaignCreated }) => {
    const { success: showSuccessToast } = useToast();
    const [campaign, setCampaign] = useState<Campaign | null>(null);
    const [leads, setLeads] = useState<CampaignLead[]>([]);
    const [dmLogs, setDmLogs] = useState<DmLog[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('overview');
    const [showReuseCampaignForm, setShowReuseCampaignForm] = useState(false);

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
            console.log('Polling for DM campaign progress updates...');
            fetchCampaignDetails();
        }, 10000); // Poll every 10 seconds

        return () => clearInterval(pollInterval);
    }, [isOpen, campaign?.status]);

    const fetchCampaignDetails = async () => {
        try {
            setLoading(true);
            
            // Fetch campaign details
            const { data: campaignData, error: campaignError } = await supabase
                .from('campaigns')
                .select(`
                    *,
                    platform:platforms(name, display_name),
                    social_account:social_accounts(username)
                `)
                .eq('id', campaignId)
                .single();

            if (campaignError) throw campaignError;

            // Fetch campaign leads
            const { data: leadsData, error: leadsError } = await supabase
                .from('campaign_leads')
                .select('*')
                .eq('campaign_id', campaignId)
                .order('collected_at', { ascending: false })
                .limit(100);

            if (leadsError) throw leadsError;

            // Fetch DM logs
            const { data: dmLogsData, error: dmLogsError } = await supabase
                .from('dm_logs')
                .select('*')
                .eq('campaign_id', campaignId)
                .order('sent_at', { ascending: false })
                .limit(100);

            if (dmLogsError) throw dmLogsError;

            setCampaign(campaignData);
            setLeads(leadsData || []);
            setDmLogs(dmLogsData || []);
        } catch (error) {
            console.error('Error fetching campaign details:', error);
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

    const calculateReplyRate = () => {
        if (!campaign || campaign.messages_sent === 0) return 0;
        return ((campaign.response_count / campaign.messages_sent) * 100);
    };

    const getSuccessfulMessages = () => {
        return dmLogs.filter(log => log.status === 'sent').length;
    };

    const getFailedMessages = () => {
        return dmLogs.filter(log => log.status === 'failed' || log.status === 'error').length;
    };

    if (!isOpen) return null;

    const copiedCampaignData = campaign ? {
        name: `${campaign.name} (Copy)`,
        account_id: (campaign as any).account_id || '',
        scraping_campaign_id: (campaign as any).scraping_campaign_id || '',
        sequences: campaign.sequences || {
            messages: [''],
            noFirstnameMessage: '',
            followUpEnabled: false,
            followUpMessages: [''],
            followUpDays: 3
        },
        schedule: campaign.schedule || {
            timezone: 'UTC',
            timeFrom: '09:00',
            timeTo: '17:00',
            activeDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']
        },
        daily_message_limit: campaign.daily_message_limit || 50,
        exclude_previously_messaged: (campaign.filters as any)?.exclude_previously_messaged || false,
        exclude_scope: (campaign.filters as any)?.exclude_scope || 'account'
    } : undefined;

    return (
        <>
            {showReuseCampaignForm && (
                <CampaignCreatorForm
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
                            <Target className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <h2 className="text-xl font-semibold text-[#F5F5F5]">
                                {loading ? 'Loading...' : campaign?.name}
                            </h2>
                            <p className="text-sm text-[#808080]">Campaign Details</p>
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
                            { key: 'leads', label: 'Leads', icon: Users },
                            { key: 'messages', label: 'Messages', icon: MessageSquare },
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
                                                    <Users className="w-5 h-5 text-[#0D47A1]" />
                                                    <StatusBadge status={campaign.status} />
                                                </div>
                                                <div className="text-2xl font-semibold text-[#F5F5F5]">
                                                    {campaign.status === 'running' ? 'Running' : leads.length}
                                                </div>
                                                <div className="text-sm text-[#808080]">Total Leads</div>
                                            </div>
                                            <div className="bg-[#121212] rounded-xl p-4 border border-[#2A2A2A]">
                                                <div className="flex items-center justify-between mb-2">
                                                    <MessageSquare className="w-5 h-5 text-[#0D47A1]" />
                                                </div>
                                                <div className="text-2xl font-semibold text-[#F5F5F5]">
                                                    {campaign.status === 'running' ? 'Running' : campaign.messages_sent}
                                                </div>
                                                <div className="text-sm text-[#808080]">Messages Sent</div>
                                            </div>
                                            <div className="bg-[#121212] rounded-xl p-4 border border-[#2A2A2A]">
                                                <div className="flex items-center justify-between mb-2">
                                                    <TrendingUp className="w-5 h-5 text-[#00C853]" />
                                                </div>
                                                <div className="text-2xl font-semibold text-[#F5F5F5]">
                                                    {campaign.status === 'running' ? 'Running' : campaign.response_count}
                                                </div>
                                                <div className="text-sm text-[#808080]">Responses</div>
                                            </div>
                                            <div className="bg-[#121212] rounded-xl p-4 border border-[#2A2A2A]">
                                                <div className="flex items-center justify-between mb-2">
                                                    <BarChart3 className="w-5 h-5 text-[#FFB300]" />
                                                </div>
                                                <div className="text-2xl font-semibold text-[#F5F5F5]">{calculateReplyRate().toFixed(1)}%</div>
                                                <div className="text-sm text-[#808080]">Reply Rate</div>
                                            </div>
                                        </div>

                                        {/* Campaign Info */}
                                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                            <div className="bg-[#121212] rounded-xl p-6 border border-[#2A2A2A]">
                                                <h3 className="text-lg font-medium text-[#F5F5F5] mb-4">Campaign Information</h3>
                                                <div className="space-y-4">
                                                    <div>
                                                        <label className="text-sm font-medium text-[#808080]">Platform</label>
                                                        <p className="text-[#F5F5F5]">{campaign.platform?.display_name || 'N/A'}</p>
                                                    </div>
                                                    <div>
                                                        <label className="text-sm font-medium text-[#808080]">Account</label>
                                                        <p className="text-[#F5F5F5]">@{campaign.social_account?.username || 'N/A'}</p>
                                                    </div>
                                                    <div>
                                                        <label className="text-sm font-medium text-[#808080]">Target Count</label>
                                                        <p className="text-[#F5F5F5]">{campaign.target_count?.toLocaleString()}</p>
                                                    </div>
                                                    <div>
                                                        <label className="text-sm font-medium text-[#808080]">Daily Message Limit</label>
                                                        <p className="text-[#F5F5F5]">{campaign.daily_message_limit || 'Unlimited'}</p>
                                                    </div>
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

                                        {/* Message Template */}
                                        {campaign.message_template && (
                                            <div className="bg-[#121212] rounded-xl p-6 border border-[#2A2A2A]">
                                                <h3 className="text-lg font-medium text-[#F5F5F5] mb-4">Message Template</h3>
                                                <div className="bg-[#1A1A1A] rounded-lg p-4 border border-[#2A2A2A]">
                                                    <p className="text-[#F5F5F5] whitespace-pre-wrap">{campaign.message_template}</p>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {activeTab === 'leads' && (
                                    <div className="space-y-4">
                                        <div className="flex items-center justify-between">
                                            <h3 className="text-lg font-medium text-[#F5F5F5]">Campaign Leads ({leads.length})</h3>
                                        </div>
                                        <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] overflow-hidden">
                                            {leads.length === 0 ? (
                                                <div className="p-8 text-center">
                                                    <Users className="w-12 h-12 text-[#808080] mx-auto mb-4" />
                                                    <p className="text-[#808080]">No leads collected yet</p>
                                                </div>
                                            ) : (
                                                <>
                                                    <div className="grid grid-cols-4 gap-4 p-4 border-b border-[#2A2A2A] bg-[#1A1A1A] text-sm font-medium text-[#808080]">
                                                        <div>Username</div>
                                                        <div>Status</div>
                                                        <div>Source</div>
                                                        <div>Collected</div>
                                                    </div>
                                                    <div className="max-h-96 overflow-auto">
                                                        {leads.map((lead) => (
                                                            <div key={lead.id} className="grid grid-cols-4 gap-4 p-4 border-b border-[#2A2A2A] hover:bg-[#1A1A1A] transition-colors">
                                                                <div className="text-[#F5F5F5]">@{lead.username}</div>
                                                                <div>
                                                                    {lead.is_filtered ? (
                                                                        <span className="text-[#D32F2F] text-xs">Filtered</span>
                                                                    ) : (
                                                                        <span className="text-[#00C853] text-xs">Active</span>
                                                                    )}
                                                                </div>
                                                                <div className="text-[#808080] text-sm">Auto-collected</div>
                                                                <div className="text-[#808080] text-sm">{formatDate(lead.collected_at)}</div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {activeTab === 'messages' && (
                                    <div className="space-y-4">
                                        <div className="flex items-center justify-between">
                                            <h3 className="text-lg font-medium text-[#F5F5F5]">Message Log ({dmLogs.length})</h3>
                                            <div className="flex space-x-4 text-sm">
                                                <span className="text-[#00C853]">✓ {getSuccessfulMessages()} sent</span>
                                                <span className="text-[#D32F2F]">✗ {getFailedMessages()} failed</span>
                                            </div>
                                        </div>
                                        <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] overflow-hidden">
                                            {dmLogs.length === 0 ? (
                                                <div className="p-8 text-center">
                                                    <MessageSquare className="w-12 h-12 text-[#808080] mx-auto mb-4" />
                                                    <p className="text-[#808080]">No messages sent yet</p>
                                                </div>
                                            ) : (
                                                <>
                                                    <div className="grid grid-cols-5 gap-4 p-4 border-b border-[#2A2A2A] bg-[#1A1A1A] text-sm font-medium text-[#808080]">
                                                        <div>Recipient</div>
                                                        <div>Status</div>
                                                        <div>Message</div>
                                                        <div>Type</div>
                                                        <div>Sent At</div>
                                                    </div>
                                                    <div className="max-h-96 overflow-auto">
                                                        {dmLogs.map((log) => (
                                                            <div key={log.id} className="grid grid-cols-5 gap-4 p-4 border-b border-[#2A2A2A] hover:bg-[#1A1A1A] transition-colors">
                                                                <div className="text-[#F5F5F5]">@{log.target_username}</div>
                                                                <div>
                                                                    <span className={`text-xs px-2 py-1 rounded-full ${
                                                                        log.status === 'sent' ? 'bg-[#00C853] text-white' :
                                                                        log.status === 'failed' || log.status === 'error' ? 'bg-[#D32F2F] text-white' :
                                                                        'bg-[#808080] text-white'
                                                                    }`}>
                                                                        {log.status}
                                                                    </span>
                                                                </div>
                                                                <div className="text-[#808080] text-sm truncate">
                                                                    {log.message_sent?.substring(0, 50)}...
                                                                </div>
                                                                <div className="text-[#808080] text-sm">{log.message_type}</div>
                                                                <div className="text-[#808080] text-sm">{formatDate(log.sent_at)}</div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {activeTab === 'analytics' && (
                                    <div className="space-y-6">
                                        <h3 className="text-lg font-medium text-[#F5F5F5]">Performance Analytics</h3>
                                        
                                        {/* Performance Metrics */}
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                            <div className="bg-[#121212] rounded-xl p-4 border border-[#2A2A2A]">
                                                <div className="text-sm text-[#808080] mb-1">Success Rate</div>
                                                <div className="text-2xl font-semibold text-[#F5F5F5]">
                                                    {dmLogs.length > 0 ? ((getSuccessfulMessages() / dmLogs.length) * 100).toFixed(1) : 0}%
                                                </div>
                                            </div>
                                            <div className="bg-[#121212] rounded-xl p-4 border border-[#2A2A2A]">
                                                <div className="text-sm text-[#808080] mb-1">Avg. Daily Messages</div>
                                                <div className="text-2xl font-semibold text-[#F5F5F5]">
                                                    {campaign.daily_message_limit || 'N/A'}
                                                </div>
                                            </div>
                                            <div className="bg-[#121212] rounded-xl p-4 border border-[#2A2A2A]">
                                                <div className="text-sm text-[#808080] mb-1">Progress</div>
                                                <div className="text-2xl font-semibold text-[#F5F5F5]">
                                                    {((leads.length / (campaign.target_count || 1)) * 100).toFixed(1)}%
                                                </div>
                                            </div>
                                        </div>

                                        {/* Recent Activity */}
                                        <div className="bg-[#121212] rounded-xl p-6 border border-[#2A2A2A]">
                                            <h4 className="text-md font-medium text-[#F5F5F5] mb-4">Recent Activity</h4>
                                            <div className="space-y-3">
                                                {dmLogs.slice(0, 5).map((log) => (
                                                    <div key={log.id} className="flex items-center space-x-3 p-3 bg-[#1A1A1A] rounded-lg">
                                                        {log.status === 'sent' ? (
                                                            <CheckCircle2 className="w-4 h-4 text-[#00C853]" />
                                                        ) : (
                                                            <AlertCircle className="w-4 h-4 text-[#D32F2F]" />
                                                        )}
                                                        <div className="flex-1">
                                                            <p className="text-sm text-[#F5F5F5]">
                                                                Message {log.status} to @{log.target_username}
                                                            </p>
                                                            <p className="text-xs text-[#808080]">{formatDate(log.sent_at)}</p>
                                                        </div>
                                                    </div>
                                                ))}
                                                {dmLogs.length === 0 && (
                                                    <p className="text-[#808080] text-center py-4">No recent activity</p>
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
        </div>
        </>
    );
};

export default CampaignDetailModal;