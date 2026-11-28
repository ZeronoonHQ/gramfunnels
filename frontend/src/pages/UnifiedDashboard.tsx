import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';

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
    Filter,
    Target,
    Settings,
    Zap,
    LinkedinIcon,
    Instagram,
    HelpCircle,
    CreditCard,
    Slack,
    Menu,
    RefreshCw,
    Check,
    LayoutDashboard,
    BookOpen,
    MoreHorizontal,
    Play,
    Pause,
    Edit3,
    CheckCircle2,
    StopCircle,
    Loader2,
    BarChart3,
    Trash2,
    Mail,
    ExternalLink,
    Clock,
    X as XIcon,
    UserPlus,
    Bot,
    ChevronLeft,
    ChevronRight
} from 'lucide-react';

import { FaXTwitter } from 'react-icons/fa6';
import { useNavigate, useLocation, Routes, Route } from 'react-router-dom';

// Import necessary dependencies for functionality
import { supabase } from '../lib/supabase';
import { fetchAllLeads, type AllLeadsData } from '../utils/leadQueries';
import { fetchScrapingCampaignLeads } from '../utils/scrapingQueries';
import { useToast } from '../contexts/ToastContext';
import CalendarWidget from '../components/CalendarWidget';
import { DashboardCard } from '../components/DashboardCard';
import { apiClient } from '../utils/apiClient';
import CourseCatalog from '../components/CourseCatalog';
import { fetchBusinessDetails, updateBusinessDetails } from '../utils/businessDetailsApi';


// Import new form components
import ScrapingCampaignForm from './components/ScrapingCampaignForm';
import SocialAccountForm from './components/SocialAccountForm';
import CampaignCreatorForm from './components/CampaignCreatorForm';
import UserProfile from '../components/UserProfile';
import CampaignDetailModal from '../components/CampaignDetailModal';
import ScrapingCampaignDetailModal from '../components/ScrapingCampaignDetailModal';
import TrialDMIndicator from '../components/TrialDMIndicator';
import BusinessDetailsModal from '../components/BusinessDetailsModal';
import QuickEditModal from '../components/QuickEditModal';
import AdvancedCalendarModal from '../components/AdvancedCalendarModal';
import DashboardSidebar from '../components/DashboardSidebar';
import { AddToContactListModal } from '../components/contact-lists/AddToContactListModal';
import ContactListsPage from './ContactListsPage';
import ContactListDetailPage from './ContactListDetailPage';
import DashboardPageLayout from '../components/DashboardPageLayout';
import LinkedInProfileEditor from '../components/LinkedInProfileEditor';

// --- Components from NewDashboard ---



// 2. The "Neon Waveform" Header
const SystemPulse = () => (
    <div className="flex items-center justify-between bg-[#121212] border border-[#2A2A2A] rounded-full px-6 py-3 mb-6">
        <div className="flex items-center gap-4">
            <div className="relative">
                <div className="w-2.5 h-2.5 bg-[#00C853] rounded-full animate-ping absolute opacity-75"></div>
                <div className="w-2.5 h-2.5 bg-[#00C853] rounded-full relative"></div>
            </div>
            <div>
                <h2 className="text-[#F5F5F5] font-bold text-xs tracking-wide">Global Engine Health</h2>
                <p className="text-[#808080] text-[10px] font-medium">System Online • Protecting Accounts</p>
            </div>
        </div>

        <div className="flex items-center gap-1 h-6">
            {Array.from({ length: 20 }).map((_, i) => (
                <div
                    key={i}
                    className="w-1 bg-gradient-to-t from-[#00C853]/20 to-[#00C853] rounded-full"
                    style={{
                        height: `${Math.random() * 100}%`,
                        opacity: Math.random() > 0.5 ? 1 : 0.3
                    }}
                />
            ))}
        </div>
    </div>
);

// 3. Latest Leads (Wide List)
const LatestLeads = ({ className, leads = [] }: { className?: string, leads?: any[] }) => {
    // Get the 10 most recent leads
    const latestLeads = [...leads]
        .sort((a, b) => {
            const dateA = new Date(a.created_at || a.lastActivity || 0).getTime();
            const dateB = new Date(b.created_at || b.lastActivity || 0).getTime();
            return dateB - dateA;
        })
        .slice(0, 10);

    const getStatusColor = (status: string) => {
        if (status === 'responded' || status === 'Responded') return '#00C853';
        if (status === 'contacted' || status === 'Sent') return '#1976D2';
        return '#808080';
    };

    const getStatusLabel = (status: string) => {
        if (status === 'responded' || status === 'Responded') return 'Responded';
        if (status === 'contacted' || status === 'Sent') return 'Contacted';
        return 'New';
    };

    const formatTimeAgo = (date: string) => {
        if (!date) return 'Recently';
        const now = new Date().getTime();
        const past = new Date(date).getTime();
        const diff = now - past;
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);

        if (days > 0) return `${days}d ago`;
        if (hours > 0) return `${hours}h ago`;
        if (minutes > 0) return `${minutes}m ago`;
        return 'Just now';
    };

    return (
        <DashboardCard className={`h-full flex flex-col ${className || ''}`}>
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold text-[#F5F5F5] tracking-tight">Latest Leads</h3>
                <button className="p-1.5 rounded-full hover:bg-[#2A2A2A] transition group">
                    <Search className="text-[#808080] group-hover:text-[#F5F5F5]" size={16} />
                </button>
            </div>

            {/* Horizontal Scrollable Container */}
            <div className="relative">
                {/* Fade gradient on right edge */}
                <div className="absolute right-0 top-0 bottom-0 w-12 bg-gradient-to-l from-[#121212] to-transparent pointer-events-none z-10"></div>

                <div
                    className="overflow-x-auto overflow-y-hidden scrollbar-hide"
                    style={{
                        scrollbarWidth: 'none',
                        msOverflowStyle: 'none',
                        scrollBehavior: 'smooth'
                    }}
                >
                    <style>{`
                        .scrollbar-hide::-webkit-scrollbar {
                            display: none;
                        }
                    `}</style>
                    <div className="flex gap-4 pb-2 pr-4">
                        {latestLeads.length === 0 ? (
                            <div className="flex items-center justify-center w-full h-32 text-[#808080] text-sm">
                                No leads yet. Start a campaign to see leads here.
                            </div>
                        ) : (
                            latestLeads.map((lead: any, index: number) => {
                                const statusLabel = getStatusLabel(lead.status);
                                const statusColor = getStatusColor(lead.status);

                                return (
                                    <div key={lead.id || index} className="group flex flex-col justify-between p-4 rounded-2xl bg-[#1E1E1E] hover:bg-[#2A2A2A] transition border border-[#2A2A2A] hover:border-[#333] cursor-pointer h-32 min-w-[280px] flex-shrink-0">
                                        <div className="flex justify-between items-start">
                                            <div className="flex items-center gap-3">
                                                {lead.avatar && (lead.avatar.startsWith('http') || lead.avatar.startsWith('data:')) ? (
                                                    <img
                                                        src={lead.avatar}
                                                        alt={lead.display_name || lead.name}
                                                        className="w-10 h-10 rounded-full object-cover"
                                                        onError={(e) => {
                                                            // Fallback to letter if image fails to load
                                                            const target = e.target as HTMLImageElement;
                                                            target.style.display = 'none';
                                                            if (target.nextElementSibling) {
                                                                (target.nextElementSibling as HTMLElement).style.display = 'flex';
                                                            }
                                                        }}
                                                    />
                                                ) : (
                                                    <div className="w-10 h-10 rounded-full bg-[#0D47A1] flex items-center justify-center">
                                                        <span className="text-white font-bold text-base">
                                                            {lead.avatar || (lead.display_name || lead.name)?.charAt(0)?.toUpperCase() || '?'}
                                                        </span>
                                                    </div>
                                                )}
                                                <div className="flex flex-col">
                                                    <span className="text-sm font-semibold text-[#F5F5F5] truncate max-w-[150px]">
                                                        {lead.display_name || lead.name}
                                                    </span>
                                                    <span className="text-[10px] text-[#808080] truncate max-w-[150px]">
                                                        {lead.title || 'Contact'}
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded" style={{
                                                backgroundColor: `${statusColor}10`,
                                                borderColor: `${statusColor}20`,
                                                borderWidth: '1px'
                                            }}>
                                                <div className="w-1 h-1 rounded-full" style={{ backgroundColor: statusColor }}></div>
                                                <span className="text-[9px] font-bold tracking-wider uppercase" style={{ color: statusColor }}>{statusLabel}</span>
                                            </div>
                                        </div>
                                        <div className="flex justify-between items-end">
                                            <div>
                                                <span className="text-[10px] text-[#808080] uppercase tracking-wide">
                                                    {lead.company || 'Unknown Company'}
                                                </span>
                                            </div>
                                            <div className="text-[9px] text-[#666] font-medium">
                                                {formatTimeAgo(lead.created_at || lead.lastActivity)}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            </div>
        </DashboardCard>
    );
};

// 4. Stats Widget (Overview)
// 4. Stats Widget (Overview)
const StatsWidget = ({ stats, isLoading, className }: { stats: any[], isLoading: boolean, className?: string }) => {
    return (
        <DashboardCard className={`col-span-12 ${className || ''}`}>
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-2xl font-bold text-[#F5F5F5] tracking-tight">Performance Metrics</h3>
            </div>
            {/* Horizontal Scrollable Container with Premium Styling */}
            <div className="relative">
                {/* Fade gradient on right edge to indicate more content */}
                <div className="absolute right-0 top-0 bottom-0 w-12 bg-gradient-to-l from-[#121212] to-transparent pointer-events-none z-10"></div>

                <div
                    className="overflow-x-auto overflow-y-hidden scrollbar-hide"
                    style={{
                        scrollbarWidth: 'none',
                        msOverflowStyle: 'none',
                        scrollBehavior: 'smooth'
                    }}
                >
                    <style>{`
                        .scrollbar-hide::-webkit-scrollbar {
                            display: none;
                        }
                    `}</style>
                    <div className="flex gap-4 pb-2 pr-4">
                        {isLoading ? (
                            Array.from({ length: 4 }).map((_, index) => (
                                <div key={index} className="bg-[#1A1A1A] rounded-xl p-4 border border-[#2A2A2A] animate-pulse min-w-[250px] flex-shrink-0">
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
                                <div key={index} className="bg-[#1A1A1A] rounded-xl p-4 border border-[#2A2A2A] hover:border-[#333] transition-colors min-w-[250px] flex-shrink-0">
                                    <div className="flex items-center justify-between mb-3">
                                        <stat.icon className={`w-5 h-5 ${stat.color}`} />
                                        <div className={`text-xs ${stat.change?.startsWith('+') ? 'text-[#00C853]' : stat.change === '0' ? 'text-[#808080]' : 'text-[#D32F2F]'}`}>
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
            </div>
        </DashboardCard>
    );
};

// 5. Business Details (Sidebar) - ICP Summary Card
const BusinessDetailsCard = ({
    businessDetails,
    onEdit,
    className
}: {
    businessDetails?: any,
    onEdit: () => void,
    className?: string
}) => {
    const targetJobTitles: string[] = businessDetails?.targetJobTitles || [];
    const targetIndustries: string[] = businessDetails?.targetIndustries || [];
    const companyTypes: string[] = businessDetails?.companyTypes || [];
    const excludedCompanies: string[] = businessDetails?.excludedCompanies || [];

    const hasData = targetJobTitles.length > 0 || targetIndustries.length > 0 || companyTypes.length > 0;

    const renderTags = (items: string[], max: number = 3) => {
        const shown = items.slice(0, max);
        const remaining = items.length - max;
        return (
            <div className="flex flex-wrap gap-1.5">
                {shown.map((item, i) => (
                    <span key={i} className="inline-flex items-center bg-[#0D47A1]/15 text-[#5B9CF6] px-2.5 py-1 rounded-full text-xs font-medium">
                        {item}
                    </span>
                ))}
                {remaining > 0 && (
                    <span className="inline-flex items-center bg-[#2A2A2A] text-[#808080] px-2.5 py-1 rounded-full text-xs font-medium">
                        +{remaining} more
                    </span>
                )}
            </div>
        );
    };

    return (
        <DashboardCard className={className}>
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold text-[#F5F5F5] tracking-tight">ICP Mapping</h3>
                <button
                    onClick={onEdit}
                    className="text-xs font-bold text-[#808080] hover:text-[#F5F5F5] transition uppercase tracking-wide"
                >
                    Edit
                </button>
            </div>

            {hasData ? (
                <div className="space-y-3">
                    {targetJobTitles.length > 0 && (
                        <div>
                            <p className="text-xs text-[#808080] mb-1.5 font-medium uppercase tracking-wider">Job Titles</p>
                            {renderTags(targetJobTitles)}
                        </div>
                    )}
                    {targetIndustries.length > 0 && (
                        <div>
                            <p className="text-xs text-[#808080] mb-1.5 font-medium uppercase tracking-wider">Industries</p>
                            {renderTags(targetIndustries)}
                        </div>
                    )}
                    {companyTypes.length > 0 && (
                        <div>
                            <p className="text-xs text-[#808080] mb-1.5 font-medium uppercase tracking-wider">Company Types</p>
                            {renderTags(companyTypes)}
                        </div>
                    )}
                    {excludedCompanies.length > 0 && (
                        <div>
                            <p className="text-xs text-[#808080] mb-1.5 font-medium uppercase tracking-wider">Excluded</p>
                            {renderTags(excludedCompanies, 2)}
                        </div>
                    )}
                </div>
            ) : (
                <div className="space-y-2">
                    <div className="flex items-center gap-3 pl-3 pr-4 py-2 border border-[#2A2A2A] bg-[#1E1E1E] rounded-full">
                        <div className="w-6 h-6 rounded-full bg-[#121212] flex items-center justify-center shadow-sm border border-[#2A2A2A] shrink-0">
                            <Check size={10} strokeWidth={4} className="text-[#808080]" />
                        </div>
                        <span className="font-bold text-[#808080] text-sm tracking-tight">No ICP configured yet</span>
                    </div>
                </div>
            )}

            <button
                onClick={onEdit}
                className="w-full mt-4 px-4 py-2 bg-[#1A1A1A] border border-[#2A2A2A] text-[#808080] text-sm rounded-lg hover:bg-[#2A2A2A] hover:text-[#F5F5F5] hover:border-[#333] transition-all"
            >
                {hasData ? 'Edit ICP' : 'Configure ICP'}
            </button>
        </DashboardCard>
    );
};

// 5. Gauge Chart Component
const GaugeChart = ({ score = 92, size = 145 }) => {
    const totalTicks = 35;
    return (
        <div style={{ width: size, height: size }} className="relative flex items-center justify-center">
            <div className="relative w-full h-full flex items-center justify-center">
                {Array.from({ length: totalTicks }).map((_, i) => {
                    const angleRange = 260;
                    const startAngle = -220;
                    const tickAngle = startAngle + (i / (totalTicks - 1)) * angleRange;

                    const activeTicks = Math.floor((score / 100) * totalTicks);
                    const isActive = i <= activeTicks;

                    let color = '#2A2A2A';
                    if (isActive) {
                        const prog = i / activeTicks;
                        if (prog < 0.25) color = '#D32F2F';
                        else if (prog < 0.5) color = '#F472B6';
                        else if (prog < 0.75) color = '#1976D2';
                        else color = '#00C853';
                    }

                    return (
                        <div
                            key={i}
                            className="absolute w-[3px]"
                            style={{
                                height: '12px',
                                backgroundColor: color,
                                borderRadius: '10px',
                                transform: `rotate(${tickAngle}deg) translate(0, -${size * 0.35}px)`
                            }}
                        ></div>
                    );
                })}

                <div className="absolute flex flex-col items-center justify-center inset-0 top-3">
                    <div className="text-4xl font-light text-[#F5F5F5] leading-none tracking-tight">{score}</div>
                    <div className="text-[10px] text-[#808080] font-bold uppercase tracking-widest mt-1">Score</div>
                </div>
            </div>
        </div>
    );
};

// 6. Lead Hero Card (extracted for grid flattening)
const LeadHeroCard = ({ className, leads = [] }: { className?: string, leads?: any[] }) => {
    const navigate = useNavigate();
    const [currentIndex, setCurrentIndex] = useState(0);

    // Filter leads to show only those with scores (qualified leads)
    // Prioritize leads with bio and high scores
    const scoredLeads = leads
        .filter(lead => lead.priority && lead.priority > 0)
        .map(lead => {
            const score = lead.priority || 0;
            const hasBio = !!(lead.title || lead.profile_data?.headline);

            // Calculate weighted priority:
            // - If score is above 40 and has bio, add 5 points to score for sorting
            // - This means a 99 with bio (becomes 104) beats a 100 without bio
            let weightedScore = score;
            if (score >= 40 && hasBio) {
                weightedScore = score + 5;
            }

            return {
                ...lead,
                weightedScore,
                hasBio
            };
        })
        .sort((a, b) => b.weightedScore - a.weightedScore);

    const getScoreLabel = (score: number) => {
        if (score >= 80) return 'High Intent';
        if (score >= 60) return 'Good Fit';
        if (score >= 40) return 'Engaged';
        return 'Low';
    };

    const getScoreLabelColor = (label: string) => {
        if (label === 'High Intent') return 'bg-[#00C853]/10 border-[#00C853]/20 text-[#00C853]';
        if (label === 'Good Fit') return 'bg-[#1976D2]/10 border-[#1976D2]/20 text-[#1976D2]';
        if (label === 'Engaged') return 'bg-[#FF9800]/10 border-[#FF9800]/20 text-[#FF9800]';
        return 'bg-[#808080]/10 border-[#808080]/20 text-[#808080]';
    };

    const formatTimeAgo = (date: string) => {
        if (!date) return 'Recently';
        const now = new Date().getTime();
        const past = new Date(date).getTime();
        const diff = now - past;
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);

        if (days > 0) return `${days}d ago`;
        if (hours > 0) return `${hours}h ago`;
        if (minutes > 0) return `${minutes}m ago`;
        return 'Just now';
    };

    const handlePrevious = () => {
        setCurrentIndex((prev) => (prev === 0 ? scoredLeads.length - 1 : prev - 1));
    };

    const handleNext = () => {
        setCurrentIndex((prev) => (prev === scoredLeads.length - 1 ? 0 : prev + 1));
    };

    // Empty state
    if (scoredLeads.length === 0) {
        return (
            <DashboardCard className={`relative overflow-hidden border border-[#2A2A2A] p-6 ${className || ''}`}>
                <div className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#2A2A2A] to-[#404040] mb-4 flex items-center justify-center">
                        <MessageCircle size={32} className="text-[#808080]" />
                    </div>
                    <h3 className="text-xl font-bold text-[#F5F5F5] mb-2">No Qualified Leads Yet</h3>
                    <p className="text-[#808080] text-sm mb-6 max-w-md">
                        Start a campaign to see your highest-scoring prospects here. We'll highlight leads based on their intent score and fit with your ICP.
                    </p>
                    <button
                        onClick={() => navigate('/dashboard/new-campaign')}
                        className="px-6 py-3 bg-[#0D47A1] text-[#F5F5F5] rounded-full font-medium hover:bg-[#1976D2] transition"
                    >
                        Create Campaign
                    </button>
                </div>
            </DashboardCard>
        );
    }

    const currentLead = scoredLeads[currentIndex];
    const score = currentLead.priority || 0;
    const scoreLabel = getScoreLabel(score);

    // Loaded state with single lead and navigation
    return (
        <DashboardCard className={`relative overflow-hidden group border border-[#0D47A1]/20 p-6 ${className || ''}`}>
            {/* BGs */}
            <div className="absolute top-0 right-0 w-80 h-80 bg-[#0D47A1]/10 rounded-full blur-[80px] -z-10 group-hover:bg-[#0D47A1]/20 transition duration-700"></div>

            <div className="flex justify-between items-start mb-6">
                <div className="flex items-center gap-3">
                    <div className="bg-[#1E1E1E] px-2.5 py-1 rounded-full border border-[#2A2A2A] flex items-center gap-1.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-[#1976D2]"></div>
                        <span className="text-[10px] font-bold text-[#F5F5F5] tracking-wide">
                            {formatTimeAgo(currentLead.created_at || currentLead.lastActivity)}
                        </span>
                    </div>
                    <div className={`px-2.5 py-1 rounded-full border text-[9px] font-bold uppercase tracking-wider ${getScoreLabelColor(scoreLabel)}`}>
                        {scoreLabel}
                    </div>
                </div>

                {scoredLeads.length > 1 && (
                    <div className="flex items-center gap-2">
                        <button
                            onClick={handlePrevious}
                            className="p-1.5 rounded-full bg-[#1E1E1E] border border-[#2A2A2A] hover:bg-[#2A2A2A] hover:border-[#333] transition text-[#808080] hover:text-[#F5F5F5]"
                        >
                            <ChevronLeft size={16} />
                        </button>
                        <span className="text-[10px] text-[#808080] font-medium px-2">
                            {currentIndex + 1} / {scoredLeads.length}
                        </span>
                        <button
                            onClick={handleNext}
                            className="p-1.5 rounded-full bg-[#1E1E1E] border border-[#2A2A2A] hover:bg-[#2A2A2A] hover:border-[#333] transition text-[#808080] hover:text-[#F5F5F5]"
                        >
                            <ChevronRight size={16} />
                        </button>
                    </div>
                )}
            </div>

            <div className="flex flex-col md:flex-row items-center gap-6 mb-6">
                {/* Left: Avatar & Info */}
                <div className="flex-1 flex gap-5">
                    <div className="w-20 h-20 rounded-full border-2 border-[#2A2A2A] p-0.5 relative shrink-0">
                        {currentLead.avatar && (currentLead.avatar.startsWith('http') || currentLead.avatar.startsWith('data:')) ? (
                            <img
                                src={currentLead.avatar}
                                alt={currentLead.display_name}
                                className="w-full h-full rounded-full object-cover"
                                onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    target.style.display = 'none';
                                    if (target.nextElementSibling) {
                                        (target.nextElementSibling as HTMLElement).style.display = 'flex';
                                    }
                                }}
                            />
                        ) : null}
                        <div
                            className="w-full h-full rounded-full bg-[#0D47A1] flex items-center justify-center"
                            style={{ display: currentLead.avatar && (currentLead.avatar.startsWith('http') || currentLead.avatar.startsWith('data:')) ? 'none' : 'flex' }}
                        >
                            <span className="text-white font-bold text-2xl">
                                {currentLead.display_name?.charAt(0)?.toUpperCase() || '?'}
                            </span>
                        </div>
                        <div className="absolute bottom-1 right-1 w-6 h-6 bg-[#0077B5] rounded-full border-[3px] border-[#121212] flex items-center justify-center text-white text-[10px]">
                            <LinkedinIcon size={12} fill="currentColor" />
                        </div>
                    </div>
                    <div className="flex-1 space-y-3">
                        <div>
                            <h2 className="text-3xl font-bold text-[#F5F5F5] tracking-tight leading-tight">
                                {currentLead.display_name}
                            </h2>
                            <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-[#B0B0B0] font-medium text-sm">
                                    {currentLead.title || currentLead.profile_data?.headline || 'LinkedIn User'}
                                </span>
                            </div>
                            {currentLead.company && (
                                <p className="text-[#808080] text-xs mt-1">{currentLead.company}</p>
                            )}
                        </div>
                        <div className="bg-[#1E1E1E] rounded-xl p-4 border border-[#2A2A2A] relative">
                            <div className="absolute top-4 -left-1.5 w-3 h-3 bg-[#1E1E1E] transform rotate-45 border-l border-b border-[#2A2A2A]"></div>
                            <p className="text-[#B0B0B0] text-sm leading-relaxed">
                                <span className="font-bold text-[#F5F5F5]">Campaign:</span> {currentLead.campaign_name || 'LinkedIn Intent Campaign'}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Right: Integrated AI Gauge */}
                <div className="shrink-0 flex flex-col items-center justify-center pl-6 md:border-l border-[#2A2A2A]">
                    <GaugeChart score={score} size={145} />
                </div>
            </div>

            <button
                onClick={() => navigate(`/dashboard/campaigns/${currentLead.campaign_id}`)}
                className="w-full bg-[#F5F5F5] text-black py-4 rounded-full font-bold text-lg hover:scale-[1.01] transition shadow-[0_0_30px_rgba(255,255,255,0.1)] active:scale-95"
            >
                View Campaign
            </button>
        </DashboardCard>
    );
};



// 6. Calendar Widget (Auto Expand)







const UnifiedDashboard = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const toast = useToast();
    const { success: showSuccessToast } = toast;
    const [activePage, setActivePage] = useState('overview');
    const [activeSubTab, setActiveSubTab] = useState('all');
    const [activeScrapingSubTab, setActiveScrapingSubTab] = useState('running');
    const [showCampaignModal, setShowCampaignModal] = useState(false);

    // Detail modal states
    const [showCampaignDetail, setShowCampaignDetail] = useState(false);
    const [showScrapingCampaignDetail, setShowScrapingCampaignDetail] = useState(false);
    const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
    const [selectedScrapingCampaignId, setSelectedScrapingCampaignId] = useState<string | null>(null);

    // Multi-select for scraping campaigns
    const [selectedScrapingCampaignIds, setSelectedScrapingCampaignIds] = useState<string[]>([]);
    const [showAddScrapingToContactListModal, setShowAddScrapingToContactListModal] = useState(false);
    const [collectedLeadIds, setCollectedLeadIds] = useState<string[]>([]);
    const [isFetchingLeads, setIsFetchingLeads] = useState(false);

    // Advanced Calendar Modal
    const [showCalendarModal, setShowCalendarModal] = useState(false);

    // Real data state
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [userId, setUserId] = useState<string>('');
    const [testingAccountId, setTestingAccountId] = useState<string | null>(null);
    const [editingProfile, setEditingProfile] = useState<{
        accountId: string;
        username: string;
    } | null>(null);
    const [realCampaigns, setRealCampaigns] = useState<any[]>([]);
    const [realLeads, setRealLeads] = useState<AllLeadsData[]>([]);
    const [todayStats, setTodayStats] = useState({ sent: 0, replies: 0 });
    const [realSocialAccounts, setRealSocialAccounts] = useState<any[]>([]);
    const [realScrapingCampaigns, setRealScrapingCampaigns] = useState<any[]>([]);
    const [realStats, setRealStats] = useState<any>(null);
    const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
    const [isCalendarExpanded, setIsCalendarExpanded] = useState(false);
    const calendarHoverTimeoutRef = React.useRef<any>(null);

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

    // Business details state
    const [businessDetails, setBusinessDetails] = useState<any>(null);
    const [showBusinessDetailsModal, setShowBusinessDetailsModal] = useState(false);
    const [showQuickEditModal, setShowQuickEditModal] = useState(false); // kept for potential future use
    const [quickEditField, setQuickEditField] = useState<{ key: string, label: string } | null>(null);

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

    // Load LinkedIn Intent campaigns from API
    const loadCampaignsWithLeadCounts = async (userId?: string) => {
        try {
            // Get userId from parameter or session
            let effectiveUserId = userId;
            if (!effectiveUserId) {
                const { data: { session } } = await supabase.auth.getSession();
                if (!session?.user) return [];
                effectiveUserId = session.user.id;
            }

            // Get LinkedIn Intent campaigns from API
            const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3001/api';
            const { data: { session } } = await supabase.auth.getSession();

            console.log('[Dashboard] Fetching LinkedIn Intent campaigns from:', `${apiBaseUrl}/linkedin-intent/campaigns`);

            const response = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns`, {
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${session?.access_token}`
                }
            });

            console.log('[Dashboard] Response status:', response.status);

            if (!response.ok) {
                const errorText = await response.text();
                console.error('[Dashboard] Failed to fetch campaigns:', errorText);
                throw new Error(`Failed to fetch campaigns: ${response.statusText}`);
            }

            const campaignsData = await response.json();
            console.log('[Dashboard] Fetched campaigns:', campaignsData);

            // Transform LinkedIn Intent campaigns to match the expected format
            const enrichedCampaigns = campaignsData.map((campaign: any) => ({
                id: campaign.id,
                name: campaign.name,
                description: campaign.description || '',
                status: campaign.status, // 'draft', 'active', 'paused', 'completed'
                created_at: campaign.created_at,
                updated_at: campaign.updated_at || campaign.created_at,
                actual_lead_count: campaign.qualified_leads || campaign.total_leads_generated || 0,
                actual_messages_sent: 0, // LinkedIn Intent doesn't send messages, it tracks engagement
                total_attempts: campaign.total_events_collected || 0,
                total_leads: campaign.qualified_leads || campaign.total_leads_generated || 0,
                message_template: `Monitoring ${campaign.total_posts_tracked || 0} posts`,
                progress_data: {
                    sources: campaign.total_sources || 0,
                    posts_tracked: campaign.total_posts_tracked || 0,
                    events_collected: campaign.total_events_collected || 0,
                    qualified_leads: campaign.qualified_leads || 0
                }
            }));

            return enrichedCampaigns;
        } catch (error) {
            console.error('Error loading LinkedIn Intent campaigns:', error);
            return [];
        }
    };

    // Load real data function - moved outside useEffect so it can be called from modals
    const loadDashboardData = async () => {
        try {
            setIsLoading(true);
            setIsLoading(true);

            // Get session once instead of calling getUser multiple times
            const { data: { session } } = await supabase.auth.getSession();
            if (!session?.user) {
                throw new Error('No active session');
            }

            const currentUser = session.user;
            setUserId(currentUser.id);


            // Load data with direct Supabase calls, passing userId to avoid redundant auth checks
            const [campaignsData, socialAccountsData, scrapingData, todayStatsData, leadsData, businessDetailsData] = await Promise.all([
                loadCampaignsWithLeadCounts(currentUser.id),
                apiClient.getSocialAccounts().catch(() => []),
                loadScrapingCampaignsFromDB(currentUser.id),
                fetchTodayStats(currentUser.id),
                fetchAllLeads().catch(() => []),
                fetchBusinessDetails(currentUser.id).catch(() => null)
            ]);

            setRealCampaigns(campaignsData);

            setRealLeads(leadsData);
            setRealSocialAccounts(socialAccountsData);
            setRealScrapingCampaigns(scrapingData);
            setTodayStats(todayStatsData);
            setBusinessDetails(businessDetailsData);

            // Fetch overview stats from backend (aggregates real data from leads table)
            try {
                const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3001/api';
                const overviewRes = await fetch(`${apiBaseUrl}/linkedin-intent/overview-stats`, {
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${session?.access_token}`
                    }
                });
                if (overviewRes.ok) {
                    const overviewData = await overviewRes.json();
                    setRealStats({
                        totalMessages: overviewData.qualified_leads || 0,
                        highIntent: overviewData.high_intent_leads || 0,
                        responseRate: overviewData.avg_intent_score || 0,
                        activeCampaigns: overviewData.total_campaigns || 0,
                        activeAccounts: overviewData.total_events_tracked || 0
                    });
                } else {
                    // Fallback: compute from campaign data
                    const totalEvents = campaignsData.reduce((sum, c) => sum + (c.total_attempts || 0), 0);
                    setRealStats({
                        totalMessages: campaignsData.reduce((sum, c) => sum + (c.actual_lead_count || 0), 0),
                        highIntent: 0,
                        responseRate: '0',
                        activeCampaigns: campaignsData.length,
                        activeAccounts: totalEvents
                    });
                }
            } catch {
                // Fallback: compute from campaign data
                const totalEvents = campaignsData.reduce((sum, c) => sum + (c.total_attempts || 0), 0);
                setRealStats({
                    totalMessages: campaignsData.reduce((sum, c) => sum + (c.actual_lead_count || 0), 0),
                    highIntent: 0,
                    responseRate: '0',
                    activeCampaigns: campaignsData.length,
                    activeAccounts: totalEvents
                });
            }

        } catch (err: any) {
            console.error('Error loading dashboard data:', err);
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

    // Save business details handler
    const handleSaveBusinessDetails = async (details: any) => {
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session?.user) {
                throw new Error('No active session');
            }

            const success = await updateBusinessDetails(session.user.id, details);
            if (success) {
                setBusinessDetails(details);
                showSuccessToast('Business details updated successfully');
            } else {
                throw new Error('Failed to update business details');
            }
        } catch (error) {
            console.error('Error saving business details:', error);
        }
    };

    // Quick edit handler
    const handleQuickEdit = (fieldKey: string, fieldLabel: string) => {
        setQuickEditField({ key: fieldKey, label: fieldLabel });
        setShowQuickEditModal(true);
    };

    // Quick save handler
    const handleQuickSave = async (fieldName: string, value: string) => {
        const updatedDetails = {
            ...businessDetails,
            [fieldName]: value
        };
        await handleSaveBusinessDetails(updatedDetails);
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

    // Sync activePage with URL path and navigation state
    useEffect(() => {
        // Check if navigating with state (e.g., from campaign creation)
        if (location.state && (location.state as any).activePage) {
            setActivePage((location.state as any).activePage);
            // Clear the state to prevent it from persisting
            window.history.replaceState({}, document.title);
            return;
        }

        // Otherwise, sync with URL path
        const path = location.pathname;
        if (path.startsWith('/dashboard/contact-lists/')) {
            setActivePage('contact-list-detail');
        } else if (path === '/dashboard/contact-lists') {
            setActivePage('contact-lists');
        } else if (path === '/dashboard' || path === '/dashboard/') {
            setActivePage('overview');
        }
        // Add other paths as needed
    }, [location.pathname, location.state]);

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

    // Polling for active LinkedIn Intent campaigns (every 10 seconds)
    useEffect(() => {
        // Only poll if there are active campaigns
        const hasRunningCampaigns = realCampaigns.some(
            campaign => campaign.status === 'active'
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

    const handleTestAccount = async (accountId: string) => {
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
        } catch (err: any) {
            console.error('Error testing account:', err);
            alert('Error testing account: ' + err.message);
        } finally {
            setTestingAccountId(null);
        }
    };

    const handleDeleteAccount = async (accountId: string) => {
        if (!confirm('Are you sure you want to delete this account?')) return;

        try {
            await apiClient.deleteSocialAccount(accountId);

            // Refresh accounts list
            const updatedAccounts = await apiClient.getSocialAccounts();
            setRealSocialAccounts(updatedAccounts);

            alert('Account deleted successfully!');
        } catch (err: any) {
            console.error('Error deleting account:', err);
            alert('Error deleting account: ' + err.message);
        }
    };

    // Detail modal handlers
    const handleCampaignClick = (campaignId: string) => {
        navigate(`/dashboard/campaigns/${campaignId}`);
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

    const handleStopCampaign = async (campaignId: string) => {
        if (!confirm('Are you sure you want to pause this campaign?')) return;

        try {
            setActionLoadingId(campaignId);

            // Pause LinkedIn Intent campaign via API
            const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3001/api';
            const { data: { session } } = await supabase.auth.getSession();

            const response = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}/pause`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${session?.access_token}`
                }
            });

            if (!response.ok) {
                throw new Error(`Failed to pause campaign: ${response.statusText}`);
            }

            // Refresh campaigns list
            const updatedCampaigns = await loadCampaignsWithLeadCounts();
            setRealCampaigns(updatedCampaigns);

            alert('Campaign paused successfully!');
        } catch (err: any) {
            console.error('Error pausing campaign:', err);
            alert('Error pausing campaign: ' + err.message);
        } finally {
            setActionLoadingId(null);
        }
    };

    const handleDeleteCampaign = async (campaignId: string) => {
        if (!confirm('Are you sure you want to delete this campaign?')) return;

        try {
            setActionLoadingId(campaignId);

            // Delete LinkedIn Intent campaign via API
            const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3001/api';
            const { data: { session } } = await supabase.auth.getSession();

            const response = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}`, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${session?.access_token}`
                }
            });

            if (!response.ok) {
                throw new Error(`Failed to delete campaign: ${response.statusText}`);
            }

            // Refresh campaigns list
            const updatedCampaigns = await loadCampaignsWithLeadCounts();
            setRealCampaigns(updatedCampaigns);

            alert('Campaign deleted successfully!');
        } catch (err: any) {
            console.error('Error deleting campaign:', err);
            alert('Error deleting campaign: ' + err.message);
        } finally {
            setActionLoadingId(null);
        }
    };

    // Scraping campaign management handlers



    const handleStopScrapingCampaign = async (campaignId: string) => {
        if (!confirm('Are you sure you want to stop this scraping campaign? This cannot be resumed.')) return;

        try {
            setActionLoadingId(campaignId);
            await apiClient.stopScrapingCampaign(campaignId);

            // Refresh campaigns list with direct DB call
            const updatedCampaigns = await loadScrapingCampaignsFromDB();
            setRealScrapingCampaigns(updatedCampaigns);

            alert('Scraping campaign stopped!');
        } catch (err: any) {
            console.error('Error stopping scraping campaign:', err);
            alert('Error stopping scraping campaign: ' + err.message);
        } finally {
            setActionLoadingId(null);
        }
    };

    const handleDeleteScrapingCampaign = async (campaignId: string) => {
        if (!confirm('Are you sure you want to delete this scraping campaign?')) return;

        try {
            setActionLoadingId(campaignId);
            await apiClient.deleteScrapingCampaign(campaignId);

            // Refresh campaigns list with direct DB call
            const updatedCampaigns = await loadScrapingCampaignsFromDB();
            setRealScrapingCampaigns(updatedCampaigns);

            alert('Scraping campaign deleted successfully!');
        } catch (err: any) {
            console.error('Error deleting scraping campaign:', err);
            alert('Error deleting scraping campaign: ' + err.message);
        } finally {
            setActionLoadingId(null);
        }
    };

    // Handler for adding selected scraping campaigns to contact list
    const handleAddScrapingCampaignsToContactList = async () => {
        try {
            setIsFetchingLeads(true);

            // Fetch leads from all selected campaigns
            const allLeadIds: string[] = [];

            for (const campaignId of selectedScrapingCampaignIds) {
                const leads = await fetchScrapingCampaignLeads(campaignId);
                const leadIds = leads.map(lead => lead.id);
                allLeadIds.push(...leadIds);
            }

            // Remove duplicates
            const uniqueLeadIds = Array.from(new Set(allLeadIds));

            if (uniqueLeadIds.length === 0) {
                toast.error('No leads found in selected campaigns');
                return;
            }

            // Store the collected lead IDs and open the modal
            setCollectedLeadIds(uniqueLeadIds);
            setShowAddScrapingToContactListModal(true);
        } catch (error: any) {
            console.error('Error fetching leads:', error);
            toast.error('Failed to fetch leads from campaigns');
        } finally {
            setIsFetchingLeads(false);
        }
    };

    // Stats data for LinkedIn Intent tracking
    const stats = realStats ? [
        { label: 'Qualified Leads', value: realStats.totalMessages.toLocaleString(), change: '+0%', icon: Users, color: 'text-[#0D47A1]' },
        { label: 'Avg Intent Score', value: realStats.responseRate.toString(), change: '+0%', icon: TrendingUp, color: 'text-[#00C853]' },
        { label: 'Events Tracked', value: realStats.activeAccounts.toLocaleString(), change: '+0%', icon: MessageCircle, color: 'text-[#FFB300]' },
        { label: 'Active Campaigns', value: realStats.activeCampaigns.toString(), change: '+0%', icon: Target, color: 'text-[#1976D2]' }
    ] : [
        { label: 'Qualified Leads', value: '0', change: '—', icon: Users, color: 'text-[#0D47A1]' },
        { label: 'Avg Intent Score', value: '0', change: '—', icon: TrendingUp, color: 'text-[#00C853]' },
        { label: 'Events Tracked', value: '0', change: '—', icon: MessageCircle, color: 'text-[#FFB300]' },
        { label: 'Active Campaigns', value: '0', change: '—', icon: Target, color: 'text-[#1976D2]' }
    ];

    // Use LinkedIn Intent campaigns data
    const campaigns = realCampaigns.map(campaign => ({
        id: campaign.id,
        name: campaign.name,
        status: campaign.status === 'active' ? 'Active' : campaign.status === 'draft' ? 'Draft' : campaign.status === 'completed' ? 'Completed' : campaign.status === 'paused' ? 'Paused' : 'Draft',
        leads: campaign.actual_lead_count || 0, // Qualified leads from intent tracking
        sent: campaign.total_attempts || 0, // Events collected (comments/reactions tracked)
        successfulSent: campaign.actual_lead_count || 0, // Qualified leads
        total_attempts: campaign.total_attempts || 0, // Total events collected
        updated: new Date(campaign.updated_at || campaign.created_at).toLocaleDateString(),
        template: campaign.message_template || 'No monitoring configured',
        industry: 'LinkedIn Intent Tracking',
        stage: campaign.status === 'active' ? 'Active' : campaign.status === 'completed' ? 'Completed' : campaign.status === 'paused' ? 'Paused' : 'Draft',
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
        username: account.username,
        status: account.status === 'active' ? 'Active' : account.status === 'error' ? 'Inactive' : 'Inactive',
        connected: account.status === 'active',
        lastSync: account.updated_at ? new Date(account.updated_at).toLocaleDateString() : 'Never',
        provider: account.provider || 'unipile'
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
                return new Date(b.updated).getTime() - new Date(a.updated).getTime();
            } else if (campaignSortBy === 'name') {
                return a.name.localeCompare(b.name);
            } else if (campaignSortBy === 'leads') {
                return b.leads - a.leads;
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
    const uniqueIndustries = [...new Set(campaigns.map(c => c.industry))].filter(Boolean);

    // Get unique statuses for lead filter dropdown
    const uniqueLeadStatuses = [...new Set(leads.map(lead => lead.status))].filter(Boolean);

    const StatusBadge = ({ status }: { status: string }) => {
        const styles: Record<string, string> = {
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

    const TableRow = ({ children, hover = true, onClick = () => { } }: { children: React.ReactNode, hover?: boolean, onClick?: () => void }) => (
        <div
            className={`flex items-center py-3 px-6 border-b border-[#2A2A2A] ${hover ? 'hover:bg-[#1A1A1A] cursor-pointer' : ''} transition-colors duration-150`}
            onClick={onClick}
        >
            {children}
        </div>
    );

    const Avatar = ({ name, username, size = "sm" }: { name: string, username?: string, size?: 'sm' | 'md' | 'lg' }) => {
        const sizeClasses: Record<string, string> = {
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

    // Render Contact Lists pages within dashboard layout
    if (activePage === 'contact-lists' || activePage === 'contact-list-detail') {
        return (
            <DashboardPageLayout
                title="Contact Lists"
                subtitle="Organize and manage your contacts"
                activePage={activePage}
                setActivePage={setActivePage}
                realCampaigns={realCampaigns}
                realLeads={realLeads}
                realScrapingCampaigns={realScrapingCampaigns}
            >
                {activePage === 'contact-lists' && <ContactListsPage />}
                {activePage === 'contact-list-detail' && <ContactListDetailPage />}
            </DashboardPageLayout>
        );
    }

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
                                    <span className="text-xs bg-[#2A2A2A] text-[#B0B0B0] px-2 py-1 rounded-full">{realCampaigns.length}</span>
                                </div>
                                <div
                                    className={`flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${activePage === 'social-accounts'
                                        ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                        : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                                        }`}
                                    onClick={() => setActivePage('social-accounts')}
                                >
                                    <FaXTwitter className="w-4 h-4" />
                                    <span className="text-sm font-medium">LinkedIn Accounts</span>
                                </div>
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

                                    </div>
                                    <div className="flex items-center space-x-1 sm:space-x-2 lg:space-x-3">
                                        <NotificationDropdown />
                                        {/*<a*/}
                                        {/*    href="mailto:hello@gramfunnels.com"*/}
                                        {/*    className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors duration-150 hidden sm:block"*/}
                                        {/*    title="Help & Support"*/}
                                        {/*>*/}
                                        {/*    <HelpCircle className="w-4 h-4 text-[#808080]" />*/}
                                        {/*</a>*/}
                                        {/*<a*/}
                                        {/*    href="https://gramfunnels.slack.com"*/}
                                        {/*    target="_blank"*/}
                                        {/*    rel="noopener noreferrer"*/}
                                        {/*    className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors duration-150 hidden sm:block"*/}
                                        {/*    title="Join Private Slack"*/}
                                        {/*>*/}
                                        {/*    <Slack className="w-4 h-4 text-[#808080]" />*/}
                                        {/*</a>*/}
                                        <button
                                            className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors duration-150 hidden sm:block"
                                            onClick={() => navigate('/settings')}
                                        >
                                            <Settings className="w-4 h-4 text-[#808080]" />
                                        </button>
                                    </div>
                                </div>
                            </header>

                            {/* Stats Bar - Hidden on Overview */}
                            <div
                                className="overflow-hidden border-b border-[#2A2A2A]"
                                style={{
                                    maxHeight: activePage !== 'overview' ? '500px' : '0px',
                                    opacity: activePage !== 'overview' ? 1 : 0,
                                    transition: 'max-height 1.1s cubic-bezier(0.4, 0, 0.2, 1), opacity 1.1s cubic-bezier(0.4, 0, 0.2, 1)'
                                }}
                            >
                                <div className="px-6 py-6">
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
                                                <div
                                                    key={index}
                                                    className="bg-[#121212] rounded-xl p-4 border border-[#2A2A2A]"
                                                    style={{
                                                        animation: `fadeInUp 0.5s ease-out ${index * 0.1}s both`
                                                    }}
                                                >
                                                    <style>{`
                                                        @keyframes fadeInUp {
                                                            from {
                                                                opacity: 0;
                                                                transform: translateY(20px);
                                                            }
                                                            to {
                                                                opacity: 1;
                                                                transform: translateY(0);
                                                            }
                                                        }
                                                    `}</style>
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
                            </div>

                            {/* Navigation */}
                            <div className="px-6 py-4 border-b border-[#2A2A2A]">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center space-x-6">
                                        {[
                                            { key: 'overview', label: 'Overview', icon: LayoutDashboard },
                                            { key: 'campaigns', label: 'Campaigns', icon: Target },
                                            { key: 'social-accounts', label: 'LinkedIn Accounts', icon: FaXTwitter }
                                        ].map((tab) => (
                                            <button
                                                key={tab.key}
                                                onClick={() => {
                                                    if (tab.key === 'infinite-outreach') {
                                                        navigate('/infinite-outreach');
                                                    } else {
                                                        setActivePage(tab.key);
                                                    }
                                                }}
                                                className={`flex items-center space-x-2 text-sm font-medium pb-2 border-b-2 transition-colors duration-150 ${activePage === tab.key || (tab.key === 'infinite-outreach' && location.pathname === '/infinite-outreach')
                                                    ? 'text-[#F5F5F5] border-[#0D47A1]'
                                                    : 'text-[#B0B0B0] border-transparent hover:text-[#F5F5F5]'
                                                    }`}
                                            >
                                                <tab.icon className="w-4 h-4" />
                                                <span>{tab.label}</span>
                                                {tab.showBeta && (
                                                    <div className="flex items-center gap-1.5">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-[#00C853] animate-pulse"></div>
                                                        <span className="text-[#00C853] text-[10px] uppercase font-bold tracking-wider">Beta</span>
                                                    </div>
                                                )}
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
                            <div className="px-6 py-6 flex-1 overflow-auto scrollbar-hide">
                                {activePage === 'overview' && (
                                    <div className="max-w-[1400px] mx-auto">
                                        <SystemPulse />

                                        {/* 12-Column Grid with Dense Flow for Reordering */}
                                        <div className="grid grid-cols-12 gap-6">

                                            {/* LEFT MAIN COLUMN (8 cols) */}
                                            <div className="col-span-12 lg:col-span-8 flex flex-col gap-6">
                                                {/* 1. Performance Metrics */}
                                                <motion.div
                                                    layout
                                                    transition={{ type: 'spring', bounce: 0, duration: 0.8 }}
                                                    className="w-full h-full"
                                                >
                                                    <StatsWidget
                                                        stats={stats}
                                                        isLoading={isLoading || isRefreshing}
                                                        className="w-full h-full"
                                                    />
                                                </motion.div>

                                                {/* 2. Lead Hero Card */}
                                                <motion.div
                                                    layout
                                                    transition={{ type: 'spring', bounce: 0, duration: 0.8 }}
                                                    className="w-full"
                                                >
                                                    <LeadHeroCard className="w-full" leads={realLeads} />
                                                </motion.div>

                                                {/* 3. Latest Leads */}
                                                <motion.div
                                                    layout
                                                    transition={{ type: 'spring', bounce: 0, duration: 0.8 }}
                                                    className="w-full h-fit"
                                                >
                                                    <LatestLeads className="w-full" leads={realLeads} />
                                                </motion.div>
                                            </div>

                                            {/* RIGHT SIDEBAR COLUMN (4 cols) */}
                                            <div className="col-span-12 lg:col-span-4 flex flex-col gap-6">
                                                {/* 4. Calendar Widget */}
                                                <motion.div
                                                    layout
                                                    transition={{ type: 'spring', bounce: 0.15, duration: 0.6 }}
                                                    className="w-full h-full min-h-[440px] flex-1"
                                                >
                                                    <CalendarWidget
                                                        isExpanded={false}
                                                        onHoverChange={() => { }}
                                                        onExpand={() => setShowCalendarModal(true)}
                                                        className="h-full"
                                                    />
                                                </motion.div>

                                                {/* 5. Business Details */}
                                                <motion.div
                                                    layout
                                                    transition={{ type: 'spring', bounce: 0, duration: 0.8 }}
                                                    className="w-full"
                                                >
                                                    <BusinessDetailsCard
                                                        businessDetails={businessDetails}
                                                        onEdit={() => setShowBusinessDetailsModal(true)}
                                                        className="w-full h-full"
                                                    />
                                                </motion.div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                                {activePage === 'campaigns' && (
                                    <div className="space-y-6">
                                        {/* Header */}
                                        <div className="flex items-center justify-between">
                                            <h2 className="text-xl font-semibold text-[#F5F5F5]">LinkedIn Intent Campaigns</h2>
                                            <button
                                                onClick={() => navigate('/dashboard/new-campaign')}
                                                className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150 flex items-center space-x-2"
                                            >
                                                <Plus className="w-4 h-4" />
                                                <span>New Campaign</span>
                                            </button>
                                        </div>

                                        {/* Campaign Status Tabs */}
                                        <div className="flex items-center space-x-1 bg-[#121212] p-1 rounded-lg border border-[#2A2A2A] w-fit">
                                            {['all', 'active', 'draft', 'paused', 'completed'].map((tab) => (
                                                <button
                                                    key={tab}
                                                    onClick={() => setActiveSubTab(tab)}
                                                    className={`px-4 py-2 text-sm font-medium rounded-md transition-colors capitalize ${activeSubTab === tab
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
                                                    className={`flex items-center space-x-2 text-sm px-3 py-2 rounded-lg transition-all duration-150 ${showCampaignFilters || campaignIndustryFilter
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
                                                                className={`w-full text-left px-4 py-2 text-sm hover:bg-[#2A2A2A] transition-colors ${campaignSortBy === 'date' ? 'text-[#0D47A1] font-medium' : 'text-[#F5F5F5]'
                                                                    }`}
                                                            >
                                                                Date (Newest)
                                                            </button>
                                                            <button
                                                                onClick={() => {
                                                                    setCampaignSortBy('name');
                                                                    setShowSortDropdown(false);
                                                                }}
                                                                className={`w-full text-left px-4 py-2 text-sm hover:bg-[#2A2A2A] transition-colors ${campaignSortBy === 'name' ? 'text-[#0D47A1] font-medium' : 'text-[#F5F5F5]'
                                                                    }`}
                                                            >
                                                                Name (A-Z)
                                                            </button>
                                                            <button
                                                                onClick={() => {
                                                                    setCampaignSortBy('leads');
                                                                    setShowSortDropdown(false);
                                                                }}
                                                                className={`w-full text-left px-4 py-2 text-sm hover:bg-[#2A2A2A] transition-colors ${campaignSortBy === 'leads' ? 'text-[#0D47A1] font-medium' : 'text-[#F5F5F5]'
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
                                                        className={`flex items-center space-x-2 text-sm transition-colors duration-150 px-3 py-2 rounded-lg ${campaignIndustryFilter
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
                                                    <h3 className="text-xl font-medium text-[#F5F5F5] mb-2">No LinkedIn Intent campaigns yet</h3>
                                                    <p className="text-[#808080] text-center mb-6 max-w-md">
                                                        Track LinkedIn engagement to identify high-intent leads. Monitor posts from keywords, influencers, or competitor pages to find prospects showing buying signals.
                                                    </p>
                                                    <button
                                                        onClick={() => navigate('/dashboard/new-campaign')}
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

                                                        // Filter by status tab
                                                        if (activeSubTab === 'all') return true; // Show all campaigns
                                                        if (activeSubTab === 'active') return campaign.status === 'Active';
                                                        if (activeSubTab === 'draft') return campaign.status === 'Draft';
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
                                                                </div>
                                                            </div>

                                                            {(() => {
                                                                const qualifiedLeads = campaign.progressData?.qualified_leads ?? campaign.leads;
                                                                const eventsTracked = campaign.sent;
                                                                const postsTracked = campaign.progressData?.posts_tracked ?? 0;
                                                                const sources = campaign.progressData?.sources ?? 0;

                                                                return (
                                                                    <>
                                                                        {/* Hero metric */}
                                                                        <div className="mb-3">
                                                                            <div className="text-4xl font-bold text-[#F5F5F5] mb-1">
                                                                                {qualifiedLeads.toLocaleString()}
                                                                            </div>
                                                                            <div className="text-sm text-[#808080]">
                                                                                Qualified Leads
                                                                                {eventsTracked > 0 && (
                                                                                    <span className="text-[#606060]"> • {eventsTracked.toLocaleString()} engagement{eventsTracked !== 1 ? 's' : ''}</span>
                                                                                )}
                                                                                {postsTracked > 0 && (
                                                                                    <span className="text-[#606060]"> • {postsTracked} post{postsTracked !== 1 ? 's' : ''}</span>
                                                                                )}
                                                                            </div>
                                                                        </div>

                                                                        {/* Progress bar */}
                                                                        {campaign.status === 'Active' && qualifiedLeads > 0 && (
                                                                            <div className="mb-4">
                                                                                <div className="flex items-center justify-between text-xs mb-1.5">
                                                                                    <span className="text-[#808080]">
                                                                                        {sources > 0 && `${sources} source${sources !== 1 ? 's' : ''} monitored`}
                                                                                    </span>
                                                                                    <span className="text-[#0D47A1] font-medium">
                                                                                        {qualifiedLeads} qualified
                                                                                    </span>
                                                                                </div>
                                                                                <div className="w-full bg-[#2A2A2A] rounded-full h-1.5 overflow-hidden">
                                                                                    <div
                                                                                        className="bg-[#0D47A1] h-1.5 rounded-full transition-all duration-300"
                                                                                        style={{ width: `${Math.min(Math.max((qualifiedLeads / 50) * 100, qualifiedLeads > 0 ? 8 : 0), 100)}%` }}
                                                                                    />
                                                                                </div>
                                                                            </div>
                                                                        )}

                                                                        <div className="flex items-center justify-between text-sm">
                                                                            <div className="text-[#808080] text-xs">
                                                                                {campaign.status === 'Active'
                                                                                    ? qualifiedLeads > 0
                                                                                        ? `${qualifiedLeads} leads identified`
                                                                                        : postsTracked > 0
                                                                                            ? 'Analyzing engagements…'
                                                                                            : 'Scanning for posts…'
                                                                                    : campaign.status === 'Paused'
                                                                                        ? 'Paused'
                                                                                        : campaign.status === 'Completed'
                                                                                            ? `${qualifiedLeads} leads generated`
                                                                                            : 'Not started'}
                                                                            </div>
                                                                            <div className="text-[#808080] text-xs">
                                                                                Updated {campaign.updated}
                                                                            </div>
                                                                        </div>
                                                                    </>
                                                                );
                                                            })()}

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
                                                            <Avatar name={lead.name || 'User'} username={lead.username} size="md" />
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
                                                        <div className="space-y-3 mb-4 py-3 border-y border-[#2A2A2A]">
                                                            <div className="flex items-center justify-between">
                                                                <div className="h-4 bg-[#2A2A2A] rounded w-16"></div>
                                                                <div className="h-4 bg-[#2A2A2A] rounded w-20"></div>
                                                            </div>
                                                            <div className="flex items-center justify-between">
                                                                <div className="h-4 bg-[#2A2A2A] rounded w-16"></div>
                                                                <div className="h-4 bg-[#2A2A2A] rounded w-24"></div>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center justify-between pt-4">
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
                                                    <h3 className="text-xl font-medium text-[#F5F5F5] mb-2">No LinkedIn accounts connected</h3>
                                                    <p className="text-[#808080] text-center mb-6 max-w-md">
                                                        Connect your LinkedIn accounts to start sending automated outreach messages and building relationships.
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
                                                                {account.platform === 'Instagram' && <Instagram className="w-8 h-8 text-[#E4405F]" />}
                                                                {account.platform === 'Twitter' && <FaXTwitter className="w-8 h-8 text-white" />}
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

                                                        <div className="space-y-3 mb-4 py-3 border-y border-[#2A2A2A]">
                                                            <div className="flex items-center justify-between text-sm">
                                                                <span className="text-[#808080]">Status</span>
                                                                <span className={`font-medium ${account.connected ? 'text-[#00C853]' : 'text-[#D32F2F]'}`}>
                                                                    {account.connected ? 'Connected' : 'Disconnected'}
                                                                </span>
                                                            </div>
                                                            <div className="flex items-center justify-between text-sm">
                                                                <span className="text-[#808080]">Last Sync</span>
                                                                <span className="text-[#F5F5F5] font-medium">{account.lastSync}</span>
                                                            </div>
                                                        </div>

                                                        <div className="flex items-center justify-between pt-4">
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
                                                                {/* Edit Profile Button for LinkedIn accounts */}
                                                                {account.platform === 'LinkedIn' && account.connected && (
                                                                    <button
                                                                        onClick={() => {
                                                                            setEditingProfile({
                                                                                accountId: account.id,
                                                                                username: account.username
                                                                            });
                                                                        }}
                                                                        className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150 text-[#0A66C2]"
                                                                        title="Edit Profile"
                                                                    >
                                                                        <Edit3 className="w-4 h-4" />
                                                                    </button>
                                                                )}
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
                                                                <br/>
                                                                // <button
                                                                //     onClick={() => handleTestAccount(account.id)}
                                                                //     disabled={testingAccountId === account.id}
                                                                //     className="bg-[#0D47A1] hover:bg-[#1976D2] disabled:bg-[#0D47A1]/60 disabled:cursor-not-allowed text-white px-3 py-1.5 rounded-md text-sm font-medium transition-colors duration-150 flex items-center gap-2"
                                                                // >
                                                                //     {testingAccountId === account.id && <Loader2 className="w-4 h-4 animate-spin" />}
                                                                //     Test & Connect
                                                                // </button>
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
                                                    className={`px-4 py-2 text-sm font-medium rounded-md transition-colors capitalize ${activeScrapingSubTab === tab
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
                                                    .map((campaign) => {
                                                        const isSelected = selectedScrapingCampaignIds.includes(campaign.id);
                                                        return (
                                                        <div
                                                            key={campaign.id}
                                                            className={`bg-[#121212] rounded-xl border p-6 transition-all duration-150 cursor-pointer relative group ${
                                                                isSelected
                                                                    ? 'border-[#0D47A1] ring-2 ring-[#0D47A1]/20'
                                                                    : 'border-[#2A2A2A] hover:border-[#0D47A1]/50'
                                                            }`}
                                                            onClick={() => handleScrapingCampaignClick(campaign.id)}
                                                        >
                                                            {/* Checkbox - shows on hover or when selected */}
                                                            <div
                                                                className={`absolute top-4 right-4 z-10 transition-opacity ${
                                                                    isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                                                                }`}
                                                                onClick={(e) => e.stopPropagation()}
                                                            >
                                                                <div
                                                                    className={`w-6 h-6 rounded-full border-2 flex items-center justify-center cursor-pointer transition-all ${
                                                                        isSelected
                                                                            ? 'border-[#0D47A1] bg-[#0D47A1] shadow-[0_0_12px_rgba(13,71,161,0.6)]'
                                                                            : 'border-[#4A4A4A] bg-[#1E1E1E] hover:border-[#0D47A1] hover:shadow-[0_0_8px_rgba(13,71,161,0.4)]'
                                                                    }`}
                                                                    onClick={() => {
                                                                        if (isSelected) {
                                                                            setSelectedScrapingCampaignIds(
                                                                                selectedScrapingCampaignIds.filter(id => id !== campaign.id)
                                                                            );
                                                                        } else {
                                                                            setSelectedScrapingCampaignIds([...selectedScrapingCampaignIds, campaign.id]);
                                                                        }
                                                                    }}
                                                                >
                                                                    {isSelected && <Check className="w-4 h-4 text-white" />}
                                                                </div>
                                                            </div>

                                                            <div className="mb-4">
                                                                <div className="flex items-center gap-3 mb-2">
                                                                    <h3 className="text-[#F5F5F5] font-medium text-lg">{campaign.name}</h3>
                                                                    <StatusBadge status={campaign.status} />
                                                                </div>
                                                                <p className="text-[#808080] text-sm">{campaign.platform} • {campaign.criteria}</p>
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
                                                        );
                                                    })
                                            )}
                                        </div>

                                        {/* Sticky bottom bar for multi-select */}
                                        {selectedScrapingCampaignIds.length > 0 && (
                                            <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 bg-[#1E1E1E] border border-[#2A2A2A] rounded-full shadow-2xl px-6 py-4 flex items-center space-x-4 z-50">
                                                <span className="text-[#F5F5F5] font-medium">
                                                    {selectedScrapingCampaignIds.length} Campaign{selectedScrapingCampaignIds.length !== 1 ? 's' : ''} Selected
                                                </span>
                                                <button
                                                    onClick={() => setSelectedScrapingCampaignIds([])}
                                                    className="px-4 py-2 bg-[#2A2A2A] hover:bg-[#333] text-[#F5F5F5] rounded-lg text-sm font-medium transition-colors"
                                                >
                                                    Clear
                                                </button>
                                                <button
                                                    onClick={handleAddScrapingCampaignsToContactList}
                                                    disabled={isFetchingLeads}
                                                    className="flex items-center space-x-2 px-4 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                                >
                                                    {isFetchingLeads ? (
                                                        <>
                                                            <Loader2 className="w-4 h-4 animate-spin" />
                                                            <span>Fetching Leads...</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <UserPlus className="w-4 h-4" />
                                                            <span>Add to Contact List</span>
                                                        </>
                                                    )}
                                                </button>
                                            </div>
                                        )}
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

                    {/* Add to Contact List Modal for Multi-Selected Campaigns */}
                    <AddToContactListModal
                        isOpen={showAddScrapingToContactListModal}
                        onClose={() => {
                            setShowAddScrapingToContactListModal(false);
                            setCollectedLeadIds([]);
                        }}
                        selectedLeadIds={collectedLeadIds}
                        scrapingCampaignId={undefined}
                        onSuccess={() => {
                            setShowAddScrapingToContactListModal(false);
                            setSelectedScrapingCampaignIds([]);
                            setCollectedLeadIds([]);
                            toast.success('Leads added to contact list successfully!');
                        }}
                    />

                    {/* Business Details Modal */}
                    <BusinessDetailsModal
                        isOpen={showBusinessDetailsModal}
                        onClose={() => setShowBusinessDetailsModal(false)}
                        initialData={businessDetails}
                        onSave={handleSaveBusinessDetails}
                    />

                    {/* Quick Edit Modal */}
                    {quickEditField && (
                        <QuickEditModal
                            isOpen={showQuickEditModal}
                            onClose={() => {
                                setShowQuickEditModal(false);
                                setQuickEditField(null);
                            }}
                            title={quickEditField.label}
                            fieldName={quickEditField.key}
                            initialValue={businessDetails?.[quickEditField.key] || ''}
                            onSave={handleQuickSave}
                            placeholder={`Enter ${quickEditField.label.toLowerCase()}...`}
                            type={quickEditField.key === 'target_industry' ? 'text' : 'textarea'}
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
                                            className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${activePage === 'overview'
                                                ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                                : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                                                }`}
                                            onClick={() => {
                                                setActivePage('overview');
                                                setShowMobileSidebar(false);
                                            }}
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
                                            className={`flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${activePage === 'social-accounts'
                                                ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                                : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                                                }`}
                                            onClick={() => {
                                                setActivePage('social-accounts');
                                                setShowMobileSidebar(false);
                                            }}
                                        >
                                            <FaXTwitter className="w-4 h-4" />
                                            <span className="text-sm font-medium">LinkedIn Accounts</span>
                                        </div>
                                        <div
                                            className={`flex items-center space-x-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${activePage === 'inbox'
                                                ? 'text-[#F5F5F5] bg-[#0D47A1]'
                                                : 'text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5]'
                                                }`}
                                            onClick={() => {
                                                navigate('/inbox');
                                                setShowMobileSidebar(false);
                                            }}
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
                                            onClick={() => {
                                                navigate('/ai-sdr');
                                                setShowMobileSidebar(false);
                                            }}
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
                                            onClick={() => {
                                                navigate('/create-post');
                                                setShowMobileSidebar(false);
                                            }}
                                        >
                                            <Send className="w-4 h-4" />
                                            <span className="text-sm font-medium">Create Post</span>
                                        </div>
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
            {/* Advanced Calendar Modal */}
            <AdvancedCalendarModal
                isOpen={showCalendarModal}
                onClose={() => setShowCalendarModal(false)}
            />

            {/* LinkedIn Profile Editor Modal */}
            {editingProfile && (
                <LinkedInProfileEditor
                    accountId={editingProfile.accountId}
                    accountUsername={editingProfile.username}
                    onClose={() => setEditingProfile(null)}
                    onSuccess={() => {
                        showToast('Profile updated successfully', 'success');
                        setEditingProfile(null);
                        // Optionally refresh accounts list
                        loadDashboardData();
                    }}
                />
            )}
        </NotificationProvider>
    );
};


export default UnifiedDashboard;