import React, { useState, useEffect } from 'react';
import {
    Plus,
    Users,
    Target,
    Download,
    Play,
    Pause,
    Square,
    Trash2,
    Eye,
    RefreshCw,
    Search,
    Filter,
    ArrowUpDown,
    CheckCircle,
    XCircle,
    Clock,
    AlertTriangle,
    FileText,
    MoreHorizontal,
    Edit3,
    Copy,
    Upload,
    UserPlus
} from 'lucide-react';
import { supabase } from '../lib/supabase';

import { API_BASE_URL } from '../config/api';
import {
    fetchUserScrapingCampaigns,
    fetchScrapingCampaignLeads,
    fetchScrapingStats,
    createScrapingCampaign,
    updateScrapingCampaignStatus,
    deleteScrapingCampaign,
    exportScrapingCampaignData,
    exportAllLeadsData,
    startScrapingCampaign,
    stopScrapingCampaign
} from '../utils/scrapingQueries';
import { fetchUserSocialAccounts } from '../utils/platformQueries';

// Premium UI Components
import { 
    Button, 
    Card, 
    StatsCard,
    TopBar, 
    LoadingSpinner,
    StatusBadge,
    PlatformBadge,
    Input,
    TextArea,
    Modal
} from './ui';
import { theme } from '../config/theme';
import { AddToContactListModal } from './contact-lists/AddToContactListModal';

interface LeadScrapingCampaign {
    id: string;
    name: string;
    status: 'running' | 'paused' | 'completed' | 'failed' | 'pending';
    platform_name: string;
    platform_display_name: string;
    account_username: string;
    source_type: string;
    source_value: string;
    target_count: number;
    collected_count: number;
    filters?: any;
    created_at: string;
    updated_at: string;
    started_at?: string;
    completed_at?: string;
    error_message?: string;
    progress?: {
        current_page: number;
        total_pages: number;
        success_rate: number;
        errors: number;
    };
}

interface LeadData {
    id: string;
    username: string;
    full_name: string;
    bio: string;
    follower_count: number;
    following_count: number;
    is_verified: boolean;
    profile_pic_url: string;
    collected_at: string;
    campaign_id: string;
    campaign_name: string;
    platform: string;
    metadata?: any;
}

interface ScrapingStats {
    total_campaigns: number;
    active_campaigns: number;
    total_leads: number;
    leads_today: number;
    success_rate: number;
    avg_leads_per_campaign: number;
}

const LeadScrapingManager = () => {
    const [campaigns, setCampaigns] = useState<LeadScrapingCampaign[]>([]);
    const [leads, setLeads] = useState<LeadData[]>([]);
    const [stats, setStats] = useState<ScrapingStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'campaigns' | 'leads'>('campaigns');
    const [selectedCampaign, setSelectedCampaign] = useState<LeadScrapingCampaign | null>(null);
    const [showDetails, setShowDetails] = useState(false);
    const [showNewCampaign, setShowNewCampaign] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [platformFilter, setPlatformFilter] = useState('all');
    const [selectedLeads, setSelectedLeads] = useState<string[]>([]);
    const [showActions, setShowActions] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);
    const [showAddToContactList, setShowAddToContactList] = useState(false);

    useEffect(() => {
        fetchData();
        // Auto-refresh every 10 seconds for real-time progress
        const interval = setInterval(fetchData, 10000);
        return () => clearInterval(interval);
    }, []);

    const fetchData = async () => {
        try {
            const [campaignsData, leadsData, statsData] = await Promise.all([
                fetchUserScrapingCampaigns(),
                fetchScrapingCampaignLeads(),
                fetchScrapingStats()
            ]);

            // Transform data to match component interface
            const transformedCampaigns = campaignsData.map(campaign => ({
                id: campaign.id,
                name: campaign.name,
                status: campaign.status as 'running' | 'paused' | 'completed' | 'failed' | 'pending',
                platform_name: campaign.social_account?.platform_id || '',
                platform_display_name: 'Platform', // Would need to be fetched separately
                account_username: campaign.social_account?.username || '',
                source_type: campaign.sources?.type || '',
                source_value: campaign.sources?.value || '',
                target_count: campaign.target_count,
                collected_count: campaign.leads_collected,
                filters: campaign.filters,
                created_at: campaign.created_at,
                updated_at: campaign.updated_at,
                started_at: campaign.started_at,
                completed_at: campaign.completed_at,
                error_message: campaign.error_message
            }));

            const transformedLeads = leadsData.map(lead => ({
                id: lead.id,
                username: lead.username,
                full_name: lead.profile_data?.full_name || '',
                bio: lead.profile_data?.bio || '',
                follower_count: lead.profile_data?.follower_count || 0,
                following_count: lead.profile_data?.following_count || 0,
                is_verified: lead.profile_data?.is_verified || false,
                profile_pic_url: lead.profile_data?.profile_pic_url || '',
                collected_at: lead.collected_at,
                campaign_id: lead.scraping_campaign_id,
                campaign_name: 'Campaign Name', // Would need to be joined
                platform: 'platform', // Would need to be fetched
                metadata: lead.profile_data
            }));

            const transformedStats = {
                total_campaigns: statsData.totalCampaigns,
                active_campaigns: statsData.activeCampaigns,
                total_leads: statsData.totalLeadsCollected,
                leads_today: 0, // Would need to be calculated
                success_rate: statsData.successRate,
                avg_leads_per_campaign: statsData.averageLeadsPerCampaign
            };

            setCampaigns(transformedCampaigns);
            setLeads(transformedLeads);
            setStats(transformedStats);
        } catch (error) {
            console.error('Error fetching data:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleCampaignAction = async (campaignId: string, action: 'start' | 'pause' | 'resume' | 'stop' | 'delete') => {
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            let endpoint = `${API_BASE_URL}/lead-scraping/campaigns/${campaignId}`;
            let method = 'PATCH';
            let body: any = {};

            switch (action) {
                case 'start':
                    endpoint = `${API_BASE_URL}/lead-scraping/campaigns/${campaignId}/start`;
                    method = 'POST';
                    break;
                case 'pause':
                    body = { status: 'paused' };
                    break;
                case 'resume':
                    body = { status: 'running' };
                    break;
                case 'stop':
                    body = { status: 'completed' };
                    break;
                case 'delete':
                    method = 'DELETE';
                    body = undefined;
                    break;
            }

            const response = await fetch(endpoint, {
                method,
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: body ? JSON.stringify(body) : undefined
            });

            if (response.ok) {
                await fetchData();
                setShowActions(null);
            } else {
                const error = await response.json();
                alert(`Failed to ${action} campaign: ${error.error}`);
            }
        } catch (error) {
            console.error(`Error ${action} campaign:`, error);
            alert(`Failed to ${action} campaign. Please try again.`);
        }
    };

    const handleExportLeads = async (campaignId?: string) => {
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            const url = campaignId 
                ? `${API_BASE_URL}/lead-scraping/campaigns/${campaignId}/export`
                : `${API_BASE_URL}/lead-scraping/leads/export`;

            const response = await fetch(url, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                }
            });

            if (response.ok) {
                const blob = await response.blob();
                const downloadUrl = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = downloadUrl;
                a.download = campaignId 
                    ? `leads-campaign-${campaignId}.csv`
                    : 'all-leads.csv';
                a.click();
                window.URL.revokeObjectURL(downloadUrl);
            }
        } catch (error) {
            console.error('Error exporting leads:', error);
        }
    };

    const handleBulkExport = async () => {
        if (selectedLeads.length === 0) return;

        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            const response = await fetch(`${API_BASE_URL}/lead-scraping/leads/export`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ lead_ids: selectedLeads })
            });

            if (response.ok) {
                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `selected-leads-${new Date().toISOString().split('T')[0]}.csv`;
                a.click();
                window.URL.revokeObjectURL(url);
            }
        } catch (error) {
            console.error('Error exporting selected leads:', error);
        }
    };

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'running':
                return <Play className="h-4 w-4 text-blue-600" />;
            case 'paused':
                return <Pause className="h-4 w-4 text-yellow-600" />;
            case 'completed':
                return <CheckCircle className="h-4 w-4 text-green-600" />;
            case 'failed':
                return <XCircle className="h-4 w-4 text-red-600" />;
            case 'pending':
                return <Clock className="h-4 w-4 text-gray-600" />;
            default:
                return <Clock className="h-4 w-4 text-gray-600" />;
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'running':
                return 'bg-blue-100 text-blue-800 border-blue-200';
            case 'paused':
                return 'bg-yellow-100 text-yellow-800 border-yellow-200';
            case 'completed':
                return 'bg-green-100 text-green-800 border-green-200';
            case 'failed':
                return 'bg-red-100 text-red-800 border-red-200';
            case 'pending':
                return 'bg-gray-100 text-gray-800 border-gray-200';
            default:
                return 'bg-gray-100 text-gray-800 border-gray-200';
        }
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const calculateProgress = (collected: number, target: number) => {
        return Math.min((collected / target) * 100, 100);
    };

    const filteredCampaigns = campaigns.filter(campaign => {
        const matchesSearch = campaign.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                             campaign.account_username.toLowerCase().includes(searchTerm.toLowerCase()) ||
                             campaign.source_value.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesStatus = statusFilter === 'all' || campaign.status === statusFilter;
        const matchesPlatform = platformFilter === 'all' || campaign.platform_name === platformFilter;
        
        return matchesSearch && matchesStatus && matchesPlatform;
    });

    const filteredLeads = leads.filter(lead => {
        const matchesSearch = lead.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
                             lead.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                             lead.bio.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesPlatform = platformFilter === 'all' || lead.platform === platformFilter;
        
        return matchesSearch && matchesPlatform;
    });

    const platforms = [...new Set(campaigns.map(c => c.platform_name))];

    if (loading) {
        return (
            <LoadingSpinner
                size="lg"
                message="Loading scraping campaigns..."
            />
        );
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.md }}>
            {/* Stats Overview */}
            {stats && (
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                    gap: theme.spacing.sm
                }}>
                    <StatsCard
                        title="Total Campaigns"
                        value={stats.total_campaigns}
                        icon={<Target size={20} />}
                        color={theme.colors.twitterBlue}
                    />
                    <StatsCard
                        title="Active"
                        value={stats.active_campaigns}
                        icon={<Play size={20} />}
                        color={theme.colors.successGreen}
                    />
                    <StatsCard
                        title="Total Leads"
                        value={stats.total_leads.toLocaleString()}
                        icon={<Users size={20} />}
                        color={theme.colors.twitterBlue}
                    />
                    <StatsCard
                        title="Today"
                        value={stats.leads_today.toLocaleString()}
                        icon={<Download size={20} />}
                        color={theme.colors.twitterBlue}
                    />
                    <StatsCard
                        title="Success Rate"
                        value={`${stats.success_rate.toFixed(1)}%`}
                        icon={<CheckCircle size={20} />}
                        color={theme.colors.successGreen}
                    />
                    <StatsCard
                        title="Avg per Campaign"
                        value={Math.round(stats.avg_leads_per_campaign)}
                        icon={<Users size={20} />}
                        color={theme.colors.warningYellow}
                    />
                </div>
            )}

            {/* Tabs */}
            <Card variant="glass">
                <div style={{ borderBottom: `1px solid ${theme.colors.dark.border}` }}>
                    <nav style={{ display: 'flex', gap: theme.spacing.sm }}>
                        <button
                            onClick={() => setActiveTab('campaigns')}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: theme.spacing.xs,
                                padding: `${theme.spacing.sm} ${theme.spacing.md}`,
                                fontSize: theme.typography.fontSize.sm,
                                fontWeight: theme.typography.fontWeight.medium,
                                borderBottom: `2px solid ${activeTab === 'campaigns' ? theme.colors.twitterBlue : 'transparent'}`,
                                color: activeTab === 'campaigns' ? theme.colors.twitterBlue : theme.colors.dark.textSecondary,
                                background: 'transparent',
                                border: 'none',
                                cursor: 'pointer',
                                transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
                            }}
                            onMouseEnter={(e) => {
                                if (activeTab !== 'campaigns') {
                                    e.currentTarget.style.color = theme.colors.dark.textPrimary;
                                }
                            }}
                            onMouseLeave={(e) => {
                                if (activeTab !== 'campaigns') {
                                    e.currentTarget.style.color = theme.colors.dark.textSecondary;
                                }
                            }}
                        >
                            <Target size={16} />
                            Scraping Campaigns ({campaigns.length})
                        </button>
                        <button
                            onClick={() => setActiveTab('leads')}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: theme.spacing.xs,
                                padding: `${theme.spacing.sm} ${theme.spacing.md}`,
                                fontSize: theme.typography.fontSize.sm,
                                fontWeight: theme.typography.fontWeight.medium,
                                borderBottom: `2px solid ${activeTab === 'leads' ? theme.colors.twitterBlue : 'transparent'}`,
                                color: activeTab === 'leads' ? theme.colors.twitterBlue : theme.colors.dark.textSecondary,
                                background: 'transparent',
                                border: 'none',
                                cursor: 'pointer',
                                transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
                            }}
                            onMouseEnter={(e) => {
                                if (activeTab !== 'leads') {
                                    e.currentTarget.style.color = theme.colors.dark.textPrimary;
                                }
                            }}
                            onMouseLeave={(e) => {
                                if (activeTab !== 'leads') {
                                    e.currentTarget.style.color = theme.colors.dark.textSecondary;
                                }
                            }}
                        >
                            <Users size={16} />
                            Leads Database ({leads.length})
                        </button>
                    </nav>
                </div>

                {/* Filters */}
                <div style={{ padding: theme.spacing.md, borderBottom: `1px solid ${theme.colors.dark.border}` }}>
                    <div style={{ 
                        display: 'flex', 
                        flexDirection: 'row',
                        flexWrap: 'wrap',
                        gap: theme.spacing.md,
                        alignItems: 'center',
                        justifyContent: 'space-between'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: theme.spacing.sm, flexWrap: 'wrap' }}>
                            <Input
                                variant="search"
                                placeholder={activeTab === 'campaigns' ? 'Search campaigns...' : 'Search leads...'}
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                style={{ minWidth: '200px' }}
                            />

                            {activeTab === 'campaigns' && (
                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                    style={{
                                        padding: theme.spacing.sm,
                                        borderRadius: theme.borderRadius.md,
                                        border: `2px solid ${theme.colors.dark.border}`,
                                        background: theme.colors.dark.surface,
                                        color: theme.colors.dark.textPrimary,
                                        fontSize: theme.typography.fontSize.sm,
                                        fontFamily: theme.typography.fontFamily.primary,
                                        outline: 'none',
                                    }}
                                >
                                    <option value="all">All Statuses</option>
                                    <option value="running">Running</option>
                                    <option value="paused">Paused</option>
                                    <option value="completed">Completed</option>
                                    <option value="failed">Failed</option>
                                    <option value="pending">Pending</option>
                                </select>
                            )}

                            <select
                                value={platformFilter}
                                onChange={(e) => setPlatformFilter(e.target.value)}
                                style={{
                                    padding: theme.spacing.sm,
                                    borderRadius: theme.borderRadius.md,
                                    border: `2px solid ${theme.colors.dark.border}`,
                                    background: theme.colors.dark.surface,
                                    color: theme.colors.dark.textPrimary,
                                    fontSize: theme.typography.fontSize.sm,
                                    fontFamily: theme.typography.fontFamily.primary,
                                    outline: 'none',
                                }}
                            >
                                <option value="all">All Platforms</option>
                                {platforms.map(platform => (
                                    <option key={platform} value={platform}>
                                        {platform.charAt(0).toUpperCase() + platform.slice(1)}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: theme.spacing.sm }}>
                            {activeTab === 'leads' && selectedLeads.length > 0 && (
                                <>
                                    <Button
                                        variant="primary"
                                        leftIcon={<UserPlus size={16} />}
                                        onClick={() => setShowAddToContactList(true)}
                                    >
                                        Add to Contact List ({selectedLeads.length})
                                    </Button>
                                    <Button
                                        variant="secondary"
                                        leftIcon={<Download size={16} />}
                                        onClick={handleBulkExport}
                                    >
                                        Export Selected ({selectedLeads.length})
                                    </Button>
                                </>
                            )}

                            <Button
                                variant="secondary"
                                leftIcon={<Download size={16} />}
                                onClick={() => handleExportLeads()}
                            >
                                Export All {activeTab === 'campaigns' ? 'Campaigns' : 'Leads'}
                            </Button>

                            <Button
                                variant="secondary"
                                leftIcon={<RefreshCw size={16} />}
                                onClick={fetchData}
                                loading={refreshing}
                            >
                                Refresh
                            </Button>

                            {activeTab === 'campaigns' && (
                                <Button
                                    variant="primary"
                                    leftIcon={<Plus size={16} />}
                                    onClick={() => setShowNewCampaign(true)}
                                >
                                    New Campaign
                                </Button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Content */}
                {activeTab === 'campaigns' ? (
                    // Campaigns Table
                    <Card variant="glass">
                        {filteredCampaigns.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: theme.spacing.lg }}>
                                <Target size={48} color={theme.colors.dark.textMuted} style={{ marginBottom: theme.spacing.sm }} />
                                <h3 style={{ fontSize: theme.typography.fontSize.lg, fontWeight: theme.typography.fontWeight.medium, color: theme.colors.dark.textPrimary, marginBottom: theme.spacing.xs }}>
                                    No campaigns found
                                </h3>
                                <p style={{ fontSize: theme.typography.fontSize.sm, color: theme.colors.dark.textSecondary }}>
                                    {campaigns.length === 0 
                                        ? "Create your first scraping campaign to get started."
                                        : "Try adjusting your search or filters."
                                    }
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="min-w-full" style={{ borderCollapse: 'separate', borderSpacing: 0 }}>
                                    <thead style={{ background: theme.colors.dark.surfaceElevated }}>
                                    <tr>
                                        <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: theme.colors.dark.textSecondary, borderBottom: `1px solid ${theme.colors.dark.border}` }}>
                                            Campaign
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: theme.colors.dark.textSecondary, borderBottom: `1px solid ${theme.colors.dark.border}` }}>
                                            Status
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: theme.colors.dark.textSecondary, borderBottom: `1px solid ${theme.colors.dark.border}` }}>
                                            Progress
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: theme.colors.dark.textSecondary, borderBottom: `1px solid ${theme.colors.dark.border}` }}>
                                            Source
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: theme.colors.dark.textSecondary, borderBottom: `1px solid ${theme.colors.dark.border}` }}>
                                            Created
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: theme.colors.dark.textSecondary, borderBottom: `1px solid ${theme.colors.dark.border}` }}>
                                            Actions
                                        </th>
                                    </tr>
                                </thead>
                                <tbody style={{ background: theme.colors.dark.surface }}>
                                    {filteredCampaigns.map((campaign) => (
                                        <tr 
                                            key={campaign.id} 
                                            style={{ 
                                                borderBottom: `1px solid ${theme.colors.dark.border}`,
                                                transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
                                            }}
                                            onMouseEnter={(e) => e.currentTarget.style.background = theme.colors.dark.surfaceElevated}
                                            onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                                        >
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div>
                                                    <div className="text-sm font-medium" style={{ color: theme.colors.dark.textPrimary }}>
                                                        {campaign.name}
                                                    </div>
                                                    <div className="text-sm" style={{ color: theme.colors.dark.textSecondary }}>
                                                        @{campaign.account_username} • {campaign.platform_display_name}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <StatusBadge status={campaign.status} />
                                                {campaign.status === 'running' && campaign.progress && (
                                                    <div className="mt-1 text-xs text-gray-500">
                                                        Page {campaign.progress.current_page} / {campaign.progress.total_pages}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div className="w-full bg-gray-200 rounded-full h-2">
                                                    <div 
                                                        className="bg-blue-600 h-2 rounded-full" 
                                                        style={{ width: `${calculateProgress(campaign.collected_count, campaign.target_count)}%` }}
                                                    ></div>
                                                </div>
                                                <div className="text-xs text-gray-500 mt-1">
                                                    {campaign.collected_count} / {campaign.target_count} leads
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                                <div>
                                                    <div className="font-medium">{campaign.source_type}</div>
                                                    <div className="text-gray-500">@{campaign.source_value}</div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {formatDate(campaign.created_at)}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                                <div className="relative">
                                                    <button
                                                        onClick={() => setShowActions(showActions === campaign.id ? null : campaign.id)}
                                                        className="inline-flex items-center p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100"
                                                    >
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </button>

                                                    {showActions === campaign.id && (
                                                        <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg border border-gray-200 z-10">
                                                            <div className="py-1">
                                                                <button
                                                                    onClick={() => {
                                                                        setSelectedCampaign(campaign);
                                                                        setShowDetails(true);
                                                                        setShowActions(null);
                                                                    }}
                                                                    className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                                                                >
                                                                    <Eye className="h-4 w-4 mr-2" />
                                                                    View Details
                                                                </button>

                                                                {campaign.status === 'pending' && (
                                                                    <button
                                                                        onClick={() => handleCampaignAction(campaign.id, 'start')}
                                                                        className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                                                                    >
                                                                        <Play className="h-4 w-4 mr-2" />
                                                                        Start Campaign
                                                                    </button>
                                                                )}

                                                                {campaign.status === 'running' && (
                                                                    <button
                                                                        onClick={() => handleCampaignAction(campaign.id, 'pause')}
                                                                        className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                                                                    >
                                                                        <Pause className="h-4 w-4 mr-2" />
                                                                        Pause Campaign
                                                                    </button>
                                                                )}

                                                                {campaign.status === 'paused' && (
                                                                    <button
                                                                        onClick={() => handleCampaignAction(campaign.id, 'resume')}
                                                                        className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                                                                    >
                                                                        <Play className="h-4 w-4 mr-2" />
                                                                        Resume Campaign
                                                                    </button>
                                                                )}

                                                                <button
                                                                    onClick={() => {
                                                                        handleExportLeads(campaign.id);
                                                                        setShowActions(null);
                                                                    }}
                                                                    className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                                                                >
                                                                    <Download className="h-4 w-4 mr-2" />
                                                                    Export Leads
                                                                </button>

                                                                <div className="border-t border-gray-100 my-1"></div>

                                                                <button
                                                                    onClick={() => {
                                                                        if (confirm('Are you sure you want to delete this campaign? This will also delete all collected leads.')) {
                                                                            handleCampaignAction(campaign.id, 'delete');
                                                                        }
                                                                    }}
                                                                    className="flex items-center px-4 py-2 text-sm text-red-700 hover:bg-red-50 w-full text-left"
                                                                >
                                                                    <Trash2 className="h-4 w-4 mr-2" />
                                                                    Delete Campaign
                                                                </button>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            </div>
                        )}
                    </Card>
                ) : (
                    // Leads Table
                    <Card variant="glass">
                        {filteredLeads.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: theme.spacing.lg }}>
                                <Users size={48} color={theme.colors.dark.textMuted} style={{ marginBottom: theme.spacing.sm }} />
                                <h3 style={{ fontSize: theme.typography.fontSize.lg, fontWeight: theme.typography.fontWeight.medium, color: theme.colors.dark.textPrimary, marginBottom: theme.spacing.xs }}>No leads found</h3>
                                <p style={{ fontSize: theme.typography.fontSize.sm, color: theme.colors.dark.textSecondary }}>
                                    {leads.length === 0 
                                        ? "Run scraping campaigns to collect leads."
                                        : "Try adjusting your search or filters."
                                    }
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            <input
                                                type="checkbox"
                                                onChange={(e) => {
                                                    if (e.target.checked) {
                                                        setSelectedLeads(filteredLeads.map(l => l.id));
                                                    } else {
                                                        setSelectedLeads([]);
                                                    }
                                                }}
                                                checked={selectedLeads.length === filteredLeads.length && filteredLeads.length > 0}
                                                style={{
                                                    width: '16px',
                                                    height: '16px',
                                                    borderRadius: theme.borderRadius.sm,
                                                    border: `2px solid ${theme.colors.dark.border}`,
                                                    background: 'transparent',
                                                    cursor: 'pointer',
                                                    accentColor: theme.colors.twitterBlue
                                                }}
                                            />
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Lead
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Stats
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Platform
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Campaign
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Collected
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {filteredLeads.map((lead) => (
                                        <tr key={lead.id} className="hover:bg-gray-50">
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedLeads.includes(lead.id)}
                                                    onChange={(e) => {
                                                        if (e.target.checked) {
                                                            setSelectedLeads([...selectedLeads, lead.id]);
                                                        } else {
                                                            setSelectedLeads(selectedLeads.filter(id => id !== lead.id));
                                                        }
                                                    }}
                                                    style={{
                                                        width: '16px',
                                                        height: '16px',
                                                        borderRadius: theme.borderRadius.sm,
                                                        border: `2px solid ${theme.colors.dark.border}`,
                                                        background: 'transparent',
                                                        cursor: 'pointer',
                                                        accentColor: theme.colors.twitterBlue
                                                    }}
                                                />
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div className="flex items-center">
                                                    <div className="flex-shrink-0 h-10 w-10">
                                                        <img 
                                                            className="h-10 w-10 rounded-full" 
                                                            src={lead.profile_pic_url || '/default-avatar.png'} 
                                                            alt=""
                                                            onError={(e) => {
                                                                e.currentTarget.src = '/default-avatar.png';
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="ml-4">
                                                        <div className="text-sm font-medium text-gray-900 flex items-center">
                                                            @{lead.username}
                                                            {lead.is_verified && (
                                                                <CheckCircle className="h-4 w-4 text-blue-600 ml-1" />
                                                            )}
                                                        </div>
                                                        <div className="text-sm text-gray-500">{lead.full_name}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                                <div className="space-y-1">
                                                    <div className="text-xs">
                                                        {lead.follower_count.toLocaleString()} followers
                                                    </div>
                                                    <div className="text-xs text-gray-500">
                                                        {lead.following_count.toLocaleString()} following
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <PlatformBadge platform={lead.platform} size="sm" />
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                                {lead.campaign_name}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {formatDate(lead.collected_at)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            </div>
                        )}
                    </Card>
                )}
            </Card>

            {/* Campaign Details Modal */}
            {showDetails && selectedCampaign && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
                    <div className="relative top-10 mx-auto p-5 border w-full max-w-4xl shadow-lg rounded-md bg-white mb-10">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold text-gray-900">Campaign Details</h2>
                            <button 
                                onClick={() => setShowDetails(false)} 
                                className="text-gray-400 hover:text-gray-600"
                            >
                                ×
                            </button>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            <div className="lg:col-span-2 space-y-6">
                                <div className="bg-gray-50 p-6 rounded-lg">
                                    <h3 className="text-lg font-medium text-gray-900 mb-4">Campaign Information</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-500">Name</label>
                                            <p className="text-sm text-gray-900">{selectedCampaign.name}</p>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-500">Status</label>
                                            <div className="flex items-center mt-1">
                                                {getStatusIcon(selectedCampaign.status)}
                                                <span className="ml-1 text-sm text-gray-900 capitalize">{selectedCampaign.status}</span>
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-500">Platform</label>
                                            <p className="text-sm text-gray-900">{selectedCampaign.platform_display_name}</p>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-500">Account</label>
                                            <p className="text-sm text-gray-900">@{selectedCampaign.account_username}</p>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-500">Source</label>
                                            <p className="text-sm text-gray-900">
                                                {selectedCampaign.source_type} from @{selectedCampaign.source_value}
                                            </p>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-500">Target Count</label>
                                            <p className="text-sm text-gray-900">{selectedCampaign.target_count.toLocaleString()}</p>
                                        </div>
                                    </div>
                                </div>

                                {selectedCampaign.error_message && (
                                    <div className="bg-red-50 p-6 rounded-lg">
                                        <h3 className="text-lg font-medium text-red-900 mb-2 flex items-center">
                                            <AlertTriangle className="h-5 w-5 mr-2" />
                                            Error Details
                                        </h3>
                                        <p className="text-sm text-red-800">{selectedCampaign.error_message}</p>
                                    </div>
                                )}
                            </div>

                            <div className="space-y-6">
                                <div className="bg-blue-50 p-6 rounded-lg">
                                    <h3 className="text-lg font-medium text-gray-900 mb-4">Progress</h3>
                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-500">Collected</label>
                                            <p className="text-2xl font-bold text-gray-900">{selectedCampaign.collected_count}</p>
                                            <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                                                <div 
                                                    className="bg-blue-600 h-2 rounded-full" 
                                                    style={{ width: `${calculateProgress(selectedCampaign.collected_count, selectedCampaign.target_count)}%` }}
                                                ></div>
                                            </div>
                                        </div>
                                        
                                        {selectedCampaign.progress && (
                                            <>
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-500">Pages</label>
                                                    <p className="text-lg font-bold text-gray-900">
                                                        {selectedCampaign.progress.current_page} / {selectedCampaign.progress.total_pages}
                                                    </p>
                                                </div>
                                                
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-500">Success Rate</label>
                                                    <p className="text-lg font-bold text-gray-900">
                                                        {selectedCampaign.progress.success_rate.toFixed(1)}%
                                                    </p>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </div>

                                <div className="bg-gray-50 p-6 rounded-lg">
                                    <h3 className="text-lg font-medium text-gray-900 mb-4">Timeline</h3>
                                    <div className="space-y-3">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-500">Created</label>
                                            <p className="text-sm text-gray-900">{formatDate(selectedCampaign.created_at)}</p>
                                        </div>
                                        {selectedCampaign.started_at && (
                                            <div>
                                                <label className="block text-sm font-medium text-gray-500">Started</label>
                                                <p className="text-sm text-gray-900">{formatDate(selectedCampaign.started_at)}</p>
                                            </div>
                                        )}
                                        {selectedCampaign.completed_at && (
                                            <div>
                                                <label className="block text-sm font-medium text-gray-500">Completed</label>
                                                <p className="text-sm text-gray-900">{formatDate(selectedCampaign.completed_at)}</p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* New Campaign Modal */}
            <NewCampaignModal
                isOpen={showNewCampaign}
                onClose={() => setShowNewCampaign(false)}
                onSuccess={fetchData}
            />

            {/* Add to Contact List Modal */}
            <AddToContactListModal
                isOpen={showAddToContactList}
                onClose={() => setShowAddToContactList(false)}
                selectedLeadIds={selectedLeads}
                scrapingCampaignId={undefined}
                onSuccess={() => {
                    setSelectedLeads([]);
                    setShowAddToContactList(false);
                }}
            />
        </div>
    );
};

// New Campaign Modal Component
const NewCampaignModal: React.FC<{ isOpen: boolean; onClose: () => void; onSuccess: () => void }> = ({ isOpen, onClose, onSuccess }) => {
    const [formData, setFormData] = useState({
        name: '',
        platform: '',
        account_id: '',
        source_type: 'followers',
        source_value: '',
        target_count: 100,
        filters: {
            min_followers: 0,
            max_followers: null,
            verified_only: false,
            has_bio: false,
            exclude_business: false
        }
    });
    const [accounts, setAccounts] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (isOpen) {
            fetchAccounts();
        }
    }, [isOpen]);

    const fetchAccounts = async () => {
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
                setAccounts(accountsData.filter((acc: any) => acc.status === 'active'));
            }
        } catch (error) {
            console.error('Error fetching accounts:', error);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            // Transform form data to match backend API expectations
            const campaignPayload = {
                name: formData.name,
                account_id: formData.account_id,
                sources: {
                    type: formData.source_type,
                    value: formData.source_value
                },
                target_count: formData.target_count,
                filters: formData.filters
            };

            const response = await fetch(`${API_BASE_URL}/lead-scraping/campaigns`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(campaignPayload)
            });

            if (response.ok) {
                onSuccess();
                onClose();
            } else {
                const error = await response.json();
                alert(`Failed to create campaign: ${error.error || 'Unknown error'}`);
            }
        } catch (error) {
            console.error('Error creating campaign:', error);
            alert('Failed to create campaign. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const selectedAccount = accounts.find(acc => acc.id === formData.account_id);

    const selectStyle = {
        width: '100%',
        padding: theme.spacing.sm,
        fontSize: theme.typography.fontSize.sm,
        fontFamily: theme.typography.fontFamily.primary,
        color: theme.colors.dark.textPrimary,
        background: theme.colors.dark.surface,
        border: `2px solid ${theme.colors.dark.border}`,
        borderRadius: theme.borderRadius.md,
        outline: 'none',
        transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
    };

    const numberInputStyle = {
        width: '100%',
        padding: theme.spacing.sm,
        fontSize: theme.typography.fontSize.sm,
        fontFamily: theme.typography.fontFamily.primary,
        color: theme.colors.dark.textPrimary,
        background: theme.colors.dark.surface,
        border: `2px solid ${theme.colors.dark.border}`,
        borderRadius: theme.borderRadius.md,
        outline: 'none',
        transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
    };

    const checkboxStyle = {
        width: '16px',
        height: '16px',
        borderRadius: theme.borderRadius.sm,
        border: `2px solid ${theme.colors.dark.border}`,
        background: 'transparent',
        cursor: 'pointer',
        accentColor: theme.colors.twitterBlue,
    };

    const helperTextStyle = {
        fontSize: theme.typography.fontSize.xs,
        color: theme.colors.dark.textMuted,
        marginTop: theme.spacing.xs,
    };

    const sectionStyle = {
        borderTop: `1px solid ${theme.colors.dark.border}`,
        paddingTop: theme.spacing.lg,
        marginTop: theme.spacing.lg,
    };

    const sectionHeaderStyle = {
        fontSize: theme.typography.fontSize.lg,
        fontWeight: theme.typography.fontWeight.semibold,
        color: theme.colors.dark.textPrimary,
        marginBottom: theme.spacing.md,
    };

    const errorTextStyle = {
        fontSize: theme.typography.fontSize.sm,
        color: theme.colors.errorRed,
        marginTop: theme.spacing.xs,
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Create New Scraping Campaign"
            size="xl"
        >
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.lg }}>
                {/* Basic Information */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.md }}>
                    <Input
                        label="Campaign Name"
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="e.g., Tech Startup Founders"
                    />

                    <div>
                        <label style={{ 
                            display: 'block', 
                            fontSize: theme.typography.fontSize.sm,
                            fontWeight: theme.typography.fontWeight.medium,
                            color: theme.colors.dark.textSecondary,
                            marginBottom: theme.spacing.xs
                        }}>
                            Social Media Account
                        </label>
                        <select
                            required
                            value={formData.account_id}
                            onChange={(e) => {
                                const account = accounts.find(acc => acc.id === e.target.value);
                                setFormData({ 
                                    ...formData, 
                                    account_id: e.target.value,
                                    platform: account?.platform || ''
                                });
                            }}
                            style={selectStyle}
                            onFocus={(e) => {
                                e.currentTarget.style.borderColor = theme.colors.twitterBlue;
                                e.currentTarget.style.boxShadow = `0 0 0 3px rgba(29, 155, 240, 0.1)`;
                            }}
                            onBlur={(e) => {
                                e.currentTarget.style.borderColor = theme.colors.dark.border;
                                e.currentTarget.style.boxShadow = 'none';
                            }}
                        >
                            <option value="">Select an account</option>
                            {accounts.map(account => (
                                <option key={account.id} value={account.id}>
                                    @{account.username} ({account.platform_display_name})
                                </option>
                            ))}
                        </select>
                        {accounts.length === 0 && (
                            <p style={errorTextStyle}>
                                No active accounts found. Please add and verify a social media account first.
                            </p>
                        )}
                    </div>
                </div>

                {/* Source Configuration */}
                <div style={sectionStyle}>
                    <h3 style={sectionHeaderStyle}>Lead Source</h3>
                    
                    <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.md }}>
                        <div>
                            <label style={{ 
                                display: 'block', 
                                fontSize: theme.typography.fontSize.sm,
                                fontWeight: theme.typography.fontWeight.medium,
                                color: theme.colors.dark.textSecondary,
                                marginBottom: theme.spacing.xs
                            }}>
                                Scraping Method
                            </label>
                            <select
                                value={formData.source_type}
                                onChange={(e) => setFormData({ ...formData, source_type: e.target.value })}
                                style={selectStyle}
                                onFocus={(e) => {
                                    e.currentTarget.style.borderColor = theme.colors.twitterBlue;
                                    e.currentTarget.style.boxShadow = `0 0 0 3px rgba(29, 155, 240, 0.1)`;
                                }}
                                onBlur={(e) => {
                                    e.currentTarget.style.borderColor = theme.colors.dark.border;
                                    e.currentTarget.style.boxShadow = 'none';
                                }}
                            >
                                <option value="followers">Followers of an account</option>
                                <option value="following">Following of an account</option>
                                <option value="hashtag">Hashtag posts</option>
                                <option value="keyword">Keyword search</option>
                            </select>
                        </div>

                        <div>
                            <Input
                                label={formData.source_type === 'hashtag' ? 'Hashtag' : 
                                       formData.source_type === 'keyword' ? 'Keyword' :
                                       'Target Username'}
                                type="text"
                                required
                                value={formData.source_value}
                                onChange={(e) => setFormData({ ...formData, source_value: e.target.value })}
                                placeholder={
                                    formData.source_type === 'hashtag' ? 'startup' :
                                    formData.source_type === 'keyword' ? 'entrepreneur' :
                                    'elonmusk'
                                }
                            />
                            <p style={helperTextStyle}>
                                {formData.source_type === 'hashtag' ? 'Enter without #' :
                                 formData.source_type === 'keyword' ? 'Search term to find relevant users' :
                                 'Enter without @ symbol'}
                            </p>
                        </div>

                        <div>
                            <label style={{ 
                                display: 'block', 
                                fontSize: theme.typography.fontSize.sm,
                                fontWeight: theme.typography.fontWeight.medium,
                                color: theme.colors.dark.textSecondary,
                                marginBottom: theme.spacing.xs
                            }}>
                                Target Count
                            </label>
                            <input
                                type="number"
                                min="1"
                                max="10000"
                                required
                                value={formData.target_count}
                                onChange={(e) => setFormData({ ...formData, target_count: parseInt(e.target.value) || 100 })}
                                style={numberInputStyle}
                                onFocus={(e) => {
                                    e.currentTarget.style.borderColor = theme.colors.twitterBlue;
                                    e.currentTarget.style.boxShadow = `0 0 0 3px rgba(29, 155, 240, 0.1)`;
                                }}
                                onBlur={(e) => {
                                    e.currentTarget.style.borderColor = theme.colors.dark.border;
                                    e.currentTarget.style.boxShadow = 'none';
                                }}
                            />
                            <p style={helperTextStyle}>
                                Maximum number of leads to collect (1-10,000)
                            </p>
                        </div>
                    </div>
                </div>

                {/* Filters */}
                <div style={sectionStyle}>
                    <h3 style={sectionHeaderStyle}>Filters (Optional)</h3>
                    
                    <div style={{ 
                        display: 'grid', 
                        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                        gap: theme.spacing.md,
                        marginBottom: theme.spacing.md
                    }}>
                        <div>
                            <label style={{ 
                                display: 'block', 
                                fontSize: theme.typography.fontSize.sm,
                                fontWeight: theme.typography.fontWeight.medium,
                                color: theme.colors.dark.textSecondary,
                                marginBottom: theme.spacing.xs
                            }}>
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
                                style={numberInputStyle}
                                onFocus={(e) => {
                                    e.currentTarget.style.borderColor = theme.colors.twitterBlue;
                                    e.currentTarget.style.boxShadow = `0 0 0 3px rgba(29, 155, 240, 0.1)`;
                                }}
                                onBlur={(e) => {
                                    e.currentTarget.style.borderColor = theme.colors.dark.border;
                                    e.currentTarget.style.boxShadow = 'none';
                                }}
                            />
                        </div>

                        <div>
                            <label style={{ 
                                display: 'block', 
                                fontSize: theme.typography.fontSize.sm,
                                fontWeight: theme.typography.fontWeight.medium,
                                color: theme.colors.dark.textSecondary,
                                marginBottom: theme.spacing.xs
                            }}>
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
                                style={numberInputStyle}
                                onFocus={(e) => {
                                    e.currentTarget.style.borderColor = theme.colors.twitterBlue;
                                    e.currentTarget.style.boxShadow = `0 0 0 3px rgba(29, 155, 240, 0.1)`;
                                }}
                                onBlur={(e) => {
                                    e.currentTarget.style.borderColor = theme.colors.dark.border;
                                    e.currentTarget.style.boxShadow = 'none';
                                }}
                            />
                        </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.sm }}>
                        <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                            <input
                                type="checkbox"
                                checked={formData.filters.verified_only}
                                onChange={(e) => setFormData({
                                    ...formData,
                                    filters: { ...formData.filters, verified_only: e.target.checked }
                                })}
                                style={checkboxStyle}
                            />
                            <span style={{ 
                                marginLeft: theme.spacing.sm, 
                                fontSize: theme.typography.fontSize.sm,
                                color: theme.colors.dark.textPrimary
                            }}>
                                Verified accounts only
                            </span>
                        </label>

                        <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                            <input
                                type="checkbox"
                                checked={formData.filters.has_bio}
                                onChange={(e) => setFormData({
                                    ...formData,
                                    filters: { ...formData.filters, has_bio: e.target.checked }
                                })}
                                style={checkboxStyle}
                            />
                            <span style={{ 
                                marginLeft: theme.spacing.sm, 
                                fontSize: theme.typography.fontSize.sm,
                                color: theme.colors.dark.textPrimary
                            }}>
                                Must have bio/description
                            </span>
                        </label>

                        <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                            <input
                                type="checkbox"
                                checked={formData.filters.exclude_business}
                                onChange={(e) => setFormData({
                                    ...formData,
                                    filters: { ...formData.filters, exclude_business: e.target.checked }
                                })}
                                style={checkboxStyle}
                            />
                            <span style={{ 
                                marginLeft: theme.spacing.sm, 
                                fontSize: theme.typography.fontSize.sm,
                                color: theme.colors.dark.textPrimary
                            }}>
                                Exclude business accounts
                            </span>
                        </label>
                    </div>
                </div>

                {/* Submit */}
                <div style={sectionStyle}>
                    <div style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: theme.spacing.md
                    }}>
                        <div style={{ 
                            fontSize: theme.typography.fontSize.sm,
                            color: theme.colors.dark.textSecondary
                        }}>
                            Campaign will be created in <strong style={{ color: theme.colors.dark.textPrimary }}>pending</strong> status
                        </div>
                        <div style={{ display: 'flex', gap: theme.spacing.sm }}>
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={onClose}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                variant="primary"
                                loading={loading}
                                disabled={accounts.length === 0}
                            >
                                Create Campaign
                            </Button>
                        </div>
                    </div>
                </div>
            </form>
        </Modal>
    );
};

export default LeadScrapingManager;