import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { authUtils } from '../utils/auth';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from 'recharts';
import VideoGuide from '../components/VideoGuide';
import PlatformAccountManager from '../components/PlatformAccountManager';
import CampaignManager from '../components/CampaignManager';
import LeadListManager from '../components/LeadListManager';
import LeadScrapingManager from '../components/LeadScrapingManager';
import SettingsPanel from '../components/Settings';

// Premium UI Components
import {
    Button,
    Card,
    StatsCard,
    Navigation,
    TopBar,
    ActivityFeed,
    LoadingSpinner,
    StatusBadge,
    PlatformBadge
} from '../components/ui';
import { theme } from '../config/theme';
import {
    AlertCircle,
    BarChart3,
    Bell,
    Building,
    Calendar,
    CheckCircle,
    ChevronDown,
    ChevronUp,
    Clock,
    Contact,
    Edit3,
    Eye,
    EyeOff,
    Filter,
    Gift,
    Globe,
    Hash,
    Heart,
    Home,
    Image,
    Info,
    Instagram,
    Key,
    Link,
    Loader2,
    LogOut,
    Mail,
    Menu,
    MessageCircle,
    MessageSquare,
    Pause,
    Phone,
    Play,
    PlayCircle,
    Plus,
    RefreshCw,
    RotateCcw,
    Save,
    Search,
    Send,
    Settings,
    Star,
    Target,
    TrendingUp,
    Upload,
    User,
    UserPlus,
    Users,
    Video,
    X,
    XCircle,
    Zap,
    Edit,
    Trash2,
    Download,
    Database,
    Twitter,
    Shield,
    Activity
} from 'lucide-react';

// API Configuration
import { API_BASE_URL } from '../config/api';

// Multi-Platform API Client
class MultiPlatformAPIClient {
    constructor() {
        this.token = null;
    }

    async getToken() {
        if (!this.token) {
            const { data: { session } } = await supabase.auth.getSession();
            this.token = session?.access_token;
        }
        return this.token;
    }

    async request(endpoint, options = {}) {
        const url = `${API_BASE_URL}${endpoint}`;
        const token = await this.getToken();

        const config = {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers,
            },
        };

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        try {
            const response = await fetch(url, config);
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || `API Error: ${response.statusText}`);
            }

            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    }

    // Auth methods
    async signInWithPassword(email, password) {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        this.token = data.session?.access_token;
        return data;
    }

    async signUp(email, password, userData = {}) {
        const { data, error } = await supabase.auth.signUp({
            email, password,
            options: { data: userData }
        });
        if (error) throw error;
        this.token = data.session?.access_token;
        return data;
    }

    async getCurrentUser() {
        return authUtils.getCurrentUser();
    }

    async signOut() {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
        this.token = null;
    }

    // Multi-platform social accounts
    async getPlatforms() {
        return this.request('/social-accounts/platforms');
    }

    async getSocialAccounts() {
        return this.request('/social-accounts');
    }

    async addSocialAccount(accountData) {
        return this.request('/social-accounts', {
            method: 'POST',
            body: JSON.stringify(accountData),
        });
    }

    async testSocialAccount(id) {
        return this.request(`/social-accounts/${id}/test`, {
            method: 'POST',
        });
    }

    async deleteSocialAccount(id) {
        return this.request(`/social-accounts/${id}`, {
            method: 'DELETE',
        });
    }

    // Legacy Instagram endpoints (for backward compatibility)
    async getAccounts() {
        return this.request('/accounts');
    }

    async addAccount(accountData) {
        return this.request('/accounts', {
            method: 'POST',
            body: JSON.stringify(accountData),
        });
    }

    async testAccount(id) {
        return this.request(`/accounts/${id}/test`, {
            method: 'POST',
        });
    }

    async deleteAccount(id) {
        return this.request(`/accounts/${id}`, {
            method: 'DELETE',
        });
    }

    // Campaign methods
    async getCampaigns() {
        return this.request('/campaigns');
    }

    async getCampaign(id) {
        return this.request(`/campaigns/${id}`);
    }

    async createCampaign(campaignData) {
        return this.request('/campaigns', {
            method: 'POST',
            body: JSON.stringify(campaignData),
        });
    }

    async updateCampaign(id, campaignData) {
        return this.request(`/campaigns/${id}`, {
            method: 'PUT',
            body: JSON.stringify(campaignData),
        });
    }

    async launchCampaign(id) {
        return this.request(`/campaigns/${id}/launch`, {
            method: 'POST',
        });
    }

    async pauseCampaign(id) {
        return this.request(`/campaigns/${id}/pause`, {
            method: 'POST',
        });
    }

    async resumeCampaign(id) {
        return this.request(`/campaigns/${id}/resume`, {
            method: 'POST',
        });
    }

    async deleteCampaign(id) {
        return this.request(`/campaigns/${id}`, {
            method: 'DELETE',
        });
    }

    // Lead Lists methods
    async getLeadLists() {
        return this.request('/lead-lists');
    }

    async getLeadList(id) {
        return this.request(`/lead-lists/${id}`);
    }

    async createLeadList(listData) {
        return this.request('/lead-lists', {
            method: 'POST',
            body: JSON.stringify(listData),
        });
    }

    async deleteLeadList(id) {
        return this.request(`/lead-lists/${id}`, {
            method: 'DELETE',
        });
    }

    async getLeadListLeads(id, page = 1, limit = 50) {
        return this.request(`/lead-lists/${id}/leads?page=${page}&limit=${limit}`);
    }

    // Scraping Campaigns methods
    async getScrapingCampaigns() {
        return this.request('/scraping-campaigns');
    }

    async createScrapingCampaign(campaignData) {
        return this.request('/scraping-campaigns', {
            method: 'POST',
            body: JSON.stringify(campaignData),
        });
    }

    async pauseScrapingCampaign(id) {
        return this.request(`/scraping-campaigns/${id}/pause`, {
            method: 'POST',
        });
    }

    async resumeScrapingCampaign(id) {
        return this.request(`/scraping-campaigns/${id}/resume`, {
            method: 'POST',
        });
    }

    async deleteScrapingCampaign(id) {
        return this.request(`/scraping-campaigns/${id}`, {
            method: 'DELETE',
        });
    }

    // User methods
    async getUserCredits() {
        return this.request('/user/credits');
    }
}

const apiClient = new MultiPlatformAPIClient();

// Quick Action Button Component
const QuickActionButton = ({ icon, title, description, onClick }) => {
    const [isHovered, setIsHovered] = useState(false);

    const baseStyle = {
        display: 'flex',
        alignItems: 'center',
        gap: theme.spacing.sm,
        padding: theme.spacing.sm,
        background: 'transparent',
        border: `1px solid ${theme.colors.dark.border}`,
        borderRadius: theme.borderRadius.md,
        cursor: 'pointer',
        transition: `all ${theme.animation.duration.normal} ${theme.animation.easing.spring}`,
        textAlign: 'left',
        width: '100%',
        fontFamily: theme.typography.fontFamily.primary,
        position: 'relative',
        overflow: 'hidden'
    };

    const hoveredStyle = {
        background: `linear-gradient(135deg, ${theme.colors.dark.surfaceElevated} 0%, rgba(29, 155, 240, 0.08) 100%)`,
        border: `1px solid ${theme.colors.twitterBlue}33`,
        transform: 'translateY(-2px)',
        boxShadow: `0 8px 32px ${theme.colors.twitterBlue}20`
    };

    const iconStyle = {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: '48px',
        height: '48px',
        borderRadius: theme.borderRadius.md,
        background: isHovered
            ? theme.colors.gradients.glass
            : theme.colors.dark.surface,
        transition: `all ${theme.animation.duration.normal} ${theme.animation.easing.easeOut}`,
        color: isHovered ? theme.colors.twitterBlue : theme.colors.dark.textSecondary
    };

    const contentStyle = {
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
        flex: 1
    };

    const titleStyle = {
        fontSize: theme.typography.fontSize.sm,
        fontWeight: theme.typography.fontWeight.semibold,
        color: theme.colors.dark.textPrimary,
        margin: 0,
        transition: `color ${theme.animation.duration.fast} ease`
    };

    const descriptionStyle = {
        fontSize: theme.typography.fontSize.xs,
        color: theme.colors.dark.textMuted,
        margin: 0,
        lineHeight: theme.typography.lineHeight.snug,
        transition: `color ${theme.animation.duration.fast} ease`
    };

    const chevronStyle = {
        color: isHovered ? theme.colors.twitterBlue : theme.colors.dark.textMuted,
        transition: `all ${theme.animation.duration.normal} ease`,
        transform: isHovered ? 'translateX(4px)' : 'translateX(0px)',
        opacity: isHovered ? 1 : 0.6
    };

    return (
        <button
            style={{
                ...baseStyle,
                ...(isHovered ? hoveredStyle : {})
            }}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            onClick={onClick}
        >
            <div style={iconStyle}>
                {icon}
            </div>
            <div style={contentStyle}>
                <h4 style={titleStyle}>{title}</h4>
                <p style={descriptionStyle}>{description}</p>
            </div>
            <div style={chevronStyle}>
                <ChevronUp size={16} style={{
                    transform: 'rotate(90deg)',
                    transition: `transform ${theme.animation.duration.normal} ease`
                }} />
            </div>
        </button>
    );
};

// Main Dashboard Component
const OldDashboard = () => {
    const [currentView, setCurrentView] = useState('dashboard');
    const [dashboardData, setDashboardData] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [user, setUser] = useState(null);
    const [videoGuideOpen, setVideoGuideOpen] = useState(false);
    const [videoGuidePlatform, setVideoGuidePlatform] = useState('');
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [isMobile, setIsMobile] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [sidebarWidth, setSidebarWidth] = useState(280);

    // Platform-aware data
    const [platforms, setPlatforms] = useState([]);
    const [socialAccounts, setSocialAccounts] = useState([]);

    useEffect(() => {
        const initializeDashboard = async () => {
            try {
                setIsLoading(true);

                // Get current user
                const currentUser = await apiClient.getCurrentUser();
                setUser(currentUser);

                // Load multi-platform data
                const [platformsData, accountsData] = await Promise.all([
                    apiClient.getPlatforms().catch(() => []),
                    apiClient.getSocialAccounts().catch(() => [])
                ]);

                setPlatforms(platformsData);
                setSocialAccounts(accountsData);

                // Load dashboard data with the fetched social accounts
                const dashData = await loadDashboardData(accountsData).catch(() => null);
                setDashboardData(dashData);

            } catch (error) {
                console.error('Dashboard initialization error:', error);
            } finally {
                setIsLoading(false);
            }
        };

        // Mobile detection
        const checkMobile = () => {
            const mobile = window.innerWidth < 768;
            setIsMobile(mobile);
            if (mobile) {
                setSidebarCollapsed(true);
                setMobileMenuOpen(false);
            }
        };

        checkMobile();
        window.addEventListener('resize', checkMobile);
        initializeDashboard();

        return () => {
            window.removeEventListener('resize', checkMobile);
        };
    }, []);

    const loadDashboardData = async (socialAccountsData) => {
        try {
            const [campaigns, leadLists, scrapingCampaigns, credits] = await Promise.all([
                apiClient.getCampaigns(),
                apiClient.getLeadLists(),
                apiClient.getScrapingCampaigns(),
                apiClient.getUserCredits()
            ]);

            // Calculate enhanced statistics
            const activeCampaigns = campaigns.filter(c => c.status === 'running');
            const totalLeads = leadLists.reduce((sum, list) => sum + (list.lead_count || 0), 0);
            const totalMessages = campaigns.reduce((sum, c) => sum + (c.messages_sent || 0), 0);
            const responseRate = totalMessages > 0 ?
                ((campaigns.reduce((sum, c) => sum + (c.response_count || 0), 0) / totalMessages) * 100).toFixed(1) : 0;

            // Platform breakdown
            const platformStats = socialAccountsData.reduce((stats, account) => {
                const platform = account.platform_name;
                if (!stats[platform]) {
                    stats[platform] = {
                        accounts: 0,
                        active: 0,
                        messages: 0,
                        totalTrust: 0
                    };
                }
                stats[platform].accounts++;
                if (account.status === 'active') stats[platform].active++;
                if (account.warmup?.todayActivity) {
                    stats[platform].messages += account.warmup.todayActivity.messagesSent;
                }
                if (account.warmup?.trustScore) {
                    stats[platform].totalTrust += account.warmup.trustScore;
                }
                return stats;
            }, {});

            // Recent activity
            const recentActivity = [
                ...campaigns.slice(0, 2).map(campaign => ({
                    type: campaign.status === 'running' ? 'success' : 'info',
                    title: `Campaign "${campaign.name}"`,
                    description: `${campaign.status === 'running' ? 'Active' : 'Queued'} • ${campaign.messages_sent || 0} messages sent`,
                    time: new Date(campaign.updated_at || campaign.created_at).toLocaleDateString(),
                    platform: 'campaign'
                })),
                ...socialAccountsData.slice(0, 3).map(account => ({
                    type: account.status === 'active' ? 'success' : account.status === 'error' ? 'error' : 'info',
                    title: `@${account.username}`,
                    description: `${account.platform_display_name} • ${account.warmup?.todayActivity?.messagesSent || 0} messages today`,
                    time: new Date(account.created_at).toLocaleDateString(),
                    platform: account.platform_name
                }))
            ].slice(0, 5);

            return {
                campaigns,
                leadLists,
                scrapingCampaigns,
                credits,
                stats: {
                    totalCampaigns: campaigns.length,
                    activeCampaigns: activeCampaigns.length,
                    totalAccounts: socialAccountsData.length,
                    activeAccounts: socialAccountsData.filter(a => a.status === 'active').length,
                    totalLeads,
                    totalMessages,
                    responseRate,
                    platformStats
                },
                recentActivity
            };
        } catch (error) {
            console.error('Error loading dashboard data:', error);
            return null;
        }
    };

    const handleSignOut = async () => {
        try {
            await apiClient.signOut();
        } catch (error) {
            console.error('Sign out error:', error);
        }
    };

    const openVideoGuide = (platform) => {
        setVideoGuidePlatform(platform);
        setVideoGuideOpen(true);
    };

    const menuItems = [
        { id: 'dashboard', label: 'Dashboard', icon: Home },
        { id: 'accounts', label: 'Social Accounts', icon: Users },
        { id: 'campaigns', label: 'Campaigns', icon: Send },
        { id: 'lead-lists', label: 'Lead Lists', icon: Database },
        { id: 'scraping', label: 'Lead Scraping', icon: Search },
        { id: 'settings', label: 'Settings', icon: Settings },
    ];

    const toggleSidebar = () => {
        if (isMobile) {
            setMobileMenuOpen(!mobileMenuOpen);
        } else {
            setSidebarCollapsed(!sidebarCollapsed);
        }
    };

    const closeMobileMenu = () => {
        setMobileMenuOpen(false);
    };

    const handleSidebarWidthChange = (width: number) => {
        setSidebarWidth(width);
    };

    const renderSidebar = () => (
        <Navigation
            items={menuItems}
            activeItem={currentView}
            onItemClick={setCurrentView}
            user={user}
            onSignOut={handleSignOut}
            collapsed={sidebarCollapsed}
            onToggleCollapse={toggleSidebar}
            mobileOpen={mobileMenuOpen}
            onMobileClose={closeMobileMenu}
            onWidthChange={handleSidebarWidthChange}
        />
    );

    const renderDashboardView = () => {
        if (!dashboardData) {
            return (
                <LoadingSpinner
                    size="lg"
                    message="Loading dashboard..."
                />
            );
        }

        const { stats, recentActivity, platformStats } = dashboardData;

        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.md }}>
                <TopBar
                    title="Dashboard"
                    subtitle="Multi-platform automation overview"
                    actions={
                        <>
                            <Button
                                variant="secondary"
                                leftIcon={<Video size={16} />}
                                onClick={() => openVideoGuide('twitter')}
                            >
                                Watch Guide
                            </Button>
                            <Button
                                variant="primary"
                                leftIcon={<Plus size={16} />}
                                onClick={() => setCurrentView('accounts')}
                            >
                                Add Account
                            </Button>
                        </>
                    }
                />

                {/* Main Stats Grid */}
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                    gap: theme.spacing.md
                }}>
                    <StatsCard
                        title="Active Accounts"
                        value={stats.activeAccounts}
                        subtitle={`${stats.totalAccounts} total accounts`}
                        icon={<Users size={20} />}
                        color={theme.colors.successGreen}
                    />
                    <StatsCard
                        title="Active Campaigns"
                        value={stats.activeCampaigns}
                        subtitle={`${stats.totalCampaigns} total campaigns`}
                        icon={<Send size={20} />}
                        color={theme.colors.twitterBlue}
                    />
                    <StatsCard
                        title="Messages Sent"
                        value={stats.totalMessages.toLocaleString()}
                        subtitle={`${stats.responseRate}% response rate`}
                        icon={<MessageSquare size={20} />}
                        color={theme.colors.gradients.primary}
                    />
                    <StatsCard
                        title="Total Leads"
                        value={stats.totalLeads.toLocaleString()}
                        subtitle="Across all lists"
                        icon={<Database size={20} />}
                        color={theme.colors.successGreen}
                    />
                </div>

                {/* Platform Breakdown */}
                {platformStats && Object.keys(platformStats).length > 0 && (
                    <Card variant="glass">
                        <h3 style={{
                            fontSize: theme.typography.fontSize.lg,
                            fontWeight: theme.typography.fontWeight.semibold,
                            color: theme.colors.dark.textPrimary,
                            marginBottom: theme.spacing.md
                        }}>
                            Platform Breakdown
                        </h3>
                        <div style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                            gap: theme.spacing.sm
                        }}>
                            {Object.entries(platformStats).map(([platform, stats]) => (
                                <Card key={platform} variant="elevated" padding="sm">
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: theme.spacing.xs }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: theme.spacing.xs }}>
                                            <PlatformBadge platform={platform} size="sm" />
                                        </div>
                                        <StatusBadge
                                            status="active"
                                            label={`${stats.active}/${stats.accounts}`}
                                            size="sm"
                                        />
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: theme.spacing.xs }}>
                                        <div>
                                            <span style={{ fontSize: theme.typography.fontSize.xs, color: theme.colors.dark.textMuted }}>Messages Today</span>
                                            <p style={{ fontWeight: theme.typography.fontWeight.medium, color: theme.colors.dark.textPrimary }}>{stats.messages}</p>
                                        </div>
                                        <div>
                                            <span style={{ fontSize: theme.typography.fontSize.xs, color: theme.colors.dark.textMuted }}>Avg Trust</span>
                                            <p style={{ fontWeight: theme.typography.fontWeight.medium, color: theme.colors.dark.textPrimary }}>
                                                {stats.accounts > 0 ? Math.round((stats.totalTrust / stats.accounts) * 100) : 0}%
                                            </p>
                                        </div>
                                    </div>
                                </Card>
                            ))}
                        </div>
                    </Card>
                )}

                {/* Activity and Quick Actions */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: theme.spacing.md }}>
                    <ActivityFeed activities={recentActivity} />

                    <Card variant="glass">
                        <h3 style={{
                            fontSize: theme.typography.fontSize.lg,
                            fontWeight: theme.typography.fontWeight.semibold,
                            color: theme.colors.dark.textPrimary,
                            marginBottom: theme.spacing.md
                        }}>
                            Quick Actions
                        </h3>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.xs }}>
                            <QuickActionButton
                                icon={<Users size={20} />}
                                title="Manage Social Accounts"
                                description="Connect and configure your social media accounts"
                                onClick={() => setCurrentView('accounts')}
                            />
                            <QuickActionButton
                                icon={<Send size={20} />}
                                title="Create Campaign"
                                description="Set up a new outreach campaign"
                                onClick={() => setCurrentView('campaigns')}
                            />
                            <QuickActionButton
                                icon={<Search size={20} />}
                                title="Scrape Leads"
                                description="Find and collect potential leads"
                                onClick={() => setCurrentView('scraping')}
                            />
                            <QuickActionButton
                                icon={<Video size={20} />}
                                title="Video Tutorials"
                                description="Learn how to maximize your results"
                                onClick={() => openVideoGuide('twitter')}
                            />
                        </div>
                    </Card>
                </div>
            </div>
        );
    };

    const renderAccountsView = () => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.md }}>
            <TopBar
                title="Social Media Accounts"
                subtitle="Manage your multi-platform automation accounts"
                actions={
                    <Button
                        variant="secondary"
                        leftIcon={<Video size={16} />}
                        onClick={() => openVideoGuide('twitter')}
                    >
                        Setup Guide
                    </Button>
                }
            />
            <PlatformAccountManager />
        </div>
    );

    const renderCurrentView = () => {
        switch (currentView) {
            case 'dashboard':
                return renderDashboardView();
            case 'accounts':
                return renderAccountsView();
            case 'campaigns':
                return <CampaignManager />;
            case 'lead-lists':
                return <LeadListManager />;
            case 'scraping':
                return <LeadScrapingManager />;
            case 'settings':
                return <SettingsPanel />;
            default:
                return renderDashboardView();
        }
    };

    if (isLoading) {
        return (
            <LoadingSpinner
                size="xl"
                message="Loading GramFunnels..."
                fullScreen
            />
        );
    }

    return (
        <div style={{ minHeight: '100vh', display: 'flex', background: theme.colors.charcoalBlack }}>
            {renderSidebar()}

            <div style={{
                flex: 1,
                marginLeft: isMobile ? '0' : `${sidebarWidth}px`,
                transition: `margin-left ${theme.animation.duration.normal} ease`,
                minHeight: '100vh',
                background: `linear-gradient(135deg, ${theme.colors.charcoalBlack} 0%, ${theme.colors.dark.surface} 100%)`,
            }}>
                {isMobile && (
                    <div style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        height: '60px',
                        background: theme.colors.dark.surface,
                        borderBottom: `1px solid ${theme.colors.dark.border}`,
                        display: 'flex',
                        alignItems: 'center',
                        padding: `0 ${theme.spacing.md}`,
                        zIndex: 100,
                        gap: theme.spacing.sm,
                    }}>
                        <button
                            onClick={toggleSidebar}
                            style={{
                                background: 'none',
                                border: 'none',
                                color: theme.colors.dark.textPrimary,
                                cursor: 'pointer',
                                padding: theme.spacing.xs,
                                borderRadius: theme.borderRadius.sm,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                transition: `background ${theme.animation.duration.fast} ease`,
                            }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.background = theme.colors.dark.surfaceElevated;
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.background = 'none';
                            }}
                        >
                            <Menu size={24} />
                        </button>
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: theme.spacing.sm,
                        }}>
                            <div style={{
                                width: '32px',
                                height: '32px',
                                background: theme.colors.gradients.primary,
                                borderRadius: theme.borderRadius.sm,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'white',
                                fontWeight: theme.typography.fontWeight.bold,
                                fontSize: theme.typography.fontSize.sm,
                            }}>
                                GF
                            </div>
                            <h1 style={{
                                fontSize: theme.typography.fontSize.lg,
                                fontWeight: theme.typography.fontWeight.bold,
                                color: theme.colors.dark.textPrimary,
                                margin: 0,
                            }}>
                                GramFunnels
                            </h1>
                        </div>
                    </div>
                )}
                <main style={{
                    padding: theme.spacing.lg,
                    paddingTop: isMobile ? `${parseInt(theme.spacing.lg) + 60}px` : theme.spacing.lg,
                    minHeight: '100vh',
                }}>
                    {renderCurrentView()}
                </main>
            </div>

            <VideoGuide
                platform={videoGuidePlatform}
                isOpen={videoGuideOpen}
                onClose={() => setVideoGuideOpen(false)}
            />
        </div>
    );
};

export default OldDashboard;