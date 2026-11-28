/**
 * Infinite Outreach Detail Content
 * Shows comprehensive campaign analytics, cycle history, keywords, and settings
 * Converted from modal to full-page content component
 */

import React, { useState, useEffect } from 'react';
import { ArrowLeft, TrendingUp, Send, AlertCircle, Hash, Calendar, Zap, Settings, Eye, Sparkles, Users } from 'lucide-react';
import infiniteOutreachApi from '../utils/infiniteOutreachApi';
import type {
    InfiniteOutreachCampaign,
    CampaignCycle,
    QuotaStatus,
    KeywordPerformance,
    CampaignStats,
    CampaignLead,
    LeadPoolResponse,
    PoolStats,
    QueuePreview,
    ScoreHistory
} from '../types/infiniteOutreach';
import { useToast } from '../contexts/ToastContext';
import { PoolStatsCard } from './infinite-outreach/PoolStatsCard';
import { ScoreDistributionChart } from './infinite-outreach/ScoreDistributionChart';
import { TopLeadsQueue } from './infinite-outreach/TopLeadsQueue';
import { LeadScoreHistory } from './infinite-outreach/LeadScoreHistory';

interface InfiniteOutreachDetailContentProps {
    campaignId: string;
    onBack: () => void;
    onUpdate?: () => void;
}

const InfiniteOutreachDetailContent: React.FC<InfiniteOutreachDetailContentProps> = ({
    campaignId,
    onBack,
    onUpdate
}) => {
    const [activeTab, setActiveTab] = useState<'overview' | 'cycles' | 'keywords' | 'leads' | 'settings'>('overview');
    const [loading, setLoading] = useState(true);
    const [campaign, setCampaign] = useState<InfiniteOutreachCampaign | null>(null);
    const [quotaStatus, setQuotaStatus] = useState<QuotaStatus | null>(null);
    const [cycles, setCycles] = useState<CampaignCycle[]>([]);
    const [keywords, setKeywords] = useState<KeywordPerformance[]>([]);
    const [leads, setLeads] = useState<CampaignLead[]>([]);
    const [leadStats, setLeadStats] = useState<LeadPoolResponse['by_status'] | null>(null);
    const [totalLeads, setTotalLeads] = useState(0);
    const [expandingKeywords, setExpandingKeywords] = useState(false);
    const [runningCycle, setRunningCycle] = useState(false);
    const [loadingLeads, setLoadingLeads] = useState(false);
    const [leadStatusFilter, setLeadStatusFilter] = useState<string>('');

    // AI Qualification pool stats
    const [poolStats, setPoolStats] = useState<PoolStats | null>(null);
    const [queuePreview, setQueuePreview] = useState<QueuePreview | null>(null);
    const [scoreHistory, setScoreHistory] = useState<ScoreHistory | null>(null);
    const [loadingPoolData, setLoadingPoolData] = useState(false);

    const { success, error } = useToast();

    useEffect(() => {
        if (campaignId) {
            loadCampaignData();
        }
    }, [campaignId]);

    const loadCampaignData = async () => {
        try {
            setLoading(true);

            const [campaignData, quota, cyclesData, keywordsData] = await Promise.all([
                infiniteOutreachApi.getCampaignDetails(campaignId),
                infiniteOutreachApi.getQuotaStatus(campaignId),
                infiniteOutreachApi.getCycles(campaignId, 20),
                infiniteOutreachApi.getKeywords(campaignId)
            ]);

            setCampaign(campaignData);
            setQuotaStatus(quota);
            setCycles(cyclesData.cycles || []);
            setKeywords(keywordsData.keywords || []);

            // Load pool data if AI qualification is enabled
            if (campaignData.enable_ai_qualification) {
                loadPoolData();
            }
        } catch (err) {
            console.error('Failed to load campaign data:', err);
            error('Failed to load campaign details');
        } finally {
            setLoading(false);
        }
    };

    const loadPoolData = async () => {
        try {
            setLoadingPoolData(true);

            const [stats, queue, history] = await Promise.all([
                infiniteOutreachApi.getPoolStats(campaignId),
                infiniteOutreachApi.getQueuePreview(campaignId, 20),
                infiniteOutreachApi.getScoreHistory(campaignId)
            ]);

            setPoolStats(stats);
            setQueuePreview(queue);
            setScoreHistory(history);
        } catch (err) {
            console.error('Failed to load pool data:', err);
            // Don't show error to user, pool data is supplementary
        } finally {
            setLoadingPoolData(false);
        }
    };

    const handleExpandKeywords = async () => {
        try {
            setExpandingKeywords(true);
            const result = await infiniteOutreachApi.expandKeywords(campaignId);
            const count = result.generated?.length || 0;
            if (count > 0) {
                success(`Generated ${count} new keyword${count !== 1 ? 's' : ''}`);
            } else {
                error('No new keywords generated (all were duplicates)');
            }
            await loadCampaignData();
        } catch (err: any) {
            error(err.message || 'Failed to expand keywords');
        } finally {
            setExpandingKeywords(false);
        }
    };

    const handleRunCycle = async () => {
        try {
            setRunningCycle(true);
            const result = await infiniteOutreachApi.runCycle(campaignId);
            success(`Cycle #${result.cycle?.cycle_number || 'new'} started successfully`);
            await loadCampaignData();
        } catch (err: any) {
            error(err.message || 'Failed to run cycle');
        } finally {
            setRunningCycle(false);
        }
    };

    const loadLeads = async () => {
        try {
            setLoadingLeads(true);
            const data = await infiniteOutreachApi.getLeads(
                campaignId,
                100,
                0,
                leadStatusFilter || undefined
            );
            setLeads(data.leads);
            setLeadStats(data.by_status);
            setTotalLeads(data.total);
        } catch (err: any) {
            error(err.message || 'Failed to load leads');
        } finally {
            setLoadingLeads(false);
        }
    };

    // Load leads when Leads tab is active
    useEffect(() => {
        if (campaignId && activeTab === 'leads') {
            loadLeads();
        }
    }, [campaignId, activeTab, leadStatusFilter]);

    const tabs = [
        { id: 'overview', label: 'Overview', icon: Eye },
        { id: 'cycles', label: 'Cycles', icon: Calendar },
        { id: 'keywords', label: 'Keywords', icon: Hash },
        { id: 'leads', label: 'Leads', icon: Users },
        { id: 'settings', label: 'Settings', icon: Settings }
    ] as const;

    return (
        <div className="bg-[#1E1E1E] rounded-2xl shadow-2xl h-full flex flex-col overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-[#2A2A2A]">
                <div className="flex items-center gap-4">
                    <button
                        onClick={onBack}
                        className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors"
                        title="Back to campaigns"
                    >
                        <ArrowLeft size={20} className="text-[#808080]" />
                    </button>
                    <div>
                        <h2 className="text-2xl font-bold text-[#F5F5F5]">
                            {campaign?.name || 'Campaign Details'}
                        </h2>
                        {/*{campaign && (*/}
                        {/*    <p className="text-sm text-[#808080] mt-1">*/}
                        {/*        Campaign ID: {campaign.id.substring(0, 12)}...*/}
                        {/*    </p>*/}
                        {/*)}*/}
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-1 px-6 pt-4 border-b border-[#2A2A2A]">
                {tabs.map(tab => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;

                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`
                                flex items-center gap-2 px-4 py-3 rounded-t-lg transition-all
                                ${isActive
                                    ? 'bg-[#0D47A1]/10 text-[#0D47A1] border-b-2 border-[#0D47A1]'
                                    : 'text-[#808080] hover:text-[#F5F5F5] hover:bg-[#2A2A2A]'
                                }
                            `}
                        >
                            <Icon size={16} />
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-auto p-6">
                {loading ? (
                    <div className="flex items-center justify-center h-full">
                        <div className="text-center">
                            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#0D47A1] mx-auto mb-4"></div>
                            <p className="text-[#808080]">Loading campaign data...</p>
                        </div>
                    </div>
                ) : (
                    <>
                        {/* Overview Tab */}
                        {activeTab === 'overview' && campaign && quotaStatus && (
                            <div className="space-y-6">
                                {/* Stats Cards */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4">
                                        <div className="flex items-center gap-2 mb-2">
                                            <Send size={18} className="text-[#0D47A1]" />
                                            <span className="text-sm text-[#808080]">DMs Sent Today</span>
                                        </div>
                                        <p className="text-3xl font-bold text-[#F5F5F5]">
                                            {campaign.total_dms_sent_today}
                                        </p>
                                        <p className="text-sm text-[#808080] mt-1">
                                            of {campaign.daily_dm_target} target
                                        </p>
                                    </div>

                                    <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4">
                                        <div className="flex items-center gap-2 mb-2">
                                            <Hash size={18} className="text-[#0D47A1]" />
                                            <span className="text-sm text-[#808080]">Total Keywords</span>
                                        </div>
                                        <p className="text-3xl font-bold text-[#F5F5F5]">
                                            {campaign.seed_keywords.length + campaign.ai_keywords_generated}
                                        </p>
                                        <p className="text-sm text-[#808080] mt-1">
                                            {campaign.seed_keywords.length} seed + {campaign.ai_keywords_generated} AI
                                        </p>
                                    </div>

                                    <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4">
                                        <div className="flex items-center gap-2 mb-2">
                                            <Zap size={18} className="text-[#0D47A1]" />
                                            <span className="text-sm text-[#808080]">Status</span>
                                        </div>
                                        <p className="text-3xl font-bold text-[#F5F5F5] capitalize">
                                            {campaign.status === 'quota_reached' ? 'Quota Reached' : campaign.status}
                                        </p>
                                        <p className="text-sm text-[#808080] mt-1">
                                            {campaign.status === 'running' ? 'Active and running' :
                                             campaign.status === 'paused' ? 'Temporarily paused' :
                                             campaign.status === 'quota_reached' ? 'Resets at midnight UTC' :
                                             'Not running'}
                                        </p>
                                    </div>
                                </div>

                                {/* Quota Status */}
                                <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-6">
                                    <h3 className="text-lg font-semibold text-[#F5F5F5] mb-4">Daily Quota Status</h3>
                                    <div className="space-y-4">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[#808080]">Progress</span>
                                            <span className="text-[#F5F5F5] font-medium">
                                                {quotaStatus.sent_today} / {quotaStatus.target} DMs
                                            </span>
                                        </div>

                                        <div className="w-full bg-[#2A2A2A] rounded-full h-3">
                                            <div
                                                className={`h-3 rounded-full transition-all ${
                                                    quotaStatus.percentage_used >= 100 ? 'bg-blue-500' :
                                                    quotaStatus.percentage_used >= 75 ? 'bg-[#00C853]' :
                                                    'bg-[#0D47A1]'
                                                }`}
                                                style={{ width: `${Math.min(quotaStatus.percentage_used, 100)}%` }}
                                            ></div>
                                        </div>

                                        <div className="flex items-center justify-between text-sm">
                                            <span className="text-[#808080]">
                                                {quotaStatus.percentage_used.toFixed(1)}% used
                                            </span>
                                            <span className="text-[#808080]">
                                                Resets: {new Date(quotaStatus.reset_at).toLocaleString()}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* AI Qualification Pool Stats */}
                                {campaign.enable_ai_qualification && poolStats && (
                                    <>
                                        <PoolStatsCard stats={poolStats} loading={loadingPoolData} />

                                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                            <ScoreDistributionChart stats={poolStats} loading={loadingPoolData} />
                                            {queuePreview && (
                                                <TopLeadsQueue
                                                    queue={queuePreview}
                                                    loading={loadingPoolData}
                                                    onRefresh={loadPoolData}
                                                />
                                            )}
                                        </div>

                                        {scoreHistory && (
                                            <LeadScoreHistory history={scoreHistory} loading={loadingPoolData} />
                                        )}
                                    </>
                                )}

                                {/* Recent Cycles */}
                                <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-6">
                                    <div className="flex items-center justify-between mb-4">
                                        <h3 className="text-lg font-semibold text-[#F5F5F5]">Recent Cycles</h3>
                                        <button
                                            onClick={() => {
                                                loadCampaignData();
                                                success('Refreshed campaign data');
                                            }}
                                            className="px-3 py-1.5 bg-[#1E1E1E] text-[#F5F5F5] text-sm rounded-lg hover:bg-[#2A2A2A] transition-colors border border-[#2A2A2A]"
                                        >
                                            Refresh
                                        </button>
                                    </div>
                                    <div className="space-y-3">
                                        {cycles.slice(0, 5).map(cycle => (
                                            <div
                                                key={cycle.id}
                                                className="flex items-center justify-between p-3 bg-[#1E1E1E] rounded-lg border border-[#2A2A2A]"
                                            >
                                                <div>
                                                    <p className="text-sm font-medium text-[#F5F5F5]">
                                                        Cycle #{cycle.cycle_number} - {cycle.keyword_used}
                                                    </p>
                                                    <p className="text-xs text-[#808080] mt-1">
                                                        {new Date(cycle.started_at).toLocaleString()}
                                                    </p>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-sm text-[#F5F5F5]">
                                                        {cycle.leads_scraped} leads → {cycle.dms_queued} queued → {cycle.dms_sent} sent
                                                    </p>
                                                    {cycle.dms_failed > 0 && (
                                                        <p className="text-xs text-red-400 mt-1">
                                                            {cycle.dms_failed} failed
                                                        </p>
                                                    )}
                                                    {cycle.ai_expansion_triggered && (
                                                        <span className="text-xs text-[#0D47A1] flex items-center gap-1 justify-end mt-1">
                                                            <Sparkles size={12} />
                                                            AI Expansion
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                        {cycles.length === 0 && (
                                            <p className="text-center text-[#808080] py-4">
                                                No cycles yet. Campaign will start running soon.
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {/* Manual Actions */}
                                <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-6">
                                    <h3 className="text-lg font-semibold text-[#F5F5F5] mb-4">Manual Actions</h3>
                                    <div className="flex items-center gap-3">
                                        <button
                                            onClick={handleRunCycle}
                                            disabled={runningCycle || campaign?.status !== 'running'}
                                            className="flex items-center gap-2 px-4 py-2 bg-[#0D47A1] text-white rounded-lg hover:bg-[#1565C0] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            <Zap size={16} />
                                            {runningCycle ? 'Running Cycle...' : 'Run Cycle Now'}
                                        </button>
                                        <p className="text-sm text-[#808080]">
                                            Manually trigger a cycle immediately instead of waiting for the scheduled interval
                                        </p>
                                    </div>
                                    {campaign?.status !== 'running' && (
                                        <p className="text-sm text-yellow-500 mt-3">
                                            Campaign must be in "running" status to manually trigger cycles
                                        </p>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Cycles Tab */}
                        {activeTab === 'cycles' && (
                            <div className="space-y-4">
                                <h3 className="text-lg font-semibold text-[#F5F5F5]">Cycle History</h3>

                                {cycles.length > 0 ? (
                                    <div className="overflow-x-auto">
                                        <table className="w-full">
                                            <thead>
                                                <tr className="border-b border-[#2A2A2A]">
                                                    <th className="text-left text-sm font-medium text-[#808080] pb-3 pr-4">Cycle</th>
                                                    <th className="text-left text-sm font-medium text-[#808080] pb-3 pr-4">Keyword</th>
                                                    <th className="text-left text-sm font-medium text-[#808080] pb-3 pr-4">Leads</th>
                                                    <th className="text-left text-sm font-medium text-[#808080] pb-3 pr-4">DMs Sent</th>
                                                    <th className="text-left text-sm font-medium text-[#808080] pb-3 pr-4">Status</th>
                                                    <th className="text-left text-sm font-medium text-[#808080] pb-3 pr-4">Started</th>
                                                    <th className="text-left text-sm font-medium text-[#808080] pb-3">AI</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {cycles.map(cycle => (
                                                    <tr key={cycle.id} className="border-b border-[#2A2A2A]/50">
                                                        <td className="py-3 pr-4 text-sm text-[#F5F5F5]">#{cycle.cycle_number}</td>
                                                        <td className="py-3 pr-4 text-sm text-[#F5F5F5]">{cycle.keyword_used}</td>
                                                        <td className="py-3 pr-4 text-sm text-[#F5F5F5]">{cycle.leads_scraped}</td>
                                                        <td className="py-3 pr-4 text-sm text-[#F5F5F5]">
                                                            {cycle.dms_sent}
                                                            {cycle.dms_failed > 0 && (
                                                                <span className="text-red-400 ml-1">(-{cycle.dms_failed})</span>
                                                            )}
                                                        </td>
                                                        <td className="py-3 pr-4">
                                                            <span className={`inline-block px-2 py-1 rounded-full text-xs ${
                                                                cycle.status === 'completed' ? 'bg-[#00C853]/10 text-[#00C853]' :
                                                                cycle.status === 'running' ? 'bg-blue-500/10 text-blue-500' :
                                                                'bg-red-500/10 text-red-500'
                                                            }`}>
                                                                {cycle.status}
                                                            </span>
                                                        </td>
                                                        <td className="py-3 pr-4 text-sm text-[#808080]">
                                                            {new Date(cycle.started_at).toLocaleDateString()}
                                                        </td>
                                                        <td className="py-3 text-sm">
                                                            {cycle.ai_expansion_triggered && (
                                                                <Sparkles size={16} className="text-[#0D47A1]" />
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : (
                                    <div className="text-center py-12">
                                        <Calendar size={48} className="text-[#808080] mx-auto mb-4" />
                                        <p className="text-[#808080]">No cycles yet</p>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Keywords Tab */}
                        {activeTab === 'keywords' && campaign && (
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-lg font-semibold text-[#F5F5F5]">Keywords Performance</h3>
                                    <button
                                        onClick={handleExpandKeywords}
                                        disabled={expandingKeywords || (campaign.seed_keywords.length + campaign.ai_keywords_generated >= campaign.max_ai_keywords)}
                                        className="flex items-center gap-2 px-4 py-2 bg-[#0D47A1] text-white rounded-lg hover:bg-[#1565C0] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        <Sparkles size={16} />
                                        {expandingKeywords ? 'Generating...' : 'Expand Keywords'}
                                    </button>
                                </div>

                                {keywords.length > 0 ? (
                                    <div className="space-y-3">
                                        {/* Seed Keywords */}
                                        <div>
                                            <h4 className="text-sm font-medium text-[#808080] mb-2">Seed Keywords (Protected)</h4>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                {keywords.filter(k => k.is_seed_keyword).map(keyword => (
                                                    <div
                                                        key={keyword.id}
                                                        className="bg-[#121212] border border-[#00C853]/20 rounded-lg p-4"
                                                    >
                                                        <div className="flex items-center justify-between mb-2">
                                                            <span className="text-[#F5F5F5] font-medium">{keyword.keyword}</span>
                                                            <span className="px-2 py-1 bg-[#00C853]/10 text-[#00C853] text-xs rounded-full">
                                                                Seed
                                                            </span>
                                                        </div>
                                                        <div className="text-sm text-[#808080]">
                                                            {keyword.total_campaigns_run} campaigns · {keyword.avg_leads_per_campaign.toFixed(1)} avg leads
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        {/* AI Generated Keywords */}
                                        {keywords.filter(k => !k.is_seed_keyword).length > 0 && (
                                            <div>
                                                <h4 className="text-sm font-medium text-[#808080] mb-2">AI Generated Keywords</h4>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                    {keywords.filter(k => !k.is_seed_keyword).map(keyword => (
                                                        <div
                                                            key={keyword.id}
                                                            className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4"
                                                        >
                                                            <div className="flex items-center justify-between mb-2">
                                                                <span className="text-[#F5F5F5] font-medium">{keyword.keyword}</span>
                                                                <span className={`px-2 py-1 text-xs rounded-full ${
                                                                    keyword.status === 'active'
                                                                        ? 'bg-[#0D47A1]/10 text-[#0D47A1]'
                                                                        : 'bg-gray-500/10 text-gray-500'
                                                                }`}>
                                                                    {keyword.status}
                                                                </span>
                                                            </div>
                                                            <div className="text-sm text-[#808080]">
                                                                {keyword.total_campaigns_run} campaigns · {keyword.avg_leads_per_campaign.toFixed(1)} avg leads
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="text-center py-12">
                                        <Hash size={48} className="text-[#808080] mx-auto mb-4" />
                                        <p className="text-[#808080]">No keyword data yet</p>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Leads Tab */}
                        {activeTab === 'leads' && (
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-lg font-semibold text-[#F5F5F5]">Lead Pool</h3>
                                    <button
                                        onClick={() => {
                                            loadLeads();
                                            success('Refreshed leads');
                                        }}
                                        className="px-3 py-1.5 bg-[#1E1E1E] text-[#F5F5F5] text-sm rounded-lg hover:bg-[#2A2A2A] transition-colors border border-[#2A2A2A]"
                                    >
                                        Refresh
                                    </button>
                                </div>

                                {/* Status Filter Tabs */}
                                {leadStats && (
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <button
                                            onClick={() => setLeadStatusFilter('')}
                                            className={`px-4 py-2 rounded-lg transition-colors ${
                                                leadStatusFilter === ''
                                                    ? 'bg-[#0D47A1] text-white'
                                                    : 'bg-[#1E1E1E] text-[#F5F5F5] hover:bg-[#2A2A2A]'
                                            }`}
                                        >
                                            All ({totalLeads})
                                        </button>
                                        <button
                                            onClick={() => setLeadStatusFilter('new')}
                                            className={`px-4 py-2 rounded-lg transition-colors ${
                                                leadStatusFilter === 'new'
                                                    ? 'bg-[#0D47A1] text-white'
                                                    : 'bg-[#1E1E1E] text-[#F5F5F5] hover:bg-[#2A2A2A]'
                                            }`}
                                        >
                                            New ({leadStats.new})
                                        </button>
                                        <button
                                            onClick={() => setLeadStatusFilter('queued_for_dm')}
                                            className={`px-4 py-2 rounded-lg transition-colors ${
                                                leadStatusFilter === 'queued_for_dm'
                                                    ? 'bg-[#0D47A1] text-white'
                                                    : 'bg-[#1E1E1E] text-[#F5F5F5] hover:bg-[#2A2A2A]'
                                            }`}
                                        >
                                            Queued ({leadStats.queued_for_dm})
                                        </button>
                                        <button
                                            onClick={() => setLeadStatusFilter('sent')}
                                            className={`px-4 py-2 rounded-lg transition-colors ${
                                                leadStatusFilter === 'sent'
                                                    ? 'bg-[#0D47A1] text-white'
                                                    : 'bg-[#1E1E1E] text-[#F5F5F5] hover:bg-[#2A2A2A]'
                                            }`}
                                        >
                                            Sent ({leadStats.sent})
                                        </button>
                                        <button
                                            onClick={() => setLeadStatusFilter('failed')}
                                            className={`px-4 py-2 rounded-lg transition-colors ${
                                                leadStatusFilter === 'failed'
                                                    ? 'bg-[#0D47A1] text-white'
                                                    : 'bg-[#1E1E1E] text-[#F5F5F5] hover:bg-[#2A2A2A]'
                                            }`}
                                        >
                                            Failed ({leadStats.failed})
                                        </button>
                                    </div>
                                )}

                                {/* Leads List */}
                                {loadingLeads ? (
                                    <div className="text-center py-12">
                                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#0D47A1] mx-auto mb-4"></div>
                                        <p className="text-[#808080]">Loading leads...</p>
                                    </div>
                                ) : leads.length > 0 ? (
                                    <div className="space-y-3">
                                        {leads.map(lead => (
                                            <div
                                                key={lead.id}
                                                className="flex items-center justify-between p-4 bg-[#121212] border border-[#2A2A2A] rounded-lg hover:border-[#0D47A1]/30 transition-colors"
                                            >
                                                <div className="flex items-center gap-4 flex-1">
                                                    {lead.profile_data?.profile_pic_url && (
                                                        <img
                                                            src={lead.profile_data.profile_pic_url}
                                                            alt={lead.username}
                                                            className="w-12 h-12 rounded-full"
                                                        />
                                                    )}
                                                    <div className="flex-1">
                                                        <div className="flex items-center gap-2">
                                                            <a
                                                                href={`https://instagram.com/${lead.username}`}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="text-[#F5F5F5] font-medium hover:text-[#0D47A1] transition-colors"
                                                            >
                                                                @{lead.username}
                                                            </a>
                                                            {lead.profile_data?.is_verified && (
                                                                <span className="text-blue-500" title="Verified">✓</span>
                                                            )}
                                                            {lead.profile_data?.is_private && (
                                                                <span className="text-[#808080] text-xs">🔒 Private</span>
                                                            )}
                                                        </div>
                                                        {lead.profile_data?.full_name && (
                                                            <p className="text-sm text-[#808080] mt-1">
                                                                {lead.profile_data.full_name}
                                                            </p>
                                                        )}
                                                        {lead.profile_data && (
                                                            <div className="flex items-center gap-4 text-xs text-[#808080] mt-2">
                                                                {lead.profile_data.followers_count !== undefined && (
                                                                    <span>{lead.profile_data.followers_count.toLocaleString()} followers</span>
                                                                )}
                                                                {lead.profile_data.posts_count !== undefined && (
                                                                    <span>{lead.profile_data.posts_count} posts</span>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="text-right space-y-2">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                                                            lead.status === 'new' ? 'bg-blue-500/10 text-blue-500' :
                                                            lead.status === 'queued_for_dm' ? 'bg-yellow-500/10 text-yellow-500' :
                                                            lead.status === 'sent' ? 'bg-[#00C853]/10 text-[#00C853]' :
                                                            'bg-red-500/10 text-red-500'
                                                        }`}>
                                                            {lead.status === 'queued_for_dm' ? 'Queued' :
                                                             lead.status === 'new' ? 'New' :
                                                             lead.status === 'sent' ? 'Sent' : 'Failed'}
                                                        </span>
                                                        {lead.ai_qualification_score !== undefined && (
                                                            <span className={`px-2 py-1 rounded text-xs font-semibold border ${
                                                                lead.ai_qualification_score >= 90 ? 'text-teal-400 bg-teal-900/30 border-teal-500' :
                                                                lead.ai_qualification_score >= 80 ? 'text-emerald-400 bg-emerald-900/30 border-emerald-500' :
                                                                lead.ai_qualification_score >= 70 ? 'text-green-400 bg-green-900/30 border-green-500' :
                                                                lead.ai_qualification_score >= 60 ? 'text-lime-400 bg-lime-900/30 border-lime-500' :
                                                                lead.ai_qualification_score >= 50 ? 'text-yellow-400 bg-yellow-900/30 border-yellow-500' :
                                                                lead.ai_qualification_score >= 40 ? 'text-amber-400 bg-amber-900/30 border-amber-500' :
                                                                lead.ai_qualification_score >= 30 ? 'text-orange-400 bg-orange-900/30 border-orange-500' :
                                                                'text-red-400 bg-red-900/30 border-red-500'
                                                            }`}>
                                                                {lead.ai_qualification_score}/100
                                                            </span>
                                                        )}
                                                    </div>
                                                    {lead.is_filtered && lead.filter_reason && (
                                                        <p className="text-xs text-red-400">
                                                            {lead.filter_reason}
                                                        </p>
                                                    )}
                                                    <p className="text-xs text-[#808080]">
                                                        {new Date(lead.created_at).toLocaleDateString()}
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-center py-12">
                                        <Users size={48} className="text-[#808080] mx-auto mb-4" />
                                        <p className="text-[#808080]">
                                            {leadStatusFilter
                                                ? `No ${leadStatusFilter} leads found`
                                                : 'No leads yet. Run a cycle to start scraping leads.'}
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Settings Tab */}
                        {activeTab === 'settings' && campaign && (
                            <div className="space-y-6">
                                <h3 className="text-lg font-semibold text-[#F5F5F5]">Campaign Settings</h3>

                                <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-6">
                                    <h4 className="text-sm font-semibold text-[#F5F5F5] mb-4">Configuration</h4>
                                    <div className="space-y-4">
                                        <div className="flex items-center justify-between py-3 border-b border-[#2A2A2A]">
                                            <span className="text-[#808080]">Daily DM Target</span>
                                            <span className="text-[#F5F5F5] font-medium">{campaign.daily_dm_target} DMs</span>
                                        </div>
                                        <div className="flex items-center justify-between py-3 border-b border-[#2A2A2A]">
                                            <span className="text-[#808080]">Loop Interval</span>
                                            <span className="text-[#F5F5F5] font-medium">{campaign.loop_interval_hours} hours</span>
                                        </div>
                                        <div className="flex items-center justify-between py-3 border-b border-[#2A2A2A]">
                                            <span className="text-[#808080]">Max AI Keywords</span>
                                            <span className="text-[#F5F5F5] font-medium">{campaign.max_ai_keywords}</span>
                                        </div>
                                        <div className="flex items-center justify-between py-3">
                                            <span className="text-[#808080]">Created</span>
                                            <span className="text-[#F5F5F5] font-medium">
                                                {new Date(campaign.created_at).toLocaleDateString()}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-6">
                                    <h4 className="text-sm font-semibold text-[#F5F5F5] mb-4">
                                        DM Templates ({campaign.dm_templates?.length || 1})
                                    </h4>
                                    <div className="space-y-3">
                                        {(campaign.dm_templates || [campaign.dm_template]).map((template, index) => (
                                            <div key={index} className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg p-4">
                                                <div className="flex items-center justify-between mb-2">
                                                    <span className="text-xs text-[#808080] font-medium">
                                                        Template {index + 1}
                                                    </span>
                                                    <span className="text-xs text-[#808080]">
                                                        {template.length} chars
                                                    </span>
                                                </div>
                                                <p className="text-sm text-[#F5F5F5] whitespace-pre-wrap">
                                                    {template}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                    <p className="text-xs text-[#808080] mt-3">
                                        🎲 One template is randomly selected for each DM
                                    </p>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

export default InfiniteOutreachDetailContent;
