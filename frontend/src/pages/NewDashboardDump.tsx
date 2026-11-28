import React, { useState } from 'react';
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
    Instagram,
    X,
    Home,
    Folder,
    FileText,
    HelpCircle,
    ChevronRight,
    PlusCircle,
    LayoutDashboard,
    CreditCard,
    Slack
} from 'lucide-react';
import { FaXTwitter } from 'react-icons/fa6';
import { useNavigate } from 'react-router-dom';
import UserProfile from '../components/UserProfile';
import TrialDMIndicator from '../components/TrialDMIndicator';

const NewDashboardDump = () => {
    const navigate = useNavigate();
    const [activePage, setActivePage] = useState('campaigns');
    const [activeSubTab, setActiveSubTab] = useState('active');
    const [showCampaignModal, setShowCampaignModal] = useState(false);

    // Enhanced sample data
    const stats = [
        { label: 'Total Sent', value: '2,651', change: '+18%', icon: Send, color: 'text-[#0D47A1]' },
        { label: 'Response Rate', value: '11.6%', change: '+2.4%', icon: MessageCircle, color: 'text-[#00C853]' },
        { label: 'Active Campaigns', value: '2', change: '0', icon: Target, color: 'text-[#FFB300]' },
        { label: 'Meetings Booked', value: '70', change: '+12', icon: TrendingUp, color: 'text-[#1976D2]' }
    ];

    const campaigns = [
        {
            id: 1,
            name: "SaaS Founders Q4",
            status: "Active",
            leads: 284,
            sent: 856,
            opened: 627,
            responses: 89,
            meetings: 23,
            rate: "10.4%",
            openRate: "73.2%",
            updated: "2 hours ago",
            template: "Hi {firstName}, I noticed {companyName} is in the SaaS space...",
            industry: "SaaS",
            stage: "Step 2 of 3"
        },
        {
            id: 2,
            name: "Product Managers Outreach",
            status: "Draft",
            leads: 156,
            sent: 0,
            opened: 0,
            responses: 0,
            meetings: 0,
            rate: "—",
            openRate: "—",
            updated: "1 day ago",
            template: "Hey {firstName}, saw your work at {companyName}...",
            industry: "Tech",
            stage: "Draft"
        },
        {
            id: 3,
            name: "Marketing Directors",
            status: "Completed",
            leads: 421,
            sent: 421,
            opened: 348,
            responses: 54,
            meetings: 18,
            rate: "12.8%",
            openRate: "82.7%",
            updated: "3 days ago",
            template: "Hi {firstName}, I help marketing leaders like yourself...",
            industry: "Marketing",
            stage: "Completed"
        },
        {
            id: 4,
            name: "E-commerce CEOs",
            status: "Paused",
            leads: 193,
            sent: 127,
            opened: 89,
            responses: 11,
            meetings: 4,
            rate: "8.7%",
            openRate: "70.1%",
            updated: "5 days ago",
            template: "Hello {firstName}, I've been following {companyName}...",
            industry: "E-commerce",
            stage: "Step 1 of 4"
        },
        {
            id: 5,
            name: "SaaS Founders Q5",
            status: "Active",
            leads: 512,
            sent: 1247,
            opened: 936,
            responses: 156,
            meetings: 47,
            rate: "12.5%",
            openRate: "75.1%",
            updated: "2 hours ago",
            template: "Hi {firstName}, I noticed {companyName} is in the SaaS space...",
            industry: "SaaS",
            stage: "Step 2 of 3"
        }
    ];

    const leads = [
        {
            name: "Sarah Chen",
            title: "Co-founder",
            company: "TechFlow",
            status: "Responded",
            campaign: "SaaS Founders Q4",
            email: "sarah@techflow.com",
            linkedin: "sarah-chen-techflow",
            lastActivity: "2 hours ago",
            response: "Thanks for reaching out! I'd love to learn more.",
            avatar: "SC"
        },
        {
            name: "Mike Rodriguez",
            title: "Product Manager",
            company: "DataCore",
            status: "Sent",
            campaign: "Product Managers Outreach",
            email: "mike@datacore.io",
            linkedin: "mike-rodriguez-pm",
            lastActivity: "1 day ago",
            response: null,
            avatar: "MR"
        },
        {
            name: "Lisa Park",
            title: "Marketing Director",
            company: "GrowthLab",
            status: "Opened",
            campaign: "Marketing Directors",
            email: "lisa@growthlab.com",
            linkedin: "lisa-park-marketing",
            lastActivity: "3 hours ago",
            response: null,
            avatar: "LP"
        },
        {
            name: "David Kim",
            title: "CTO",
            company: "CloudSync",
            status: "Meeting Scheduled",
            campaign: "SaaS Founders Q4",
            email: "david@cloudsync.io",
            linkedin: "david-kim-cto",
            lastActivity: "1 hour ago",
            response: "Let's schedule a call for tomorrow.",
            avatar: "DK"
        },
        {
            name: "Emma Wilson",
            title: "CEO",
            company: "RetailTech",
            status: "Bounced",
            campaign: "E-commerce CEOs",
            email: "emma@retailtech.com",
            linkedin: "emma-wilson-ceo",
            lastActivity: "2 days ago",
            response: null,
            avatar: "EW"
        }
    ];

    const socialAccounts = [
        {
            id: 1,
            platform: "Instagram",
            username: "@company_gram1",
            status: "Active",
            connected: true,
            lastSync: "2 hours ago",
            messagesPerDay: 50,
            connectionRequests: 0
        },
        {
            id: 2,
            platform: "Instagram",
            username: "@company_gram2",
            status: "Active",
            connected: true,
            lastSync: "1 hour ago",
            messagesPerDay: 30,
            connectionRequests: 0
        },
        {
            id: 3,
            platform: "Instagram",
            username: "@company_gram3",
            status: "Active",
            connected: true,
            lastSync: "2 hours ago",
            messagesPerDay: 45,
            connectionRequests: 0
        },
        {
            id: 4,
            platform: "Instagram",
            username: "@company_gram4",
            status: "Active",
            connected: true,
            lastSync: "2 hours ago",
            messagesPerDay: 40,
            connectionRequests: 0
        },
        {
            id: 5,
            platform: "Instagram",
            username: "@company_gram5",
            status: "Active",
            connected: true,
            lastSync: "2 hours ago",
            messagesPerDay: 35,
            connectionRequests: 0
        },
        {
            id: 6,
            platform: "Instagram",
            username: "@company_gram6",
            status: "Active",
            connected: true,
            lastSync: "2 hours ago",
            messagesPerDay: 25,
            connectionRequests: 0
        },
        {
            id: 7,
            platform: "Instagram",
            username: "@company_gram7",
            status: "Active",
            connected: true,
            lastSync: "2 hours ago",
            messagesPerDay: 20,
            connectionRequests: 0
        }
    ];

    const leadScrapingCampaigns = [
        {
            id: 1,
            name: "Tech Startup Founders",
            status: "Running",
            platform: "LinkedIn",
            criteria: "CEO, Founder at Tech companies",
            scraped: 1247,
            verified: 892,
            lastRun: "2 hours ago",
            nextRun: "In 6 hours"
        },
        {
            id: 2,
            name: "E-commerce Managers",
            status: "Paused",
            platform: "Instagram",
            criteria: "Marketing Manager at E-commerce",
            scraped: 543,
            verified: 401,
            lastRun: "1 day ago",
            nextRun: "Paused"
        },
        {
            id: 3,
            name: "SaaS Product Managers",
            status: "Completed",
            platform: "LinkedIn",
            criteria: "Product Manager at SaaS companies",
            scraped: 876,
            verified: 654,
            lastRun: "3 days ago",
            nextRun: "Completed"
        }
    ];

    const StatusBadge = ({ status }) => {
        const styles = {
            'Active': 'bg-[#00C853] text-white',
            'Draft': 'bg-[#808080] text-white',
            'Completed': 'bg-[#0D47A1] text-white',
            'Paused': 'bg-[#FF9800] text-white',
            'Responded': 'bg-[#00C853] text-white',
            'Sent': 'bg-[#1976D2] text-white',
            'Opened': 'bg-[#FFB300] text-black',
            'Meeting Scheduled': 'bg-[#9C27B0] text-white',
            'Bounced': 'bg-[#D32F2F] text-white',
            'Running': 'bg-[#00C853] text-white',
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

    const Avatar = ({ name, size = "sm" }) => {
        const sizeClasses = {
            sm: "w-8 h-8 text-xs",
            md: "w-10 h-10 text-sm",
            lg: "w-12 h-12 text-base"
        };

        return (
            <div className={`${sizeClasses[size]} bg-[#0D47A1] rounded-full flex items-center justify-center text-white font-medium`}>
                {name}
            </div>
        );
    };

    return (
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

                {/* Trial DM Indicator */}
                <TrialDMIndicator />

                {/* Main Navigation */}
                <div>
                    <div className="text-[#B0B0B0] text-xs font-medium mb-3 px-3 uppercase tracking-wide">Main</div>
                    <nav className="flex flex-col space-y-1">
                        <div
                            className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${activePage === 'overview'
                                ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                                }`}
                            onClick={() => setActivePage('overview')}
                        >
                            <div className="flex items-center space-x-3">
                                <LayoutDashboard className="w-4 h-4" />
                                <span className="text-sm font-medium">Overview</span>
                            </div>
                        </div>
                        <div
                            className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${activePage === 'campaigns'
                                ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                                }`}
                            onClick={() => setActivePage('campaigns')}
                        >
                            <div className="flex items-center space-x-3">
                                <Target className="w-4 h-4" />
                                <span className="text-sm font-medium">Campaigns</span>
                            </div>
                            <span className="text-xs bg-[#2A2A2A] text-[#B0B0B0] px-2 py-1 rounded-full">3</span>
                        </div>
                        <div
                            className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${activePage === 'leads'
                                ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                                }`}
                            onClick={() => setActivePage('leads')}
                        >
                            <div className="flex items-center space-x-3">
                                <Users className="w-4 h-4" />
                                <span className="text-sm font-medium">Leads</span>
                            </div>
                            <span className="text-xs bg-[#2A2A2A] text-[#B0B0B0] px-2 py-1 rounded-full">156</span>
                        </div>
                        <div
                            className={`flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${activePage === 'social-accounts'
                                ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                                }`}
                            onClick={() => setActivePage('social-accounts')}
                        >
                            <FaXTwitter className="w-4 h-4" />
                            <span className="text-sm font-medium">Social Accounts</span>
                        </div>
                        <div
                            className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${activePage === 'lead-scraping'
                                ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                                }`}
                            onClick={() => setActivePage('lead-scraping')}
                        >
                            <div className="flex items-center space-x-3">
                                <Search className="w-4 h-4" />
                                <span className="text-sm font-medium">Lead Scraping</span>
                            </div>
                            <span className="text-xs bg-[#2A2A2A] text-[#B0B0B0] px-2 py-1 rounded-full">3</span>
                        </div>
                        <div
                            className={`flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${activePage === 'inbox'
                                ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                                }`}
                            onClick={() => navigate('/inbox')}
                        >
                            <MessageCircle className="w-4 h-4" />
                            <span className="text-sm font-medium">Inbox</span>

                        </div>
                        <div
                            className="flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer transition-colors text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]"
                            onClick={() => navigate('/infinite-outreach')}
                        >
                            <Zap className="w-4 h-4" />
                            <span className="text-sm font-medium">Infinite Outreach</span>
                            <div className="flex items-center gap-2">
                                <div className="w-1.5 h-1.5 rounded-full bg-[#00C853] animate-pulse"></div>
                                <span className="text-[#00C853] text-[10px] uppercase font-bold tracking-wider">Beta</span>
                            </div>
                        </div>
                    </nav>
                </div>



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
                                {/*<img className="w-8 h-8" src="/logo.png" />*/}
                                <div>
                                    <h1 className="text-xl font-semibold text-[#F5F5F5]">GramFunnels</h1>
                                    <p className="text-xs text-[#808080]">Outreach Management Platform</p>
                                </div>
                            </div>
                            <div className="flex items-center space-x-3">
                                <button className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors duration-150">
                                    <Bell className="w-4 h-4 text-[#808080]" />
                                </button>
                                <button className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors duration-150">
                                    <Settings className="w-4 h-4 text-[#808080]" />
                                </button>
                                <button
                                    onClick={() => setShowCampaignModal(true)}
                                    className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150 flex items-center space-x-2"
                                >
                                    <Plus className="w-4 h-4" />
                                    <span>New Campaign</span>
                                </button>
                            </div>
                        </div>
                    </header>

                    {/* Stats Bar */}
                    <div className="px-6 py-6 border-b border-[#2A2A2A]">
                        <div className="grid grid-cols-4 gap-6">
                            {stats.map((stat, index) => (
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
                            ))}
                        </div>
                    </div>

                    {/* Navigation */}
                    <div className="px-6 py-4 border-b border-[#2A2A2A]">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-6">
                                {[
                                    { key: 'campaigns', label: 'Campaigns', icon: Target },
                                    { key: 'leads', label: 'Leads', icon: Users },
                                    { key: 'social-accounts', label: 'Social Accounts', icon: LinkedinIcon },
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
                                <button className="flex items-center space-x-2 text-[#B0B0B0] hover:text-[#F5F5F5] text-sm px-3 py-1.5 rounded-md hover:bg-[#2A2A2A] transition-all duration-150">
                                    <Download className="w-4 h-4" />
                                    <span>Export</span>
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
                                    {['active', 'draft', 'completed', 'paused'].map((tab) => (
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
                                                placeholder="Search campaigns..."
                                                className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg pl-10 pr-4 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150 w-80"
                                            />
                                        </div>
                                        <button className="flex items-center space-x-2 text-[#B0B0B0] hover:text-[#F5F5F5] text-sm px-3 py-2 rounded-lg hover:bg-[#2A2A2A] transition-all duration-150">
                                            <Filter className="w-4 h-4" />
                                            <span>Filter</span>
                                        </button>
                                    </div>
                                    <div className="flex items-center space-x-3">
                                        <button className="flex items-center space-x-2 text-[#B0B0B0] hover:text-[#F5F5F5] text-sm transition-colors duration-150">
                                            <span>Status</span>
                                            <ChevronDown className="w-4 h-4" />
                                        </button>
                                        <button className="flex items-center space-x-2 text-[#B0B0B0] hover:text-[#F5F5F5] text-sm transition-colors duration-150">
                                            <span>Industry</span>
                                            <ChevronDown className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>

                                {/* Campaigns Grid */}
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                    {campaigns
                                        .filter(campaign => {
                                            if (activeSubTab === 'active') return campaign.status === 'Active';
                                            if (activeSubTab === 'draft') return campaign.status === 'Draft';
                                            if (activeSubTab === 'completed') return campaign.status === 'Completed';
                                            if (activeSubTab === 'paused') return campaign.status === 'Paused';
                                            return true;
                                        })
                                        .map((campaign) => (
                                            <div key={campaign.id} className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6 hover:border-[#0D47A1] transition-colors duration-150 cursor-pointer">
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

                                                <div className="grid grid-cols-3 gap-4 mb-4">
                                                    <div>
                                                        <div className="text-xl font-semibold text-[#F5F5F5]">{campaign.leads}</div>
                                                        <div className="text-[#808080] text-xs">Total Leads</div>
                                                    </div>
                                                    <div>
                                                        <div className="text-xl font-semibold text-[#0D47A1]">{campaign.sent}</div>
                                                        <div className="text-[#808080] text-xs">Messages Sent</div>
                                                    </div>
                                                    <div>
                                                        <div className="text-xl font-semibold text-[#00C853]">{campaign.responses}</div>
                                                        <div className="text-[#808080] text-xs">Responses</div>
                                                    </div>
                                                </div>

                                                <div className="flex items-center justify-between text-sm">
                                                    <div className="text-[#808080]">
                                                        Response Rate: <span className="text-[#F5F5F5] font-medium">{campaign.rate}</span>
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
                                                        <span className="text-[#808080] text-sm">{campaign.status}</span>
                                                    </div>
                                                    <div className="flex items-center space-x-1">
                                                        <button className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150">
                                                            <Edit3 className="w-4 h-4 text-[#808080]" />
                                                        </button>
                                                        <button className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150">
                                                            <Copy className="w-4 h-4 text-[#808080]" />
                                                        </button>
                                                        <button className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150">
                                                            <BarChart3 className="w-4 h-4 text-[#808080]" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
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
                                                placeholder="Search leads..."
                                                className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg pl-10 pr-4 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150 w-80"
                                            />
                                        </div>
                                        <button className="flex items-center space-x-2 text-[#B0B0B0] hover:text-[#F5F5F5] text-sm px-3 py-2 rounded-lg hover:bg-[#2A2A2A] transition-all duration-150">
                                            <Filter className="w-4 h-4" />
                                            <span>Filter</span>
                                        </button>
                                    </div>
                                    <div className="flex items-center space-x-3">
                                        <button className="flex items-center space-x-2 text-[#B0B0B0] hover:text-[#F5F5F5] text-sm transition-colors duration-150">
                                            <span>Campaign</span>
                                            <ChevronDown className="w-4 h-4" />
                                        </button>
                                        <button className="flex items-center space-x-2 text-[#B0B0B0] hover:text-[#F5F5F5] text-sm transition-colors duration-150">
                                            <span>Status</span>
                                            <ChevronDown className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>

                                {/* Leads Table */}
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
                                    {leads.map((lead, index) => (
                                        <TableRow key={index}>
                                            <div className="flex-1 flex items-center space-x-3">
                                                <Avatar name={lead.avatar} size="md" />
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
                            </div>
                        )}

                        {activePage === 'social-accounts' && (
                            <div className="space-y-6">
                                {/* Header */}
                                <div className="flex items-center justify-between">
                                    <h2 className="text-xl font-semibold text-[#F5F5F5]">Social Media Accounts</h2>
                                    <button className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150 flex items-center space-x-2">
                                        <Plus className="w-4 h-4" />
                                        <span>Add Account</span>
                                    </button>
                                </div>

                                {/* Social Accounts Grid */}
                                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                                    {socialAccounts.map((account) => (
                                        <div key={account.id} className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6 hover:border-[#0D47A1] transition-colors duration-150">
                                            <div className="flex items-start justify-between mb-4">
                                                <div className="flex items-center space-x-3">
                                                    {account.platform === 'LinkedIn' && <LinkedinIcon className="w-8 h-8 text-[#0077B5]" />}
                                                    {account.platform === 'Instagram' && <Instagram className="w-8 h-8 text-[#E4405F]" />}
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
                                                    <button className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150">
                                                        <Settings className="w-4 h-4 text-[#808080]" />
                                                    </button>
                                                    <button className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150">
                                                        <BarChart3 className="w-4 h-4 text-[#808080]" />
                                                    </button>
                                                    <button className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150 text-[#D32F2F]">
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                                {account.connected ? (
                                                    <button className="bg-[#00C853] hover:bg-[#00B050] text-white px-3 py-1.5 rounded-md text-sm font-medium transition-colors duration-150">
                                                        Connected
                                                    </button>
                                                ) : (
                                                    <button className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-3 py-1.5 rounded-md text-sm font-medium transition-colors duration-150">
                                                        Connect
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {activePage === 'lead-scraping' && (
                            <div className="space-y-6">
                                {/* Header */}
                                <div className="flex items-center justify-between">
                                    <h2 className="text-xl font-semibold text-[#F5F5F5]">Lead Scraping Campaigns</h2>
                                    <button className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150 flex items-center space-x-2">
                                        <Plus className="w-4 h-4" />
                                        <span>New Campaign</span>
                                    </button>
                                </div>

                                {/* Campaign Status Tabs */}
                                <div className="flex items-center space-x-1 bg-[#121212] p-1 rounded-lg border border-[#2A2A2A] w-fit">
                                    {['running', 'paused', 'completed'].map((tab) => (
                                        <button
                                            key={tab}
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
                                                placeholder="Search campaigns..."
                                                className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg pl-10 pr-4 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150 w-80"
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

                                {/* Lead Scraping Campaigns Grid */}
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                    {leadScrapingCampaigns.map((campaign) => (
                                        <div key={campaign.id} className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6 hover:border-[#0D47A1] transition-colors duration-150 cursor-pointer">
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
                                                    <div className="text-xl font-semibold text-[#F5F5F5]">{campaign.scraped}</div>
                                                    <div className="text-[#808080] text-xs">Total Scraped</div>
                                                </div>
                                                <div>
                                                    <div className="text-xl font-semibold text-[#00C853]">{campaign.verified}</div>
                                                    <div className="text-[#808080] text-xs">Verified Leads</div>
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between text-sm mb-4">
                                                <div className="text-[#808080]">
                                                    Success Rate: <span className="text-[#F5F5F5] font-medium">{Math.round((campaign.verified / campaign.scraped) * 100)}%</span>
                                                </div>
                                                <div className="text-[#808080]">
                                                    Last Run: {campaign.lastRun}
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between pt-4 border-t border-[#2A2A2A]">
                                                <div className="flex items-center space-x-2">
                                                    {campaign.status === 'Running' && <Play className="w-4 h-4 text-[#00C853]" />}
                                                    {campaign.status === 'Paused' && <Pause className="w-4 h-4 text-[#FF9800]" />}
                                                    {campaign.status === 'Completed' && <CheckCircle2 className="w-4 h-4 text-[#0D47A1]" />}
                                                    <span className="text-[#808080] text-sm">Next Run: {campaign.nextRun}</span>
                                                </div>
                                                <div className="flex items-center space-x-1">
                                                    <button className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150">
                                                        <Edit3 className="w-4 h-4 text-[#808080]" />
                                                    </button>
                                                    <button className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150">
                                                        <Copy className="w-4 h-4 text-[#808080]" />
                                                    </button>
                                                    <button className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150">
                                                        <BarChart3 className="w-4 h-4 text-[#808080]" />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* New Campaign Modal */}
            {showCampaignModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-[#1E1E1E] rounded-lg border border-[#2A2A2A] w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                        <div className="p-6 border-b border-[#2A2A2A]">
                            <div className="flex items-center justify-between">
                                <h2 className="text-xl font-semibold text-[#F5F5F5]">Create New Campaign</h2>
                                <button
                                    onClick={() => setShowCampaignModal(false)}
                                    className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors duration-150"
                                >
                                    <X className="w-4 h-4 text-[#808080]" />
                                </button>
                            </div>
                        </div>

                        <div className="p-6 space-y-6">
                            <div>
                                <label className="block text-[#F5F5F5] text-sm font-medium mb-2">Campaign Name</label>
                                <input
                                    type="text"
                                    placeholder="Enter campaign name..."
                                    className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-3 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[#F5F5F5] text-sm font-medium mb-2">Industry</label>
                                    <select className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-3 text-[#F5F5F5] text-sm focus:outline-none focus:border-[#0D47A1] transition-colors duration-150">
                                        <option>Select industry...</option>
                                        <option>SaaS</option>
                                        <option>E-commerce</option>
                                        <option>Marketing</option>
                                        <option>Tech</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[#F5F5F5] text-sm font-medium mb-2">Template</label>
                                    <select className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-3 text-[#F5F5F5] text-sm focus:outline-none focus:border-[#0D47A1] transition-colors duration-150">
                                        <option>Select template...</option>
                                        <option>SaaS Introduction</option>
                                        <option>Product Manager Outreach</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-[#F5F5F5] text-sm font-medium mb-2">Target Leads</label>
                                <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4">
                                    <div className="flex items-center justify-between mb-3">
                                        <span className="text-[#F5F5F5] text-sm">Upload lead list</span>
                                        <button className="text-[#0D47A1] text-sm hover:text-[#1976D2] transition-colors duration-150">
                                            Browse files
                                        </button>
                                    </div>
                                    <div className="text-[#808080] text-xs">
                                        Support CSV files with columns: name, email, company, title
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="block text-[#F5F5F5] text-sm font-medium mb-2">Schedule</label>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <select className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-3 text-[#F5F5F5] text-sm focus:outline-none focus:border-[#0D47A1] transition-colors duration-150">
                                            <option>Send immediately</option>
                                            <option>Schedule for later</option>
                                            <option>Drip campaign</option>
                                        </select>
                                    </div>
                                    <div>
                                        <input
                                            type="number"
                                            placeholder="Messages per day"
                                            className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-3 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="p-6 border-t border-[#2A2A2A] flex items-center justify-end space-x-3">
                            <button
                                onClick={() => setShowCampaignModal(false)}
                                className="px-4 py-2 text-[#808080] hover:text-[#F5F5F5] transition-colors duration-150"
                            >
                                Cancel
                            </button>
                            <button className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-6 py-2 rounded-lg text-sm font-medium transition-colors duration-150">
                                Create Campaign
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default NewDashboardDump;
