import React, { useState, useEffect } from 'react';
import NotificationDropdown from '../components/NotificationDropdown';
import { NotificationProvider } from '../contexts/NotificationContext';
import { ImpersonationBanner } from '../components/ImpersonationBanner';
import {
    Send,
    Users,
    MessageCircle,
    TrendingUp,
    Plus,
    Search,
    ChevronDown,
    MoreHorizontal,
    Circle,
    CheckCircle2,
    Clock,
    Eye,
    ArrowRight,
    Filter,
    Download,
    Calendar,
    Mail,
    User,
    Building,
    Target,
    BarChart3,
    Activity,
    Settings,
    Bell,
    Zap,
    DollarSign,
    Percent,
    Edit3,
    Trash2,
    Play,
    Pause,
    Copy,
    ExternalLink,
    MessageSquare,
    Phone,
    LinkedinIcon,
    X,
    Home,
    Folder,
    FileText,
    HelpCircle,
    ChevronRight,
    PlusCircle,
    Database,
    Shield,
    Loader2,
    CreditCard,
    Slack,
    Menu,
    X as XIcon,
    RefreshCw,
    StopCircle,
    ShoppingCart
} from 'lucide-react';

import { useNavigate } from 'react-router-dom';

import { FaXTwitter } from 'react-icons/fa6';

// Import necessary dependencies for functionality
import { supabase } from '../lib/supabase';
import { authUtils } from '../utils/auth';
import { API_BASE_URL } from '../config/api';
import { fetchAllLeads, type AllLeadsData } from '../utils/leadQueries';
import { useToast } from '../contexts/ToastContext';
import { apiClient } from '../utils/apiClient';
import CourseCatalog from '../components/CourseCatalog';
import { BookOpen } from 'lucide-react';

// Import new form components
import ScrapingCampaignForm from './components/ScrapingCampaignForm';
import SocialAccountForm from './components/SocialAccountForm';
import CampaignCreatorForm from './components/CampaignCreatorForm';
import UserProfile from '../components/UserProfile';
import CampaignDetailModal from '../components/CampaignDetailModal';
import ScrapingCampaignDetailModal from '../components/ScrapingCampaignDetailModal';
import TrialDMIndicator from '../components/TrialDMIndicator';

const Dashboard = () => {
    const navigate = useNavigate();
    const { success: showSuccessToast } = useToast();
    const [activePage, setActivePage] = useState('campaigns');
    const [activeSubTab, setActiveSubTab] = useState('active');
    const [activeScrapingSubTab, setActiveScrapingSubTab] = useState('running');
    const [showCampaignModal, setShowCampaignModal] = useState(false);
    
    // Detail modal states
    const [showCampaignDetail, setShowCampaignDetail] = useState(false);
    const [showScrapingCampaignDetail, setShowScrapingCampaignDetail] = useState(false);
    const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
    const [selectedScrapingCampaignId, setSelectedScrapingCampaignId] = useState<string | null>(null);
    
    // Real data state
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [testingAccountId, setTestingAccountId] = useState<string | null>(null);
    const [user, setUser] = useState(null);
    const [realCampaigns, setRealCampaigns] = useState([]);
    const [realLeadLists, setRealLeadLists] = useState([]);
    const [realLeads, setRealLeads] = useState<AllLeadsData[]>([]);
    const [todayStats, setTodayStats] = useState({ sent: 0, replies: 0 });
    const [realSocialAccounts, setRealSocialAccounts] = useState([]);
    const [realScrapingCampaigns, setRealScrapingCampaigns] = useState<any[]>([]);
    const [realStats, setRealStats] = useState(null);
    const [error, setError] = useState(null);
    const [operationLoading, setOperationLoading] = useState(false);
    const [actionLoadingId, setActionLoadingId] = useState(null);
    
    // Search and filter state
    const [leadsSearchTerm, setLeadsSearchTerm] = useState('');
    const [leadsFilterCampaign, setLeadsFilterCampaign] = useState('');
    const [leadsFilterStatus, setLeadsFilterStatus] = useState('');
    const [campaignSearchTerm, setCampaignSearchTerm] = useState('');

    // Campaign filter state
    const [showCampaignFilters, setShowCampaignFilters] = useState(false);
    const [campaignSortBy, setCampaignSortBy] = useState('date');
    const [campaignIndustryFilter, setCampaignIndustryFilter] = useState('');
    const [showSortDropdown, setShowSortDropdown] = useState(false);
    const [showIndustryDropdown, setShowIndustryDropdown] = useState(false);

    // Social account management state
    const [showAddAccountModal, setShowAddAccountModal] = useState(false);
    
    // Scraping campaign management state
    const [showScrapingModal, setShowScrapingModal] = useState(false);
    
    // Mobile sidebar state
    const [showMobileSidebar, setShowMobileSidebar] = useState(false);

    // Load scraping campaigns directly from Supabase
    const loadScrapingCampaignsFromDB = async (userId?: string) => {
        try {
            // Get userId from parameter or session
            let effectiveUserId = userId;
            if (!effectiveUserId) {
                const { data: { session } } = await supabase.auth.getSession();
                if (!session?.user) return [];
                effectiveUserId = session.user.id;
            }

            const { data: scrapingCampaigns, error } = await supabase
                .from('scraping_campaigns')
                .select(`
                    *,
                    social_account:social_accounts(username, platform:platforms(name, display_name))
                `)
                .eq('user_id', effectiveUserId)
                .order('created_at', { ascending: false });

            if (error) {
                console.error('Error fetching scraping campaigns:', error);
                return [];
            }

            return scrapingCampaigns || [];
        } catch (error) {
            console.error('Error loading scraping campaigns:', error);
            return [];
        }
    };

    // Fetch today's DM stats from Supabase
    const fetchTodayStats = async (userId?: string) => {
        try {
            // Get userId from parameter or session
            let effectiveUserId = userId;
            if (!effectiveUserId) {
                const { data: { session } } = await supabase.auth.getSession();
                if (!session?.user) return { sent: 0, replies: 0 };
                effectiveUserId = session.user.id;
            }

            const today = new Date();
            const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate()).toISOString();
            const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1).toISOString();

            // Get today's sent messages from dm_logs, filtered by user through campaigns
            const { data: sentMessages, error: sentError } = await supabase
                .from('dm_logs')
                .select(`
                    id,
                    campaigns!dm_logs_campaign_id_fkey(user_id)
                `)
                .eq('campaigns.user_id', effectiveUserId)
                .eq('status', 'sent')
                .gte('sent_at', startOfDay)
                .lt('sent_at', endOfDay);

            if (sentError) {
                console.error('Error fetching sent messages:', sentError);
                return { sent: 0, replies: 0 };
            }

            // For now, we'll calculate replies as a percentage of sent messages
            // In the future, this could be based on actual reply tracking
            const sent = sentMessages?.length || 0;
            const replies = Math.floor(sent * 0.15); // Assume 15% reply rate

            return { sent, replies };
        } catch (error) {
            console.error('Error fetching today stats:', error);
            return { sent: 0, replies: 0 };
        }
    };

    // Load campaigns with actual lead counts from Supabase
    const loadCampaignsWithLeadCounts = async (userId?: string) => {
        try {
            // Get userId from parameter or session
            let effectiveUserId = userId;
            if (!effectiveUserId) {
                const { data: { session } } = await supabase.auth.getSession();
                if (!session?.user) return [];
                effectiveUserId = session.user.id;
            }

            // Get campaigns with lead counts and success stats
            const { data: campaignsData, error } = await supabase
                .from('campaigns')
                .select(`
                    *,
                    platform:platforms(name, display_name),
                    social_account:social_accounts(username),
                    campaign_leads(count),
                    dm_logs(count)
                `)
                .eq('user_id', effectiveUserId)
                .order('created_at', { ascending: false });

            if (error) throw error;

            // Enrich campaigns with actual counts
            const enrichedCampaigns = await Promise.all(campaignsData.map(async (campaign) => {
                // Get actual lead count
                const { count: leadCount } = await supabase
                    .from('campaign_leads')
                    .select('*', { count: 'exact', head: true })
                    .eq('campaign_id', campaign.id);

                // Get total messages sent from dm_logs (only status='sent')
                const { count: totalMessages } = await supabase
                    .from('dm_logs')
                    .select('*', { count: 'exact', head: true })
                    .eq('campaign_id', campaign.id)
                    .eq('status', 'sent');

                // Get all message attempts from dm_logs (for calculating delivery rate)
                const { count: totalAttempts } = await supabase
                    .from('dm_logs')
                    .select('*', { count: 'exact', head: true })
                    .eq('campaign_id', campaign.id);

                return {
                    ...campaign,
                    actual_lead_count: leadCount || 0,
                    actual_messages_sent: totalMessages || 0,
                    total_attempts: totalAttempts || 0
                };
            }));

            return enrichedCampaigns;
        } catch (error) {
            console.error('Error loading campaigns:', error);
            return [];
        }
    };

    // Load real data function - moved outside useEffect so it can be called from modals
    const loadDashboardData = async () => {
        try {
            setIsLoading(true);
            setError(null);

            // Get session once instead of calling getUser multiple times
            const { data: { session } } = await supabase.auth.getSession();
            if (!session?.user) {
                throw new Error('No active session');
            }

            const currentUser = session.user;
            setUser(currentUser as any);

            // Load data with direct Supabase calls, passing userId to avoid redundant auth checks
            const [campaignsData, leadListsData, socialAccountsData, scrapingData, todayStatsData, leadsData] = await Promise.all([
                loadCampaignsWithLeadCounts(currentUser.id),
                apiClient.getLeadLists().catch(() => []),
                apiClient.getSocialAccounts().catch(() => []),
                loadScrapingCampaignsFromDB(currentUser.id),
                fetchTodayStats(currentUser.id),
                fetchAllLeads().catch(() => [])
            ]);
            
            setRealCampaigns(campaignsData);
            setRealLeadLists(leadListsData);
            setRealLeads(leadsData);
            setRealSocialAccounts(socialAccountsData);
            setRealScrapingCampaigns(scrapingData);
            setTodayStats(todayStatsData);
            
            // Calculate real stats using actual data from dm_logs
            const activeCampaigns = campaignsData.filter(c => c.status === 'running').length;
            const totalMessages = campaignsData.reduce((sum, c) => sum + (c.actual_messages_sent || 0), 0);
            const totalAttempts = campaignsData.reduce((sum, c) => sum + (c.total_attempts || 0), 0);
            const successRate = totalAttempts > 0 ? ((totalMessages / totalAttempts) * 100).toFixed(1) : '0';
            const activeAccounts = socialAccountsData.filter(a => a.status === 'active').length;
            
            setRealStats({
                totalMessages,
                responseRate: successRate,
                activeCampaigns,
                activeAccounts
            });
            
        } catch (err) {
            console.error('Error loading dashboard data:', err);
            setError(err.message);
        } finally {
            setIsLoading(false);
        }
    };

    // Refresh handler for manual data refresh
    const handleRefresh = async () => {
        setIsRefreshing(true);
        await loadDashboardData();
        setIsRefreshing(false);
    };

    // Load real data on component mount
    useEffect(() => {
        // Check for payment success and fire Meta Pixel StartTrial event
        const urlParams = new URLSearchParams(window.location.search);
        const paymentStatus = urlParams.get('payment');
        const trafficSource = urlParams.get('source') ||
                             sessionStorage.getItem('traffic_source') ||
                             localStorage.getItem('conversion_source');

        if (paymentStatus === 'success' && trafficSource === 'fb-offer') {
            // Fire Meta Pixel StartTrial event for successful fb-offer payments
            if (typeof window !== 'undefined' && (window as any).fbq) {
                (window as any).fbq('track', 'StartTrial');
            }

            // Clean up URL to remove payment parameter
            const cleanUrl = window.location.pathname + (window.location.search.replace(/[?&]payment=success/g, '').replace(/^&/, '?') || '');
            window.history.replaceState(null, '', cleanUrl);
        }

        loadDashboardData();
    }, []);

    // Polling for running scraping campaigns (every 10 seconds)
    useEffect(() => {
        // Only poll if there are running scraping campaigns
        const hasRunningCampaigns = realScrapingCampaigns.some(
            campaign => campaign.status === 'running' || campaign.status === 'queued'
        );

        if (!hasRunningCampaigns) {
            return; // No need to poll
        }

        const pollInterval = setInterval(async () => {
            try {
                console.log('Polling for scraping campaign updates...');
                const updatedCampaigns = await loadScrapingCampaignsFromDB();
                setRealScrapingCampaigns(updatedCampaigns);
            } catch (error) {
                console.error('Error polling scraping campaigns:', error);
            }
        }, 10000); // Poll every 10 seconds

        return () => clearInterval(pollInterval);
    }, [realScrapingCampaigns]);

    // Polling for running DM campaigns (every 10 seconds)
    useEffect(() => {
        // Only poll if there are running DM campaigns
        const hasRunningCampaigns = realCampaigns.some(
            campaign => campaign.status === 'running'
        );

        if (!hasRunningCampaigns) {
            return; // No need to poll
        }

        const pollInterval = setInterval(async () => {
            try {
                console.log('Polling for DM campaign updates...');
                const updatedCampaigns = await loadCampaignsWithLeadCounts();
                setRealCampaigns(updatedCampaigns);
            } catch (error) {
                console.error('Error polling DM campaigns:', error);
            }
        }, 10000); // Poll every 10 seconds

        return () => clearInterval(pollInterval);
    }, [realCampaigns]);


    // Social account management handlers
    
    const handleTestAccount = async (accountId) => {
        setTestingAccountId(accountId);
        try {
            await apiClient.testSocialAccount(accountId);
            showSuccessToast('Account connection verified successfully!', {
                title: '✓ Connection Test Passed',
                duration: 4000
            });

            // Refresh accounts to update status
            const updatedAccounts = await apiClient.getSocialAccounts();
            setRealSocialAccounts(updatedAccounts);
        } catch (err) {
            console.error('Error testing account:', err);
            alert('Error testing account: ' + err.message);
        } finally {
            setTestingAccountId(null);
        }
    };
    
    const handleDeleteAccount = async (accountId) => {
        if (!confirm('Are you sure you want to delete this account?')) return;
        
        try {
            await apiClient.deleteSocialAccount(accountId);
            
            // Refresh accounts list
            const updatedAccounts = await apiClient.getSocialAccounts();
            setRealSocialAccounts(updatedAccounts);
            
            alert('Account deleted successfully!');
        } catch (err) {
            console.error('Error deleting account:', err);
            alert('Error deleting account: ' + err.message);
        }
    };
    
    // Detail modal handlers
    const handleCampaignClick = (campaignId: string) => {
        setSelectedCampaignId(campaignId);
        setShowCampaignDetail(true);
    };

    const handleScrapingCampaignClick = (campaignId: string) => {
        setSelectedScrapingCampaignId(campaignId);
        setShowScrapingCampaignDetail(true);
    };

    const handleCloseCampaignDetail = () => {
        setShowCampaignDetail(false);
        setSelectedCampaignId(null);
    };

    const handleCloseScrapingCampaignDetail = () => {
        setShowScrapingCampaignDetail(false);
        setSelectedScrapingCampaignId(null);
    };

    // DM Campaign management handlers

    const handleStopCampaign = async (campaignId) => {
        if (!confirm('Are you sure you want to stop this campaign? This cannot be resumed.')) return;

        try {
            setActionLoadingId(campaignId);
            await apiClient.stopCampaign(campaignId);

            // Refresh campaigns list
            const updatedCampaigns = await loadCampaignsWithLeadCounts();
            setRealCampaigns(updatedCampaigns);

            alert('Campaign stopped successfully!');
        } catch (err) {
            console.error('Error stopping campaign:', err);
            alert('Error stopping campaign: ' + err.message);
        } finally {
            setActionLoadingId(null);
        }
    };

    const handleDeleteCampaign = async (campaignId) => {
        if (!confirm('Are you sure you want to delete this campaign?')) return;

        try {
            setActionLoadingId(campaignId);
            await apiClient.deleteCampaign(campaignId);

            // Refresh campaigns list
            const updatedCampaigns = await loadCampaignsWithLeadCounts();
            setRealCampaigns(updatedCampaigns);

            alert('Campaign deleted successfully!');
        } catch (err) {
            console.error('Error deleting campaign:', err);
            alert('Error deleting campaign: ' + err.message);
        } finally {
            setActionLoadingId(null);
        }
    };

    // Scraping campaign management handlers
    
    const handlePauseScrapingCampaign = async (campaignId) => {
        try {
            setActionLoadingId(campaignId);
            await apiClient.pauseScrapingCampaign(campaignId);

            // Refresh campaigns list with direct DB call
            const updatedCampaigns = await loadScrapingCampaignsFromDB();
            setRealScrapingCampaigns(updatedCampaigns);

            alert('Scraping campaign paused!');
        } catch (err) {
            console.error('Error pausing scraping campaign:', err);
            alert('Error pausing scraping campaign: ' + err.message);
        } finally {
            setActionLoadingId(null);
        }
    };

    const handleStopScrapingCampaign = async (campaignId) => {
        if (!confirm('Are you sure you want to stop this scraping campaign? This cannot be resumed.')) return;

        try {
            setActionLoadingId(campaignId);
            await apiClient.stopScrapingCampaign(campaignId);

            // Refresh campaigns list with direct DB call
            const updatedCampaigns = await loadScrapingCampaignsFromDB();
            setRealScrapingCampaigns(updatedCampaigns);

            alert('Scraping campaign stopped!');
        } catch (err) {
            console.error('Error stopping scraping campaign:', err);
            alert('Error stopping scraping campaign: ' + err.message);
        } finally {
            setActionLoadingId(null);
        }
    };

    const handleDeleteScrapingCampaign = async (campaignId) => {
        if (!confirm('Are you sure you want to delete this scraping campaign?')) return;
        
        try {
            setActionLoadingId(campaignId);
            await apiClient.deleteScrapingCampaign(campaignId);
            
            // Refresh campaigns list with direct DB call
            const updatedCampaigns = await loadScrapingCampaignsFromDB();
            setRealScrapingCampaigns(updatedCampaigns);
            
            alert('Scraping campaign deleted successfully!');
        } catch (err) {
            console.error('Error deleting scraping campaign:', err);
            alert('Error deleting scraping campaign: ' + err.message);
        } finally {
            setActionLoadingId(null);
        }
    };
    
    // Stats data using only real data
    const stats = realStats ? [
        { label: 'Messages Sent', value: realStats.totalMessages.toLocaleString(), change: '+0%', icon: Send, color: 'text-[#0D47A1]' },
        { label: 'Delivery Rate', value: `${realStats.responseRate}%`, change: '+0%', icon: MessageCircle, color: 'text-[#00C853]' },
        { label: 'Active Accounts', value: realStats.activeAccounts.toString(), change: '0', icon: Target, color: 'text-[#FFB300]' },
        { label: 'Active Campaigns', value: realStats.activeCampaigns.toString(), change: '+0%', icon: TrendingUp, color: 'text-[#1976D2]' }
    ] : [
        { label: 'Messages Sent', value: '0', change: '—', icon: Send, color: 'text-[#0D47A1]' },
        { label: 'Delivery Rate', value: '0%', change: '—', icon: MessageCircle, color: 'text-[#00C853]' },
        { label: 'Active Accounts', value: '0', change: '—', icon: Target, color: 'text-[#FFB300]' },
        { label: 'Active Campaigns', value: '0', change: '—', icon: TrendingUp, color: 'text-[#1976D2]' }
    ];

    // Use only real campaigns data with actual lead counts
    const campaigns = realCampaigns.map(campaign => ({
        id: campaign.id,
        name: campaign.name,
        status: campaign.status === 'running' ? 'Active' : campaign.status === 'queued' ? 'Draft' : campaign.status === 'completed' ? 'Completed' : campaign.status === 'paused' ? 'Paused' : campaign.status === 'stopped' ? 'Stopped' : 'Draft',
        leads: campaign.actual_lead_count || 0, // Use actual collected leads instead of target
        sent: campaign.actual_messages_sent || 0, // Use actual messages from dm_logs instead of campaigns table
        successfulSent: campaign.actual_messages_sent || 0, // Same as sent since actual_messages_sent is already only status='sent'
        total_attempts: campaign.total_attempts || 0, // Total attempts for calculating delivery rate
        updated: new Date(campaign.updated_at || campaign.created_at).toLocaleDateString(),
        template: campaign.message_template || 'No template set',
        industry: 'General',
        stage: campaign.status === 'running' ? 'Active' : campaign.status === 'completed' ? 'Completed' : campaign.status === 'stopped' ? 'Stopped' : 'Draft',
        totalLeads: campaign.total_leads || 0,
        progressData: campaign.progress_data || null
    }));

    // Use real leads data from the database
    const leads = realLeads.map(lead => ({
        id: lead.id,
        name: lead.display_name,
        username: lead.username,
        title: lead.title || 'Contact',
        company: lead.company || 'Unknown Company',
        email: lead.email || 'No email',
        status: lead.status === 'active' ? 'Active' : lead.status === 'contacted' ? 'Sent' : lead.status === 'responded' ? 'Responded' : 'Active',
        campaign: lead.campaign_name,
        lastActivity: lead.lastActivity,
        avatar: lead.avatar
    }));

    // Use only real social accounts data
    const socialAccounts = realSocialAccounts.map(account => ({
        id: account.id,
        platform: account.platform_display_name || account.platform_name,
        username: `@${account.username}`,
        status: account.status === 'active' ? 'Active' : account.status === 'error' ? 'Inactive' : 'Inactive',
        connected: account.status === 'active',
        lastSync: account.updated_at ? new Date(account.updated_at).toLocaleDateString() : 'Never',
        messagesPerDay: account.daily_message_limit || 50,
        connectionRequests: 0
    }));

    // Use only real scraping campaigns data
    const leadScrapingCampaigns = realScrapingCampaigns.map(campaign => ({
        id: campaign.id,
        name: campaign.name,
        status: campaign.status === 'running' ? 'Running' : campaign.status === 'completed' ? 'Completed' : campaign.status === 'paused' ? 'Paused' : campaign.status === 'stopped' ? 'Stopped' : campaign.status === 'queued' ? 'Queued' : 'Paused',
        platform: 'Multi-Platform',
        criteria: 'Custom targeting criteria',
        scraped: campaign.leads_collected || 0,
        verified: Math.floor((campaign.leads_collected || 0) * 1),
        lastRun: campaign.updated_at ? new Date(campaign.updated_at).toLocaleDateString() : 'Never',
        nextRun: campaign.status === 'running' ? 'Running' : campaign.status === 'paused' ? 'Paused' : 'Completed',
        targetCount: campaign.target_count || 0,
        progressData: campaign.progress_data || null
    }));

    // Filter and sort campaigns based on search term and filters
    const filteredCampaigns = campaigns
        .filter(campaign => {
            const matchesSearch = campaign.name.toLowerCase().includes(campaignSearchTerm.toLowerCase());
            const matchesIndustry = campaignIndustryFilter === '' || campaign.industry === campaignIndustryFilter;
            return matchesSearch && matchesIndustry;
        })
        .sort((a, b) => {
            if (campaignSortBy === 'date') {
                return new Date(b.lastRun) - new Date(a.lastRun);
            } else if (campaignSortBy === 'name') {
                return a.name.localeCompare(b.name);
            } else if (campaignSortBy === 'leads') {
                return b.scraped - a.scraped;
            }
            return 0;
        });

    // Filter leads based on search term and filters
    const filteredLeads = leads.filter(lead => {
        const matchesSearch = leadsSearchTerm === '' || 
            lead.name.toLowerCase().includes(leadsSearchTerm.toLowerCase()) ||
            lead.company.toLowerCase().includes(leadsSearchTerm.toLowerCase()) ||
            lead.email.toLowerCase().includes(leadsSearchTerm.toLowerCase());
        
        const matchesCampaign = leadsFilterCampaign === '' || 
            lead.campaign === leadsFilterCampaign;
        
        const matchesStatus = leadsFilterStatus === '' || 
            lead.status === leadsFilterStatus;
        
        return matchesSearch && matchesCampaign && matchesStatus;
    });

    // Get unique campaign names for filter dropdown
    const uniqueCampaigns = [...new Set(leads.map(lead => lead.campaign))].filter(Boolean);

    // Get unique statuses and industries for campaign filters
    const uniqueCampaignStatuses = [...new Set(campaigns.map(c => c.status))].filter(Boolean);
    const uniqueIndustries = [...new Set(campaigns.map(c => c.industry))].filter(Boolean);

    // Get unique statuses for lead filter dropdown
    const uniqueLeadStatuses = [...new Set(leads.map(lead => lead.status))].filter(Boolean);

    const StatusBadge = ({ status }) => {
        const styles = {
            'Active': 'bg-[#00C853] text-white',
            'Draft': 'bg-[#808080] text-white',
            'Completed': 'bg-[#0D47A1] text-white',
            'Paused': 'bg-[#FF9800] text-white',
            'Stopped': 'bg-[#D32F2F] text-white',
            'Responded': 'bg-[#00C853] text-white',
            'Sent': 'bg-[#1976D2] text-white',
            'Opened': 'bg-[#FFB300] text-black',
            'Meeting Scheduled': 'bg-[#9C27B0] text-white',
            'Bounced': 'bg-[#D32F2F] text-white',
            'Running': 'bg-[#00C853] text-white',
            'Queued': 'bg-[#FFB300] text-white',
            'Inactive': 'bg-[#808080] text-white'
        };

        return (
            <span className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-medium ${styles[status] || 'bg-[#2A2A2A] text-[#B0B0B0]'}`}>
                {status}
            </span>
        );
    };

    const TableRow = ({ children, hover = true, onClick = () => {} }) => (
        <div
            className={`flex items-center py-3 px-6 border-b border-[#2A2A2A] ${hover ? 'hover:bg-[#1A1A1A] cursor-pointer' : ''} transition-colors duration-150`}
            onClick={onClick}
        >
            {children}
        </div>
    );

    const Avatar = ({ name, username, size = "sm" }) => {
        const sizeClasses = {
            sm: "w-8 h-8 text-xs",
            md: "w-10 h-10 text-sm",
            lg: "w-12 h-12 text-base"
        };

        // If we have a username, use unavatar.io with X/Twitter
        if (username) {
            // Remove @ symbol if present
            const cleanUsername = username.replace('@', '');
            return (
                <img
                    src={`https://unavatar.io/x/${cleanUsername}?fallback=https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=0D47A1&color=fff`}
                    alt={name}
                    className={`${sizeClasses[size]} rounded-full object-cover`}
                    onError={(e) => {
                        // If image fails to load, replace with initials fallback
                        e.currentTarget.style.display = 'none';
                        const fallbackDiv = document.createElement('div');
                        fallbackDiv.className = `${sizeClasses[size]} bg-[#0D47A1] rounded-full flex items-center justify-center text-white font-medium`;
                        fallbackDiv.textContent = name;
                        e.currentTarget.parentNode?.replaceChild(fallbackDiv, e.currentTarget);
                    }}
                />
            );
        }

        // Fallback to initials if no username
        return (
            <div className={`${sizeClasses[size]} bg-[#0D47A1] rounded-full flex items-center justify-center text-white font-medium`}>
                {name}
            </div>
        );
    };

    return (
        <NotificationProvider>
        <>
        <ImpersonationBanner />
        <div className="h-screen bg-[#121212] flex fixed inset-0">
            {/* Enhanced Sidebar */}
            <div className="w-72 bg-[#121212] flex flex-col py-6 px-4 space-y-6 fixed left-0 top-0 bottom-0 hidden lg:flex">
                {/* Logo & User Info */}
                <div className="space-y-4">
                    <div className="flex items-center space-x-3 px-3">
                        <img className="w-8 h-8" src="/logo.png" />
                        <div>
                            <h1 className="text-[#F5F5F5] font-semibold text-sm">GramFunnels</h1>
                            <p className="text-[#808080] text-xs">Outreach Platform</p>
                        </div>
                    </div>

                    {/* User Profile */}
                    <UserProfile />
                </div>

                {/* Quick Stats */}
                <div className="px-3">
                    <div className="text-[#B0B0B0] text-xs font-medium mb-3 uppercase tracking-wide">Today's Overview</div>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="bg-[#1A1A1A] rounded-lg p-3 border border-[#2A2A2A]">
                            <div className="text-[#F5F5F5] text-lg font-semibold">{todayStats.sent}</div>
                            <div className="text-[#808080] text-xs">Sent</div>
                        </div>
                        <div className="bg-[#1A1A1A] rounded-lg p-3 border border-[#2A2A2A]">
                            <div className="text-[#00C853] text-lg font-semibold">N/A</div>
                            <div className="text-[#808080] text-xs">Replies</div>
                        </div>
                    </div>
                </div>

                {/* Trial DM Indicator */}
                {/*<TrialDMIndicator />*/}

                {/* Main Navigation */}
                <div>
                    <div className="text-[#B0B0B0] text-xs font-medium mb-3 px-3 uppercase tracking-wide">Main</div>
                    <nav className="flex flex-col space-y-1">
                        <div
                            className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                                activePage === 'campaigns'
                                    ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                    : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                            }`}
                            onClick={() => setActivePage('campaigns')}
                        >
                            <div className="flex items-center space-x-3">
                                <Target className="w-4 h-4" />
                                <span className="text-sm font-medium">Campaigns</span>
                            </div>
                            <span className="text-xs bg-[#2A2A2A] text-[#B0B0B0] px-2 py-1 rounded-full">{realCampaigns.length}</span>
                        </div>
                        <div
                            className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                                activePage === 'leads'
                                    ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                    : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                            }`}
                            onClick={() => setActivePage('leads')}
                        >
                            <div className="flex items-center space-x-3">
                                <Users className="w-4 h-4" />
                                <span className="text-sm font-medium">Leads</span>
                            </div>
                            <span className="text-xs bg-[#2A2A2A] text-[#B0B0B0] px-2 py-1 rounded-full">{realLeads.length}</span>
                        </div>
                        <div
                            className={`flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                                activePage === 'social-accounts'
                                    ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                    : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                            }`}
                            onClick={() => setActivePage('social-accounts')}
                        >
                            <FaXTwitter className="w-4 h-4" />
                            <span className="text-sm font-medium">Social Accounts</span>
                        </div>
                        <div
                            className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                                activePage === 'lead-scraping'
                                    ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                    : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                            }`}
                            onClick={() => setActivePage('lead-scraping')}
                        >
                            <div className="flex items-center space-x-3">
                                <Search className="w-4 h-4" />
                                <span className="text-sm font-medium">Lead Scraping</span>
                            </div>
                            <span className="text-xs bg-[#2A2A2A] text-[#B0B0B0] px-2 py-1 rounded-full">{realScrapingCampaigns.length}</span>
                        </div>
                        <div
                            className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                                activePage === 'workflows'

                                    ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                    : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                            }`}
                            onClick={() => navigate('/workflows')}
                        >

                            <div className="flex items-center space-x-3">
                                <Zap className="w-4 h-4" />
                                <span className="text-sm font-medium">Workflows</span>
                            </div>
                        </div>
                        <div
                            className={`flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                                activePage === 'inbox'
                                    ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                    : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                            }`}
                            onClick={() => navigate('/inbox')}
                        >
                            <MessageCircle className="w-4 h-4" />
                            <span className="text-sm font-medium">Inbox</span>
                        </div>
                    </nav>
                </div>

                {/* Learning Section */}
                {/*<div className="mt-6">*/}
                {/*    <div className="text-[#B0B0B0] text-xs font-medium mb-3 px-3 uppercase tracking-wide">Learning</div>*/}
                {/*    <nav className="flex flex-col space-y-1">*/}
                {/*        <div*/}
                {/*            className={`flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${*/}
                {/*                activePage === 'courses'*/}
                {/*                    ? 'text-[#F5F5F5] bg-[#0D47A1]'*/}
                {/*                    : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'*/}
                {/*            }`}*/}
                {/*            onClick={() => setActivePage('courses')}*/}
                {/*        >*/}
                {/*            <BookOpen className="w-4 h-4" />*/}
                {/*            <span className="text-sm font-medium">My Courses</span>*/}
                {/*        </div>*/}
                {/*    </nav>*/}
                {/*</div>*/}



                {/* Divider */}
                <div className="border-t border-[#2A2A2A] mx-3"></div>

                {/* Management Section */}
                <div>
                    <div className="text-[#B0B0B0] text-xs font-medium mb-3 px-3 uppercase tracking-wide">Management</div>
                    <div className="flex flex-col space-y-1">
                        <div 
                            className="flex items-center space-x-3 px-3 py-2 text-[#808080] rounded-lg hover:bg-[#2A2A2A] hover:text-[#F5F5F5] transition-colors cursor-pointer"
                            onClick={() => navigate('/settings')}
                        >
                            <Settings className="w-4 h-4" />
                            <span className="text-sm">Settings</span>
                        </div>
                        <div 
                            className="flex items-center space-x-3 px-3 py-2 text-[#808080] rounded-lg hover:bg-[#2A2A2A] hover:text-[#F5F5F5] transition-colors cursor-pointer"
                            onClick={() => navigate('/billing')}
                        >
                            <CreditCard className="w-4 h-4" />
                            <span className="text-sm">Billing</span>
                        </div>
                    </div>
                </div>

                {/* Help & Support */}
                <div className="mt-auto space-y-2">
                    <a 
                        href="mailto:hello@gramfunnels.com"
                        className="flex items-center space-x-3 px-3 py-2 text-[#808080] rounded-lg hover:bg-[#2A2A2A] hover:text-[#F5F5F5] transition-colors cursor-pointer"
                    >
                        <HelpCircle className="w-4 h-4" />
                        <span className="text-sm">Help & Support</span>
                    </a>
                    <a 
                        href="https://gramfunnels.slack.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center space-x-3 px-3 py-2 text-[#808080] rounded-lg hover:bg-[#2A2A2A] hover:text-[#F5F5F5] transition-colors cursor-pointer"
                    >
                        <Slack className="w-4 h-4" />
                        <span className="text-sm">Join Private Slack</span>
                    </a>

                </div>
            </div>

            {/* Main Content Container - Floating Panel */}
            <div className="fixed left-0 lg:left-72 right-0 top-0 bottom-0 p-2 sm:pl-4 sm:pr-6 lg:pl-2 lg:pr-6 py-4 sm:py-6">
                <div className="bg-[#1E1E1E] rounded-2xl shadow-2xl h-full flex flex-col">
                    {/* Header */}
                    <header className="px-6 py-4 border-b border-[#2A2A2A]">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                                <button 
                                    className="lg:hidden p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors duration-150"
                                    onClick={() => setShowMobileSidebar(true)}
                                >
                                    <Menu className="w-5 h-5 text-[#808080]" />
                                </button>
                                {/*<img className="w-8 h-8" src="/logo.png" />*/}
                                <div>
                                    <h1 className="text-xl font-semibold text-[#F5F5F5]">GramFunnels</h1>
                                    <p className="text-xs text-[#808080]">Outreach Management Platform</p>
                                </div>
                            </div>
                            <div className="flex items-center space-x-1 sm:space-x-2 lg:space-x-3">
                                <NotificationDropdown />
                                <a 
                                    href="mailto:hello@gramfunnels.com"
                                    className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors duration-150 hidden sm:block"
                                    title="Help & Support"
                                >
                                    <HelpCircle className="w-4 h-4 text-[#808080]" />
                                </a>
                                <a 
                                    href="https://gramfunnels.slack.com"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors duration-150 hidden sm:block"
                                    title="Join Private Slack"
                                >
                                    <Slack className="w-4 h-4 text-[#808080]" />
                                </a>
                                <button 
                                    className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors duration-150 hidden sm:block"
                                    onClick={() => navigate('/settings')}
                                >
                                    <Settings className="w-4 h-4 text-[#808080]" />
                                </button>
                                <button
                                    onClick={() => setShowCampaignModal(true)}
                                    className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-3 sm:px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150 flex items-center space-x-1 sm:space-x-2"
                                >
                                    <Plus className="w-4 h-4" />
                                    <span className="hidden sm:inline">New Campaign</span>
                                    <span className="sm:hidden">New</span>
                                </button>
                            </div>
                        </div>
                    </header>

                    {/* Stats Bar */}
                    <div className="px-6 py-6 border-b border-[#2A2A2A]">
                        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6">
                            {isLoading || isRefreshing ? (
                                // Loading state for stats
                                Array.from({ length: 4 }).map((_, index) => (
                                    <div key={index} className="bg-[#121212] rounded-xl p-4 border border-[#2A2A2A] animate-pulse">
                                        <div className="flex items-center justify-between mb-3">
                                            <div className="w-5 h-5 bg-[#2A2A2A] rounded"></div>
                                            <div className="w-8 h-3 bg-[#2A2A2A] rounded"></div>
                                        </div>
                                        <div className="h-8 bg-[#2A2A2A] rounded w-16 mb-1"></div>
                                        <div className="h-4 bg-[#2A2A2A] rounded w-24"></div>
                                    </div>
                                ))
                            ) : (
                                stats.map((stat, index) => (
                                    <div key={index} className="bg-[#121212] rounded-xl p-4 border border-[#2A2A2A]">
                                        <div className="flex items-center justify-between mb-3">
                                            <stat.icon className={`w-5 h-5 ${stat.color}`} />
                                            <div className={`text-xs ${stat.change.startsWith('+') ? 'text-[#00C853]' : stat.change === '0' ? 'text-[#808080]' : 'text-[#D32F2F]'}`}>
                                                {stat.change !== '0' && stat.change}
                                            </div>
                                        </div>
                                        <div className="text-2xl font-semibold text-[#F5F5F5] mb-1">{stat.value}</div>
                                        <div className="text-[#B0B0B0] text-sm">{stat.label}</div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Navigation */}
                    <div className="px-6 py-4 border-b border-[#2A2A2A]">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-6">
                                {[
                                    { key: 'campaigns', label: 'Campaigns', icon: Target },
                                    { key: 'leads', label: 'Leads', icon: Users },
                                    { key: 'social-accounts', label: 'Social Accounts', icon: FaXTwitter },
                                    { key: 'lead-scraping', label: 'Lead Scraping', icon: Search }
                                ].map((tab) => (
                                    <button
                                        key={tab.key}
                                        onClick={() => setActivePage(tab.key)}
                                        className={`flex items-center space-x-2 text-sm font-medium pb-2 border-b-2 transition-colors duration-150 ${
                                            activePage === tab.key
                                                ? 'text-[#F5F5F5] border-[#0D47A1]'
                                                : 'text-[#B0B0B0] border-transparent hover:text-[#F5F5F5]'
                                        }`}
                                    >
                                        <tab.icon className="w-4 h-4" />
                                        <span>{tab.label}</span>
                                    </button>
                                ))}
                            </div>
                            <div className="flex items-center space-x-2">
                                <button
                                    onClick={handleRefresh}
                                    disabled={isRefreshing}
                                    className="flex items-center space-x-2 text-[#B0B0B0] hover:text-[#F5F5F5] text-sm px-3 py-1.5 rounded-md hover:bg-[#2A2A2A] transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                                    <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Content */}
                    <div className="px-6 py-6 flex-1 overflow-auto">
                        {activePage === 'campaigns' && (
                            <div className="space-y-6">
                                {/* Campaign Status Tabs */}
                                <div className="flex items-center space-x-1 bg-[#121212] p-1 rounded-lg border border-[#2A2A2A] w-fit">
                                    {['active', 'completed', 'stopped', 'paused', 'workflows'].map((tab) => (
                                        <button
                                            key={tab}
                                            onClick={() => setActiveSubTab(tab)}
                                            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors capitalize ${
                                                activeSubTab === tab
                                                    ? 'bg-[#0D47A1] text-white'
                                                    : 'text-[#808080] hover:text-[#F5F5F5] hover:bg-[#2A2A2A]'
                                            }`}
                                        >
                                            {tab}
                                        </button>
                                    ))}

                                </div>

                                {/* Search and Actions */}
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center space-x-4">
                                        <div className="relative">
                                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[#808080] w-4 h-4" />
                                            <input
                                                type="text"
                                                value={campaignSearchTerm}
                                                onChange={(e) => setCampaignSearchTerm(e.target.value)}
                                                placeholder="Search campaigns..."
                                                className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg pl-10 pr-4 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150 w-full min-w-0 sm:w-80"
                                            />
                                        </div>
                                        <button
                                            onClick={() => setShowCampaignFilters(!showCampaignFilters)}
                                            className={`flex items-center space-x-2 text-sm px-3 py-2 rounded-lg transition-all duration-150 ${
                                                showCampaignFilters || campaignIndustryFilter
                                                    ? 'bg-[#0D47A1] text-white'
                                                    : 'text-[#B0B0B0] hover:text-[#F5F5F5] hover:bg-[#2A2A2A]'
                                            }`}
                                        >
                                            <Filter className="w-4 h-4" />
                                            <span>Filter</span>
                                            {campaignIndustryFilter && (
                                                <span className="bg-white text-[#0D47A1] rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold">
                                                    1
                                                </span>
                                            )}
                                        </button>
                                    </div>
                                    <div className="flex items-center space-x-3">
                                        <div className="relative">
                                            <button
                                                onClick={() => {
                                                    setShowSortDropdown(!showSortDropdown);
                                                    setShowIndustryDropdown(false);
                                                }}
                                                className="flex items-center space-x-2 text-sm transition-colors duration-150 px-3 py-2 rounded-lg text-[#B0B0B0] hover:text-[#F5F5F5] hover:bg-[#2A2A2A]"
                                            >
                                                <span>Sort</span>
                                                <ChevronDown className="w-4 h-4" />
                                            </button>
                                            {showSortDropdown && (
                                                <div className="absolute top-full mt-2 right-0 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg shadow-lg py-2 min-w-[160px] z-50">
                                                    <button
                                                        onClick={() => {
                                                            setCampaignSortBy('date');
                                                            setShowSortDropdown(false);
                                                        }}
                                                        className={`w-full text-left px-4 py-2 text-sm hover:bg-[#2A2A2A] transition-colors ${
                                                            campaignSortBy === 'date' ? 'text-[#0D47A1] font-medium' : 'text-[#F5F5F5]'
                                                        }`}
                                                    >
                                                        Date (Newest)
                                                    </button>
                                                    <button
                                                        onClick={() => {
                                                            setCampaignSortBy('name');
                                                            setShowSortDropdown(false);
                                                        }}
                                                        className={`w-full text-left px-4 py-2 text-sm hover:bg-[#2A2A2A] transition-colors ${
                                                            campaignSortBy === 'name' ? 'text-[#0D47A1] font-medium' : 'text-[#F5F5F5]'
                                                        }`}
                                                    >
                                                        Name (A-Z)
                                                    </button>
                                                    <button
                                                        onClick={() => {
                                                            setCampaignSortBy('leads');
                                                            setShowSortDropdown(false);
                                                        }}
                                                        className={`w-full text-left px-4 py-2 text-sm hover:bg-[#2A2A2A] transition-colors ${
                                                            campaignSortBy === 'leads' ? 'text-[#0D47A1] font-medium' : 'text-[#F5F5F5]'
                                                        }`}
                                                    >
                                                        Leads (Most)
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                        <div className="relative">
                                            <button
                                                onClick={() => {
                                                    setShowIndustryDropdown(!showIndustryDropdown);
                                                    setShowSortDropdown(false);
                                                }}
                                                className={`flex items-center space-x-2 text-sm transition-colors duration-150 px-3 py-2 rounded-lg ${
                                                    campaignIndustryFilter
                                                        ? 'bg-[#0D47A1] text-white'
                                                        : 'text-[#B0B0B0] hover:text-[#F5F5F5] hover:bg-[#2A2A2A]'
                                                }`}
                                            >
                                                <span>{campaignIndustryFilter || 'Industry'}</span>
                                                <ChevronDown className="w-4 h-4" />
                                            </button>
                                            {showIndustryDropdown && (
                                                <div className="absolute top-full mt-2 right-0 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg shadow-lg py-2 min-w-[160px] z-50">
                                                    <button
                                                        onClick={() => {
                                                            setCampaignIndustryFilter('');
                                                            setShowIndustryDropdown(false);
                                                        }}
                                                        className="w-full text-left px-4 py-2 text-sm text-[#F5F5F5] hover:bg-[#2A2A2A] transition-colors"
                                                    >
                                                        All Industries
                                                    </button>
                                                    {uniqueIndustries.map(industry => (
                                                        <button
                                                            key={industry}
                                                            onClick={() => {
                                                                setCampaignIndustryFilter(industry);
                                                                setShowIndustryDropdown(false);
                                                            }}
                                                            className="w-full text-left px-4 py-2 text-sm text-[#F5F5F5] hover:bg-[#2A2A2A] transition-colors"
                                                        >
                                                            {industry}
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Campaigns Grid */}
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                    {isLoading || isRefreshing ? (
                                        // Loading state
                                        Array.from({ length: 4 }).map((_, index) => (
                                            <div key={index} className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6 animate-pulse">
                                                <div className="flex items-start justify-between mb-4">
                                                    <div className="flex-1">
                                                        <div className="h-6 bg-[#2A2A2A] rounded w-3/4 mb-2"></div>
                                                        <div className="h-4 bg-[#2A2A2A] rounded w-1/2"></div>
                                                    </div>
                                                    <div className="flex items-center space-x-2">
                                                        <div className="h-6 w-16 bg-[#2A2A2A] rounded"></div>
                                                        <div className="w-8 h-8 bg-[#2A2A2A] rounded"></div>
                                                    </div>
                                                </div>
                                                <div className="grid grid-cols-3 gap-4 mb-4">
                                                    <div>
                                                        <div className="h-6 bg-[#2A2A2A] rounded w-12 mb-1"></div>
                                                        <div className="h-3 bg-[#2A2A2A] rounded w-16"></div>
                                                    </div>
                                                    <div>
                                                        <div className="h-6 bg-[#2A2A2A] rounded w-12 mb-1"></div>
                                                        <div className="h-3 bg-[#2A2A2A] rounded w-20"></div>
                                                    </div>
                                                    <div>
                                                        <div className="h-6 bg-[#2A2A2A] rounded w-12 mb-1"></div>
                                                        <div className="h-3 bg-[#2A2A2A] rounded w-14"></div>
                                                    </div>
                                                </div>
                                                <div className="flex items-center justify-between text-sm mb-4">
                                                    <div className="h-4 bg-[#2A2A2A] rounded w-32"></div>
                                                    <div className="h-4 bg-[#2A2A2A] rounded w-24"></div>
                                                </div>
                                                <div className="flex items-center justify-between pt-4 border-t border-[#2A2A2A]">
                                                    <div className="h-4 bg-[#2A2A2A] rounded w-20"></div>
                                                    <div className="flex items-center space-x-1">
                                                        <div className="w-8 h-8 bg-[#2A2A2A] rounded"></div>
                                                        <div className="w-8 h-8 bg-[#2A2A2A] rounded"></div>
                                                        <div className="w-8 h-8 bg-[#2A2A2A] rounded"></div>
                                                    </div>
                                                </div>
                                            </div>
                                        ))
                                    ) : campaigns.length === 0 ? (
                                        // Empty state
                                        <div className="col-span-full flex flex-col items-center justify-center py-16">
                                            <Target className="w-16 h-16 text-[#808080] mb-4" />
                                            <h3 className="text-xl font-medium text-[#F5F5F5] mb-2">No campaigns yet</h3>
                                            <p className="text-[#808080] text-center mb-6 max-w-md">
                                                Get started by creating your first outreach campaign. Connect your social accounts and start reaching out to potential leads.
                                            </p>
                                            <button
                                                onClick={() => setShowCampaignModal(true)}
                                                className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-6 py-3 rounded-lg text-sm font-medium transition-colors duration-150 flex items-center space-x-2"
                                            >
                                                <Plus className="w-4 h-4" />
                                                <span>Create Your First Campaign</span>
                                            </button>
                                        </div>
                                    ) : (
                                        // Data loaded state
                                        filteredCampaigns
                                            .filter(campaign => {
                                                const isWorkflow = campaign.name.startsWith('Workflow:');

                                                // If workflows tab is selected, only show workflows
                                                if (activeSubTab === 'workflows') {
                                                    return isWorkflow;
                                                }

                                                // For other tabs, exclude workflows and filter by status
                                                if (isWorkflow) return false;

                                                if (activeSubTab === 'active') return campaign.status === 'Active';
                                                if (activeSubTab === 'draft') return campaign.status === 'Draft';
                                                if (activeSubTab === 'stopped') return campaign.status === 'Stopped';
                                                if (activeSubTab === 'completed') return campaign.status === 'Completed';
                                                if (activeSubTab === 'paused') return campaign.status === 'Paused';
                                                return true;
                                            })
                                            .map((campaign) => (
                                                <div 
                                                    key={campaign.id} 
                                                    className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6 hover:border-[#0D47A1] transition-colors duration-150 cursor-pointer"
                                                    onClick={() => handleCampaignClick(campaign.id)}
                                                >
                                                    <div className="flex items-start justify-between mb-4">
                                                        <div>
                                                            <h3 className="text-[#F5F5F5] font-medium text-lg mb-1">{campaign.name}</h3>
                                                            <p className="text-[#808080] text-sm">{campaign.industry} • {campaign.stage}</p>
                                                        </div>
                                                        <div className="flex items-center space-x-2">
                                                            <StatusBadge status={campaign.status} />
                                                            <button className="p-1 hover:bg-[#2A2A2A] rounded transition-colors duration-150">
                                                                <MoreHorizontal className="w-4 h-4 text-[#808080]" />
                                                            </button>
                                                        </div>
                                                    </div>

                                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 mb-4">
                                                        <div>
                                                            <div className="text-xl font-semibold text-[#F5F5F5]">
                                                                {campaign.status === 'Active' && campaign.progressData
                                                                    ? campaign.totalLeads
                                                                    : campaign.status === 'Active'
                                                                        ? campaign.leads
                                                                        : campaign.leads}
                                                            </div>
                                                            <div className="text-[#808080] text-xs">Total Leads</div>
                                                        </div>
                                                        <div>
                                                            <div className="text-xl font-semibold text-[#0D47A1]">
                                                                {campaign.status === 'Active' && campaign.progressData
                                                                    ? campaign.progressData.sent
                                                                    : campaign.status === 'Active'
                                                                        ? campaign.sent
                                                                        : campaign.sent}
                                                            </div>
                                                            <div className="text-[#808080] text-xs">Messages Sent</div>
                                                        </div>
                                                        <div>
                                                            <div className="text-xl font-semibold text-[#FFB300]">
                                                                {campaign.status === 'Active' && campaign.progressData && campaign.totalLeads > 0
                                                                    ? Math.round((campaign.progressData.sent / campaign.totalLeads) * 100)
                                                                    : campaign.total_attempts > 0
                                                                        ? Math.round((campaign.sent / campaign.total_attempts) * 100)
                                                                        : 0}%
                                                            </div>
                                                            <div className="text-[#808080] text-xs">
                                                                {campaign.status === 'Active' ? 'Progress' : 'Delivery Rate'}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Progress bar for running campaigns */}
                                                    {campaign.status === 'Active' && campaign.progressData && (
                                                        <div className="mb-4">
                                                            <div className="flex items-center justify-between text-xs text-[#808080] mb-1">
                                                                <span>{campaign.progressData.message || 'Sending DMs...'}</span>
                                                                <span>{campaign.progressData.sent}/{campaign.totalLeads}</span>
                                                            </div>
                                                            <div className="w-full bg-[#2A2A2A] rounded-full h-2">
                                                                <div
                                                                    className="bg-[#0D47A1] h-2 rounded-full transition-all duration-300"
                                                                    style={{ width: `${Math.min((campaign.progressData.sent / campaign.totalLeads) * 100, 100)}%` }}
                                                                />
                                                            </div>
                                                        </div>
                                                    )}

                                                    <div className="flex items-center justify-between text-sm">
                                                        <div className="text-[#808080]">
                                                            {campaign.status !== 'Active' && (
                                                                <span>Progress: <span className="text-[#F5F5F5] font-medium">{campaign.leads > 0 ? Math.round((campaign.sent / campaign.leads) * 100) : 0}% contacted</span></span>
                                                            )}
                                                            {campaign.status === 'Active' && campaign.progressData && (
                                                                <span className="text-xs">
                                                                    Failed: {campaign.progressData.failed} • Skipped: {campaign.progressData.skipped}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="text-[#808080]">
                                                            Updated {campaign.updated}
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center justify-between mt-4 pt-4 border-t border-[#2A2A2A]">
                                                        <div className="flex items-center space-x-2">
                                                            {campaign.status === 'Active' && <Play className="w-4 h-4 text-[#00C853]" />}
                                                            {campaign.status === 'Paused' && <Pause className="w-4 h-4 text-[#FF9800]" />}
                                                            {campaign.status === 'Draft' && <Edit3 className="w-4 h-4 text-[#808080]" />}
                                                            {campaign.status === 'Completed' && <CheckCircle2 className="w-4 h-4 text-[#0D47A1]" />}
                                                            {campaign.status === 'Stopped' && <StopCircle className="w-4 h-4 text-[#D32F2F]" />}
                                                            <span className="text-[#808080] text-sm">{campaign.status}</span>
                                                        </div>
                                                        <div className="flex items-center space-x-1">
                                                            {(campaign.status === 'Active' || campaign.status === 'Running') && (
                                                                <button
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        handleStopCampaign(campaign.id);
                                                                    }}
                                                                    disabled={actionLoadingId === campaign.id}
                                                                    className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
                                                                    title="Stop Campaign"
                                                                >
                                                                    {actionLoadingId === campaign.id ? (
                                                                        <Loader2 className="w-4 h-4 animate-spin text-[#D32F2F]" />
                                                                    ) : (
                                                                        <StopCircle className="w-4 h-4 text-[#D32F2F]" />
                                                                    )}
                                                                </button>
                                                            )}
                                                            <button
                                                                className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150"
                                                                title="Edit Campaign"
                                                            >
                                                                <Edit3 className="w-4 h-4 text-[#808080]" />
                                                            </button>
                                                            <button
                                                                className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150"
                                                                title="View Analytics"
                                                            >
                                                                <BarChart3 className="w-4 h-4 text-[#808080]" />
                                                            </button>
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    handleDeleteCampaign(campaign.id);
                                                                }}
                                                                disabled={actionLoadingId === campaign.id || ['Active', 'Running'].includes(campaign.status)}
                                                                className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150 text-[#D32F2F] disabled:opacity-50 disabled:cursor-not-allowed"
                                                                title={['Active', 'Running'].includes(campaign.status) ? "Stop campaign before deleting" : "Delete Campaign"}
                                                            >
                                                                {actionLoadingId === campaign.id ? (
                                                                    <Loader2 className="w-4 h-4 animate-spin" />
                                                                ) : (
                                                                    <Trash2 className="w-4 h-4" />
                                                                )}
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))
                                    )}
                                </div>
                            </div>
                        )}

                        {activePage === 'leads' && (
                            <div className="space-y-6">
                                {/* Search and Actions */}
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center space-x-4">
                                        <div className="relative">
                                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[#808080] w-4 h-4" />
                                            <input
                                                type="text"
                                                value={leadsSearchTerm}
                                                onChange={(e) => setLeadsSearchTerm(e.target.value)}
                                                placeholder="Search leads..."
                                                className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg pl-10 pr-4 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150 w-full min-w-0 sm:w-80"
                                            />
                                        </div>
                                        <button className="flex items-center space-x-2 text-[#B0B0B0] hover:text-[#F5F5F5] text-sm px-3 py-2 rounded-lg hover:bg-[#2A2A2A] transition-all duration-150">
                                            <Filter className="w-4 h-4" />
                                            <span>Filter</span>
                                        </button>
                                    </div>
                                    <div className="flex items-center space-x-3">
                                        <select 
                                            value={leadsFilterCampaign}
                                            onChange={(e) => setLeadsFilterCampaign(e.target.value)}
                                            className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] text-sm focus:outline-none focus:border-[#0D47A1] transition-colors duration-150"
                                        >
                                            <option value="">All Campaigns</option>
                                            {uniqueCampaigns.map(campaign => (
                                                <option key={campaign} value={campaign}>{campaign}</option>
                                            ))}
                                        </select>
                                        <select 
                                            value={leadsFilterStatus}
                                            onChange={(e) => setLeadsFilterStatus(e.target.value)}
                                            className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] text-sm focus:outline-none focus:border-[#0D47A1] transition-colors duration-150"
                                        >
                                            <option value="">All Statuses</option>
                                            {uniqueLeadStatuses.map(status => (
                                                <option key={status} value={status}>{status}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                {/* Leads Content */}
                                {isLoading || isRefreshing ? (
                                    // Loading state
                                    <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] overflow-hidden">
                                        {/* Header */}
                                        <div className="flex items-center py-4 px-6 border-b border-[#2A2A2A] bg-[#1A1A1A]">
                                            <div className="flex-1 text-[#B0B0B0] text-sm font-medium">Contact</div>
                                            <div className="w-40 text-[#B0B0B0] text-sm font-medium">Company</div>
                                            <div className="w-32 text-[#B0B0B0] text-sm font-medium">Status</div>
                                            <div className="w-40 text-[#B0B0B0] text-sm font-medium">Campaign</div>
                                            <div className="w-32 text-[#B0B0B0] text-sm font-medium">Last Activity</div>
                                            <div className="w-20 text-[#B0B0B0] text-sm font-medium">Actions</div>
                                        </div>
                                        {Array.from({ length: 5 }).map((_, index) => (
                                            <div key={index} className="flex items-center py-3 px-6 border-b border-[#2A2A2A] animate-pulse">
                                                <div className="flex-1 flex items-center space-x-3">
                                                    <div className="w-10 h-10 bg-[#2A2A2A] rounded-full"></div>
                                                    <div className="flex-1">
                                                        <div className="h-4 bg-[#2A2A2A] rounded w-32 mb-1"></div>
                                                        <div className="h-3 bg-[#2A2A2A] rounded w-24"></div>
                                                    </div>
                                                </div>
                                                <div className="w-40">
                                                    <div className="h-4 bg-[#2A2A2A] rounded w-24 mb-1"></div>
                                                    <div className="h-3 bg-[#2A2A2A] rounded w-32"></div>
                                                </div>
                                                <div className="w-32">
                                                    <div className="h-6 w-16 bg-[#2A2A2A] rounded"></div>
                                                </div>
                                                <div className="w-40">
                                                    <div className="h-4 bg-[#2A2A2A] rounded w-28"></div>
                                                </div>
                                                <div className="w-32">
                                                    <div className="h-4 bg-[#2A2A2A] rounded w-20"></div>
                                                </div>
                                                <div className="w-20 flex items-center space-x-1">
                                                    <div className="w-8 h-8 bg-[#2A2A2A] rounded"></div>
                                                    <div className="w-8 h-8 bg-[#2A2A2A] rounded"></div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : filteredLeads.length === 0 ? (
                                    // Empty state
                                    <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] flex flex-col items-center justify-center py-16">
                                        <Users className="w-16 h-16 text-[#808080] mb-4" />
                                        <h3 className="text-xl font-medium text-[#F5F5F5] mb-2">No leads yet</h3>
                                        <p className="text-[#808080] text-center mb-6 max-w-md">
                                            Your leads will appear here once you start running campaigns and collecting contact information.
                                        </p>
                                        <button
                                            onClick={() => setActivePage('campaigns')}
                                            className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-6 py-3 rounded-lg text-sm font-medium transition-colors duration-150 flex items-center space-x-2"
                                        >
                                            <Target className="w-4 h-4" />
                                            <span>View Campaigns</span>
                                        </button>
                                    </div>
                                ) : (
                                    // Data loaded state
                                    <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] overflow-hidden">
                                        {/* Header */}
                                        <div className="flex items-center py-4 px-6 border-b border-[#2A2A2A] bg-[#1A1A1A]">
                                            <div className="flex-1 text-[#B0B0B0] text-sm font-medium">Contact</div>
                                            <div className="w-40 text-[#B0B0B0] text-sm font-medium">Company</div>
                                            <div className="w-32 text-[#B0B0B0] text-sm font-medium">Status</div>
                                            <div className="w-40 text-[#B0B0B0] text-sm font-medium">Campaign</div>
                                            <div className="w-32 text-[#B0B0B0] text-sm font-medium">Last Activity</div>
                                            <div className="w-20 text-[#B0B0B0] text-sm font-medium">Actions</div>
                                        </div>

                                        {/* Rows */}
                                        {filteredLeads.map((lead, index) => (
                                            <TableRow key={index}>
                                                <div className="flex-1 flex items-center space-x-3">
                                                    <Avatar name={lead.avatar} username={lead.username} size="md" />
                                                    <div>
                                                        <div className="text-[#F5F5F5] font-medium text-sm">{lead.name}</div>
                                                        <div className="text-[#808080] text-sm">{lead.title}</div>
                                                    </div>
                                                </div>
                                                <div className="w-40">
                                                    <div className="text-[#F5F5F5] text-sm font-medium">{lead.company}</div>
                                                    <div className="text-[#808080] text-xs">{lead.email}</div>
                                                </div>
                                                <div className="w-32">
                                                    <StatusBadge status={lead.status} />
                                                </div>
                                                <div className="w-40 text-[#808080] text-sm">{lead.campaign}</div>
                                                <div className="w-32 text-[#808080] text-sm">{lead.lastActivity}</div>
                                                <div className="w-20 flex items-center space-x-1">
                                                    <button className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150">
                                                        <Mail className="w-4 h-4 text-[#808080]" />
                                                    </button>
                                                    <button className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150">
                                                        <ExternalLink className="w-4 h-4 text-[#808080]" />
                                                    </button>
                                                </div>
                                            </TableRow>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {activePage === 'social-accounts' && (
                            <div className="space-y-6">
                                {/* Header */}
                                <div className="flex items-center justify-between">
                                    <h2 className="text-xl font-semibold text-[#F5F5F5]">Social Media Accounts</h2>
                                    <button 
                                        onClick={() => setShowAddAccountModal(true)}
                                        className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150 flex items-center space-x-2"
                                    >
                                        <Plus className="w-4 h-4" />
                                        <span>Add Account</span>
                                    </button>
                                </div>

                                {/* Social Accounts Content */}
                                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                                    {isLoading || isRefreshing ? (
                                        // Loading state
                                        Array.from({ length: 3 }).map((_, index) => (
                                            <div key={index} className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6 animate-pulse">
                                                <div className="flex items-start justify-between mb-4">
                                                    <div className="flex items-center space-x-3">
                                                        <div className="w-8 h-8 bg-[#2A2A2A] rounded-lg"></div>
                                                        <div>
                                                            <div className="h-5 bg-[#2A2A2A] rounded w-20 mb-2"></div>
                                                            <div className="h-4 bg-[#2A2A2A] rounded w-24"></div>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center space-x-2">
                                                        <div className="h-6 w-16 bg-[#2A2A2A] rounded"></div>
                                                        <div className="w-8 h-8 bg-[#2A2A2A] rounded"></div>
                                                    </div>
                                                </div>
                                                <div className="grid grid-cols-2 gap-4 mb-4">
                                                    <div>
                                                        <div className="h-5 bg-[#2A2A2A] rounded w-8 mb-1"></div>
                                                        <div className="h-3 bg-[#2A2A2A] rounded w-16"></div>
                                                    </div>
                                                    <div>
                                                        <div className="h-5 bg-[#2A2A2A] rounded w-8 mb-1"></div>
                                                        <div className="h-3 bg-[#2A2A2A] rounded w-20"></div>
                                                    </div>
                                                </div>
                                                <div className="flex items-center justify-between text-sm mb-4">
                                                    <div className="h-4 bg-[#2A2A2A] rounded w-24"></div>
                                                    <div className="h-4 bg-[#2A2A2A] rounded w-20"></div>
                                                </div>
                                                <div className="flex items-center justify-between pt-4 border-t border-[#2A2A2A]">
                                                    <div className="flex items-center space-x-1">
                                                        <div className="w-8 h-8 bg-[#2A2A2A] rounded"></div>
                                                        <div className="w-8 h-8 bg-[#2A2A2A] rounded"></div>
                                                        <div className="w-8 h-8 bg-[#2A2A2A] rounded"></div>
                                                    </div>
                                                    <div className="h-8 w-24 bg-[#2A2A2A] rounded"></div>
                                                </div>
                                            </div>
                                        ))
                                    ) : socialAccounts.length === 0 ? (
                                        // Empty state
                                        <div className="col-span-full flex flex-col items-center justify-center py-16">
                                            <FaXTwitter className="w-16 h-16 text-[#808080] mb-4" />
                                            <h3 className="text-xl font-medium text-[#F5F5F5] mb-2">No social accounts connected</h3>
                                            <p className="text-[#808080] text-center mb-6 max-w-md">
                                                Connect your social media accounts to start sending automated outreach messages and building relationships.
                                            </p>
                                            <button
                                                onClick={() => setShowAddAccountModal(true)}
                                                className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-6 py-3 rounded-lg text-sm font-medium transition-colors duration-150 flex items-center space-x-2"
                                            >
                                                <Plus className="w-4 h-4" />
                                                <span>Add Your First Account</span>
                                            </button>
                                        </div>
                                    ) : (
                                        // Data loaded state
                                        socialAccounts.map((account) => (
                                            <div key={account.id} className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6 hover:border-[#0D47A1] transition-colors duration-150">
                                                <div className="flex items-start justify-between mb-4">
                                                    <div className="flex items-center space-x-3">
                                                        {account.platform === 'LinkedIn' && <LinkedinIcon className="w-8 h-8 text-[#0077B5]" />}
                                                        {account.platform === 'Instagram' && <div className="w-8 h-8 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg flex items-center justify-center text-white font-bold text-sm">IG</div>}
                                                        {account.platform === 'Twitter' && <div className="w-8 h-8 bg-[#1DA1F2] rounded-lg flex items-center justify-center text-white font-bold text-sm">T</div>}
                                                        <div>
                                                            <h3 className="text-[#F5F5F5] font-medium text-lg">{account.platform}</h3>
                                                            <p className="text-[#808080] text-sm">{account.username}</p>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center space-x-2">
                                                        <StatusBadge status={account.status} />
                                                        <button className="p-1 hover:bg-[#2A2A2A] rounded transition-colors duration-150">
                                                            <MoreHorizontal className="w-4 h-4 text-[#808080]" />
                                                        </button>
                                                    </div>
                                                </div>

                                                <div className="grid grid-cols-2 gap-4 mb-4">
                                                    <div>
                                                        <div className="text-lg font-semibold text-[#F5F5F5]">{account.messagesPerDay}</div>
                                                        <div className="text-[#808080] text-xs">Messages/Day</div>
                                                    </div>
                                                    <div>
                                                        <div className="text-lg font-semibold text-[#0D47A1]">{account.connectionRequests}</div>
                                                        <div className="text-[#808080] text-xs">Requests Pending</div>
                                                    </div>
                                                </div>

                                                <div className="flex items-center justify-between text-sm mb-4">
                                                    <div className="text-[#808080]">
                                                        Connected: <span className={`font-medium ${account.connected ? 'text-[#00C853]' : 'text-[#D32F2F]'}`}>{account.connected ? 'Yes' : 'No'}</span>
                                                    </div>
                                                    <div className="text-[#808080]">
                                                        Last Sync: {account.lastSync}
                                                    </div>
                                                </div>

                                                <div className="flex items-center justify-between pt-4 border-t border-[#2A2A2A]">
                                                    <div className="flex items-center space-x-1">
                                                        {/*<button */}
                                                        {/*    onClick={() => handleTestAccount(account.id)}*/}
                                                        {/*    className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150"*/}
                                                        {/*    title="Test Account"*/}
                                                        {/*>*/}
                                                        {/*    <Settings className="w-4 h-4 text-[#808080]" />*/}
                                                        {/*</button>*/}
                                                        {/*<button className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150">*/}
                                                        {/*    <BarChart3 className="w-4 h-4 text-[#808080]" />*/}
                                                        {/*</button>*/}
                                                        <button 
                                                            onClick={() => handleDeleteAccount(account.id)}
                                                            className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150 text-[#D32F2F]"
                                                            title="Delete Account"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                    {account.connected ? (
                                                        <button 
                                                            onClick={() => handleTestAccount(account.id)}
                                                            disabled={testingAccountId === account.id}
                                                            className="bg-[#00C853] hover:bg-[#00B050] disabled:bg-[#00C853]/60 disabled:cursor-not-allowed text-white px-3 py-1.5 rounded-md text-sm font-medium transition-colors duration-150 flex items-center gap-2"
                                                        >
                                                            {testingAccountId === account.id && <Loader2 className="w-4 h-4 animate-spin" />}
                                                            Test Connection
                                                        </button>
                                                    ) : (
                                                        <button 
                                                            onClick={() => handleTestAccount(account.id)}
                                                            disabled={testingAccountId === account.id}
                                                            className="bg-[#0D47A1] hover:bg-[#1976D2] disabled:bg-[#0D47A1]/60 disabled:cursor-not-allowed text-white px-3 py-1.5 rounded-md text-sm font-medium transition-colors duration-150 flex items-center gap-2"
                                                        >
                                                            {testingAccountId === account.id && <Loader2 className="w-4 h-4 animate-spin" />}
                                                            Test & Connect
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        )}

                        {activePage === 'lead-scraping' && (
                            <div className="space-y-6">
                                {/* Header */}
                                <div className="flex items-center justify-between">
                                    <h2 className="text-xl font-semibold text-[#F5F5F5]">Lead Scraping Campaigns</h2>
                                    <button 
                                        onClick={() => setShowScrapingModal(true)}
                                        className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150 flex items-center space-x-2"
                                    >
                                        <Plus className="w-4 h-4" />
                                        <span>New Campaign</span>
                                    </button>
                                </div>

                                {/* Campaign Status Tabs */}
                                <div className="flex items-center space-x-1 bg-[#121212] p-1 rounded-lg border border-[#2A2A2A] w-fit">
                                    {['running', 'paused', 'completed', 'stopped', 'workflows'].map((tab) => (
                                        <button
                                            key={tab}
                                            onClick={() => setActiveScrapingSubTab(tab)}
                                            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors capitalize ${
                                                activeScrapingSubTab === tab
                                                    ? 'bg-[#0D47A1] text-white'
                                                    : 'text-[#808080] hover:text-[#F5F5F5] hover:bg-[#2A2A2A]'
                                            }`}
                                        >
                                            {tab}

                                        </button>
                                    ))}
                                </div>

                                {/* Search and Actions */}
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center space-x-4">
                                        <div className="relative">
                                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[#808080] w-4 h-4" />
                                            <input
                                                type="text"
                                                placeholder="Search campaigns..."
                                                className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg pl-10 pr-4 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150 w-full min-w-0 sm:w-80"
                                            />
                                        </div>
                                        <button className="flex items-center space-x-2 text-[#B0B0B0] hover:text-[#F5F5F5] text-sm px-3 py-2 rounded-lg hover:bg-[#2A2A2A] transition-all duration-150">
                                            <Filter className="w-4 h-4" />
                                            <span>Filter</span>
                                        </button>
                                    </div>
                                    <div className="flex items-center space-x-3">
                                        <button className="flex items-center space-x-2 text-[#B0B0B0] hover:text-[#F5F5F5] text-sm transition-colors duration-150">
                                            <span>Platform</span>
                                            <ChevronDown className="w-4 h-4" />
                                        </button>
                                        <button className="flex items-center space-x-2 text-[#B0B0B0] hover:text-[#F5F5F5] text-sm transition-colors duration-150">
                                            <span>Status</span>
                                            <ChevronDown className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>

                                {/* Lead Scraping Campaigns Content */}
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                    {isLoading || isRefreshing ? (
                                        // Loading state
                                        Array.from({ length: 4 }).map((_, index) => (
                                            <div key={index} className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6 animate-pulse">
                                                <div className="flex items-start justify-between mb-4">
                                                    <div className="flex-1">
                                                        <div className="h-6 bg-[#2A2A2A] rounded w-3/4 mb-2"></div>
                                                        <div className="h-4 bg-[#2A2A2A] rounded w-1/2"></div>
                                                    </div>
                                                    <div className="flex items-center space-x-2">
                                                        <div className="h-6 w-16 bg-[#2A2A2A] rounded"></div>
                                                        <div className="w-8 h-8 bg-[#2A2A2A] rounded"></div>
                                                    </div>
                                                </div>
                                                <div className="grid grid-cols-2 gap-4 mb-4">
                                                    <div>
                                                        <div className="h-6 bg-[#2A2A2A] rounded w-12 mb-1"></div>
                                                        <div className="h-3 bg-[#2A2A2A] rounded w-20"></div>
                                                    </div>
                                                    <div>
                                                        <div className="h-6 bg-[#2A2A2A] rounded w-12 mb-1"></div>
                                                        <div className="h-3 bg-[#2A2A2A] rounded w-20"></div>
                                                    </div>
                                                </div>
                                                <div className="flex items-center justify-between text-sm mb-4">
                                                    <div className="h-4 bg-[#2A2A2A] rounded w-32"></div>
                                                    <div className="h-4 bg-[#2A2A2A] rounded w-24"></div>
                                                </div>
                                                <div className="flex items-center justify-between pt-4 border-t border-[#2A2A2A]">
                                                    <div className="h-4 bg-[#2A2A2A] rounded w-28"></div>
                                                    <div className="flex items-center space-x-1">
                                                        <div className="w-8 h-8 bg-[#2A2A2A] rounded"></div>
                                                        <div className="w-8 h-8 bg-[#2A2A2A] rounded"></div>
                                                    </div>
                                                </div>
                                            </div>
                                        ))
                                    ) : leadScrapingCampaigns.length === 0 ? (
                                        // Empty state
                                        <div className="col-span-full flex flex-col items-center justify-center py-16">
                                            <Search className="w-16 h-16 text-[#808080] mb-4" />
                                            <h3 className="text-xl font-medium text-[#F5F5F5] mb-2">No scraping campaigns yet</h3>
                                            <p className="text-[#808080] text-center mb-6 max-w-md">
                                                Set up lead scraping campaigns to automatically collect potential leads from social media platforms and build your contact database.
                                            </p>
                                            <button
                                                onClick={() => setShowScrapingModal(true)}
                                                className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-6 py-3 rounded-lg text-sm font-medium transition-colors duration-150 flex items-center space-x-2"
                                            >
                                                <Plus className="w-4 h-4" />
                                                <span>Create Scraping Campaign</span>
                                            </button>
                                        </div>
                                    ) : (
                                        // Data loaded state
                                        leadScrapingCampaigns
                                            .filter(campaign => {
                                                const isWorkflow = campaign.name.startsWith('Workflow:');

                                                // If workflows tab is selected, only show workflows
                                                if (activeScrapingSubTab === 'workflows') {
                                                    return isWorkflow;
                                                }

                                                // For other tabs, exclude workflows and filter by status
                                                if (isWorkflow) return false;

                                                if (activeScrapingSubTab === 'running') return campaign.status === 'Running' || campaign.status === 'Queued';
                                                if (activeScrapingSubTab === 'paused') return campaign.status === 'Paused';
                                                if (activeScrapingSubTab === 'stopped') return campaign.status === 'Stopped';
                                                if (activeScrapingSubTab === 'completed') return campaign.status === 'Completed';
                                                return true;
                                            })
                                            .map((campaign) => (
                                            <div 
                                                key={campaign.id} 
                                                className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6 hover:border-[#0D47A1] transition-colors duration-150 cursor-pointer"
                                                onClick={() => handleScrapingCampaignClick(campaign.id)}
                                            >
                                                <div className="flex items-start justify-between mb-4">
                                                    <div>
                                                        <h3 className="text-[#F5F5F5] font-medium text-lg mb-1">{campaign.name}</h3>
                                                        <p className="text-[#808080] text-sm">{campaign.platform} • {campaign.criteria}</p>
                                                    </div>
                                                    <div className="flex items-center space-x-2">
                                                        <StatusBadge status={campaign.status} />
                                                        <button className="p-1 hover:bg-[#2A2A2A] rounded transition-colors duration-150">
                                                            <MoreHorizontal className="w-4 h-4 text-[#808080]" />
                                                        </button>
                                                    </div>
                                                </div>

                                                <div className="grid grid-cols-2 gap-4 mb-4">
                                                    <div>
                                                        <div className="text-xl font-semibold text-[#F5F5F5]">
                                                            {campaign.status === 'Running' && campaign.progressData
                                                                ? campaign.progressData.current
                                                                : campaign.status === 'Running'
                                                                    ? campaign.scraped
                                                                    : campaign.scraped}
                                                        </div>
                                                        <div className="text-[#808080] text-xs">Total Collected</div>
                                                    </div>
                                                    <div>
                                                        <div className="text-xl font-semibold text-[#00C853]">
                                                            {campaign.status === 'Running'
                                                                ? `${Math.round((campaign.scraped / campaign.targetCount) * 100)}%`
                                                                : campaign.verified}
                                                        </div>
                                                        <div className="text-[#808080] text-xs">
                                                            {campaign.status === 'Running' ? 'Progress' : 'Verified Leads'}
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Progress bar for running campaigns */}
                                                {campaign.status === 'Running' && campaign.progressData && (
                                                    <div className="mb-4">
                                                        <div className="flex items-center justify-between text-xs text-[#808080] mb-1">
                                                            <span>{campaign.progressData.message || 'Processing...'}</span>
                                                            <span>{campaign.progressData.current}/{campaign.targetCount}</span>
                                                        </div>
                                                        <div className="w-full bg-[#2A2A2A] rounded-full h-2">
                                                            <div
                                                                className="bg-[#0D47A1] h-2 rounded-full transition-all duration-300"
                                                                style={{ width: `${Math.min((campaign.progressData.current / campaign.targetCount) * 100, 100)}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                )}

                                                <div className="flex items-center justify-between text-sm mb-4">
                                                    <div className="text-[#808080]">
                                                        Success Rate: <span className="text-[#F5F5F5] font-medium">{Math.round((campaign.scraped / campaign.targetCount) * 100)}%</span>
                                                    </div>
                                                    <div className="text-[#808080]">
                                                        Last Run: {campaign.lastRun}
                                                    </div>
                                                </div>

                                                <div className="flex items-center justify-between pt-4 border-t border-[#2A2A2A]">
                                                    <div className="flex items-center space-x-2">
                                                        {campaign.status === 'Running' && <Play className="w-4 h-4 text-[#00C853]" />}
                                                        {campaign.status === 'Queued' && <Clock className="w-4 h-4 text-[#FFB300]" />}
                                                        {campaign.status === 'Paused' && <Pause className="w-4 h-4 text-[#FF9800]" />}
                                                        {campaign.status === 'Completed' && <CheckCircle2 className="w-4 h-4 text-[#0D47A1]" />}
                                                        {campaign.status === 'Stopped' && <StopCircle className="w-4 h-4 text-[#D32F2F]" />}
                                                        <span className="text-[#808080] text-sm">Next Run: {campaign.nextRun}</span>
                                                    </div>
                                                    <div className="flex items-center space-x-1">
                                                        {(campaign.status === 'Running' || campaign.status === 'Queued') && (
                                                            <>
                                                                <button
                                                                    onClick={() => handleStopScrapingCampaign(campaign.id)}
                                                                    disabled={actionLoadingId === campaign.id}
                                                                    className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
                                                                    title="Stop Campaign"
                                                                >
                                                                    {actionLoadingId === campaign.id ? (
                                                                        <Loader2 className="w-4 h-4 animate-spin text-[#D32F2F]" />
                                                                    ) : (
                                                                        <StopCircle className="w-4 h-4 text-[#D32F2F]" />
                                                                    )}
                                                                </button>
                                                            </>
                                                        )}
                                                        <button
                                                            className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150"
                                                            title="View Analytics"
                                                        >
                                                            <BarChart3 className="w-4 h-4 text-[#808080]" />
                                                        </button>
                                                        <button
                                                            onClick={() => handleDeleteScrapingCampaign(campaign.id)}
                                                            disabled={actionLoadingId === campaign.id || ['Running', 'Queued'].includes(campaign.status)}
                                                            className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150 text-[#D32F2F] disabled:opacity-50 disabled:cursor-not-allowed"
                                                            title={['Running', 'Queued'].includes(campaign.status) ? "Stop campaign before deleting" : "Delete Scraping Campaign"}
                                                        >
                                                            {actionLoadingId === campaign.id ? (
                                                                <Loader2 className="w-4 h-4 animate-spin" />
                                                            ) : (
                                                                <Trash2 className="w-4 h-4" />
                                                            )}
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        )}

                        {/* My Courses Section */}
                        {/*{activePage === 'courses' && (*/}
                        {/*    <div className="space-y-6">*/}
                        {/*        <div className="flex items-center justify-between">*/}
                        {/*            <div>*/}
                        {/*                <h2 className="text-2xl font-semibold text-[#F5F5F5]">My Courses</h2>*/}
                        {/*                <p className="text-[#808080] text-sm mt-1">*/}
                        {/*                    Continue your learning journey*/}
                        {/*                </p>*/}
                        {/*            </div>*/}
                        {/*        </div>*/}

                        {/*        <CourseCatalog*/}
                        {/*            viewMode="enrolled"*/}
                        {/*            gridCols={3}*/}
                        {/*            showFilters={true}*/}
                        {/*        />*/}
                        {/*    </div>*/}
                        {/*)}*/}
                    </div>
                </div>
            </div>

            {/* New Campaign Modal */}
            <CampaignCreatorForm
                isOpen={showCampaignModal}
                onClose={() => setShowCampaignModal(false)}
                onSuccess={loadDashboardData}
            />

            {/* Add Account Modal */}
            <SocialAccountForm
                isOpen={showAddAccountModal}
                onClose={() => setShowAddAccountModal(false)}
                onSuccess={loadDashboardData}
            />

            {/* Scraping Campaign Modal */}
            <ScrapingCampaignForm
                isOpen={showScrapingModal}
                onClose={() => setShowScrapingModal(false)}
                onSuccess={loadDashboardData}
            />

            {/* Campaign Detail Modal */}
            {selectedCampaignId && (
                <CampaignDetailModal
                    campaignId={selectedCampaignId}
                    isOpen={showCampaignDetail}
                    onClose={handleCloseCampaignDetail}
                />
            )}

            {/* Scraping Campaign Detail Modal */}
            {selectedScrapingCampaignId && (
                <ScrapingCampaignDetailModal
                    campaignId={selectedScrapingCampaignId}
                    isOpen={showScrapingCampaignDetail}
                    onClose={handleCloseScrapingCampaignDetail}
                />
            )}
            
            {/* Mobile Sidebar Overlay */}
            {showMobileSidebar && (
                <div className="lg:hidden">
                    {/* Backdrop */}
                    <div 
                        className="fixed inset-0 bg-black bg-opacity-50 z-40"
                        onClick={() => setShowMobileSidebar(false)}
                    />
                    
                    {/* Mobile Sidebar */}
                    <div className="w-72 bg-[#121212] flex flex-col py-6 px-4 space-y-6 fixed left-0 top-0 bottom-0 z-50 transform transition-transform duration-300">
                        {/* Header with close button */}
                        <div className="flex items-center justify-between px-3">
                            <div className="flex items-center space-x-3">
                                <img className="w-8 h-8" src="/logo.png" />
                                <div>
                                    <h1 className="text-[#F5F5F5] font-semibold text-sm">GramFunnels</h1>
                                    <p className="text-[#808080] text-xs">Outreach Platform</p>
                                </div>
                            </div>
                            <button 
                                className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors duration-150"
                                onClick={() => setShowMobileSidebar(false)}
                            >
                                <XIcon className="w-5 h-5 text-[#808080]" />
                            </button>
                        </div>

                        {/* User Profile */}
                        <UserProfile />

                        {/* Quick Stats */}
                        <div className="px-3">
                            <div className="text-[#B0B0B0] text-xs font-medium mb-3 uppercase tracking-wide">Today's Overview</div>
                            <div className="grid grid-cols-2 gap-3">
                                <div className="bg-[#1A1A1A] rounded-lg p-3 border border-[#2A2A2A]">
                                    <div className="text-[#F5F5F5] text-lg font-semibold">{todayStats.sent}</div>
                                    <div className="text-[#808080] text-xs">Sent</div>
                                </div>
                                <div className="bg-[#1A1A1A] rounded-lg p-3 border border-[#2A2A2A]">
                                    <div className="text-[#00C853] text-lg font-semibold">N/A</div>
                                    <div className="text-[#808080] text-xs">Replies</div>
                                </div>
                            </div>
                        </div>

                        {/* Main Navigation */}
                        <div>
                            <div className="text-[#B0B0B0] text-xs font-medium mb-3 px-3 uppercase tracking-wide">Main</div>
                            <nav className="flex flex-col space-y-1">
                                <div
                                    className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                                        activePage === 'campaigns'
                                            ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                            : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                                    }`}
                                    onClick={() => {
                                        setActivePage('campaigns');
                                        setShowMobileSidebar(false);
                                    }}
                                >
                                    <div className="flex items-center space-x-3">
                                        <Target className="w-4 h-4" />
                                        <span className="text-sm font-medium">Campaigns</span>
                                    </div>
                                    <span className="text-xs bg-[#2A2A2A] text-[#B0B0B0] px-2 py-1 rounded-full">{realCampaigns.length}</span>
                                </div>
                                <div
                                    className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                                        activePage === 'leads'
                                            ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                            : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                                    }`}
                                    onClick={() => {
                                        setActivePage('leads');
                                        setShowMobileSidebar(false);
                                    }}
                                >
                                    <div className="flex items-center space-x-3">
                                        <Users className="w-4 h-4" />
                                        <span className="text-sm font-medium">Leads</span>
                                    </div>
                                    <span className="text-xs bg-[#2A2A2A] text-[#B0B0B0] px-2 py-1 rounded-full">{realLeads.length}</span>
                                </div>
                                <div
                                    className={`flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                                        activePage === 'social-accounts'
                                            ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                            : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                                    }`}
                                    onClick={() => {
                                        setActivePage('social-accounts');
                                        setShowMobileSidebar(false);
                                    }}
                                >
                                    <FaXTwitter className="w-4 h-4" />
                                    <span className="text-sm font-medium">Social Accounts</span>
                                </div>
                                <div
                                    className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                                        activePage === 'lead-scraping'
                                            ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                            : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                                    }`}
                                    onClick={() => {
                                        setActivePage('lead-scraping');
                                        setShowMobileSidebar(false);
                                    }}
                                >
                                    <div className="flex items-center space-x-3">
                                        <Search className="w-4 h-4" />
                                        <span className="text-sm font-medium">Lead Scraping</span>
                                    </div>
                                    <span className="text-xs bg-[#2A2A2A] text-[#B0B0B0] px-2 py-1 rounded-full">{realScrapingCampaigns.length}</span>
                                </div>
                                <div
                                    className={`flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                                        activePage === 'inbox'
                                            ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                            : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                                    }`}
                                    onClick={() => {
                                        navigate('/inbox');
                                        setShowMobileSidebar(false);
                                    }}
                                >
                                    <MessageCircle className="w-4 h-4" />
                                    <span className="text-sm font-medium">Inbox</span>
                                </div>
                            </nav>
                        </div>

                        {/* Learning Section */}
                        {/*<div className="mt-6">*/}
                        {/*    <div className="text-[#B0B0B0] text-xs font-medium mb-3 px-3 uppercase tracking-wide">Learning</div>*/}
                        {/*    <nav className="flex flex-col space-y-1">*/}
                        {/*        <div*/}
                        {/*            className={`flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${*/}
                        {/*                activePage === 'courses'*/}
                        {/*                    ? 'text-[#F5F5F5] bg-[#0D47A1]'*/}
                        {/*                    : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'*/}
                        {/*            }`}*/}
                        {/*            onClick={() => {*/}
                        {/*                setActivePage('courses');*/}
                        {/*                setShowMobileSidebar(false);*/}
                        {/*            }}*/}
                        {/*        >*/}
                        {/*            <BookOpen className="w-4 h-4" />*/}
                        {/*            <span className="text-sm font-medium">My Courses</span>*/}
                        {/*        </div>*/}
                        {/*    </nav>*/}
                        {/*</div>*/}

                        {/* Divider */}
                        <div className="border-t border-[#2A2A2A] mx-3"></div>

                        {/* Management Section */}
                        <div>
                            <div className="text-[#B0B0B0] text-xs font-medium mb-3 px-3 uppercase tracking-wide">Management</div>
                            <div className="flex flex-col space-y-1">
                                <div 
                                    className="flex items-center space-x-3 px-3 py-2 text-[#808080] rounded-lg hover:bg-[#2A2A2A] hover:text-[#F5F5F5] transition-colors cursor-pointer"
                                    onClick={() => {
                                        navigate('/settings');
                                        setShowMobileSidebar(false);
                                    }}
                                >
                                    <Settings className="w-4 h-4" />
                                    <span className="text-sm">Settings</span>
                                </div>
                                <div 
                                    className="flex items-center space-x-3 px-3 py-2 text-[#808080] rounded-lg hover:bg-[#2A2A2A] hover:text-[#F5F5F5] transition-colors cursor-pointer"
                                    onClick={() => {
                                        navigate('/billing');
                                        setShowMobileSidebar(false);
                                    }}
                                >
                                    <CreditCard className="w-4 h-4" />
                                    <span className="text-sm">Billing</span>
                                </div>
                            </div>
                        </div>

                        {/* Help & Support */}
                        <div className="mt-auto space-y-2">
                            <a 
                                href="mailto:hello@gramfunnels.com"
                                className="flex items-center space-x-3 px-3 py-2 text-[#808080] rounded-lg hover:bg-[#2A2A2A] hover:text-[#F5F5F5] transition-colors cursor-pointer"
                                onClick={() => setShowMobileSidebar(false)}
                            >
                                <HelpCircle className="w-4 h-4" />
                                <span className="text-sm">Help & Support</span>
                            </a>
                            <a 
                                href="https://gramfunnels.slack.com"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center space-x-3 px-3 py-2 text-[#808080] rounded-lg hover:bg-[#2A2A2A] hover:text-[#F5F5F5] transition-colors cursor-pointer"
                                onClick={() => setShowMobileSidebar(false)}
                            >
                                <Slack className="w-4 h-4" />
                                <span className="text-sm">Join Private Slack</span>
                            </a>
                        </div>
                    </div>
                </div>
            )}
        </div>
        </>
        </NotificationProvider>
    );
};


export default Dashboard;