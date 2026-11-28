// WorkflowCanvas.tsx - AI-Powered Workflow Management Page
import React, { useState, useEffect } from 'react';
import {
    Zap,
    Plus,
    Circle,
    CheckCircle2,
    Pause,
    RefreshCw,
    TrendingUp,
    Users,
    Target,
    Calendar,
    Loader2,
    AlertCircle,
    Play,
    StopCircle,
    Search as SearchIcon,
    Settings,
    CreditCard,
    HelpCircle,
    Bell,
    BookOpen,
    X
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { API_BASE_URL } from '../config/api';
import { useToast } from '../contexts/ToastContext';
import WorkflowCard from '../components/WorkflowCard';
import WorkflowCreationWizard from '../components/WorkflowCreationWizard';
import WorkflowDetailModal from '../components/WorkflowDetailModal';
import WorkflowSetupForm from '../components/WorkflowSetupForm';
import UserProfile from '../components/UserProfile';
import TrialDMIndicator from '../components/TrialDMIndicator';
import type { WorkflowTemplate } from '../components/workflow-canvas/TemplatesPanel';

interface Workflow {
    id: string;
    name: string;
    status: 'draft' | 'running' | 'paused' | 'completed' | 'stopped';
    type: string;
    total_leads_collected: number;
    total_campaigns_created: number;
    total_keywords_generated: number;
    current_active_keywords: string[];
    target_leads_min: number;
    target_leads_max: number;
    target_period: 'daily' | 'weekly';
    start_date: string;
    end_date: string | null;
    created_at: string;
    social_accounts?: {
        username: string;
        platforms: {
            name: string;
            display_name: string;
        };
    };
    canvas_data?: {
        nodes: any[];
        edges: any[];
    };
}

const WorkflowCanvas: React.FC = () => {
    const { success: showSuccessToast, error: showErrorToast } = useToast();
    const [workflows, setWorkflows] = useState<Workflow[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [showCreationWizard, setShowCreationWizard] = useState(false);
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [selectedWorkflowId, setSelectedWorkflowId] = useState<string | null>(null);
    const [actionLoading, setActionLoading] = useState<string | null>(null);
    const [showTemplateLibrary, setShowTemplateLibrary] = useState(false);

    // Fetch workflows
    const fetchWorkflows = async () => {
        try {
            setIsLoading(true);
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            const response = await fetch(`${API_BASE_URL}/workflows`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const data = await response.json();
                setWorkflows(data);
            } else {
                throw new Error('Failed to fetch workflows');
            }
        } catch (error) {
            console.error('Error fetching workflows:', error);
            showErrorToast('Failed to load workflows');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchWorkflows();
    }, []);

    // Handle workflow actions
    const handleWorkflowAction = async (workflowId: string, action: 'start' | 'pause' | 'resume' | 'stop') => {
        try {
            setActionLoading(workflowId);
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            const response = await fetch(`${API_BASE_URL}/workflows/${workflowId}/${action}`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const data = await response.json();
                showSuccessToast(data.message || `Workflow ${action}ed successfully`);
                await fetchWorkflows(); // Refresh list
            } else {
                const error = await response.json();
                throw new Error(error.error || `Failed to ${action} workflow`);
            }
        } catch (error: any) {
            console.error(`Error ${action}ing workflow:`, error);
            showErrorToast(error.message || `Failed to ${action} workflow`);
        } finally {
            setActionLoading(null);
        }
    };

    const handleViewDetails = (workflowId: string) => {
        setSelectedWorkflowId(workflowId);
        setShowDetailModal(true);
    };

    const handleCloseDetailModal = () => {
        setShowDetailModal(false);
        setSelectedWorkflowId(null);
        fetchWorkflows(); // Refresh after closing
    };

    // Calculate stats
    const stats = {
        total: workflows.length,
        running: workflows.filter(w => w.status === 'running').length,
        totalLeads: workflows.reduce((sum, w) => sum + (w.total_leads_collected || 0), 0),
        totalCampaigns: workflows.reduce((sum, w) => sum + (w.total_campaigns_created || 0), 0)
    };

    // Group workflows by status
    const activeWorkflows = workflows.filter(w => w.status === 'running');
    const pausedWorkflows = workflows.filter(w => w.status === 'paused');
    const draftWorkflows = workflows.filter(w => w.status === 'draft');
    const completedWorkflows = workflows.filter(w => ['completed', 'stopped'].includes(w.status));

    const navigate = useNavigate();
    const [activePage, setActivePage] = useState('workflows');

    return (
        <div className="h-screen bg-[#121212] flex fixed inset-0">
            {/* Sidebar */}
            <div className="w-72 bg-[#121212] flex flex-col py-6 px-4 space-y-6 fixed left-0 top-0 bottom-0 hidden lg:flex">
                {/* Logo & User Info */}
                <div className="space-y-4">
                    <div className="flex items-center space-x-3 px-3">
                        <img className="w-8 h-8" src="/logo.png" alt="Logo" />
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
                            <div className="text-[#F5F5F5] text-lg font-semibold">0</div>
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
                            onClick={() => navigate('/dashboard')}
                        >
                            <div className="flex items-center space-x-3">
                                <Target className="w-4 h-4" />
                                <span className="text-sm font-medium">Campaigns</span>
                            </div>
                        </div>

                        <div
                            className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                                activePage === 'leads'
                                    ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                    : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                            }`}
                            onClick={() => navigate('/dashboard')}
                        >
                            <div className="flex items-center space-x-3">
                                <Users className="w-4 h-4" />
                                <span className="text-sm font-medium">Leads</span>
                            </div>
                        </div>

                        <div
                            className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                                activePage === 'accounts'
                                    ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                    : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                            }`}
                            onClick={() => navigate('/dashboard')}
                        >
                            <div className="flex items-center space-x-3">
                                <Users className="w-4 h-4" />
                                <span className="text-sm font-medium">Social Accounts</span>
                            </div>
                        </div>

                        <div
                            className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                                activePage === 'scraping'
                                    ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                    : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                            }`}
                            onClick={() => navigate('/dashboard')}
                        >
                            <div className="flex items-center space-x-3">
                                <SearchIcon className="w-4 h-4" />
                                <span className="text-sm font-medium">Lead Scraping</span>
                            </div>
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
                    </nav>
                </div>

                {/* Learning Section */}
                <div className="mt-6">
                    <div className="text-[#B0B0B0] text-xs font-medium mb-3 px-3 uppercase tracking-wide">Learning</div>
                    <nav className="flex flex-col space-y-1">
                        <div
                            className={`flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                                activePage === 'courses'
                                    ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                    : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                            }`}
                            onClick={() => setActivePage('courses')}
                        >
                            <BookOpen className="w-4 h-4" />
                            <span className="text-sm font-medium">My Courses</span>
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
                            className="flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5] transition-colors"
                            onClick={() => navigate('/settings')}
                        >
                            <Settings className="w-4 h-4" />
                            <span className="text-sm font-medium">Settings</span>
                        </div>
                        <div
                            className="flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5] transition-colors"
                            onClick={() => navigate('/billing')}
                        >
                            <CreditCard className="w-4 h-4" />
                            <span className="text-sm font-medium">Billing</span>
                        </div>
                    </div>
                </div>

                {/* Help & Support */}
                <div className="px-3">
                    <div
                        className="flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5] transition-colors"
                    >
                        <HelpCircle className="w-4 h-4" />
                        <span className="text-sm font-medium">Help & Support</span>
                    </div>
                </div>
            </div>

            {/* Main Content Container - Floating Panel */}
            <div className="fixed left-0 lg:left-72 right-0 top-0 bottom-0 p-2 sm:pl-4 sm:pr-6 lg:pl-2 lg:pr-6 py-4 sm:py-6">
                <div className="bg-[#1E1E1E] rounded-2xl shadow-2xl h-full flex flex-col">
                    {/* Header */}
                    <header className="px-6 py-4 border-b border-[#2A2A2A]">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                                <div className="p-2 bg-[#1D9BF0]/10 rounded-lg">
                                    <Zap className="w-6 h-6 text-[#1D9BF0]" />
                                </div>
                                <div>
                                    <h1 className="text-xl font-semibold text-[#F5F5F5]">Workflow Canvas</h1>
                                    <p className="text-xs text-[#808080]">AI-powered evergreen campaign automation</p>
                                </div>
                            </div>
                            <div className="flex items-center space-x-3">
                                <button className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors">
                                    <Bell className="w-4 h-4 text-[#808080]" />
                                </button>
                                <button className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors" onClick={() => navigate('/settings')}>
                                    <Settings className="w-4 h-4 text-[#808080]" />
                                </button>
                                <button
                                    onClick={() => window.location.href = '/workflows/new'}
                                    className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2"
                                >
                                    <Plus className="w-4 h-4" />
                                    <span>New Workflow</span>
                                </button>
                            </div>
                        </div>
                    </header>

                    {/* Workflow Library */}
                    <div className="px-6 py-6 border-b border-[#2A2A2A]">
                        <div className="flex justify-between items-end mb-6">
                            {/*<div>*/}
                            {/*    <h2 className="text-3xl font-medium text-[#F5F5F5] tracking-tight mb-1">Workflow Library</h2>*/}
                            {/*    <p className="text-sm text-[#808080] font-medium tracking-wide">Select a strategy to launch your engine.</p>*/}
                            {/*</div>*/}
                            <button
                                onClick={() => setShowTemplateLibrary(true)}
                                className="text-sm text-[#0D47A1] hover:text-[#1976D2] font-medium tracking-wide transition-colors flex items-center gap-2"
                            >
                                View All
                                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="opacity-60">
                                    <path d="M6 12L10 8L6 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                </svg>
                            </button>
                        </div>

                        {/* Waveform Component */}
                        <style>{`
                            .scrollbar-hide::-webkit-scrollbar {
                                display: none;
                            }
                        `}</style>

                        {/* Horizontal Scrollable Templates */}
                        <div className="relative">
                            {/* Fade gradient on right edge */}
                            <div className="absolute right-0 top-0 bottom-0 w-16 bg-gradient-to-l from-[#1E1E1E] to-transparent pointer-events-none z-10"></div>

                            <div
                                className="overflow-x-auto overflow-y-hidden scrollbar-hide"
                                style={{
                                    scrollbarWidth: 'none',
                                    msOverflowStyle: 'none',
                                    scrollBehavior: 'smooth'
                                }}
                            >
                                <div className="flex gap-4 pb-2 pr-4">
                                    {/* LinkedIn Connector */}
                                    <div className="bg-[#121212] rounded-[1.5rem] p-4 relative group border border-[#1E1E1E] hover:border-[#333] transition-all duration-300 hover:shadow-[0_0_30px_-10px_rgba(0,0,0,0.5)] flex flex-col justify-between min-w-[240px] min-h-[260px] flex-shrink-0">
                                        {/* Top Glow Accent */}
                                        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1/2 h-0.5 bg-[#00C853] rounded-b-full opacity-50 shadow-[0_0_15px_#00C853]"></div>

                                        <div>
                                            <div className="flex justify-between items-start mb-4">
                                                <div className="w-10 h-10 rounded-xl bg-[#0077B5]/10 border border-[#0077B5]/20 flex items-center justify-center text-[#0077B5]">
                                                    <Users size={20} strokeWidth={1.5} />
                                                </div>
                                                <div className="bg-[#00C853]/10 border border-[#00C853]/20 px-2 py-0.5 rounded-full flex items-center gap-1.5">
                                                    <div className="w-1 h-1 bg-[#00C853] rounded-full animate-pulse"></div>
                                                    <span className="text-[#00C853] text-[8px] font-bold tracking-widest uppercase">Active</span>
                                                </div>
                                            </div>

                                            <h3 className="text-lg font-medium text-white mb-1.5 tracking-tight">LinkedIn Connector</h3>
                                            <p className="text-[#808080] text-xs leading-relaxed mb-3">
                                                Automated connection requests and follow-ups.
                                            </p>

                                            {/* Visual Hook */}
                                            <div className="mb-3 p-2.5 rounded-xl bg-[#0A0A0A] border border-[#1E1E1E] flex items-center justify-between">
                                                <span className="text-[9px] uppercase text-[#444] font-bold tracking-widest">Live</span>
                                                <div className="flex items-center gap-[1.5px] h-4">
                                                    {[40, 70, 30, 100, 60, 80].map((height, i) => (
                                                        <div
                                                            key={i}
                                                            className="w-[2px] rounded-full transition-all duration-500 bg-[#00C853]"
                                                            style={{ height: `${height}%` }}
                                                        />
                                                    ))}
                                                </div>
                                            </div>
                                        </div>

                                        <button className="w-full bg-white text-black py-2 rounded-full font-bold text-[10px] tracking-wide hover:scale-[1.02] transition active:scale-95 shadow-[0_0_15px_rgba(255,255,255,0.1)] flex items-center justify-center gap-1.5">
                                            <Play size={11} fill="black" />
                                            LAUNCH
                                        </button>
                                    </div>

                                    {/* Instagram DM Campaign */}
                                    <div className="bg-[#121212] rounded-[1.5rem] p-4 relative group border border-[#1E1E1E] hover:border-[#E1306C]/30 transition-all duration-300 flex flex-col justify-between min-w-[240px] min-h-[260px] flex-shrink-0">
                                        <div>
                                            <div className="flex justify-between items-start mb-4">
                                                <div className="w-10 h-10 rounded-xl bg-[#E1306C]/10 border border-[#E1306C]/20 flex items-center justify-center text-[#E1306C]">
                                                    <Users size={20} strokeWidth={1.5} />
                                                </div>
                                                <div className="bg-[#F59E0B]/10 border border-[#F59E0B]/20 px-2 py-0.5 rounded-full">
                                                    <span className="text-[#F59E0B] text-[8px] font-bold tracking-widest uppercase">Popular</span>
                                                </div>
                                            </div>

                                            <h3 className="text-lg font-medium text-white mb-1.5 tracking-tight">Instagram DM</h3>
                                            <p className="text-[#808080] text-xs leading-relaxed mb-3">
                                                Story views and likes before DMing.
                                            </p>

                                            {/* Visual Hook */}
                                            <div className="mb-3 p-2.5 rounded-xl bg-[#0A0A0A] border border-[#1E1E1E] flex items-center justify-between">
                                                <span className="text-[9px] uppercase text-[#444] font-bold tracking-widest">Preview</span>
                                                <div className="flex items-center gap-[1.5px] h-4">
                                                    {[40, 70, 30, 100, 60, 80].map((height, i) => (
                                                        <div
                                                            key={i}
                                                            className="w-[2px] rounded-full transition-all duration-500 bg-[#E1306C]"
                                                            style={{ height: `${height}%`, opacity: 0.5 }}
                                                        />
                                                    ))}
                                                </div>
                                            </div>
                                        </div>

                                        <button className="w-full bg-transparent border border-[#333] text-white py-2 rounded-full font-bold text-[10px] tracking-wide hover:border-white transition active:scale-95 group-hover:bg-[#1E1E1E] flex items-center justify-center gap-1.5">
                                            <Play size={11} />
                                            SELECT
                                        </button>
                                    </div>

                                    {/* Multi-Platform */}
                                    <div className="bg-[#121212] rounded-[1.5rem] p-4 relative group border border-[#1E1E1E] hover:border-[#FFB300]/30 transition-all duration-300 flex flex-col justify-between min-w-[240px] min-h-[260px] flex-shrink-0">
                                        <div>
                                            <div className="flex justify-between items-start mb-4">
                                                <div className="w-10 h-10 rounded-xl bg-[#FFB300]/10 border border-[#FFB300]/20 flex items-center justify-center text-[#FFB300]">
                                                    <Zap size={20} strokeWidth={1.5} />
                                                </div>
                                                <div className="bg-[#FFB300]/10 border border-[#FFB300]/20 px-2 py-0.5 rounded-full">
                                                    <span className="text-[#FFB300] text-[8px] font-bold tracking-widest uppercase">Pro</span>
                                                </div>
                                            </div>

                                            <h3 className="text-lg font-medium text-white mb-1.5 tracking-tight">Multi-Platform</h3>
                                            <p className="text-[#808080] text-xs leading-relaxed mb-3">
                                                LinkedIn, Instagram, and X together.
                                            </p>

                                            {/* Visual Hook */}
                                            <div className="mb-3 p-2.5 rounded-xl bg-[#0A0A0A] border border-[#1E1E1E] flex items-center justify-between">
                                                <span className="text-[9px] uppercase text-[#444] font-bold tracking-widest">Network</span>
                                                <TrendingUp className="text-[#FFB300]" size={14} />
                                            </div>
                                        </div>

                                        <button className="w-full bg-gradient-to-r from-[#FFB300] to-[#FFA000] text-black py-2 rounded-full font-bold text-[10px] tracking-wide hover:scale-[1.02] transition active:scale-95 shadow-[0_0_15px_rgba(255,179,0,0.2)] flex items-center justify-center gap-1.5">
                                            <Play size={11} fill="black" />
                                            SELECT
                                        </button>
                                    </div>

                                    {/* Lead Nurture */}
                                    <div className="bg-[#121212] rounded-[1.5rem] p-4 relative group border border-[#1E1E1E] hover:border-[#333] transition-all duration-300 flex flex-col justify-between min-w-[240px] min-h-[260px] flex-shrink-0">
                                        <div>
                                            <div className="flex justify-between items-start mb-4">
                                                <div className="w-10 h-10 rounded-xl bg-[#00C853]/10 border border-[#00C853]/20 flex items-center justify-center text-[#00C853]">
                                                    <RefreshCw size={20} strokeWidth={1.5} />
                                                </div>
                                            </div>

                                            <h3 className="text-lg font-medium text-white mb-1.5 tracking-tight">Lead Nurture</h3>
                                            <p className="text-[#808080] text-xs leading-relaxed mb-3">
                                                Automated personalized sequences.
                                            </p>

                                            {/* Visual Hook */}
                                            <div className="mb-3 p-2.5 rounded-xl bg-[#0A0A0A] border border-[#1E1E1E] flex items-center justify-between">
                                                <span className="text-[9px] uppercase text-[#444] font-bold tracking-widest">7-Day</span>
                                                <Calendar className="text-[#00C853]" size={14} />
                                            </div>
                                        </div>

                                        <button className="w-full bg-transparent border border-[#333] text-white py-2 rounded-full font-bold text-[10px] tracking-wide hover:border-white transition active:scale-95 group-hover:bg-[#1E1E1E] flex items-center justify-center gap-1.5">
                                            <Play size={11} />
                                            SELECT
                                        </button>
                                    </div>

                                    {/* Custom Workflow */}
                                    <div className="bg-[#121212] rounded-[1.5rem] p-4 border border-dashed border-[#1E1E1E] hover:border-[#333] transition-all duration-300 flex flex-col items-center justify-center text-center min-w-[240px] min-h-[260px] flex-shrink-0 cursor-pointer group">
                                        <div className="w-10 h-10 rounded-xl bg-[#1E1E1E] border border-[#333] flex items-center justify-center mb-3 group-hover:border-white transition">
                                            <Plus size={20} className="text-[#808080] group-hover:text-white transition" strokeWidth={1.5} />
                                        </div>
                                        <h3 className="text-lg font-medium text-white mb-1.5 tracking-tight">Custom</h3>
                                        <p className="text-[#666] text-xs leading-relaxed">
                                            Build with our canvas
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Main Content - Scrollable */}
                    <div className="flex-1 overflow-y-auto px-6 py-6">
                {/* Loading State */}
                {isLoading ? (
                    <div className="flex items-center justify-center py-20">
                        <div className="text-center">
                            <Loader2 className="w-12 h-12 text-[#1D9BF0] animate-spin mx-auto mb-4" />
                            <p className="text-[#808080]">Loading workflows...</p>
                        </div>
                    </div>
                ) : (
                    <>
                        {/* Active Workflows */}
                        {activeWorkflows.length > 0 && (
                            <div className="mb-8">
                                <div className="flex items-center space-x-2 mb-4">
                                    <Circle className="w-4 h-4 text-[#16A34A] fill-current" />
                                    <h2 className="text-xl font-semibold text-white">Active Workflows ({activeWorkflows.length})</h2>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {activeWorkflows.map(workflow => (
                                        <WorkflowCard
                                            key={workflow.id}
                                            workflow={workflow}
                                            onAction={handleWorkflowAction}
                                            onViewDetails={handleViewDetails}
                                            isLoading={actionLoading === workflow.id}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Paused Workflows */}
                        {pausedWorkflows.length > 0 && (
                            <div className="mb-8">
                                <div className="flex items-center space-x-2 mb-4">
                                    <Pause className="w-4 h-4 text-[#F59E0B]" />
                                    <h2 className="text-xl font-semibold text-white">Paused Workflows ({pausedWorkflows.length})</h2>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {pausedWorkflows.map(workflow => (
                                        <WorkflowCard
                                            key={workflow.id}
                                            workflow={workflow}
                                            onAction={handleWorkflowAction}
                                            onViewDetails={handleViewDetails}
                                            isLoading={actionLoading === workflow.id}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Draft Workflows */}
                        {draftWorkflows.length > 0 && (
                            <div className="mb-8">
                                <div className="flex items-center space-x-2 mb-4">
                                    <Circle className="w-4 h-4 text-[#808080]" />
                                    <h2 className="text-xl font-semibold text-white">Draft Workflows ({draftWorkflows.length})</h2>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {draftWorkflows.map(workflow => (
                                        <WorkflowCard
                                            key={workflow.id}
                                            workflow={workflow}
                                            onAction={handleWorkflowAction}
                                            onViewDetails={handleViewDetails}
                                            isLoading={actionLoading === workflow.id}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Completed Workflows */}
                        {completedWorkflows.length > 0 && (
                            <div className="mb-8">
                                <div className="flex items-center space-x-2 mb-4">
                                    <CheckCircle2 className="w-4 h-4 text-[#808080]" />
                                    <h2 className="text-xl font-semibold text-white">Completed Workflows ({completedWorkflows.length})</h2>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {completedWorkflows.map(workflow => (
                                        <WorkflowCard
                                            key={workflow.id}
                                            workflow={workflow}
                                            onAction={handleWorkflowAction}
                                            onViewDetails={handleViewDetails}
                                            isLoading={actionLoading === workflow.id}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Empty State */}
                        {workflows.length === 0 && (
                            <div className="text-center py-20">
                                <div className="inline-flex items-center justify-center w-16 h-16 bg-[#1D9BF0]/10 rounded-full mb-4">
                                    <Zap className="w-8 h-8 text-[#1D9BF0]" />
                                </div>
                                <h3 className="text-xl font-semibold text-white mb-2">No workflows yet</h3>
                                <p className="text-[#808080] mb-6 max-w-md mx-auto">
                                    Create your first AI-powered workflow to automate lead generation campaigns that run forever.
                                </p>
                                <button
                                    onClick={() => window.location.href = '/workflows/new'}
                                    className="inline-flex items-center space-x-2 px-6 py-3 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg transition-colors font-medium"
                                >
                                    <Plus className="w-5 h-5" />
                                    <span>Create Your First Workflow</span>
                                </button>
                            </div>
                        )}
                    </>
                )}
                    </div>
                </div>
            </div>

            {/* Modals */}
            {showCreationWizard && (
                <WorkflowCreationWizard
                    isOpen={showCreationWizard}
                    onClose={() => setShowCreationWizard(false)}
                    onSuccess={() => {
                        setShowCreationWizard(false);
                        fetchWorkflows();
                    }}
                />
            )}

            {showDetailModal && selectedWorkflowId && (
                <WorkflowDetailModal
                    workflowId={selectedWorkflowId}
                    isOpen={showDetailModal}
                    onClose={handleCloseDetailModal}
                />
            )}

            {/* Template Library Modal */}
            {showTemplateLibrary && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-8">
                    {/* Backdrop */}
                    <div
                        className="absolute inset-0 bg-black bg-opacity-70"
                        onClick={() => setShowTemplateLibrary(false)}
                    />

                    {/* Modal Content */}
                    <div className="relative bg-[#1E1E1E] rounded-2xl w-full max-w-[1800px] h-[90vh] flex flex-col border border-[#2A2A2A] shadow-2xl">
                        {/* Header */}
                        <div className="flex items-center justify-between px-8 py-6 border-b border-[#2A2A2A] flex-shrink-0">
                            <div>
                                <h2 className="text-3xl font-semibold text-[#F5F5F5] tracking-tight mb-2">Workflow Library</h2>
                                <p className="text-[#B0B0B0] text-sm">Select a strategy to launch your engine.</p>
                            </div>
                            <button
                                onClick={() => setShowTemplateLibrary(false)}
                                className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors"
                            >
                                <X className="w-5 h-5 text-[#808080]" />
                            </button>
                        </div>

                        {/* Template Grid - Scrollable */}
                        <div className="flex-1 overflow-y-auto px-8 py-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
                            {/* LinkedIn Connector */}
                            <div className="bg-[#121212] rounded-[1.5rem] p-4 relative group border border-[#1E1E1E] hover:border-[#333] transition-all duration-300 hover:shadow-[0_0_30px_-10px_rgba(0,0,0,0.5)] flex flex-col justify-between min-w-[240px] min-h-[260px]">
                                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1/2 h-0.5 bg-[#00C853] rounded-b-full opacity-50 shadow-[0_0_15px_#00C853]"></div>
                                <div>
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="w-10 h-10 rounded-xl bg-[#0077B5]/10 border border-[#0077B5]/20 flex items-center justify-center text-[#0077B5]">
                                            <Users size={20} strokeWidth={1.5} />
                                        </div>
                                        <div className="bg-[#00C853]/10 border border-[#00C853]/20 px-2 py-0.5 rounded-full flex items-center gap-1.5">
                                            <div className="w-1 h-1 bg-[#00C853] rounded-full animate-pulse"></div>
                                            <span className="text-[#00C853] text-[8px] font-bold tracking-widest uppercase">Active</span>
                                        </div>
                                    </div>
                                    <h3 className="text-lg font-medium text-white mb-1.5 tracking-tight">LinkedIn Connector</h3>
                                    <p className="text-[#808080] text-xs leading-relaxed mb-3">
                                        Automated connection requests and follow-ups.
                                    </p>
                                    <div className="mb-3 p-2.5 rounded-xl bg-[#0A0A0A] border border-[#1E1E1E] flex items-center justify-between">
                                        <span className="text-[9px] uppercase text-[#444] font-bold tracking-widest">Live</span>
                                        <div className="flex items-center gap-[1.5px] h-4">
                                            {[40, 70, 30, 100, 60, 80].map((height, i) => (
                                                <div key={i} className="w-[2px] rounded-full bg-[#00C853]" style={{ height: `${height}%` }} />
                                            ))}
                                        </div>
                                    </div>
                                </div>
                                <button className="w-full bg-white text-black py-2 rounded-full font-bold text-[10px] tracking-wide hover:scale-[1.02] transition active:scale-95 shadow-[0_0_15px_rgba(255,255,255,0.1)] flex items-center justify-center gap-1.5">
                                    <Play size={11} fill="black" />
                                    LAUNCH
                                </button>
                            </div>

                            {/* Instagram DM Campaign */}
                            <div className="bg-[#121212] rounded-[1.5rem] p-4 relative group border border-[#1E1E1E] hover:border-[#E1306C]/30 transition-all duration-300 flex flex-col justify-between min-w-[240px] min-h-[260px]">
                                <div>
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="w-10 h-10 rounded-xl bg-[#E1306C]/10 border border-[#E1306C]/20 flex items-center justify-center text-[#E1306C]">
                                            <Users size={20} strokeWidth={1.5} />
                                        </div>
                                        <div className="bg-[#F59E0B]/10 border border-[#F59E0B]/20 px-2 py-0.5 rounded-full">
                                            <span className="text-[#F59E0B] text-[8px] font-bold tracking-widest uppercase">Popular</span>
                                        </div>
                                    </div>
                                    <h3 className="text-lg font-medium text-white mb-1.5 tracking-tight">Instagram DM</h3>
                                    <p className="text-[#808080] text-xs leading-relaxed mb-3">
                                        Story views and likes before DMing.
                                    </p>
                                    <div className="mb-3 p-2.5 rounded-xl bg-[#0A0A0A] border border-[#1E1E1E] flex items-center justify-between">
                                        <span className="text-[9px] uppercase text-[#444] font-bold tracking-widest">Preview</span>
                                        <div className="flex items-center gap-[1.5px] h-4">
                                            {[40, 70, 30, 100, 60, 80].map((height, i) => (
                                                <div key={i} className="w-[2px] rounded-full bg-[#E1306C]" style={{ height: `${height}%`, opacity: 0.5 }} />
                                            ))}
                                        </div>
                                    </div>
                                </div>
                                <button className="w-full bg-transparent border border-[#333] text-white py-2 rounded-full font-bold text-[10px] tracking-wide hover:border-white transition active:scale-95 group-hover:bg-[#1E1E1E] flex items-center justify-center gap-1.5">
                                    <Play size={11} />
                                    SELECT
                                </button>
                            </div>

                            {/* Multi-Platform */}
                            <div className="bg-[#121212] rounded-[1.5rem] p-4 relative group border border-[#1E1E1E] hover:border-[#FFB300]/30 transition-all duration-300 flex flex-col justify-between min-w-[240px] min-h-[260px]">
                                <div>
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="w-10 h-10 rounded-xl bg-[#FFB300]/10 border border-[#FFB300]/20 flex items-center justify-center text-[#FFB300]">
                                            <Zap size={20} strokeWidth={1.5} />
                                        </div>
                                        <div className="bg-[#FFB300]/10 border border-[#FFB300]/20 px-2 py-0.5 rounded-full">
                                            <span className="text-[#FFB300] text-[8px] font-bold tracking-widest uppercase">Pro</span>
                                        </div>
                                    </div>
                                    <h3 className="text-lg font-medium text-white mb-1.5 tracking-tight">Multi-Platform</h3>
                                    <p className="text-[#808080] text-xs leading-relaxed mb-3">
                                        LinkedIn, Instagram, and X together.
                                    </p>
                                    <div className="mb-3 p-2.5 rounded-xl bg-[#0A0A0A] border border-[#1E1E1E] flex items-center justify-between">
                                        <span className="text-[9px] uppercase text-[#444] font-bold tracking-widest">Network</span>
                                        <TrendingUp className="text-[#FFB300]" size={14} />
                                    </div>
                                </div>
                                <button className="w-full bg-gradient-to-r from-[#FFB300] to-[#FFA000] text-black py-2 rounded-full font-bold text-[10px] tracking-wide hover:scale-[1.02] transition active:scale-95 shadow-[0_0_15px_rgba(255,179,0,0.2)] flex items-center justify-center gap-1.5">
                                    <Play size={11} fill="black" />
                                    SELECT
                                </button>
                            </div>

                            {/* Lead Nurture */}
                            <div className="bg-[#121212] rounded-[1.5rem] p-4 relative group border border-[#1E1E1E] hover:border-[#333] transition-all duration-300 flex flex-col justify-between min-w-[240px] min-h-[260px]">
                                <div>
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="w-10 h-10 rounded-xl bg-[#00C853]/10 border border-[#00C853]/20 flex items-center justify-center text-[#00C853]">
                                            <RefreshCw size={20} strokeWidth={1.5} />
                                        </div>
                                    </div>
                                    <h3 className="text-lg font-medium text-white mb-1.5 tracking-tight">Lead Nurture</h3>
                                    <p className="text-[#808080] text-xs leading-relaxed mb-3">
                                        Automated personalized sequences.
                                    </p>
                                    <div className="mb-3 p-2.5 rounded-xl bg-[#0A0A0A] border border-[#1E1E1E] flex items-center justify-between">
                                        <span className="text-[9px] uppercase text-[#444] font-bold tracking-widest">7-Day</span>
                                        <Calendar className="text-[#00C853]" size={14} />
                                    </div>
                                </div>
                                <button className="w-full bg-transparent border border-[#333] text-white py-2 rounded-full font-bold text-[10px] tracking-wide hover:border-white transition active:scale-95 group-hover:bg-[#1E1E1E] flex items-center justify-center gap-1.5">
                                    <Play size={11} />
                                    SELECT
                                </button>
                            </div>

                            {/* Custom Workflow */}
                            <div className="bg-[#121212] rounded-[1.5rem] p-4 border border-dashed border-[#1E1E1E] hover:border-[#333] transition-all duration-300 flex flex-col items-center justify-center text-center min-w-[240px] min-h-[260px] cursor-pointer group">
                                <div className="w-10 h-10 rounded-xl bg-[#1E1E1E] border border-[#333] flex items-center justify-center mb-3 group-hover:border-white transition">
                                    <Plus size={20} className="text-[#808080] group-hover:text-white transition" strokeWidth={1.5} />
                                </div>
                                <h3 className="text-lg font-medium text-white mb-1.5 tracking-tight">Custom</h3>
                                <p className="text-[#666] text-xs leading-relaxed">
                                    Build with our canvas
                                </p>
                            </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default WorkflowCanvas;
