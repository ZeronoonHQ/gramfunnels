import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    Users,
    MessageCircle,
    Search,
    Settings,
    CreditCard,
    HelpCircle,
    Target,
    Zap,
    LayoutDashboard,
    Slack,
    Linkedin,
    Bot,
    Send
} from 'lucide-react';
import { FaXTwitter } from 'react-icons/fa6';
import UserProfile from './UserProfile';
import TrialDMIndicator from './TrialDMIndicator';

interface DashboardSidebarProps {
    activePage: string;
    setActivePage: (page: string) => void;
    realCampaigns?: any[];
    realLeads?: any[];
    realScrapingCampaigns?: any[];
}

const DashboardSidebar: React.FC<DashboardSidebarProps> = ({
    activePage,
    setActivePage,
    realCampaigns = [],
    realLeads = [],
    realScrapingCampaigns = []
}) => {
    const navigate = useNavigate();
    const location = useLocation();

    return (
        <div className="w-72 bg-[#121212] flex flex-col py-6 px-4 space-y-6 fixed left-0 top-0 bottom-0 hidden lg:flex">
            {/* Logo & User Info */}
            <div className="space-y-4">
                <div className="flex items-center space-x-3 px-3">
                    <img className="w-8 h-8" src="/logo.png" alt="GramFunnels" />
                    <div>
                        <h1 className="text-[#F5F5F5] font-semibold text-sm">GramFunnels</h1>
                        <p className="text-[#808080] text-xs">Outreach Platform</p>
                    </div>
                </div>

                {/* User Profile */}
                <UserProfile />
            </div>

            {/* Quick Stats */}
            {/*<div className="px-3">*/}
            {/*    <div className="text-[#B0B0B0] text-xs font-medium mb-3 uppercase tracking-wide">Today's Overview</div>*/}
            {/*    <div className="grid grid-cols-2 gap-3">*/}
            {/*        <div className="bg-[#1A1A1A] rounded-lg p-3 border border-[#2A2A2A]">*/}
            {/*            <div className="text-[#F5F5F5] text-lg font-semibold">{todayStats.sent}</div>*/}
            {/*            <div className="text-[#808080] text-xs">Sent</div>*/}
            {/*        </div>*/}
            {/*        <div className="bg-[#1A1A1A] rounded-lg p-3 border border-[#2A2A2A]">*/}
            {/*            <div className="text-[#00C853] text-lg font-semibold">N/A</div>*/}
            {/*            <div className="text-[#808080] text-xs">Replies</div>*/}
            {/*        </div>*/}
            {/*    </div>*/}
            {/*</div>*/}

            {/* Trial DM Indicator */}
            {/*<TrialDMIndicator />*/}

            {/* Main Navigation */}
            <div>
                <div className="text-[#B0B0B0] text-xs font-medium mb-3 px-3 uppercase tracking-wide">Main</div>
                <nav className="flex flex-col space-y-1">
                    <div
                        className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${activePage === 'overview'
                            ? 'text-[#F5F5F5] bg-[#0D47A1]'
                            : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                            }`}
                        onClick={() => navigate('/dashboard')}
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
                        onClick={() => navigate('/dashboard')}
                    >
                        <div className="flex items-center space-x-3">
                            <Target className="w-4 h-4" />
                            <span className="text-sm font-medium">Campaigns</span>
                        </div>
                        <span className="text-xs bg-[#2A2A2A] text-[#B0B0B0] px-2 py-1 rounded-full">{realCampaigns.length}</span>
                    </div>
                    <div
                        className={`flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${activePage === 'social-accounts'
                            ? 'text-[#F5F5F5] bg-[#0D47A1]'
                            : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                            }`}
                        onClick={() => navigate('/dashboard')}
                    >
                        <FaXTwitter className="w-4 h-4" />
                        <span className="text-sm font-medium">LinkedIn Accounts</span>
                    </div>
                    {/*<div*/}
                    {/*    className={`flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${*/}
                    {/*        location.pathname === '/tools/linkedin-dedupe'*/}
                    {/*            ? 'text-[#F5F5F5] bg-[#0D47A1]'*/}
                    {/*            : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'*/}
                    {/*    }`}*/}
                    {/*    onClick={() => navigate('/tools/linkedin-dedupe')}*/}
                    {/*>*/}
                    {/*    <Linkedin className="w-4 h-4" />*/}
                    {/*    <span className="text-sm font-medium">LinkedIn Dedupe</span>*/}
                    {/*</div>*/}
                    {/*<div*/}
                    {/*    className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${activePage === 'workflows'*/}

                    {/*        ? 'text-[#F5F5F5] bg-[#0D47A1]'*/}
                    {/*        : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'*/}
                    {/*        }`}*/}
                    {/*    onClick={() => navigate('/workflows')}*/}
                    {/*>*/}

                    {/*    <div className="flex items-center space-x-3">*/}
                    {/*        <Zap className="w-4 h-4" />*/}
                    {/*        <span className="text-sm font-medium">Workflows</span>*/}
                    {/*    </div>*/}
                    {/*    <div className="flex items-center gap-2">*/}
                    {/*        <div className="w-1.5 h-1.5 rounded-full bg-[#00C853] animate-pulse"></div>*/}
                    {/*        <span className="text-[#00C853] text-[10px] uppercase font-bold tracking-wider">Beta</span>*/}
                    {/*    </div>*/}
                    {/*</div>*/}
                    <div
                        className={`flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${activePage === 'inbox'
                            ? 'text-[#F5F5F5] bg-[#0D47A1]'
                            : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                            }`}
                        onClick={() => navigate('/inbox')}
                    >
                        <MessageCircle className="w-4 h-4" />
                        <span className="text-sm font-medium">Unibox</span>

                    </div>
                    <div
                        className={`flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                            location.pathname === '/ai-sdr'
                                ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                        }`}
                        onClick={() => navigate('/ai-sdr')}
                    >
                        <Bot className="w-4 h-4" />
                        <span className="text-sm font-medium">AI SDR</span>
                    </div>
                    <div
                        className={`flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                            location.pathname === '/create-post'
                                ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                        }`}
                        onClick={() => navigate('/create-post')}
                    >
                        <Send className="w-4 h-4" />
                        <span className="text-sm font-medium">Create Post</span>
                    </div>
                    {/*<div*/}
                    {/*    className={`flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${*/}
                    {/*        location.pathname === '/settings/openclaw-guide'*/}
                    {/*            ? 'text-[#F5F5F5] bg-[#0D47A1]'*/}
                    {/*            : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'*/}
                    {/*    }`}*/}
                    {/*    onClick={() => navigate('/settings/openclaw-guide')}*/}
                    {/*>*/}
                    {/*    <Bot className="w-4 h-4" />*/}
                    {/*    <span className="text-sm font-medium">OpenClaw</span>*/}
                    {/*</div>*/}
                </nav>
            </div>

            {/* Learning Section */}
            {/*<div className="mt-6">*/}
            {/*    <div className="text-[#B0B0B0] text-xs font-medium mb-3 px-3 uppercase tracking-wide">Learning</div>*/}
            {/*    <nav className="flex flex-col space-y-1">*/}
            {/*        <div*/}
            {/*            className={`flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${activePage === 'courses'*/}
            {/*                ? 'text-[#F5F5F5] bg-[#0D47A1]'*/}
            {/*                : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'*/}
            {/*                }`}*/}
            {/*            onClick={() => setActivePage('courses')}*/}
            {/*        >*/}
            {/*            <BookOpen className="w-4 h-4" />*/}
            {/*            <span className="text-sm font-medium">My Courses</span>*/}
            {/*        </div>*/}
            {/*    </nav>*/}
            {/*</div>*/}



            {/* Divider */}
            <div className="border-t border-[#2A2A2A] mx-3"></div>

            {/* Tools Section */}
            {/*<div>*/}
            {/*    <div className="text-[#B0B0B0] text-xs font-medium mb-3 px-3 uppercase tracking-wide">Tools</div>*/}
            {/*    <nav className="flex flex-col space-y-1">*/}
            {/*        <div*/}
            {/*            className={`flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${*/}
            {/*                location.pathname === '/tools/competitor-analysis'*/}
            {/*                    ? 'text-[#F5F5F5] bg-[#0D47A1]'*/}
            {/*                    : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'*/}
            {/*            }`}*/}
            {/*            onClick={() => navigate('/tools/competitor-analysis')}*/}
            {/*        >*/}
            {/*            <Target className="w-4 h-4" />*/}
            {/*            <span className="text-sm font-medium">Competitor Analysis</span>*/}
            {/*        </div>*/}
            {/*    </nav>*/}
            {/*</div>*/}

            {/* Divider */}
            {/*<div className="border-t border-[#2A2A2A] mx-3"></div>*/}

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
    );
};

export default DashboardSidebar;
