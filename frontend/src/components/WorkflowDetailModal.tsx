// WorkflowDetailModal.tsx - Detailed workflow view with performance analytics
import React, { useState, useEffect } from 'react';
import {
    X,
    TrendingUp,
    Users,
    Target,
    Hash,
    Calendar,
    Activity,
    Sparkles,
    Play,
    Pause,
    StopCircle,
    RefreshCw,
    Loader2,
    AlertCircle,
    CheckCircle2,
    Circle,
    ExternalLink
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { API_BASE_URL } from '../config/api';
import { useToast } from '../contexts/ToastContext';
import PoolHealthChart from './PoolHealthChart';

interface WorkflowDetailModalProps {
    workflowId: string;
    isOpen: boolean;
    onClose: () => void;
}

interface WorkflowDetails {
    id: string;
    name: string;
    status: string;
    type: string;
    total_leads_collected: number;
    total_campaigns_created: number;
    total_keywords_generated: number;
    current_active_keywords: string[];
    target_leads_min: number;
    target_leads_max: number;
    target_period: string;
    start_date: string;
    end_date: string | null;
    created_at: string;
    ai_enabled: boolean;
    social_accounts?: {
        username: string;
        platforms: {
            name: string;
            display_name: string;
        };
    };
    keywords: Keyword[];
    recent_executions: Execution[];
    performance_analysis?: PerformanceAnalysis;
}

interface Keyword {
    id: string;
    keyword: string;
    generated_by_ai: boolean;
    parent_keyword: string | null;
    leads_collected: number;
    campaigns_created: number;
    avg_leads_per_campaign: number;
    success_rate: number;
    status: string;
    last_used_at: string;
}

interface Execution {
    id: string;
    keyword_used: string;
    leads_collected: number;
    started_at: string;
    completed_at: string;
    status: string;
    scraping_campaigns?: {
        id: string;
        name: string;
        status: string;
        leads_collected: number;
    };
}

interface PerformanceAnalysis {
    shouldGenerateNew: boolean;
    bestPerformers: Keyword[];
    worstPerformers: Keyword[];
    recommendation: string;
    healthScore: number;
    stats: {
        total: number;
        active: number;
        exhausted: number;
        avgLeadsPerCampaign: number;
    };
}

interface LiveStats {
    workflow_id: string;
    workflow_name: string;
    status: string;
    continuous_mode: boolean;
    scraper: {
        keyword: string;
        campaign_id: string;
        yield_rate?: {
            leadsPerHour: number;
            totalLeads: number;
            elapsedHours: number;
        };
        uptime_hours: string;
        status?: string;
    } | null;
    dm_engine: {
        sending_rate: number;
        total_sent: number;
        status: string;
        actual_sending_rate?: number;
        uptime_hours: string;
    } | null;
    pool: {
        current_size: number;
        target_size: number;
        health_status: string;
        consumption_rate_per_hour: number;
        refill_rate_per_hour: number;
        time_until_empty_hours: number | null;
    };
}

const WorkflowDetailModal: React.FC<WorkflowDetailModalProps> = ({
    workflowId,
    isOpen,
    onClose
}) => {
    const { success: showSuccessToast, error: showErrorToast } = useToast();
    const [workflow, setWorkflow] = useState<WorkflowDetails | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'overview' | 'keywords' | 'executions' | 'live'>('overview');
    const [isGeneratingKeywords, setIsGeneratingKeywords] = useState(false);
    const [liveStats, setLiveStats] = useState<LiveStats | null>(null);
    const [liveStatsLoading, setLiveStatsLoading] = useState(false);

    useEffect(() => {
        if (isOpen && workflowId) {
            fetchWorkflowDetails();
        }
    }, [isOpen, workflowId]);

    const fetchWorkflowDetails = async () => {
        try {
            setIsLoading(true);
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            const response = await fetch(`${API_BASE_URL}/workflows/${workflowId}`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const data = await response.json();
                setWorkflow(data);
            } else {
                throw new Error('Failed to fetch workflow details');
            }
        } catch (error) {
            console.error('Error fetching workflow details:', error);
            showErrorToast('Failed to load workflow details');
        } finally {
            setIsLoading(false);
        }
    };

    const handleGenerateKeywords = async () => {
        try {
            setIsGeneratingKeywords(true);
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            const response = await fetch(`${API_BASE_URL}/workflows/${workflowId}/keywords/generate`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                showSuccessToast('AI keywords generated successfully!');
                await fetchWorkflowDetails(); // Refresh data
            } else {
                const error = await response.json();
                throw new Error(error.error || 'Failed to generate keywords');
            }
        } catch (error: any) {
            console.error('Error generating keywords:', error);
            showErrorToast(error.message || 'Failed to generate keywords');
        } finally {
            setIsGeneratingKeywords(false);
        }
    };

    const fetchLiveStats = async () => {
        try {
            setLiveStatsLoading(true);
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            const response = await fetch(`${API_BASE_URL}/workflows/${workflowId}/live-stats`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const data = await response.json();
                setLiveStats(data);
            }
        } catch (error) {
            console.error('Error fetching live stats:', error);
        } finally {
            setLiveStatsLoading(false);
        }
    };

    // Poll live stats when on live tab
    useEffect(() => {
        if (isOpen && activeTab === 'live' && workflow?.continuous_mode) {
            fetchLiveStats(); // Initial fetch

            const interval = setInterval(() => {
                fetchLiveStats();
            }, 10000); // Update every 10 seconds

            return () => clearInterval(interval);
        }
    }, [isOpen, activeTab, workflow?.continuous_mode, workflowId]);

    if (!isOpen) return null;

    const getHealthScoreColor = (score: number) => {
        if (score >= 70) return 'text-[#16A34A]';
        if (score >= 40) return 'text-[#F59E0B]';
        return 'text-[#D32F2F]';
    };

    const getHealthScoreBg = (score: number) => {
        if (score >= 70) return 'bg-[#16A34A]';
        if (score >= 40) return 'bg-[#F59E0B]';
        return 'bg-[#D32F2F]';
    };

    return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
            <div className="bg-[#1A1A1A] border border-[#333333] rounded-xl w-full max-w-5xl max-h-[95vh] overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-[#333333]">
                    <div>
                        <h2 className="text-xl font-semibold text-white">{workflow?.name || 'Loading...'}</h2>
                        {workflow && (
                            <p className="text-sm text-[#808080] mt-1">
                                @{workflow.social_accounts?.username} • {workflow.social_accounts?.platforms.display_name}
                            </p>
                        )}
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors"
                    >
                        <X className="w-5 h-5 text-[#808080]" />
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex items-center border-b border-[#333333] px-6">
                    <button
                        onClick={() => setActiveTab('overview')}
                        className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                            activeTab === 'overview'
                                ? 'border-[#1D9BF0] text-white'
                                : 'border-transparent text-[#808080] hover:text-white'
                        }`}
                    >
                        Overview
                    </button>
                    <button
                        onClick={() => setActiveTab('keywords')}
                        className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                            activeTab === 'keywords'
                                ? 'border-[#1D9BF0] text-white'
                                : 'border-transparent text-[#808080] hover:text-white'
                        }`}
                    >
                        Keywords ({workflow?.keywords?.length || 0})
                    </button>
                    <button
                        onClick={() => setActiveTab('executions')}
                        className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                            activeTab === 'executions'
                                ? 'border-[#1D9BF0] text-white'
                                : 'border-transparent text-[#808080] hover:text-white'
                        }`}
                    >
                        Executions ({workflow?.recent_executions?.length || 0})
                    </button>
                    {workflow?.continuous_mode && (
                        <button
                            onClick={() => setActiveTab('live')}
                            className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors flex items-center space-x-1.5 ${
                                activeTab === 'live'
                                    ? 'border-[#1D9BF0] text-white'
                                    : 'border-transparent text-[#808080] hover:text-white'
                            }`}
                        >
                            <Activity className="w-4 h-4" />
                            <span>Live Stats</span>
                            {activeTab === 'live' && (
                                <Circle className="w-2 h-2 fill-current text-[#16A34A] animate-pulse" />
                            )}
                        </button>
                    )}
                </div>

                {/* Content */}
                <div className="p-6 overflow-y-auto" style={{ maxHeight: 'calc(90vh - 180px)' }}>
                    {isLoading ? (
                        <div className="flex items-center justify-center py-20">
                            <Loader2 className="w-12 h-12 text-[#1D9BF0] animate-spin" />
                        </div>
                    ) : workflow ? (
                        <>
                            {/* Overview Tab */}
                            {activeTab === 'overview' && (
                                <div className="space-y-6">
                                    {/* Stats Grid */}
                                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                        <div className="bg-[#2A2A2A] rounded-lg p-4">
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="text-sm text-[#808080]">Total Leads</span>
                                                <Users className="w-4 h-4 text-[#1D9BF0]" />
                                            </div>
                                            <p className="text-2xl font-bold text-white">{workflow.total_leads_collected.toLocaleString()}</p>
                                        </div>

                                        <div className="bg-[#2A2A2A] rounded-lg p-4">
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="text-sm text-[#808080]">Campaigns</span>
                                                <Target className="w-4 h-4 text-[#1D9BF0]" />
                                            </div>
                                            <p className="text-2xl font-bold text-white">{workflow.total_campaigns_created}</p>
                                        </div>

                                        <div className="bg-[#2A2A2A] rounded-lg p-4">
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="text-sm text-[#808080]">Active Keywords</span>
                                                <Hash className="w-4 h-4 text-[#1D9BF0]" />
                                            </div>
                                            <p className="text-2xl font-bold text-white">
                                                {workflow.keywords?.filter(k => k.status === 'active').length || 0}
                                            </p>
                                        </div>

                                        <div className="bg-[#2A2A2A] rounded-lg p-4">
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="text-sm text-[#808080]">AI Generated</span>
                                                <Sparkles className="w-4 h-4 text-[#1D9BF0]" />
                                            </div>
                                            <p className="text-2xl font-bold text-white">{workflow.total_keywords_generated || 0}</p>
                                        </div>
                                    </div>

                                    {/* Performance Analysis */}
                                    {workflow.performance_analysis && (
                                        <div className="bg-[#2A2A2A] rounded-lg p-5">
                                            <div className="flex items-center justify-between mb-4">
                                                <h3 className="text-lg font-semibold text-white">Performance Analysis</h3>
                                                <div className="flex items-center space-x-2">
                                                    <span className="text-sm text-[#808080]">Health Score:</span>
                                                    <span className={`text-2xl font-bold ${getHealthScoreColor(workflow.performance_analysis.healthScore)}`}>
                                                        {workflow.performance_analysis.healthScore}%
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="w-full h-2 bg-[#1A1A1A] rounded-full overflow-hidden mb-4">
                                                <div
                                                    className={`h-full ${getHealthScoreBg(workflow.performance_analysis.healthScore)} transition-all`}
                                                    style={{ width: `${workflow.performance_analysis.healthScore}%` }}
                                                />
                                            </div>

                                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                                                <div>
                                                    <p className="text-xs text-[#808080]">Total Keywords</p>
                                                    <p className="text-lg font-bold text-white">{workflow.performance_analysis.stats.total}</p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-[#808080]">Active</p>
                                                    <p className="text-lg font-bold text-[#16A34A]">{workflow.performance_analysis.stats.active}</p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-[#808080]">Exhausted</p>
                                                    <p className="text-lg font-bold text-[#D32F2F]">{workflow.performance_analysis.stats.exhausted}</p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-[#808080]">Avg Leads/Campaign</p>
                                                    <p className="text-lg font-bold text-white">{workflow.performance_analysis.stats.avgLeadsPerCampaign}</p>
                                                </div>
                                            </div>

                                            <div className="p-3 bg-[#1A1A1A] rounded-lg">
                                                <p className="text-sm text-[#CCCCCC]">
                                                    <span className="font-medium">Recommendation: </span>
                                                    {workflow.performance_analysis.recommendation}
                                                </p>
                                            </div>
                                        </div>
                                    )}

                                    {/* Configuration */}
                                    <div className="bg-[#2A2A2A] rounded-lg p-5">
                                        <h3 className="text-lg font-semibold text-white mb-4">Configuration</h3>
                                        <div className="grid grid-cols-2 gap-4 text-sm">
                                            <div>
                                                <p className="text-[#808080]">Target Range</p>
                                                <p className="text-white font-medium">
                                                    {workflow.target_leads_min} - {workflow.target_leads_max} leads/{workflow.target_period}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-[#808080]">AI Generation</p>
                                                <p className="text-white font-medium">{workflow.ai_enabled ? 'Enabled' : 'Disabled'}</p>
                                            </div>
                                            <div>
                                                <p className="text-[#808080]">Start Date</p>
                                                <p className="text-white font-medium">
                                                    {new Date(workflow.start_date).toLocaleDateString()}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-[#808080]">End Date</p>
                                                <p className="text-white font-medium">
                                                    {workflow.end_date ? new Date(workflow.end_date).toLocaleDateString() : 'No end date'}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Keywords Tab */}
                            {activeTab === 'keywords' && (
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-lg font-semibold text-white">Keyword Performance</h3>
                                        {workflow.ai_enabled && (
                                            <button
                                                onClick={handleGenerateKeywords}
                                                disabled={isGeneratingKeywords}
                                                className="flex items-center space-x-2 px-4 py-2 bg-[#1D9BF0] hover:bg-[#1A8CD8] disabled:bg-[#333333] text-white rounded-lg transition-colors text-sm"
                                            >
                                                {isGeneratingKeywords ? (
                                                    <>
                                                        <Loader2 className="w-4 h-4 animate-spin" />
                                                        <span>Generating...</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Sparkles className="w-4 h-4" />
                                                        <span>Generate New Keywords</span>
                                                    </>
                                                )}
                                            </button>
                                        )}
                                    </div>

                                    <div className="overflow-x-auto">
                                        <table className="w-full">
                                            <thead>
                                                <tr className="border-b border-[#333333]">
                                                    <th className="text-left py-3 px-4 text-sm font-medium text-[#808080]">Keyword</th>
                                                    <th className="text-left py-3 px-4 text-sm font-medium text-[#808080]">Source</th>
                                                    <th className="text-right py-3 px-4 text-sm font-medium text-[#808080]">Leads</th>
                                                    <th className="text-right py-3 px-4 text-sm font-medium text-[#808080]">Campaigns</th>
                                                    <th className="text-right py-3 px-4 text-sm font-medium text-[#808080]">Avg/Campaign</th>
                                                    <th className="text-center py-3 px-4 text-sm font-medium text-[#808080]">Status</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {workflow.keywords?.map((keyword) => (
                                                    <tr key={keyword.id} className="border-b border-[#333333] hover:bg-[#2A2A2A]">
                                                        <td className="py-3 px-4">
                                                            <span className="text-white font-medium">{keyword.keyword}</span>
                                                        </td>
                                                        <td className="py-3 px-4">
                                                            {keyword.generated_by_ai ? (
                                                                <span className="flex items-center space-x-1 text-[#1D9BF0] text-xs">
                                                                    <Sparkles className="w-3 h-3" />
                                                                    <span>AI</span>
                                                                </span>
                                                            ) : (
                                                                <span className="text-[#808080] text-xs">Manual</span>
                                                            )}
                                                        </td>
                                                        <td className="py-3 px-4 text-right text-white">{keyword.leads_collected}</td>
                                                        <td className="py-3 px-4 text-right text-white">{keyword.campaigns_created}</td>
                                                        <td className="py-3 px-4 text-right text-white">{keyword.avg_leads_per_campaign.toFixed(1)}</td>
                                                        <td className="py-3 px-4 text-center">
                                                            <span className={`
                                                                px-2 py-1 rounded text-xs
                                                                ${keyword.status === 'active'
                                                                    ? 'bg-[#16A34A]/10 text-[#16A34A]'
                                                                    : 'bg-[#D32F2F]/10 text-[#D32F2F]'
                                                                }
                                                            `}>
                                                                {keyword.status}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    {(!workflow.keywords || workflow.keywords.length === 0) && (
                                        <div className="text-center py-10 text-[#808080]">
                                            No keywords yet
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Executions Tab */}
                            {activeTab === 'executions' && (
                                <div className="space-y-4">
                                    <h3 className="text-lg font-semibold text-white">Recent Executions</h3>

                                    <div className="space-y-3">
                                        {workflow.recent_executions?.map((execution) => (
                                            <div
                                                key={execution.id}
                                                className="bg-[#2A2A2A] rounded-lg p-4 hover:bg-[#333333] transition-colors"
                                            >
                                                <div className="flex items-start justify-between">
                                                    <div className="flex-1">
                                                        <div className="flex items-center space-x-2 mb-2">
                                                            <Hash className="w-4 h-4 text-[#1D9BF0]" />
                                                            <span className="text-white font-medium">{execution.keyword_used}</span>
                                                            <span className={`
                                                                px-2 py-0.5 rounded text-xs
                                                                ${execution.status === 'completed'
                                                                    ? 'bg-[#16A34A]/10 text-[#16A34A]'
                                                                    : execution.status === 'running'
                                                                    ? 'bg-[#1D9BF0]/10 text-[#1D9BF0]'
                                                                    : 'bg-[#D32F2F]/10 text-[#D32F2F]'
                                                                }
                                                            `}>
                                                                {execution.status}
                                                            </span>
                                                        </div>

                                                        {execution.scraping_campaigns && (
                                                            <p className="text-sm text-[#808080] mb-2">
                                                                {execution.scraping_campaigns.name}
                                                            </p>
                                                        )}

                                                        <div className="flex items-center space-x-4 text-xs text-[#808080]">
                                                            <span className="flex items-center space-x-1">
                                                                <Users className="w-3 h-3" />
                                                                <span>{execution.leads_collected || execution.scraping_campaigns?.leads_collected || 0} leads</span>
                                                            </span>
                                                            <span className="flex items-center space-x-1">
                                                                <Calendar className="w-3 h-3" />
                                                                <span>{new Date(execution.started_at).toLocaleDateString()}</span>
                                                            </span>
                                                        </div>
                                                    </div>

                                                    {execution.scraping_campaigns && (
                                                        <a
                                                            href={`#campaign-${execution.scraping_campaigns.id}`}
                                                            className="text-[#1D9BF0] hover:text-[#1A8CD8] transition-colors"
                                                        >
                                                            <ExternalLink className="w-4 h-4" />
                                                        </a>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {(!workflow.recent_executions || workflow.recent_executions.length === 0) && (
                                        <div className="text-center py-10 text-[#808080]">
                                            No executions yet
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Live Stats Tab */}
                            {activeTab === 'live' && workflow.continuous_mode && (
                                <div className="space-y-6">
                                    {/* Header with refresh indicator */}
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-lg font-semibold text-white flex items-center space-x-2">
                                            <Activity className="w-5 h-5 text-[#1D9BF0]" />
                                            <span>Real-Time Workflow Stats</span>
                                        </h3>
                                        <div className="flex items-center space-x-2 text-xs text-[#808080]">
                                            {liveStatsLoading ? (
                                                <>
                                                    <Loader2 className="w-4 h-4 animate-spin" />
                                                    <span>Updating...</span>
                                                </>
                                            ) : (
                                                <>
                                                    <RefreshCw className="w-4 h-4" />
                                                    <span>Updates every 10s</span>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {liveStats ? (
                                        <>
                                            {/* Pool Health Card */}
                                            <div className="bg-[#2A2A2A] rounded-xl p-6 border border-[#333333]">
                                                <div className="flex items-center justify-between mb-4">
                                                    <h4 className="text-white font-semibold flex items-center space-x-2">
                                                        <Target className="w-5 h-5 text-[#1D9BF0]" />
                                                        <span>Lead Pool</span>
                                                    </h4>
                                                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                                                        liveStats.pool.health_status === 'optimal' ? 'bg-[#16A34A]/10 text-[#16A34A]' :
                                                        liveStats.pool.health_status === 'good' ? 'bg-[#F59E0B]/10 text-[#F59E0B]' :
                                                        'bg-[#D32F2F]/10 text-[#D32F2F]'
                                                    }`}>
                                                        {liveStats.pool.health_status.toUpperCase()}
                                                    </span>
                                                </div>

                                                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                                                    <div className="bg-[#1A1A1A] rounded-lg p-4">
                                                        <p className="text-xs text-[#808080] mb-1">Pool Size</p>
                                                        <p className="text-2xl font-bold text-white">{liveStats.pool.current_size}</p>
                                                        <p className="text-xs text-[#606060] mt-1">/ {liveStats.pool.target_size} target</p>
                                                    </div>
                                                    <div className="bg-[#1A1A1A] rounded-lg p-4">
                                                        <p className="text-xs text-[#808080] mb-1">Refill Rate</p>
                                                        <p className="text-2xl font-bold text-[#16A34A]">{liveStats.pool.refill_rate_per_hour}</p>
                                                        <p className="text-xs text-[#606060] mt-1">leads/hour</p>
                                                    </div>
                                                    <div className="bg-[#1A1A1A] rounded-lg p-4">
                                                        <p className="text-xs text-[#808080] mb-1">Consumption</p>
                                                        <p className="text-2xl font-bold text-[#F59E0B]">{liveStats.pool.consumption_rate_per_hour}</p>
                                                        <p className="text-xs text-[#606060] mt-1">leads/hour</p>
                                                    </div>
                                                    <div className="bg-[#1A1A1A] rounded-lg p-4">
                                                        <p className="text-xs text-[#808080] mb-1">Time Until Empty</p>
                                                        <p className="text-2xl font-bold text-white">
                                                            {liveStats.pool.time_until_empty_hours ? liveStats.pool.time_until_empty_hours.toFixed(1) : '∞'}
                                                        </p>
                                                        <p className="text-xs text-[#606060] mt-1">hours</p>
                                                    </div>
                                                </div>

                                                {/* Pool Health Bar */}
                                                <div className="mt-4">
                                                    <div className="flex items-center justify-between text-xs text-[#808080] mb-2">
                                                        <span>Pool Capacity</span>
                                                        <span>{((liveStats.pool.current_size / liveStats.pool.target_size) * 100).toFixed(0)}%</span>
                                                    </div>
                                                    <div className="w-full h-2 bg-[#1A1A1A] rounded-full overflow-hidden">
                                                        <div
                                                            className={`h-full transition-all duration-500 ${
                                                                liveStats.pool.health_status === 'optimal' ? 'bg-[#16A34A]' :
                                                                liveStats.pool.health_status === 'good' ? 'bg-[#F59E0B]' :
                                                                'bg-[#D32F2F]'
                                                            }`}
                                                            style={{ width: `${Math.min((liveStats.pool.current_size / liveStats.pool.target_size) * 100, 100)}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                                {/* Scraper Status */}
                                                <div className="bg-[#2A2A2A] rounded-xl p-6 border border-[#333333]">
                                                    <h4 className="text-white font-semibold flex items-center space-x-2 mb-4">
                                                        <Sparkles className="w-5 h-5 text-[#1D9BF0]" />
                                                        <span>Scraper (Producer)</span>
                                                    </h4>

                                                    {liveStats.scraper ? (
                                                        <div className="space-y-4">
                                                            <div className="flex items-center justify-between">
                                                                <span className="text-sm text-[#808080]">Status</span>
                                                                <span className="px-2 py-1 bg-[#16A34A]/10 text-[#16A34A] rounded text-xs font-medium">
                                                                    RUNNING
                                                                </span>
                                                            </div>
                                                            <div className="flex items-center justify-between">
                                                                <span className="text-sm text-[#808080]">Current Keyword</span>
                                                                <span className="text-white font-medium">"{liveStats.scraper.keyword}"</span>
                                                            </div>
                                                            {liveStats.scraper.yield_rate && (
                                                                <>
                                                                    <div className="flex items-center justify-between">
                                                                        <span className="text-sm text-[#808080]">Yield Rate</span>
                                                                        <span className="text-white font-semibold">{liveStats.scraper.yield_rate.leadsPerHour.toFixed(1)} leads/hr</span>
                                                                    </div>
                                                                    <div className="flex items-center justify-between">
                                                                        <span className="text-sm text-[#808080]">Total Collected</span>
                                                                        <span className="text-white">{liveStats.scraper.yield_rate.totalLeads} leads</span>
                                                                    </div>
                                                                </>
                                                            )}
                                                            <div className="flex items-center justify-between">
                                                                <span className="text-sm text-[#808080]">Uptime</span>
                                                                <span className="text-white">{liveStats.scraper.uptime_hours} hours</span>
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <div className="text-center py-4 text-[#808080]">
                                                            Scraper inactive
                                                        </div>
                                                    )}
                                                </div>

                                                {/* DM Engine Status */}
                                                <div className="bg-[#2A2A2A] rounded-xl p-6 border border-[#333333]">
                                                    <h4 className="text-white font-semibold flex items-center space-x-2 mb-4">
                                                        <TrendingUp className="w-5 h-5 text-[#1D9BF0]" />
                                                        <span>DM Engine (Consumer)</span>
                                                    </h4>

                                                    {liveStats.dm_engine && liveStats.dm_engine.status === 'running' ? (
                                                        <div className="space-y-4">
                                                            <div className="flex items-center justify-between">
                                                                <span className="text-sm text-[#808080]">Status</span>
                                                                <span className="px-2 py-1 bg-[#16A34A]/10 text-[#16A34A] rounded text-xs font-medium flex items-center space-x-1">
                                                                    <Circle className="w-2 h-2 fill-current animate-pulse" />
                                                                    <span>SENDING</span>
                                                                </span>
                                                            </div>
                                                            <div className="flex items-center justify-between">
                                                                <span className="text-sm text-[#808080]">Target Rate</span>
                                                                <span className="text-white font-semibold">{liveStats.dm_engine.sending_rate.toFixed(1)} DMs/hr</span>
                                                            </div>
                                                            {liveStats.dm_engine.actual_sending_rate && (
                                                                <div className="flex items-center justify-between">
                                                                    <span className="text-sm text-[#808080]">Actual Rate</span>
                                                                    <span className="text-white">{liveStats.dm_engine.actual_sending_rate.toFixed(1)} DMs/hr</span>
                                                                </div>
                                                            )}
                                                            <div className="flex items-center justify-between">
                                                                <span className="text-sm text-[#808080]">Total Sent</span>
                                                                <span className="text-white font-semibold">{liveStats.dm_engine.total_sent} DMs</span>
                                                            </div>
                                                            <div className="flex items-center justify-between">
                                                                <span className="text-sm text-[#808080]">Uptime</span>
                                                                <span className="text-white">{liveStats.dm_engine.uptime_hours} hours</span>
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <div className="text-center py-4 text-[#808080]">
                                                            {liveStats.dm_engine?.status === 'waiting_for_leads' ? (
                                                                <div>
                                                                    <Loader2 className="w-8 h-8 mx-auto mb-2 animate-spin text-[#1D9BF0]" />
                                                                    <p>Waiting for pool to fill...</p>
                                                                </div>
                                                            ) : (
                                                                'DM engine inactive'
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Real-Time Pool Health Chart */}
                                            <PoolHealthChart workflowId={workflowId} />
                                        </>
                                    ) : (
                                        <div className="flex items-center justify-center py-20">
                                            <Loader2 className="w-12 h-12 text-[#1D9BF0] animate-spin" />
                                        </div>
                                    )}
                                </div>
                            )}
                        </>
                    ) : (
                        <div className="text-center py-10 text-[#D32F2F]">
                            Failed to load workflow details
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 py-4 bg-[#151515] border-t border-[#333333] flex items-center justify-end">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 bg-[#2A2A2A] hover:bg-[#333333] text-white rounded-lg transition-colors"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};

export default WorkflowDetailModal;
