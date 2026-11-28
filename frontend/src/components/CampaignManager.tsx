import React, { useState, useEffect } from 'react';
import {
    Play,
    Pause,
    Square,
    Edit3,
    Trash2,
    Eye,
    Download,
    RefreshCw,
    Clock,
    Users,
    MessageSquare,
    TrendingUp,
    AlertCircle,
    CheckCircle,
    XCircle,
    Calendar,
    Target,
    Activity,
    BarChart3,
    Filter,
    Search,
    ChevronDown,
    ChevronUp,
    MoreHorizontal,
    Copy,
    Settings,
    Plus
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { API_BASE_URL } from '../config/api';
import { 
    fetchUserCampaigns, 
    fetchCampaignStats, 
    updateCampaignStatus, 
    deleteCampaign, 
    exportCampaignData as exportSupabaseCampaignData
} from '../utils/campaignQueries';
import FullPageCampaignCreator from './FullPageCampaignCreator';

// Premium UI Components
import { 
    Button, 
    Card, 
    StatsCard,
    TopBar, 
    LoadingSpinner,
    StatusBadge,
    PlatformBadge,
    Input
} from './ui';
import { theme } from '../config/theme';

interface Campaign {
    id: string;
    name: string;
    status: 'active' | 'paused' | 'completed' | 'failed';
    platform_name: string;
    platform_display_name: string;
    account_username: string;
    target_count: number;
    collected_leads: number;
    sent_messages: number;
    replies: number;
    lead_source_type: string;
    lead_source_value: string;
    created_at: string;
    updated_at: string;
    last_activity?: string;
    filters?: any;
    sequences?: any;
    schedule?: any;
    metrics?: {
        reply_rate: number;
        open_rate: number;
        click_rate: number;
        conversion_rate: number;
        daily_sent: number;
        daily_limit: number;
    };
}

interface CampaignStats {
    total_campaigns: number;
    active_campaigns: number;
    total_leads: number;
    total_messages: number;
    total_replies: number;
    avg_reply_rate: number;
}

interface CampaignManagerProps {
    onCreateCampaign?: () => void;
}

const CampaignManager: React.FC<CampaignManagerProps> = ({ onCreateCampaign }) => {
    const [campaigns, setCampaigns] = useState<Campaign[]>([]);
    const [stats, setStats] = useState<CampaignStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);
    const [showDetails, setShowDetails] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [platformFilter, setPlatformFilter] = useState('all');
    const [sortBy, setSortBy] = useState('created_at');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
    const [showActions, setShowActions] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);
    const [showCampaignCreator, setShowCampaignCreator] = useState(false);

    useEffect(() => {
        fetchCampaigns();
        fetchStats();
        // Auto-refresh every 30 seconds
        const interval = setInterval(() => {
            fetchCampaigns();
            fetchStats();
        }, 30000);
        return () => clearInterval(interval);
    }, []);

    const fetchCampaigns = async () => {
        try {
            const campaigns = await fetchUserCampaigns();
            // Transform Supabase data to match component interface
            const transformedCampaigns = campaigns.map(campaign => ({
                id: campaign.id,
                name: campaign.name,
                status: campaign.status as 'active' | 'paused' | 'completed' | 'failed',
                platform_name: campaign.platform?.name || '',
                platform_display_name: campaign.platform?.display_name || '',
                account_username: campaign.social_account?.username || '',
                target_count: campaign.target_count,
                collected_leads: 0, // This would need to be calculated from campaign_leads
                sent_messages: campaign.messages_sent,
                replies: campaign.response_count,
                lead_source_type: campaign.lead_source_type || '',
                lead_source_value: '', // This would need to be extracted from lead_sources
                created_at: campaign.created_at,
                updated_at: campaign.updated_at,
                filters: campaign.filters,
                sequences: campaign.sequences,
                schedule: campaign.schedule
            }));
            setCampaigns(transformedCampaigns);
        } catch (error) {
            console.error('Error fetching campaigns:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchStats = async () => {
        try {
            const supabaseStats = await fetchCampaignStats();
            // Transform to match component interface
            const transformedStats: CampaignStats = {
                total_campaigns: supabaseStats.totalCampaigns,
                active_campaigns: supabaseStats.activeCampaigns,
                total_leads: 0, // This would need to be calculated from campaign_leads
                total_messages: supabaseStats.totalMessagesSent,
                total_replies: supabaseStats.totalResponses,
                avg_reply_rate: supabaseStats.averageResponseRate
            };
            setStats(transformedStats);
        } catch (error) {
            console.error('Error fetching stats:', error);
        }
    };

    const handleCampaignAction = async (campaignId: string, action: 'pause' | 'resume' | 'stop' | 'delete') => {
        try {
            if (action === 'delete') {
                await deleteCampaign(campaignId);
                setCampaigns(campaigns.filter(c => c.id !== campaignId));
            } else {
                let status: string;
                switch (action) {
                    case 'pause':
                        status = 'paused';
                        break;
                    case 'resume':
                        status = 'active';
                        break;
                    case 'stop':
                        status = 'completed';
                        break;
                    default:
                        return;
                }
                await updateCampaignStatus(campaignId, status);
                await fetchCampaigns();
            }
            await fetchStats();
            setShowActions(null);
        } catch (error) {
            console.error(`Error ${action} campaign:`, error);
            alert(`Failed to ${action} campaign. Please try again.`);
        }
    };

    const handleRefresh = async () => {
        setRefreshing(true);
        await Promise.all([fetchCampaigns(), fetchStats()]);
        setRefreshing(false);
    };

    const exportCampaignData = async (campaignId: string) => {
        try {
            const data = await exportSupabaseCampaignData(campaignId);
            
            // Convert to CSV format
            const headers = ['Campaign Name', 'Lead Username', 'Status', 'Message Sent', 'Sent At', 'Response'];
            const csvContent = [
                headers.join(','),
                ...data.dm_logs.map((log: any) => [
                    `"${data.name}"`,
                    `"${log.target_username}"`,
                    `"${log.status}"`,
                    `"${log.message_sent?.replace(/"/g, '""') || ''}"`,
                    `"${log.sent_at}"`,
                    `"${log.error_message || 'Success'}"`
                ].join(','))
            ].join('\n');
            
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `campaign-${campaignId}-data.csv`;
            a.click();
            window.URL.revokeObjectURL(url);
        } catch (error) {
            console.error('Error exporting campaign data:', error);
        }
    };

    const filteredCampaigns = campaigns.filter(campaign => {
        const matchesSearch = campaign.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                             campaign.account_username.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesStatus = statusFilter === 'all' || campaign.status === statusFilter;
        const matchesPlatform = platformFilter === 'all' || campaign.platform_name === platformFilter;
        
        return matchesSearch && matchesStatus && matchesPlatform;
    }).sort((a, b) => {
        const aValue = a[sortBy as keyof Campaign];
        const bValue = b[sortBy as keyof Campaign];
        
        if (sortOrder === 'asc') {
            return aValue > bValue ? 1 : -1;
        }
        return aValue < bValue ? 1 : -1;
    });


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

    const platforms = [...new Set(campaigns.map(c => c.platform_name))];

    const handleCampaignCreatorBack = () => {
        setShowCampaignCreator(false);
    };

    const handleCampaignCreatorSuccess = (campaign: any) => {
        setShowCampaignCreator(false);
        fetchCampaigns();
        fetchStats();
    };

    if (showCampaignCreator) {
        return (
            <FullPageCampaignCreator
                onBack={handleCampaignCreatorBack}
                onSuccess={handleCampaignCreatorSuccess}
            />
        );
    }

    if (loading) {
        return (
            <LoadingSpinner
                size="lg"
                message="Loading campaigns..."
            />
        );
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.md }}>
            {/* Stats Overview */}
            {stats && (
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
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
                        icon={<Activity size={20} />}
                        color={theme.colors.successGreen}
                    />
                    <StatsCard
                        title="Total Leads"
                        value={stats.total_leads.toLocaleString()}
                        icon={<Users size={20} />}
                        color={theme.colors.twitterBlue}
                    />
                    <StatsCard
                        title="Messages Sent"
                        value={stats.total_messages.toLocaleString()}
                        icon={<MessageSquare size={20} />}
                        color={theme.colors.twitterBlue}
                    />
                    <StatsCard
                        title="Replies"
                        value={stats.total_replies.toLocaleString()}
                        icon={<TrendingUp size={20} />}
                        color={theme.colors.successGreen}
                    />
                    <StatsCard
                        title="Reply Rate"
                        value={`${stats.avg_reply_rate.toFixed(1)}%`}
                        icon={<BarChart3 size={20} />}
                        color={theme.colors.warningYellow}
                    />
                </div>
            )}

            {/* Filters and Search */}
            <Card variant="glass">
                <div style={{ 
                    display: 'flex', 
                    flexDirection: 'column', 
                    gap: theme.spacing.md,
                    [`@media (min-width: ${theme.breakpoints.md})`]: {
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between'
                    }
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: theme.spacing.sm, flexWrap: 'wrap' }}>
                        <Input
                            variant="search"
                            placeholder="Search campaigns..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            style={{ minWidth: '200px' }}
                        />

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
                                transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
                            }}
                        >
                            <option value="all">All Statuses</option>
                            <option value="active">Active</option>
                            <option value="paused">Paused</option>
                            <option value="completed">Completed</option>
                            <option value="failed">Failed</option>
                        </select>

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
                                transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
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
                        <Button
                            variant="secondary"
                            onClick={handleRefresh}
                            loading={refreshing}
                            leftIcon={<RefreshCw size={16} />}
                        >
                            Refresh
                        </Button>
                        <Button
                            variant="primary"
                            onClick={() => setShowCampaignCreator(true)}
                            leftIcon={<Plus size={16} />}
                        >
                            Create Campaign
                        </Button>
                    </div>
                </div>
            </Card>

            {/* Campaign List */}
            {filteredCampaigns.length === 0 ? (
                <Card variant="glass" padding="lg">
                    <div style={{ textAlign: 'center', padding: theme.spacing.lg }}>
                        <Target size={48} color={theme.colors.dark.textMuted} style={{ marginBottom: theme.spacing.sm }} />
                        <h3 style={{ fontSize: theme.typography.fontSize.lg, fontWeight: theme.typography.fontWeight.medium, color: theme.colors.dark.textPrimary, marginBottom: theme.spacing.xs }}>
                            No campaigns found
                        </h3>
                        <p style={{ fontSize: theme.typography.fontSize.sm, color: theme.colors.dark.textSecondary }}>
                            {campaigns.length === 0 
                                ? "Create your first campaign to get started."
                                : "Try adjusting your search or filters."
                            }
                        </p>
                    </div>
                </Card>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.sm }}>
                    {filteredCampaigns.map((campaign) => (
                        <Card key={campaign.id} variant="glass" hover>
                            <div style={{ 
                                display: 'flex', 
                                alignItems: 'center', 
                                justifyContent: 'space-between',
                                gap: theme.spacing.md 
                            }}>
                                {/* Campaign Info */}
                                <div style={{ flex: '1 1 300px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: theme.spacing.sm, marginBottom: theme.spacing.xs }}>
                                        <h3 style={{ 
                                            fontSize: theme.typography.fontSize.base, 
                                            fontWeight: theme.typography.fontWeight.semibold, 
                                            color: theme.colors.dark.textPrimary 
                                        }}>
                                            {campaign.name}
                                        </h3>
                                        <StatusBadge status={campaign.status as any} />
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: theme.spacing.sm, flexWrap: 'wrap' }}>
                                        <PlatformBadge platform={campaign.platform_name} size="sm" />
                                        <span style={{ fontSize: theme.typography.fontSize.sm, color: theme.colors.dark.textSecondary }}>
                                            @{campaign.account_username}
                                        </span>
                                        <span style={{ fontSize: theme.typography.fontSize.xs, color: theme.colors.dark.textMuted }}>
                                            {campaign.lead_source_type} from @{campaign.lead_source_value}
                                        </span>
                                    </div>
                                </div>

                                {/* Progress */}
                                <div style={{ flex: '0 1 200px', minWidth: '150px' }}>
                                    <div style={{ marginBottom: theme.spacing.xs }}>
                                        <div style={{ 
                                            width: '100%', 
                                            height: '6px', 
                                            backgroundColor: theme.colors.dark.border, 
                                            borderRadius: theme.borderRadius.full,
                                            overflow: 'hidden'
                                        }}>
                                            <div 
                                                style={{ 
                                                    height: '100%', 
                                                    backgroundColor: theme.colors.twitterBlue,
                                                    width: `${calculateProgress(campaign.collected_leads, campaign.target_count)}%`,
                                                    borderRadius: theme.borderRadius.full,
                                                    transition: `width ${theme.animation.duration.normal} ${theme.animation.easing.easeInOut}`
                                                }}
                                            />
                                        </div>
                                    </div>
                                    <div style={{ fontSize: theme.typography.fontSize.xs, color: theme.colors.dark.textMuted }}>
                                        {campaign.collected_leads} / {campaign.target_count} leads
                                    </div>
                                </div>

                                {/* Metrics */}
                                <div style={{ flex: '0 1 150px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <MessageSquare size={12} color={theme.colors.twitterBlue} />
                                        <span style={{ fontSize: theme.typography.fontSize.xs, color: theme.colors.dark.textSecondary }}>
                                            {campaign.sent_messages} sent
                                        </span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <TrendingUp size={12} color={theme.colors.successGreen} />
                                        <span style={{ fontSize: theme.typography.fontSize.xs, color: theme.colors.dark.textSecondary }}>
                                            {campaign.replies} replies
                                        </span>
                                    </div>
                                    {campaign.metrics && (
                                        <div style={{ fontSize: theme.typography.fontSize.xs, color: theme.colors.dark.textMuted }}>
                                            {campaign.metrics.reply_rate.toFixed(1)}% reply rate
                                        </div>
                                    )}
                                </div>

                                {/* Last Activity */}
                                <div style={{ flex: '0 1 120px', fontSize: theme.typography.fontSize.xs, color: theme.colors.dark.textMuted }}>
                                    <div>{formatDate(campaign.updated_at)}</div>
                                    {campaign.last_activity && (
                                        <div style={{ color: theme.colors.dark.textMuted }}>
                                            {formatDate(campaign.last_activity)}
                                        </div>
                                    )}
                                </div>

                                {/* Actions */}
                                <div style={{ flex: '0 0 auto', position: 'relative' }}>
                                    <button
                                        onClick={() => setShowActions(showActions === campaign.id ? null : campaign.id)}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            width: '32px',
                                            height: '32px',
                                            borderRadius: theme.borderRadius.full,
                                            border: 'none',
                                            background: 'transparent',
                                            color: theme.colors.dark.textMuted,
                                            cursor: 'pointer',
                                            transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
                                        }}
                                        onMouseEnter={(e) => {
                                            e.currentTarget.style.backgroundColor = theme.colors.dark.surfaceElevated;
                                            e.currentTarget.style.color = theme.colors.dark.textPrimary;
                                        }}
                                        onMouseLeave={(e) => {
                                            e.currentTarget.style.backgroundColor = 'transparent';
                                            e.currentTarget.style.color = theme.colors.dark.textMuted;
                                        }}
                                    >
                                        <MoreHorizontal size={16} />
                                    </button>

                                    {showActions === campaign.id && (
                                        <div style={{
                                            position: 'absolute',
                                            right: 0,
                                            top: '100%',
                                            marginTop: theme.spacing.xs,
                                            width: '200px',
                                            background: theme.colors.dark.surface,
                                            border: `1px solid ${theme.colors.dark.border}`,
                                            borderRadius: theme.borderRadius.lg,
                                            boxShadow: theme.shadows.xl,
                                            zIndex: 10,
                                            overflow: 'hidden'
                                        }}>
                                            <div style={{ padding: theme.spacing.xs }}>
                                                {/* Action buttons with premium styling */}
                                                <Button
                                                    variant="ghost"
                                                    leftIcon={<Eye size={16} />}
                                                    onClick={() => {
                                                        setSelectedCampaign(campaign);
                                                        setShowDetails(true);
                                                        setShowActions(null);
                                                    }}
                                                    style={{ width: '100%', justifyContent: 'flex-start', marginBottom: theme.spacing.xs }}
                                                >
                                                    View Details
                                                </Button>

                                                {campaign.status === 'active' && (
                                                    <Button
                                                        variant="ghost"
                                                        leftIcon={<Pause size={16} />}
                                                        onClick={() => handleCampaignAction(campaign.id, 'pause')}
                                                        style={{ width: '100%', justifyContent: 'flex-start', marginBottom: theme.spacing.xs }}
                                                    >
                                                        Pause Campaign
                                                    </Button>
                                                )}

                                                {campaign.status === 'paused' && (
                                                    <Button
                                                        variant="ghost"
                                                        leftIcon={<Play size={16} />}
                                                        onClick={() => handleCampaignAction(campaign.id, 'resume')}
                                                        style={{ width: '100%', justifyContent: 'flex-start', marginBottom: theme.spacing.xs }}
                                                    >
                                                        Resume Campaign
                                                    </Button>
                                                )}

                                                {(campaign.status === 'active' || campaign.status === 'paused') && (
                                                    <Button
                                                        variant="ghost"
                                                        leftIcon={<Square size={16} />}
                                                        onClick={() => handleCampaignAction(campaign.id, 'stop')}
                                                        style={{ width: '100%', justifyContent: 'flex-start', marginBottom: theme.spacing.xs }}
                                                    >
                                                        Stop Campaign
                                                    </Button>
                                                )}

                                                <Button
                                                    variant="ghost"
                                                    leftIcon={<Download size={16} />}
                                                    onClick={() => {
                                                        exportCampaignData(campaign.id);
                                                        setShowActions(null);
                                                    }}
                                                    style={{ width: '100%', justifyContent: 'flex-start', marginBottom: theme.spacing.sm }}
                                                >
                                                    Export Data
                                                </Button>

                                                <div style={{ 
                                                    height: '1px', 
                                                    backgroundColor: theme.colors.dark.border, 
                                                    margin: `${theme.spacing.xs} 0`
                                                }} />

                                                <Button
                                                    variant="danger"
                                                    leftIcon={<Trash2 size={16} />}
                                                    onClick={() => {
                                                        if (confirm('Are you sure you want to delete this campaign? This action cannot be undone.')) {
                                                            handleCampaignAction(campaign.id, 'delete');
                                                        }
                                                    }}
                                                    style={{ width: '100%', justifyContent: 'flex-start' }}
                                                >
                                                    Delete Campaign
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </Card>
                    ))}
                </div>
            )}

            {/* Campaign Details Modal */}
            {showDetails && selectedCampaign && (
                <div style={{
                    position: 'fixed',
                    inset: 0,
                    backgroundColor: 'rgba(15, 20, 25, 0.95)',
                    backdropFilter: 'blur(20px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: theme.spacing.md,
                    zIndex: 50,
                    overflowY: 'auto',
                    animation: 'modalFadeIn 0.3s ease-out'
                }}>
                    <div style={{
                        width: '100%',
                        maxWidth: '1200px',
                        maxHeight: '90vh',
                        overflowY: 'auto',
                        transform: 'scale(1)',
                        animation: 'modalSlideUp 0.3s ease-out'
                    }}>
                        <Card variant="glass" padding="lg" style={{
                            background: `linear-gradient(135deg, ${theme.colors.dark.surface}f0 0%, ${theme.colors.dark.surfaceElevated}f0 100%)`,
                            backdropFilter: 'blur(24px)',
                            border: `1px solid ${theme.colors.twitterBlue}20`,
                            boxShadow: `0 24px 64px rgba(0, 0, 0, 0.4), 0 0 0 1px ${theme.colors.twitterBlue}10`
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: theme.spacing.lg }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: theme.spacing.sm }}>
                                    <div style={{
                                        width: '48px',
                                        height: '48px',
                                        borderRadius: theme.borderRadius.md,
                                        background: theme.colors.gradients.glass,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        border: `1px solid ${theme.colors.twitterBlue}20`
                                    }}>
                                        <Target size={24} color={theme.colors.twitterBlue} />
                                    </div>
                                    <div>
                                        <h2 style={{
                                            fontSize: theme.typography.fontSize['2xl'],
                                            fontWeight: theme.typography.fontWeight.bold,
                                            color: theme.colors.dark.textPrimary,
                                            margin: 0
                                        }}>
                                            Campaign Details
                                        </h2>
                                        <p style={{
                                            fontSize: theme.typography.fontSize.sm,
                                            color: theme.colors.dark.textSecondary,
                                            margin: 0
                                        }}>
                                            {selectedCampaign.name}
                                        </p>
                                    </div>
                                </div>
                                <button 
                                    onClick={() => setShowDetails(false)}
                                    style={{
                                        width: '40px',
                                        height: '40px',
                                        borderRadius: theme.borderRadius.full,
                                        border: `1px solid ${theme.colors.dark.border}`,
                                        background: theme.colors.dark.surface,
                                        color: theme.colors.dark.textMuted,
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontSize: '20px',
                                        fontWeight: 'bold',
                                        transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.spring}`,
                                        backdropFilter: 'blur(12px)'
                                    }}
                                    onMouseEnter={(e) => {
                                        e.currentTarget.style.background = theme.colors.errorRed;
                                        e.currentTarget.style.color = 'white';
                                        e.currentTarget.style.transform = 'scale(1.1)';
                                        e.currentTarget.style.boxShadow = `0 8px 24px ${theme.colors.errorRed}40`;
                                    }}
                                    onMouseLeave={(e) => {
                                        e.currentTarget.style.background = theme.colors.dark.surface;
                                        e.currentTarget.style.color = theme.colors.dark.textMuted;
                                        e.currentTarget.style.transform = 'scale(1)';
                                        e.currentTarget.style.boxShadow = 'none';
                                    }}
                                >
                                    ×
                                </button>
                            </div>

                            <div style={{ 
                                display: 'grid', 
                                gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                                gap: theme.spacing.lg 
                            }}>
                                {/* Campaign Info */}
                                <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.lg }}>
                                    <Card variant="elevated">
                                        <h3 style={{
                                            fontSize: theme.typography.fontSize.lg,
                                            fontWeight: theme.typography.fontWeight.medium,
                                            color: theme.colors.dark.textPrimary,
                                            marginBottom: theme.spacing.md
                                        }}>
                                            Campaign Information
                                        </h3>
                                        <div style={{ 
                                            display: 'grid', 
                                            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                                            gap: theme.spacing.md 
                                        }}>
                                            <div>
                                                <label style={{ 
                                                    display: 'block', 
                                                    fontSize: theme.typography.fontSize.sm, 
                                                    fontWeight: theme.typography.fontWeight.medium, 
                                                    color: theme.colors.dark.textMuted,
                                                    marginBottom: '4px'
                                                }}>
                                                    Name
                                                </label>
                                                <p style={{ fontSize: theme.typography.fontSize.sm, color: theme.colors.dark.textPrimary }}>
                                                    {selectedCampaign.name}
                                                </p>
                                            </div>
                                            <div>
                                                <label style={{ 
                                                    display: 'block', 
                                                    fontSize: theme.typography.fontSize.sm, 
                                                    fontWeight: theme.typography.fontWeight.medium, 
                                                    color: theme.colors.dark.textMuted,
                                                    marginBottom: '4px'
                                                }}>
                                                    Status
                                                </label>
                                                <StatusBadge status={selectedCampaign.status as any} />
                                            </div>
                                            <div>
                                                <label style={{ 
                                                    display: 'block', 
                                                    fontSize: theme.typography.fontSize.sm, 
                                                    fontWeight: theme.typography.fontWeight.medium, 
                                                    color: theme.colors.dark.textMuted,
                                                    marginBottom: '4px'
                                                }}>
                                                    Platform
                                                </label>
                                                <PlatformBadge platform={selectedCampaign.platform_name} />
                                            </div>
                                            <div>
                                                <label style={{ 
                                                    display: 'block', 
                                                    fontSize: theme.typography.fontSize.sm, 
                                                    fontWeight: theme.typography.fontWeight.medium, 
                                                    color: theme.colors.dark.textMuted,
                                                    marginBottom: '4px'
                                                }}>
                                                    Account
                                                </label>
                                                <p style={{ fontSize: theme.typography.fontSize.sm, color: theme.colors.dark.textPrimary }}>
                                                    @{selectedCampaign.account_username}
                                                </p>
                                            </div>
                                            <div>
                                                <label style={{ 
                                                    display: 'block', 
                                                    fontSize: theme.typography.fontSize.sm, 
                                                    fontWeight: theme.typography.fontWeight.medium, 
                                                    color: theme.colors.dark.textMuted,
                                                    marginBottom: '4px'
                                                }}>
                                                    Lead Source
                                                </label>
                                                <p style={{ fontSize: theme.typography.fontSize.sm, color: theme.colors.dark.textPrimary }}>
                                                    {selectedCampaign.lead_source_type} from @{selectedCampaign.lead_source_value}
                                                </p>
                                            </div>
                                            <div>
                                                <label style={{ 
                                                    display: 'block', 
                                                    fontSize: theme.typography.fontSize.sm, 
                                                    fontWeight: theme.typography.fontWeight.medium, 
                                                    color: theme.colors.dark.textMuted,
                                                    marginBottom: '4px'
                                                }}>
                                                    Target Count
                                                </label>
                                                <p style={{ fontSize: theme.typography.fontSize.sm, color: theme.colors.dark.textPrimary }}>
                                                    {selectedCampaign.target_count.toLocaleString()}
                                                </p>
                                            </div>
                                        </div>
                                    </Card>

                                    {/* Message Templates */}
                                    {selectedCampaign.sequences?.messages && (
                                        <Card variant="elevated">
                                            <h3 style={{
                                                fontSize: theme.typography.fontSize.lg,
                                                fontWeight: theme.typography.fontWeight.medium,
                                                color: theme.colors.dark.textPrimary,
                                                marginBottom: theme.spacing.md
                                            }}>
                                                Message Templates
                                            </h3>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.sm }}>
                                                {selectedCampaign.sequences.messages.map((message: string, index: number) => (
                                                    <Card key={index} variant="solid" padding="sm">
                                                        <label style={{
                                                            display: 'block',
                                                            fontSize: theme.typography.fontSize.xs,
                                                            fontWeight: theme.typography.fontWeight.medium,
                                                            color: theme.colors.dark.textMuted,
                                                            marginBottom: '4px'
                                                        }}>
                                                            Message {index + 1}
                                                        </label>
                                                        <p style={{ fontSize: theme.typography.fontSize.sm, color: theme.colors.dark.textPrimary }}>
                                                            {message}
                                                        </p>
                                                    </Card>
                                                ))}
                                            </div>
                                        </Card>
                                    )}
                                </div>

                                {/* Metrics and Stats */}
                                <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.lg }}>
                                    <Card variant="elevated">
                                        <h3 style={{
                                            fontSize: theme.typography.fontSize.lg,
                                            fontWeight: theme.typography.fontWeight.medium,
                                            color: theme.colors.dark.textPrimary,
                                            marginBottom: theme.spacing.md
                                        }}>
                                            Performance Metrics
                                        </h3>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.md }}>
                                            <StatsCard
                                                title="Leads Collected"
                                                value={selectedCampaign.collected_leads}
                                                subtitle={`${calculateProgress(selectedCampaign.collected_leads, selectedCampaign.target_count).toFixed(1)}% of target`}
                                                icon={<Users size={20} />}
                                                color={theme.colors.twitterBlue}
                                            />
                                            
                                            <StatsCard
                                                title="Messages Sent"
                                                value={selectedCampaign.sent_messages}
                                                icon={<MessageSquare size={20} />}
                                                color={theme.colors.twitterBlue}
                                            />
                                            
                                            <StatsCard
                                                title="Replies Received"
                                                value={selectedCampaign.replies}
                                                icon={<TrendingUp size={20} />}
                                                color={theme.colors.successGreen}
                                            />
                                            
                                            <StatsCard
                                                title="Reply Rate"
                                                value={`${selectedCampaign.sent_messages > 0 
                                                    ? ((selectedCampaign.replies / selectedCampaign.sent_messages) * 100).toFixed(1)
                                                    : '0'
                                                }%`}
                                                icon={<BarChart3 size={20} />}
                                                color={theme.colors.warningYellow}
                                            />
                                        </div>
                                    </Card>

                                    {/* Campaign Timeline */}
                                    <Card variant="elevated">
                                        <h3 style={{
                                            fontSize: theme.typography.fontSize.lg,
                                            fontWeight: theme.typography.fontWeight.medium,
                                            color: theme.colors.dark.textPrimary,
                                            marginBottom: theme.spacing.md
                                        }}>
                                            Timeline
                                        </h3>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.sm }}>
                                            <div>
                                                <label style={{ 
                                                    display: 'block', 
                                                    fontSize: theme.typography.fontSize.sm, 
                                                    fontWeight: theme.typography.fontWeight.medium, 
                                                    color: theme.colors.dark.textMuted,
                                                    marginBottom: '4px'
                                                }}>
                                                    Created
                                                </label>
                                                <p style={{ fontSize: theme.typography.fontSize.sm, color: theme.colors.dark.textPrimary }}>
                                                    {formatDate(selectedCampaign.created_at)}
                                                </p>
                                            </div>
                                            <div>
                                                <label style={{ 
                                                    display: 'block', 
                                                    fontSize: theme.typography.fontSize.sm, 
                                                    fontWeight: theme.typography.fontWeight.medium, 
                                                    color: theme.colors.dark.textMuted,
                                                    marginBottom: '4px'
                                                }}>
                                                    Last Updated
                                                </label>
                                                <p style={{ fontSize: theme.typography.fontSize.sm, color: theme.colors.dark.textPrimary }}>
                                                    {formatDate(selectedCampaign.updated_at)}
                                                </p>
                                            </div>
                                            {selectedCampaign.last_activity && (
                                                <div>
                                                    <label style={{ 
                                                        display: 'block', 
                                                        fontSize: theme.typography.fontSize.sm, 
                                                        fontWeight: theme.typography.fontWeight.medium, 
                                                        color: theme.colors.dark.textMuted,
                                                        marginBottom: '4px'
                                                    }}>
                                                        Last Activity
                                                    </label>
                                                    <p style={{ fontSize: theme.typography.fontSize.sm, color: theme.colors.dark.textPrimary }}>
                                                        {formatDate(selectedCampaign.last_activity)}
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    </Card>
                                </div>
                            </div>
                        </Card>
                    </div>
                </div>
            )}

        </div>
    );
};


export default CampaignManager;