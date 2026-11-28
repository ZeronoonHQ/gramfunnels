// InfiniteOutreachConfigPanel.tsx - Unified configuration panel for infinite outreach workflows
import React, { useState, useEffect } from 'react';
import { X, Target, MessageSquare, Database, Activity, AlertTriangle, Users } from 'lucide-react';
import { API_BASE_URL } from '../../config/api';
import { supabase } from '../../lib/supabase';

interface InfiniteOutreachConfigPanelProps {
    workflowId: string;
    onClose: () => void;
}

type TabType = 'setup' | 'messages' | 'pool' | 'leads' | 'monitoring';

const InfiniteOutreachConfigPanel: React.FC<InfiniteOutreachConfigPanelProps> = ({
    workflowId,
    onClose
}) => {
    const [activeTab, setActiveTab] = useState<TabType>('setup');
    const [workflow, setWorkflow] = useState<any>(null);
    const [liveStats, setLiveStats] = useState<any>(null);
    const [ruleViolations, setRuleViolations] = useState<any[]>([]);
    const [leads, setLeads] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [leadsLoading, setLeadsLoading] = useState(false);

    // Load workflow data
    useEffect(() => {
        fetchWorkflow();
    }, [workflowId]);

    // Auto-refresh live stats every 10 seconds when on monitoring tab
    useEffect(() => {
        if (activeTab === 'monitoring' && workflowId) {
            fetchLiveStats();
            fetchRuleViolations();

            const interval = setInterval(() => {
                fetchLiveStats();
                fetchRuleViolations();
            }, 10000);  // 10 seconds

            return () => clearInterval(interval);
        }
    }, [activeTab, workflowId]);

    // Load leads when leads tab is active
    useEffect(() => {
        if (activeTab === 'leads' && workflowId) {
            fetchLeads();
        }
    }, [activeTab, workflowId]);

    const fetchWorkflow = async () => {
        try {
            setLoading(true);
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            const res = await fetch(`${API_BASE_URL}/workflows/${workflowId}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const data = await res.json();
            setWorkflow(data);
        } catch (error) {
            console.error('Error fetching workflow:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchLiveStats = async () => {
        try {
            // Fetch workflow data and analytics directly from Supabase
            const [workflowResult, analyticsResult, poolResult] = await Promise.all([
                supabase
                    .from('workflows')
                    .select('*, social_accounts(*)')
                    .eq('id', workflowId)
                    .single(),
                supabase
                    .from('workflow_analytics')
                    .select('*')
                    .eq('workflow_id', workflowId)
                    .eq('window_type', 'realtime')
                    .order('created_at', { ascending: false })
                    .limit(1)
                    .single(),
                supabase
                    .from('workflow_lead_pool')
                    .select('id', { count: 'exact', head: true })
                    .eq('workflow_id', workflowId)
                    .eq('pool_status', 'pending')
            ]);

            const workflow = workflowResult.data;
            const analytics = analyticsResult.data;
            const poolCount = poolResult.count || 0;

            if (workflow) {
                setLiveStats({
                    workflow: {
                        id: workflow.id,
                        name: workflow.name,
                        status: workflow.status,
                        pool_size: poolCount,
                        health_status: analytics?.health_status || 'unknown'
                    },
                    pool_history: analytics ? [analytics] : [],
                    worker_info: analytics?.worker_id ? {
                        worker_id: analytics.worker_id,
                        status: analytics.worker_status || 'unknown',
                        active_jobs: 0,
                        max_concurrent_jobs: 3
                    } : null,
                    dm_engine: {
                        messages_per_hour: workflow.dm_sending_rate || 0,
                        total_sent: 0
                    },
                    dm_analytics: {
                        sent: analytics?.dms_sent || 0,
                        delivery_rate_pct: analytics?.dms_delivered && analytics?.dms_sent
                            ? (analytics.dms_delivered / analytics.dms_sent) * 100
                            : 0
                    }
                });
            }
        } catch (error) {
            console.error('Error fetching live stats:', error);
        }
    };

    const fetchRuleViolations = async () => {
        try {
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            const res = await fetch(`${API_BASE_URL}/workflow-rules/violations/${workflowId}?hours=24`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const data = await res.json();
            setRuleViolations(data.violations || []);
        } catch (error) {
            console.error('Error fetching rule violations:', error);
        }
    };

    const fetchLeads = async () => {
        try {
            setLeadsLoading(true);

            // Fetch leads directly from Supabase workflow_lead_pool table
            const { data, error } = await supabase
                .from('workflow_lead_pool')
                .select('*')
                .eq('workflow_id', workflowId)
                .eq('pool_status', 'pending')
                .order('added_to_pool_at', { ascending: false })
                .limit(100);

            if (error) {
                console.error('Error fetching leads from Supabase:', error);
                setLeads([]);
            } else {
                // Map the database fields to match the component's expected format
                const formattedLeads = (data || []).map(lead => ({
                    id: lead.id,
                    username: lead.lead_username,
                    name: lead.lead_display_name,
                    bio: lead.lead_bio,
                    followers_count: lead.lead_followers_count,
                    following_count: lead.lead_metadata?.following_count,
                    profile_image_url: lead.lead_profile_image_url,
                    verified: lead.lead_metadata?.verified || false,
                    status: lead.pool_status,
                    source_keyword: lead.keyword_used,
                    source_campaign: lead.scraping_campaign_id,
                    added_at: lead.added_to_pool_at
                }));
                setLeads(formattedLeads);
            }
        } catch (error) {
            console.error('Error fetching leads:', error);
            setLeads([]);
        } finally {
            setLeadsLoading(false);
        }
    };

    const tabs = [
        { id: 'setup' as TabType, label: 'Setup', icon: Target },
        { id: 'messages' as TabType, label: 'Messages', icon: MessageSquare },
        { id: 'pool' as TabType, label: 'Pool', icon: Database },
        { id: 'leads' as TabType, label: 'Leads', icon: Users },
        { id: 'monitoring' as TabType, label: 'Live', icon: Activity }
    ];

    if (loading) {
        return (
            <div className="fixed right-0 top-0 h-screen w-96 bg-[#1A1A1A] border-l border-[#2A2A2A] shadow-2xl z-50 flex items-center justify-center">
                <div className="text-[#808080] text-sm">Loading...</div>
            </div>
        );
    }

    return (
        <div className="fixed right-0 top-0 h-screen w-96 bg-[#1A1A1A] border-l border-[#2A2A2A] shadow-2xl z-50 flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-[#2A2A2A]">
                <h2 className="text-lg font-semibold text-[#F5F5F5]">Infinite Outreach</h2>
                <button
                    onClick={onClose}
                    className="p-1.5 hover:bg-[#2A2A2A] rounded-lg transition-colors duration-150"
                >
                    <X className="w-5 h-5 text-[#808080] hover:text-[#F5F5F5]" />
                </button>
            </div>

            {/* Tab Navigation */}
            <div className="flex border-b border-[#2A2A2A] bg-[#121212] overflow-x-auto">
                {tabs.map(tab => {
                    const Icon = tab.icon;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            title={tab.label}
                            className={`
                                flex-1 min-w-[60px] flex flex-col items-center justify-center gap-1 py-3 px-2
                                border-b-2 transition-all duration-150
                                ${activeTab === tab.id
                                    ? 'border-[#0D47A1] text-[#0D47A1] bg-[#0D47A1]/10'
                                    : 'border-transparent text-[#808080] hover:text-[#F5F5F5] hover:bg-[#2A2A2A]'
                                }
                            `}
                        >
                            <Icon className="w-4 h-4" />
                            <span className="text-[10px] font-medium whitespace-nowrap">{tab.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-6">
                {activeTab === 'setup' && <SetupTab workflow={workflow} />}
                {activeTab === 'messages' && <MessagesTab workflow={workflow} />}
                {activeTab === 'pool' && <PoolTab workflow={workflow} />}
                {activeTab === 'leads' && (
                    <LeadsTab
                        leads={leads}
                        loading={leadsLoading}
                        onRefresh={fetchLeads}
                    />
                )}
                {activeTab === 'monitoring' && (
                    <MonitoringTab
                        liveStats={liveStats}
                        ruleViolations={ruleViolations}
                    />
                )}
            </div>
        </div>
    );
};

// Setup Tab Component
const SetupTab: React.FC<{ workflow: any }> = ({ workflow }) => {
    if (!workflow) return <div className="text-[#808080] text-sm">Loading...</div>;

    return (
        <div className="space-y-6">
            {/* Keywords */}
            <div>
                <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                    Keywords
                </label>
                <textarea
                    value={workflow.initial_keywords?.join(', ') || ''}
                    readOnly
                    className="w-full px-4 py-3 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150 resize-none"
                    rows={3}
                    placeholder="crypto, trading, investing"
                />
                <p className="text-xs text-[#808080] mt-2">
                    Comma-separated. AI will generate more as needed.
                </p>
            </div>

            {/* Daily Target */}
            <div>
                <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                    Daily Lead Target
                </label>
                <div className="flex gap-3">
                    <div className="flex-1">
                        <input
                            type="number"
                            value={workflow.target_leads_min || 0}
                            readOnly
                            className="w-full px-4 py-3 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150"
                            placeholder="Min"
                        />
                        <p className="text-xs text-[#808080] mt-1">Minimum</p>
                    </div>
                    <div className="flex-1">
                        <input
                            type="number"
                            value={workflow.target_leads_max || 0}
                            readOnly
                            className="w-full px-4 py-3 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150"
                            placeholder="Max"
                        />
                        <p className="text-xs text-[#808080] mt-1">Maximum</p>
                    </div>
                </div>
            </div>

            {/* Filters */}
            <div>
                <label className="block text-sm font-medium text-[#B0B0B0] mb-3">
                    Filters
                </label>
                <div className="space-y-3 bg-[#121212] border border-[#2A2A2A] rounded-lg p-4">
                    <label className="flex items-center gap-3 text-sm text-[#F5F5F5] cursor-pointer">
                        <input
                            type="checkbox"
                            className="rounded border-[#2A2A2A] text-[#0D47A1] focus:ring-[#0D47A1] focus:ring-offset-0"
                            checked={workflow.filters?.verified_only || false}
                            disabled
                        />
                        <span>Verified only</span>
                    </label>
                    <label className="flex items-center gap-3 text-sm text-[#F5F5F5] cursor-pointer">
                        <input
                            type="checkbox"
                            className="rounded border-[#2A2A2A] text-[#0D47A1] focus:ring-[#0D47A1] focus:ring-offset-0"
                            checked={workflow.filters?.has_bio || false}
                            disabled
                        />
                        <span>Has bio</span>
                    </label>
                    <label className="flex items-center gap-3 text-sm text-[#F5F5F5] cursor-pointer">
                        <input
                            type="checkbox"
                            className="rounded border-[#2A2A2A] text-[#0D47A1] focus:ring-[#0D47A1] focus:ring-offset-0"
                            checked={workflow.filters?.exclude_business || false}
                            disabled
                        />
                        <span>Exclude business accounts</span>
                    </label>
                </div>
            </div>
        </div>
    );
};

// Messages Tab Component
const MessagesTab: React.FC<{ workflow: any }> = ({ workflow }) => {
    if (!workflow) return <div className="text-[#808080] text-sm">Loading...</div>;

    return (
        <div className="space-y-6">
            {/* Message Templates */}
            <div>
                <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                    Message Templates
                </label>
                {workflow?.dm_config?.message_templates?.map((template: string, i: number) => (
                    <div key={i} className="mb-3">
                        <textarea
                            value={template}
                            readOnly
                            className="w-full px-4 py-3 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150 resize-none"
                            rows={3}
                            placeholder="Hey {firstname}, noticed you're into..."
                        />
                        <p className="text-xs text-[#808080] mt-1">Template {i + 1}</p>
                    </div>
                )) || <p className="text-sm text-[#808080] bg-[#121212] border border-[#2A2A2A] rounded-lg p-4">No templates configured</p>}
            </div>

            {/* Daily Limit */}
            <div>
                <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                    Daily DM Limit
                </label>
                <input
                    type="number"
                    value={workflow?.dm_config?.daily_limit || 50}
                    readOnly
                    className="w-full px-4 py-3 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150"
                />
                <p className="text-xs text-[#808080] mt-2">Maximum DMs sent per day</p>
            </div>

            {/* Schedule */}
            <div>
                <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                    Active Hours
                </label>
                <div className="flex gap-3">
                    <div className="flex-1">
                        <input
                            type="time"
                            value={workflow?.dm_config?.schedule?.timeFrom || '09:00'}
                            readOnly
                            className="w-full px-4 py-3 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] text-sm focus:outline-none focus:border-[#0D47A1] transition-colors duration-150"
                        />
                        <p className="text-xs text-[#808080] mt-1">Start</p>
                    </div>
                    <div className="flex-1">
                        <input
                            type="time"
                            value={workflow?.dm_config?.schedule?.timeTo || '17:00'}
                            readOnly
                            className="w-full px-4 py-3 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] text-sm focus:outline-none focus:border-[#0D47A1] transition-colors duration-150"
                        />
                        <p className="text-xs text-[#808080] mt-1">End</p>
                    </div>
                </div>
            </div>

            {/* Active Days */}
            <div>
                <label className="block text-sm font-medium text-[#B0B0B0] mb-3">
                    Active Days
                </label>
                <div className="flex flex-wrap gap-2">
                    {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(day => (
                        <span
                            key={day}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-150 ${
                                workflow?.dm_config?.schedule?.activeDays?.includes(day)
                                    ? 'bg-[#0D47A1] text-white'
                                    : 'bg-[#2A2A2A] text-[#808080]'
                            }`}
                        >
                            {day.charAt(0).toUpperCase() + day.slice(1, 3)}
                        </span>
                    ))}
                </div>
            </div>
        </div>
    );
};

// Pool Tab Component
const PoolTab: React.FC<{ workflow: any }> = ({ workflow }) => {
    if (!workflow) return <div className="text-[#808080] text-sm">Loading...</div>;

    return (
        <div className="space-y-6">
            <div>
                <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                    Minimum Pool Size
                </label>
                <input
                    type="number"
                    value={workflow?.lead_pool_config?.min_pool_size || 50}
                    readOnly
                    className="w-full px-4 py-3 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150"
                />
                <p className="text-xs text-[#808080] mt-2">
                    Minimum leads to keep in pool
                </p>
            </div>

            <div>
                <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                    Target Pool Size
                </label>
                <input
                    type="number"
                    value={workflow?.lead_pool_config?.target_pool_size || 150}
                    readOnly
                    className="w-full px-4 py-3 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150"
                />
                <p className="text-xs text-[#808080] mt-2">
                    Ideal pool size to maintain
                </p>
            </div>

            <div>
                <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                    Refill Threshold
                </label>
                <input
                    type="number"
                    value={workflow?.lead_pool_config?.refill_threshold || 75}
                    readOnly
                    className="w-full px-4 py-3 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150"
                />
                <p className="text-xs text-[#808080] mt-2">
                    Automatic refill starts when pool drops below this value
                </p>
            </div>

            <div>
                <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                    Maximum Pool Size
                </label>
                <input
                    type="number"
                    value={workflow?.lead_pool_config?.max_pool_size || 300}
                    readOnly
                    className="w-full px-4 py-3 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150"
                />
                <p className="text-xs text-[#808080] mt-2">
                    Maximum leads allowed in pool
                </p>
            </div>
        </div>
    );
};

// Monitoring Tab Component
const MonitoringTab: React.FC<{ liveStats: any; ruleViolations: any[] }> = ({
    liveStats,
    ruleViolations
}) => {
    return (
        <div className="space-y-4">
            {/* Pool Metrics */}
            <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4">
                <h3 className="text-sm font-semibold text-[#F5F5F5] mb-3">Lead Pool</h3>
                <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                        <span className="text-[#B0B0B0]">Current Size</span>
                        <span className="text-[#F5F5F5] font-mono font-medium">
                            {liveStats?.workflow?.pool_size || 0}
                        </span>
                    </div>
                    <div className="flex justify-between text-sm">
                        <span className="text-[#B0B0B0]">Health Status</span>
                        <span className="text-[#F5F5F5] font-mono font-medium capitalize">
                            {liveStats?.pool_history?.[0]?.health_status || 'unknown'}
                        </span>
                    </div>
                </div>
            </div>

            {/* Worker Info */}
            {liveStats?.worker_info && (
                <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4">
                    <h3 className="text-sm font-semibold text-[#F5F5F5] mb-3">Worker</h3>
                    <div className="space-y-3">
                        <div className="flex justify-between text-sm">
                            <span className="text-[#B0B0B0]">Worker ID</span>
                            <span className="text-[#F5F5F5] font-mono text-xs">
                                {liveStats.worker_info.worker_id}
                            </span>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-[#B0B0B0]">Status</span>
                            <span className={`font-mono font-medium capitalize ${
                                liveStats.worker_info.status === 'active' ? 'text-[#00C853]' : 'text-[#808080]'
                            }`}>
                                {liveStats.worker_info.status}
                            </span>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-[#B0B0B0]">Active Jobs</span>
                            <span className="text-[#F5F5F5] font-mono font-medium">
                                {liveStats.worker_info.active_jobs || 0}/{liveStats.worker_info.max_concurrent_jobs || 0}
                            </span>
                        </div>
                    </div>
                </div>
            )}

            {/* DM Analytics */}
            {liveStats?.dm_analytics && (
                <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4">
                    <h3 className="text-sm font-semibold text-[#F5F5F5] mb-3">DM Stats</h3>
                    <div className="space-y-3">
                        <div className="flex justify-between text-sm">
                            <span className="text-[#B0B0B0]">Total Sent</span>
                            <span className="text-[#F5F5F5] font-mono font-medium">
                                {liveStats.dm_analytics.sent || 0}
                            </span>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-[#B0B0B0]">Delivery Rate</span>
                            <span className="text-[#0D47A1] font-mono font-medium">
                                {liveStats.dm_analytics.delivery_rate_pct?.toFixed(1) || '0.0'}%
                            </span>
                        </div>
                    </div>
                </div>
            )}

            {/* Rule Violations */}
            <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4">
                <h3 className="text-sm font-semibold text-[#F5F5F5] mb-3 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#FFB300]" />
                    Recent Rule Actions
                </h3>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                    {ruleViolations.length === 0 ? (
                        <p className="text-sm text-[#808080] text-center py-6">
                            No rule violations in last 24 hours
                        </p>
                    ) : (
                        ruleViolations.slice(0, 10).map((violation, i) => (
                            <div
                                key={i}
                                className={`text-xs p-3 rounded-lg border ${
                                    violation.severity === 'critical'
                                        ? 'border-[#D32F2F]/30 bg-[#D32F2F]/10 text-[#D32F2F]'
                                        : violation.severity === 'warning'
                                        ? 'border-[#FFB300]/30 bg-[#FFB300]/10 text-[#FFB300]'
                                        : 'border-[#0D47A1]/30 bg-[#0D47A1]/10 text-[#0D47A1]'
                                }`}
                            >
                                <div className="font-semibold mb-1">{violation.rule_name}</div>
                                <div className="text-[#B0B0B0] mt-1">
                                    Action: {violation.action_taken}
                                </div>
                                <div className="text-[#808080] text-xs mt-1">
                                    {new Date(violation.created_at).toLocaleString()}
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
};

// Leads Tab Component
const LeadsTab: React.FC<{ leads: any[]; loading: boolean; onRefresh: () => void }> = ({
    leads,
    loading,
    onRefresh
}) => {
    if (loading) {
        return (
            <div className="flex items-center justify-center py-12">
                <div className="text-[#808080] text-sm">Loading leads...</div>
            </div>
        );
    }

    if (leads.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-12">
                <Users className="w-12 h-12 text-[#2A2A2A] mb-3" />
                <p className="text-[#808080] text-sm text-center mb-4">
                    No leads in pool yet
                </p>
                <button
                    onClick={onRefresh}
                    className="px-4 py-2 bg-[#0D47A1] text-white text-sm rounded-lg hover:bg-[#1565C0] transition-colors duration-150"
                >
                    Refresh
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* Header with count and refresh */}
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-sm font-semibold text-[#F5F5F5]">
                        Lead Pool ({leads.length})
                    </h3>
                    <p className="text-xs text-[#808080] mt-1">
                        Most recent leads in the pool
                    </p>
                </div>
                <button
                    onClick={onRefresh}
                    className="px-3 py-1.5 bg-[#2A2A2A] text-[#F5F5F5] text-xs rounded-lg hover:bg-[#3A3A3A] transition-colors duration-150"
                >
                    Refresh
                </button>
            </div>

            {/* Leads List */}
            <div className="space-y-2">
                {leads.map((lead, index) => (
                    <div
                        key={lead.id || index}
                        className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4 hover:border-[#0D47A1]/50 transition-colors duration-150"
                    >
                        {/* Lead Header */}
                        <div className="flex items-start justify-between mb-3">
                            <div className="flex items-center gap-3">
                                {/* Avatar */}
                                {lead.profile_image_url ? (
                                    <img
                                        src={lead.profile_image_url}
                                        alt={lead.username}
                                        className="w-10 h-10 rounded-full border-2 border-[#2A2A2A]"
                                    />
                                ) : (
                                    <div className="w-10 h-10 rounded-full bg-[#2A2A2A] flex items-center justify-center">
                                        <Users className="w-5 h-5 text-[#808080]" />
                                    </div>
                                )}

                                {/* Username and Name */}
                                <div>
                                    <div className="flex items-center gap-2">
                                        <a
                                            href={`https://twitter.com/${lead.username}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-sm font-semibold text-[#F5F5F5] hover:text-[#0D47A1] transition-colors"
                                        >
                                            @{lead.username}
                                        </a>
                                        {lead.verified && (
                                            <span className="text-[#0D47A1]" title="Verified">✓</span>
                                        )}
                                    </div>
                                    {lead.name && (
                                        <p className="text-xs text-[#808080] mt-0.5">
                                            {lead.name}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* Status Badge */}
                            <span className={`px-2 py-1 text-xs font-medium rounded ${
                                lead.status === 'pending'
                                    ? 'bg-[#FFB300]/10 text-[#FFB300]'
                                    : lead.status === 'contacted'
                                    ? 'bg-[#0D47A1]/10 text-[#0D47A1]'
                                    : lead.status === 'responded'
                                    ? 'bg-[#00C853]/10 text-[#00C853]'
                                    : 'bg-[#2A2A2A] text-[#808080]'
                            }`}>
                                {lead.status || 'pending'}
                            </span>
                        </div>

                        {/* Bio */}
                        {lead.bio && (
                            <p className="text-xs text-[#B0B0B0] mb-3 line-clamp-2">
                                {lead.bio}
                            </p>
                        )}

                        {/* Stats */}
                        <div className="flex items-center gap-4 text-xs text-[#808080]">
                            {lead.followers_count !== undefined && (
                                <span>
                                    <span className="font-mono text-[#F5F5F5]">
                                        {lead.followers_count.toLocaleString()}
                                    </span> followers
                                </span>
                            )}
                            {lead.following_count !== undefined && (
                                <span>
                                    <span className="font-mono text-[#F5F5F5]">
                                        {lead.following_count.toLocaleString()}
                                    </span> following
                                </span>
                            )}
                        </div>

                        {/* Metadata */}
                        <div className="mt-3 pt-3 border-t border-[#2A2A2A] flex items-center justify-between text-xs">
                            <span className="text-[#808080]">
                                Source: <span className="text-[#F5F5F5] font-mono">
                                    {lead.source_keyword || lead.source_campaign || 'unknown'}
                                </span>
                            </span>
                            {lead.added_at && (
                                <span className="text-[#808080]">
                                    {new Date(lead.added_at).toLocaleDateString()}
                                </span>
                            )}
                        </div>
                    </div>
                ))}
            </div>

            {/* Show More Button */}
            {leads.length >= 100 && (
                <div className="text-center pt-4">
                    <p className="text-xs text-[#808080]">
                        Showing first 100 leads
                    </p>
                </div>
            )}
        </div>
    );
};

export default InfiniteOutreachConfigPanel;
