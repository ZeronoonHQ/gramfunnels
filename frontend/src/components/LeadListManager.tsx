import React, { useState, useEffect } from 'react';
import {
    Users,
    Download,
    Upload,
    Trash2,
    Search,
    Filter,
    Plus,
    Edit3,
    Tag,
    Star,
    MessageSquare,
    Eye,
    CheckCircle,
    XCircle,
    Clock,
    TrendingUp,
    UserPlus,
    UserMinus,
    Copy,
    RefreshCw,
    Grid,
    List,
    MoreHorizontal,
    FileText,
    Mail,
    Phone,
    Link,
    MapPin,
    Calendar,
    BarChart3,
    ArrowUpDown
} from 'lucide-react';
import { supabase } from '../lib/supabase';

import { API_BASE_URL } from '../config/api';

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
    TextArea
} from './ui';
import { theme } from '../config/theme';

interface Lead {
    id: string;
    username: string;
    full_name: string;
    bio: string;
    follower_count: number;
    following_count: number;
    is_verified: boolean;
    profile_pic_url: string;
    platform: string;
    collected_at: string;
    campaign_name: string;
    campaign_id: string;
    status: 'new' | 'contacted' | 'replied' | 'converted' | 'not_interested' | 'blocked';
    tags: string[];
    notes: string;
    contact_info?: {
        email?: string;
        phone?: string;
        website?: string;
        location?: string;
    };
    engagement_data?: {
        last_post_date?: string;
        avg_likes?: number;
        avg_comments?: number;
        post_frequency?: string;
    };
    conversation_history?: {
        messages_sent: number;
        messages_received: number;
        last_message_date?: string;
        reply_rate: number;
    };
    metadata?: any;
}

interface LeadList {
    id: string;
    name: string;
    description: string;
    lead_count: number;
    created_at: string;
    updated_at: string;
    is_favorite: boolean;
}

interface LeadStats {
    total_leads: number;
    new_leads: number;
    contacted_leads: number;
    replied_leads: number;
    converted_leads: number;
    avg_follower_count: number;
    platforms: Record<string, number>;
    reply_rate: number;
}

const LeadListManager = () => {
    const [leads, setLeads] = useState<Lead[]>([]);
    const [leadLists, setLeadLists] = useState<LeadList[]>([]);
    const [stats, setStats] = useState<LeadStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [viewMode, setViewMode] = useState<'grid' | 'table'>('table');
    const [selectedLeads, setSelectedLeads] = useState<string[]>([]);
    const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
    const [showLeadDetails, setShowLeadDetails] = useState(false);
    const [showBulkActions, setShowBulkActions] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [platformFilter, setPlatformFilter] = useState('all');
    const [tagFilter, setTagFilter] = useState('');
    const [sortBy, setSortBy] = useState('collected_at');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
    const [showActions, setShowActions] = useState<string | null>(null);
    const [showNewList, setShowNewList] = useState(false);
    const [newListName, setNewListName] = useState('');
    const [refreshing, setRefreshing] = useState(false);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            const headers = {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            };

            const [leadsRes, listsRes, statsRes] = await Promise.all([
                fetch(`${API_BASE_URL}/leads`, { headers }),
                fetch(`${API_BASE_URL}/lead-lists`, { headers }),
                fetch(`${API_BASE_URL}/leads/stats`, { headers })
            ]);

            if (leadsRes.ok) {
                const leadsData = await leadsRes.json();
                setLeads(leadsData);
            }

            if (listsRes.ok) {
                const listsData = await listsRes.json();
                setLeadLists(listsData);
            }

            if (statsRes.ok) {
                const statsData = await statsRes.json();
                setStats(statsData);
            }
        } catch (error) {
            console.error('Error fetching data:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateLeadStatus = async (leadId: string, status: Lead['status']) => {
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            const response = await fetch(`${API_BASE_URL}/leads/${leadId}`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ status })
            });

            if (response.ok) {
                setLeads(leads.map(lead => 
                    lead.id === leadId ? { ...lead, status } : lead
                ));
                await fetchData(); // Refresh stats
            }
        } catch (error) {
            console.error('Error updating lead status:', error);
        }
    };

    const handleBulkUpdateStatus = async (status: Lead['status']) => {
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            const response = await fetch(`${API_BASE_URL}/leads/bulk-update`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ lead_ids: selectedLeads, status })
            });

            if (response.ok) {
                await fetchData();
                setSelectedLeads([]);
                setShowBulkActions(false);
            }
        } catch (error) {
            console.error('Error bulk updating leads:', error);
        }
    };

    const handleAddTags = async (leadIds: string[], tags: string[]) => {
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            const response = await fetch(`${API_BASE_URL}/leads/add-tags`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ lead_ids: leadIds, tags })
            });

            if (response.ok) {
                await fetchData();
            }
        } catch (error) {
            console.error('Error adding tags:', error);
        }
    };

    const handleExportLeads = async (format: 'csv' | 'json' = 'csv') => {
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            const leadIds = selectedLeads.length > 0 ? selectedLeads : leads.map(l => l.id);
            
            const response = await fetch(`${API_BASE_URL}/leads/export`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ 
                    lead_ids: leadIds, 
                    format,
                    filters: {
                        search: searchTerm,
                        status: statusFilter,
                        platform: platformFilter,
                        tags: tagFilter
                    }
                })
            });

            if (response.ok) {
                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `leads-export-${new Date().toISOString().split('T')[0]}.${format}`;
                a.click();
                window.URL.revokeObjectURL(url);
            }
        } catch (error) {
            console.error('Error exporting leads:', error);
        }
    };

    const handleCreateList = async () => {
        if (!newListName.trim()) return;

        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            const response = await fetch(`${API_BASE_URL}/lead-lists`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ 
                    name: newListName,
                    lead_ids: selectedLeads 
                })
            });

            if (response.ok) {
                await fetchData();
                setNewListName('');
                setShowNewList(false);
                setSelectedLeads([]);
            }
        } catch (error) {
            console.error('Error creating list:', error);
        }
    };


    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });
    };

    const filteredLeads = leads.filter(lead => {
        const matchesSearch = lead.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
                             lead.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                             lead.bio.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesStatus = statusFilter === 'all' || lead.status === statusFilter;
        const matchesPlatform = platformFilter === 'all' || lead.platform === platformFilter;
        const matchesTags = !tagFilter || lead.tags?.some(tag => 
            tag.toLowerCase().includes(tagFilter.toLowerCase())
        );
        
        return matchesSearch && matchesStatus && matchesPlatform && matchesTags;
    }).sort((a, b) => {
        const aValue = a[sortBy as keyof Lead] as any;
        const bValue = b[sortBy as keyof Lead] as any;
        
        if (sortOrder === 'asc') {
            return aValue > bValue ? 1 : -1;
        }
        return aValue < bValue ? 1 : -1;
    });

    const platforms = [...new Set(leads.map(l => l.platform))];
    const allTags = [...new Set(leads.flatMap(l => l.tags || []))];

    if (loading) {
        return (
            <LoadingSpinner
                size="lg"
                message="Loading leads..."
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
                        title="Total Leads"
                        value={stats.total_leads.toLocaleString()}
                        icon={<Users size={20} />}
                        color={theme.colors.twitterBlue}
                    />
                    <StatsCard
                        title="New"
                        value={stats.new_leads}
                        icon={<UserPlus size={20} />}
                        color={theme.colors.successGreen}
                    />
                    <StatsCard
                        title="Contacted"
                        value={stats.contacted_leads}
                        icon={<MessageSquare size={20} />}
                        color={theme.colors.warningYellow}
                    />
                    <StatsCard
                        title="Replied"
                        value={stats.replied_leads}
                        icon={<TrendingUp size={20} />}
                        color={theme.colors.successGreen}
                    />
                    <StatsCard
                        title="Converted"
                        value={stats.converted_leads}
                        icon={<Star size={20} />}
                        color={theme.colors.twitterBlue}
                    />
                    <StatsCard
                        title="Reply Rate"
                        value={`${(stats?.reply_rate || 0).toFixed(1)}%`}
                        icon={<BarChart3 size={20} />}
                        color={theme.colors.warningYellow}
                    />
                </div>
            )}

            {/* Lead Lists */}
            {leadLists.length > 0 && (
                <Card variant="glass">
                    <h3 style={{
                        fontSize: theme.typography.fontSize.lg,
                        fontWeight: theme.typography.fontWeight.medium,
                        color: theme.colors.dark.textPrimary,
                        marginBottom: theme.spacing.md
                    }}>
                        Saved Lead Lists
                    </h3>
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                        gap: theme.spacing.sm
                    }}>
                        {leadLists.map(list => (
                            <Card key={list.id} variant="elevated" hover padding="sm">
                                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                                    <div style={{ flex: 1 }}>
                                        <h4 style={{ 
                                            fontWeight: theme.typography.fontWeight.medium, 
                                            color: theme.colors.dark.textPrimary,
                                            marginBottom: '4px'
                                        }}>
                                            {list.name}
                                        </h4>
                                        <p style={{ 
                                            fontSize: theme.typography.fontSize.sm, 
                                            color: theme.colors.dark.textSecondary,
                                            marginBottom: theme.spacing.xs
                                        }}>
                                            {list.description}
                                        </p>
                                        <p style={{ 
                                            fontSize: theme.typography.fontSize.xs, 
                                            color: theme.colors.dark.textMuted
                                        }}>
                                            {list.lead_count} leads • {formatDate(list.updated_at)}
                                        </p>
                                    </div>
                                    <button style={{
                                        background: 'none',
                                        border: 'none',
                                        cursor: 'pointer',
                                        color: list.is_favorite ? theme.colors.warningYellow : theme.colors.dark.textMuted,
                                        transition: `color ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`
                                    }}>
                                        <Star size={16} fill={list.is_favorite ? 'currentColor' : 'none'} />
                                    </button>
                                </div>
                            </Card>
                        ))}
                    </div>
                </Card>
            )}

            {/* Filters and Controls */}
            <Card variant="glass">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-4">
                        <div className="relative">
                            <Search className="h-4 w-4 absolute left-3 top-3" style={{ color: theme.colors.dark.textMuted }} />
                            <input
                                type="text"
                                placeholder="Search leads..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                style={{
                                    paddingLeft: '2.5rem',
                                    paddingRight: '1rem',
                                    paddingTop: theme.spacing.sm,
                                    paddingBottom: theme.spacing.sm,
                                    border: `2px solid ${theme.colors.dark.border}`,
                                    borderRadius: theme.borderRadius.md,
                                    background: theme.colors.dark.surface,
                                    color: theme.colors.dark.textPrimary,
                                    fontSize: theme.typography.fontSize.sm,
                                    fontFamily: theme.typography.fontFamily.primary,
                                    outline: 'none',
                                    transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
                                }}
                                onFocus={(e) => e.target.style.borderColor = theme.colors.twitterBlue}
                                onBlur={(e) => e.target.style.borderColor = theme.colors.dark.border}
                            />
                        </div>

                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            style={{
                                padding: theme.spacing.sm,
                                border: `2px solid ${theme.colors.dark.border}`,
                                borderRadius: theme.borderRadius.md,
                                background: theme.colors.dark.surface,
                                color: theme.colors.dark.textPrimary,
                                fontSize: theme.typography.fontSize.sm,
                                fontFamily: theme.typography.fontFamily.primary,
                                outline: 'none',
                                transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
                            }}
                            onFocus={(e) => e.target.style.borderColor = theme.colors.twitterBlue}
                            onBlur={(e) => e.target.style.borderColor = theme.colors.dark.border}
                        >
                            <option value="all">All Statuses</option>
                            <option value="new">New</option>
                            <option value="contacted">Contacted</option>
                            <option value="replied">Replied</option>
                            <option value="converted">Converted</option>
                            <option value="not_interested">Not Interested</option>
                            <option value="blocked">Blocked</option>
                        </select>

                        <select
                            value={platformFilter}
                            onChange={(e) => setPlatformFilter(e.target.value)}
                            style={{
                                padding: theme.spacing.sm,
                                border: `2px solid ${theme.colors.dark.border}`,
                                borderRadius: theme.borderRadius.md,
                                background: theme.colors.dark.surface,
                                color: theme.colors.dark.textPrimary,
                                fontSize: theme.typography.fontSize.sm,
                                fontFamily: theme.typography.fontFamily.primary,
                                outline: 'none',
                                transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
                            }}
                            onFocus={(e) => e.target.style.borderColor = theme.colors.twitterBlue}
                            onBlur={(e) => e.target.style.borderColor = theme.colors.dark.border}
                        >
                            <option value="all">All Platforms</option>
                            {platforms.map(platform => (
                                <option key={platform} value={platform}>
                                    {platform.charAt(0).toUpperCase() + platform.slice(1)}
                                </option>
                            ))}
                        </select>

                        <input
                            type="text"
                            placeholder="Filter by tags..."
                            value={tagFilter}
                            onChange={(e) => setTagFilter(e.target.value)}
                            style={{
                                padding: theme.spacing.sm,
                                border: `2px solid ${theme.colors.dark.border}`,
                                borderRadius: theme.borderRadius.md,
                                background: theme.colors.dark.surface,
                                color: theme.colors.dark.textPrimary,
                                fontSize: theme.typography.fontSize.sm,
                                fontFamily: theme.typography.fontFamily.primary,
                                outline: 'none',
                                transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
                            }}
                            onFocus={(e) => e.target.style.borderColor = theme.colors.twitterBlue}
                            onBlur={(e) => e.target.style.borderColor = theme.colors.dark.border}
                        />
                    </div>

                    <div className="flex items-center space-x-2">
                        {selectedLeads.length > 0 && (
                            <>
                                <span className="text-sm" style={{ color: theme.colors.dark.textSecondary }}>
                                    {selectedLeads.length} selected
                                </span>
                                <Button
                                    variant="secondary"
                                    onClick={() => setShowBulkActions(!showBulkActions)}
                                >
                                    Bulk Actions
                                </Button>
                            </>
                        )}

                        <div style={{ 
                            display: 'flex', 
                            border: `2px solid ${theme.colors.dark.border}`, 
                            borderRadius: theme.borderRadius.md,
                            background: theme.colors.dark.surface 
                        }}>
                            <button
                                onClick={() => setViewMode('table')}
                                style={{
                                    padding: theme.spacing.sm,
                                    background: viewMode === 'table' ? theme.colors.twitterBlue : 'transparent',
                                    color: viewMode === 'table' ? '#ffffff' : theme.colors.dark.textSecondary,
                                    border: 'none',
                                    cursor: 'pointer',
                                    transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
                                    borderRadius: `${theme.borderRadius.sm} 0 0 ${theme.borderRadius.sm}`,
                                }}
                                onMouseEnter={(e) => {
                                    if (viewMode !== 'table') {
                                        e.currentTarget.style.background = theme.colors.dark.surfaceElevated;
                                        e.currentTarget.style.color = theme.colors.dark.textPrimary;
                                    }
                                }}
                                onMouseLeave={(e) => {
                                    if (viewMode !== 'table') {
                                        e.currentTarget.style.background = 'transparent';
                                        e.currentTarget.style.color = theme.colors.dark.textSecondary;
                                    }
                                }}
                            >
                                <List className="h-4 w-4" />
                            </button>
                            <button
                                onClick={() => setViewMode('grid')}
                                style={{
                                    padding: theme.spacing.sm,
                                    background: viewMode === 'grid' ? theme.colors.twitterBlue : 'transparent',
                                    color: viewMode === 'grid' ? '#ffffff' : theme.colors.dark.textSecondary,
                                    border: 'none',
                                    cursor: 'pointer',
                                    transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
                                    borderRadius: `0 ${theme.borderRadius.sm} ${theme.borderRadius.sm} 0`,
                                }}
                                onMouseEnter={(e) => {
                                    if (viewMode !== 'grid') {
                                        e.currentTarget.style.background = theme.colors.dark.surfaceElevated;
                                        e.currentTarget.style.color = theme.colors.dark.textPrimary;
                                    }
                                }}
                                onMouseLeave={(e) => {
                                    if (viewMode !== 'grid') {
                                        e.currentTarget.style.background = 'transparent';
                                        e.currentTarget.style.color = theme.colors.dark.textSecondary;
                                    }
                                }}
                            >
                                <Grid className="h-4 w-4" />
                            </button>
                        </div>

                        <Button
                            variant="secondary"
                            leftIcon={<Download size={16} />}
                            onClick={() => handleExportLeads('csv')}
                        >
                            Export
                        </Button>

                        <Button
                            variant="primary"
                            leftIcon={<Plus size={16} />}
                            onClick={() => setShowNewList(true)}
                            disabled={selectedLeads.length === 0}
                        >
                            Create List
                        </Button>
                    </div>
                </div>

                {/* Bulk Actions Panel */}
                {showBulkActions && selectedLeads.length > 0 && (
                    <div style={{ 
                        marginTop: theme.spacing.md, 
                        padding: theme.spacing.md, 
                        background: theme.colors.dark.surfaceElevated, 
                        borderRadius: theme.borderRadius.lg,
                        borderTop: `1px solid ${theme.colors.dark.border}`
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: theme.spacing.md }}>
                            <span style={{ 
                                fontSize: theme.typography.fontSize.sm, 
                                fontWeight: theme.typography.fontWeight.medium, 
                                color: theme.colors.dark.textPrimary 
                            }}>
                                Update status for {selectedLeads.length} leads:
                            </span>
                            <Button
                                size="sm"
                                onClick={() => handleBulkUpdateStatus('contacted')}
                                style={{ 
                                    background: theme.colors.warningYellow, 
                                    color: '#ffffff',
                                    fontSize: theme.typography.fontSize.xs 
                                }}
                            >
                                Mark as Contacted
                            </Button>
                            <Button
                                size="sm"
                                onClick={() => handleBulkUpdateStatus('replied')}
                                style={{ 
                                    background: theme.colors.successGreen, 
                                    color: '#ffffff',
                                    fontSize: theme.typography.fontSize.xs 
                                }}
                            >
                                Mark as Replied
                            </Button>
                            <Button
                                size="sm"
                                onClick={() => handleBulkUpdateStatus('not_interested')}
                                style={{ 
                                    background: theme.colors.dangerRed, 
                                    color: '#ffffff',
                                    fontSize: theme.typography.fontSize.xs 
                                }}
                            >
                                Not Interested
                            </Button>
                        </div>
                    </div>
                )}
            </Card>

            {/* Leads Display */}
            <Card variant="glass">
                {filteredLeads.length === 0 ? (
                    <div className="text-center py-12">
                        <Users className="mx-auto h-12 w-12" style={{ color: theme.colors.dark.textSecondary }} />
                        <h3 className="mt-2 text-sm font-medium" style={{ color: theme.colors.dark.textPrimary }}>No leads found</h3>
                        <p className="mt-1 text-sm" style={{ color: theme.colors.dark.textSecondary }}>
                            {leads.length === 0 
                                ? "Run scraping campaigns to collect leads."
                                : "Try adjusting your search or filters."
                            }
                        </p>
                    </div>
                ) : viewMode === 'table' ? (
                    // Table View
                    <div className="overflow-x-auto">
                        <table className="min-w-full" style={{ borderCollapse: 'separate', borderSpacing: 0 }}>
                            <thead style={{ background: theme.colors.dark.surfaceElevated }}>
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: theme.colors.dark.textSecondary, borderBottom: `1px solid ${theme.colors.dark.border}` }}>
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
                                    <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: theme.colors.dark.textSecondary, borderBottom: `1px solid ${theme.colors.dark.border}` }}>
                                        Lead
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: theme.colors.dark.textSecondary, borderBottom: `1px solid ${theme.colors.dark.border}` }}>
                                        Status
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: theme.colors.dark.textSecondary, borderBottom: `1px solid ${theme.colors.dark.border}` }}>
                                        Stats
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: theme.colors.dark.textSecondary, borderBottom: `1px solid ${theme.colors.dark.border}` }}>
                                        Platform
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: theme.colors.dark.textSecondary, borderBottom: `1px solid ${theme.colors.dark.border}` }}>
                                        Campaign
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: theme.colors.dark.textSecondary, borderBottom: `1px solid ${theme.colors.dark.border}` }}>
                                        Collected
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: theme.colors.dark.textSecondary, borderBottom: `1px solid ${theme.colors.dark.border}` }}>
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody style={{ background: theme.colors.dark.surface }}>
                                {filteredLeads.map((lead) => (
                                    <tr 
                                        key={lead.id} 
                                        style={{ 
                                            borderBottom: `1px solid ${theme.colors.dark.border}`,
                                            transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
                                        }}
                                        onMouseEnter={(e) => e.currentTarget.style.background = theme.colors.dark.surfaceElevated}
                                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                                    >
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
                                                    <div className="text-sm font-medium flex items-center" style={{ color: theme.colors.dark.textPrimary }}>
                                                        @{lead.username}
                                                        {lead.is_verified && (
                                                            <CheckCircle className="h-4 w-4 ml-1" style={{ color: theme.colors.twitterBlue }} />
                                                        )}
                                                    </div>
                                                    <div className="text-sm" style={{ color: theme.colors.dark.textSecondary }}>{lead.full_name}</div>
                                                    {lead.tags && lead.tags.length > 0 && (
                                                        <div className="flex space-x-1 mt-1">
                                                            {lead.tags.slice(0, 2).map((tag, idx) => (
                                                                <span 
                                                                    key={idx} 
                                                                    className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium"
                                                                    style={{ 
                                                                        background: `${theme.colors.twitterBlue}20`,
                                                                        color: theme.colors.twitterBlue 
                                                                    }}
                                                                >
                                                                    {tag}
                                                                </span>
                                                            ))}
                                                            {lead.tags.length > 2 && (
                                                                <span className="text-xs text-gray-400">+{lead.tags.length - 2} more</span>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <StatusBadge status={lead.status} />
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                                            <div className="space-y-1">
                                                <div className="text-xs" style={{ color: theme.colors.dark.textPrimary }}>
                                                    {lead.follower_count.toLocaleString()} followers
                                                </div>
                                                <div className="text-xs" style={{ color: theme.colors.dark.textSecondary }}>
                                                    {lead.following_count.toLocaleString()} following
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <PlatformBadge platform={lead.platform} size="sm" />
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm" style={{ color: theme.colors.dark.textPrimary }}>
                                            {lead.campaign_name}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm" style={{ color: theme.colors.dark.textSecondary }}>
                                            {formatDate(lead.collected_at)}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                            <div className="relative">
                                                <button
                                                    onClick={() => setShowActions(showActions === lead.id ? null : lead.id)}
                                                    className="inline-flex items-center p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100"
                                                >
                                                    <MoreHorizontal className="h-4 w-4" />
                                                </button>

                                                {showActions === lead.id && (
                                                    <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg border border-gray-200 z-10">
                                                        <div className="py-1">
                                                            <button
                                                                onClick={() => {
                                                                    setSelectedLead(lead);
                                                                    setShowLeadDetails(true);
                                                                    setShowActions(null);
                                                                }}
                                                                className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                                                            >
                                                                <Eye className="h-4 w-4 mr-2" />
                                                                View Details
                                                            </button>

                                                            <button
                                                                onClick={() => {
                                                                    handleUpdateLeadStatus(lead.id, 'contacted');
                                                                    setShowActions(null);
                                                                }}
                                                                className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                                                            >
                                                                <MessageSquare className="h-4 w-4 mr-2" />
                                                                Mark as Contacted
                                                            </button>

                                                            <button
                                                                onClick={() => {
                                                                    const tags = prompt('Enter tags (comma-separated):');
                                                                    if (tags) {
                                                                        handleAddTags([lead.id], tags.split(',').map(t => t.trim()));
                                                                    }
                                                                    setShowActions(null);
                                                                }}
                                                                className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                                                            >
                                                                <Tag className="h-4 w-4 mr-2" />
                                                                Add Tags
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
                ) : (
                    // Grid View
                    <div className="p-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                            {filteredLeads.map((lead) => (
                                <div key={lead.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                                    <div className="flex items-start justify-between mb-3">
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
                                            className="rounded border-gray-300"
                                        />
                                        <StatusBadge status={lead.status} size="sm" />
                                    </div>

                                    <div className="text-center mb-4">
                                        <img 
                                            className="h-16 w-16 rounded-full mx-auto mb-2" 
                                            src={lead.profile_pic_url || '/default-avatar.png'} 
                                            alt=""
                                            onError={(e) => {
                                                e.currentTarget.src = '/default-avatar.png';
                                            }}
                                        />
                                        <h4 className="font-medium text-gray-900 flex items-center justify-center">
                                            @{lead.username}
                                            {lead.is_verified && (
                                                <CheckCircle className="h-4 w-4 text-blue-600 ml-1" />
                                            )}
                                        </h4>
                                        <p className="text-sm text-gray-500">{lead.full_name}</p>
                                    </div>

                                    <div className="space-y-2 text-xs text-gray-600">
                                        <div className="flex justify-between">
                                            <span>Followers:</span>
                                            <span>{lead.follower_count.toLocaleString()}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span>Platform:</span>
                                            <span className="capitalize">{lead.platform}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span>Collected:</span>
                                            <span>{formatDate(lead.collected_at)}</span>
                                        </div>
                                    </div>

                                    {lead.tags && lead.tags.length > 0 && (
                                        <div className="flex flex-wrap gap-1 mt-3">
                                            {lead.tags.slice(0, 3).map((tag, idx) => (
                                                <span key={idx} className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                                                    {tag}
                                                </span>
                                            ))}
                                        </div>
                                    )}

                                    <div className="flex justify-between items-center mt-4 pt-3 border-t">
                                        <button
                                            onClick={() => {
                                                setSelectedLead(lead);
                                                setShowLeadDetails(true);
                                            }}
                                            className="text-blue-600 hover:text-blue-700 text-sm font-medium"
                                        >
                                            View Details
                                        </button>
                                        <button
                                            onClick={() => handleUpdateLeadStatus(lead.id, 'contacted')}
                                            className="px-3 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700"
                                        >
                                            Contact
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </Card>

            {/* Create List Modal */}
            {showNewList && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
                    <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
                        <div className="mt-3 text-center">
                            <h3 className="text-lg font-medium text-gray-900">Create New Lead List</h3>
                            <div className="mt-4">
                                <input
                                    type="text"
                                    placeholder="List name"
                                    value={newListName}
                                    onChange={(e) => setNewListName(e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                                <p className="text-sm text-gray-500 mt-2">
                                    {selectedLeads.length} leads will be added to this list
                                </p>
                            </div>
                            <div className="flex justify-end space-x-3 mt-6">
                                <button
                                    onClick={() => setShowNewList(false)}
                                    className="px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleCreateList}
                                    disabled={!newListName.trim()}
                                    className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    Create List
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Lead Details Modal */}
            {showLeadDetails && selectedLead && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
                    <div className="relative top-10 mx-auto p-5 border w-full max-w-4xl shadow-lg rounded-md bg-white mb-10">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold text-gray-900">Lead Details</h2>
                            <button 
                                onClick={() => setShowLeadDetails(false)} 
                                className="text-gray-400 hover:text-gray-600"
                            >
                                ×
                            </button>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            <div className="lg:col-span-2 space-y-6">
                                <div className="bg-gray-50 p-6 rounded-lg">
                                    <div className="flex items-center space-x-4 mb-4">
                                        <img 
                                            className="h-16 w-16 rounded-full" 
                                            src={selectedLead.profile_pic_url || '/default-avatar.png'} 
                                            alt=""
                                        />
                                        <div>
                                            <h3 className="text-lg font-medium text-gray-900 flex items-center">
                                                @{selectedLead.username}
                                                {selectedLead.is_verified && (
                                                    <CheckCircle className="h-5 w-5 text-blue-600 ml-2" />
                                                )}
                                            </h3>
                                            <p className="text-gray-600">{selectedLead.full_name}</p>
                                            <div style={{ marginTop: theme.spacing.xs }}>
                                                <StatusBadge status={selectedLead.status} />
                                            </div>
                                        </div>
                                    </div>
                                    
                                    <div className="grid grid-cols-2 gap-4 text-sm">
                                        <div>
                                            <label className="block text-gray-500 font-medium">Platform</label>
                                            <p className="capitalize">{selectedLead.platform}</p>
                                        </div>
                                        <div>
                                            <label className="block text-gray-500 font-medium">Followers</label>
                                            <p>{selectedLead.follower_count.toLocaleString()}</p>
                                        </div>
                                        <div>
                                            <label className="block text-gray-500 font-medium">Following</label>
                                            <p>{selectedLead.following_count.toLocaleString()}</p>
                                        </div>
                                        <div>
                                            <label className="block text-gray-500 font-medium">Campaign</label>
                                            <p>{selectedLead.campaign_name}</p>
                                        </div>
                                    </div>

                                    {selectedLead.bio && (
                                        <div className="mt-4">
                                            <label className="block text-gray-500 font-medium mb-1">Bio</label>
                                            <p className="text-gray-900 text-sm">{selectedLead.bio}</p>
                                        </div>
                                    )}
                                </div>

                                {selectedLead.tags && selectedLead.tags.length > 0 && (
                                    <div className="bg-gray-50 p-6 rounded-lg">
                                        <h4 className="font-medium text-gray-900 mb-3">Tags</h4>
                                        <div className="flex flex-wrap gap-2">
                                            {selectedLead.tags.map((tag, idx) => (
                                                <span key={idx} className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                                                    {tag}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="space-y-6">
                                <div className="bg-blue-50 p-6 rounded-lg">
                                    <h4 className="font-medium text-gray-900 mb-4">Actions</h4>
                                    <div className="space-y-3">
                                        <button
                                            onClick={() => handleUpdateLeadStatus(selectedLead.id, 'contacted')}
                                            className="w-full px-4 py-2 bg-yellow-600 text-white rounded hover:bg-yellow-700"
                                        >
                                            Mark as Contacted
                                        </button>
                                        <button
                                            onClick={() => handleUpdateLeadStatus(selectedLead.id, 'replied')}
                                            className="w-full px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
                                        >
                                            Mark as Replied
                                        </button>
                                        <button
                                            onClick={() => handleUpdateLeadStatus(selectedLead.id, 'converted')}
                                            className="w-full px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700"
                                        >
                                            Mark as Converted
                                        </button>
                                        <button
                                            onClick={() => handleExportLeads('csv')}
                                            className="w-full px-4 py-2 border border-gray-300 text-gray-700 rounded hover:bg-gray-50"
                                        >
                                            Export Lead Data
                                        </button>
                                    </div>
                                </div>

                                <div className="bg-gray-50 p-6 rounded-lg">
                                    <h4 className="font-medium text-gray-900 mb-4">Timeline</h4>
                                    <div className="space-y-3 text-sm">
                                        <div>
                                            <label className="block text-gray-500 font-medium">Collected</label>
                                            <p>{formatDate(selectedLead.collected_at)}</p>
                                        </div>
                                        {selectedLead.conversation_history && (
                                            <>
                                                <div>
                                                    <label className="block text-gray-500 font-medium">Messages Sent</label>
                                                    <p>{selectedLead.conversation_history.messages_sent}</p>
                                                </div>
                                                <div>
                                                    <label className="block text-gray-500 font-medium">Messages Received</label>
                                                    <p>{selectedLead.conversation_history.messages_received}</p>
                                                </div>
                                                <div>
                                                    <label className="block text-gray-500 font-medium">Reply Rate</label>
                                                    <p>{selectedLead.conversation_history.reply_rate.toFixed(1)}%</p>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default LeadListManager;