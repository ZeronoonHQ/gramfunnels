// src/pages/WorkflowDetailView.tsx - Detailed Workflow Monitoring View

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    ArrowLeft,
    RefreshCw,
    Activity,
    TrendingUp,
    MessageSquare,
    Key,
    Database,
    Server,
    Calendar,
    Clock,
    CheckCircle,
    XCircle,
    AlertCircle,
    Zap
} from 'lucide-react';
import { API_BASE_URL } from '../config/api';
import type { WorkflowDetail, HealthHistoryPoint, TimeseriesDataPoint } from '../types/monitoring';
import HealthIndicator, { HealthScoreBar } from '../components/HealthIndicator';

const WorkflowDetailView = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [detail, setDetail] = useState<WorkflowDetail | null>(null);
    const [healthHistory, setHealthHistory] = useState<HealthHistoryPoint[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);
    const [activeTab, setActiveTab] = useState<'overview' | 'dms' | 'keywords' | 'pool' | 'worker'>('overview');

    useEffect(() => {
        if (id) {
            fetchDetail();
            fetchHealthHistory();
            const interval = setInterval(() => {
                fetchDetail();
                fetchHealthHistory();
            }, 30000); // Refresh every 30s
            return () => clearInterval(interval);
        }
    }, [id]);

    const fetchDetail = async () => {
        try {
            setRefreshing(true);
            const response = await fetch(`${API_BASE_URL}/monitoring/workflows/${id}`);
            if (!response.ok) throw new Error('Failed to fetch workflow detail');
            const data: WorkflowDetail = await response.json();
            setDetail(data);
            setError(null);
        } catch (err: any) {
            console.error('Error fetching workflow detail:', err);
            setError(err.message);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const fetchHealthHistory = async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/monitoring/workflows/${id}/health-history?hours=24`);
            if (!response.ok) throw new Error('Failed to fetch health history');
            const data = await response.json();
            setHealthHistory(data.history || []);
        } catch (err: any) {
            console.error('Error fetching health history:', err);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-center">
                    <RefreshCw className="w-12 h-12 text-blue-600 animate-spin mx-auto mb-4" />
                    <p className="text-gray-600">Loading workflow details...</p>
                </div>
            </div>
        );
    }

    if (error || !detail) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="bg-white rounded-lg shadow-lg p-8 max-w-md">
                    <AlertCircle className="w-12 h-12 text-red-600 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">Error Loading Workflow</h3>
                    <p className="text-gray-600 mb-4">{error || 'Workflow not found'}</p>
                    <button
                        onClick={() => navigate('/monitoring')}
                        className="w-full bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
                    >
                        Back to Monitoring
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header */}
            <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <button
                                onClick={() => navigate('/monitoring')}
                                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                            >
                                <ArrowLeft className="w-5 h-5 text-gray-600" />
                            </button>
                            <div>
                                <h1 className="text-2xl font-bold text-gray-900">{detail.workflow.name}</h1>
                                <p className="text-sm text-gray-500">
                                    @{detail.workflow.account.username} • {detail.workflow.account.platform}
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={fetchDetail}
                            disabled={refreshing}
                            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                        >
                            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                            Refresh
                        </button>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Health Overview Card */}
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <div>
                            <h3 className="text-sm font-medium text-gray-700 mb-3">Current Health</h3>
                            <HealthIndicator
                                indicator={detail.workflow.health_indicator}
                                size="lg"
                                showReason={true}
                                showDetails={true}
                            />
                        </div>
                        <div>
                            <h3 className="text-sm font-medium text-gray-700 mb-3">Health Score</h3>
                            <div className="space-y-4">
                                <HealthScoreBar score={detail.workflow.health_indicator.details.health_score || 0} />
                                <div className="grid grid-cols-2 gap-2 text-sm">
                                    <div>
                                        <span className="text-gray-600">Pool Size:</span>
                                        <span className="ml-2 font-medium">{detail.workflow.pool_size}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-600">Status:</span>
                                        <span className="ml-2 font-medium capitalize">{detail.workflow.status}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div>
                            <h3 className="text-sm font-medium text-gray-700 mb-3">24-Hour Metrics</h3>
                            <div className="space-y-2">
                                <MetricRow label="DMs Sent" value={detail.dm_analytics.sent} />
                                <MetricRow label="DMs Failed" value={detail.dm_analytics.failed} />
                                <MetricRow label="Delivery Rate" value={`${detail.dm_analytics.delivery_rate_pct}%`} />
                                <MetricRow label="Reply Rate" value={`${detail.dm_analytics.reply_rate_pct}%`} />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Tabs */}
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6">
                    <div className="border-b border-gray-200">
                        <nav className="flex">
                            <TabButton
                                label="Overview"
                                icon={<Activity className="w-4 h-4" />}
                                active={activeTab === 'overview'}
                                onClick={() => setActiveTab('overview')}
                            />
                            <TabButton
                                label="Recent DMs"
                                icon={<MessageSquare className="w-4 h-4" />}
                                active={activeTab === 'dms'}
                                onClick={() => setActiveTab('dms')}
                                badge={detail.recent_dms.length}
                            />
                            <TabButton
                                label="Keywords"
                                icon={<Key className="w-4 h-4" />}
                                active={activeTab === 'keywords'}
                                onClick={() => setActiveTab('keywords')}
                                badge={detail.keyword_performance.length}
                            />
                            <TabButton
                                label="Pool History"
                                icon={<Database className="w-4 h-4" />}
                                active={activeTab === 'pool'}
                                onClick={() => setActiveTab('pool')}
                            />
                            <TabButton
                                label="Worker Info"
                                icon={<Server className="w-4 h-4" />}
                                active={activeTab === 'worker'}
                                onClick={() => setActiveTab('worker')}
                            />
                        </nav>
                    </div>

                    <div className="p-6">
                        {activeTab === 'overview' && <OverviewTab detail={detail} healthHistory={healthHistory} />}
                        {activeTab === 'dms' && <DMsTab recentDMs={detail.recent_dms} />}
                        {activeTab === 'keywords' && <KeywordsTab keywords={detail.keyword_performance} />}
                        {activeTab === 'pool' && <PoolTab poolHistory={detail.pool_history} />}
                        {activeTab === 'worker' && <WorkerTab workerInfo={detail.worker_info} />}
                    </div>
                </div>
            </div>
        </div>
    );
};

// Tab Button Component
interface TabButtonProps {
    label: string;
    icon: React.ReactNode;
    active: boolean;
    onClick: () => void;
    badge?: number;
}

const TabButton: React.FC<TabButtonProps> = ({ label, icon, active, onClick, badge }) => {
    return (
        <button
            onClick={onClick}
            className={`flex items-center gap-2 px-6 py-3 border-b-2 font-medium transition-colors ${
                active
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
            }`}
        >
            {icon}
            {label}
            {badge !== undefined && (
                <span className="ml-2 px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full text-xs font-medium">
                    {badge}
                </span>
            )}
        </button>
    );
};

// Metric Row Component
const MetricRow: React.FC<{ label: string; value: string | number }> = ({ label, value }) => {
    return (
        <div className="flex justify-between items-center">
            <span className="text-sm text-gray-600">{label}</span>
            <span className="text-sm font-medium text-gray-900">{value}</span>
        </div>
    );
};

// Overview Tab
const OverviewTab: React.FC<{ detail: WorkflowDetail; healthHistory: HealthHistoryPoint[] }> = ({
    detail,
    healthHistory
}) => {
    return (
        <div className="space-y-6">
            {/* Health Timeline */}
            <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Health Timeline (24 Hours)</h3>
                <div className="bg-gray-50 rounded-lg p-4">
                    {healthHistory.length > 0 ? (
                        <div className="flex items-center gap-1 overflow-x-auto">
                            {healthHistory.map((point, idx) => (
                                <div
                                    key={idx}
                                    className="flex-shrink-0 text-center"
                                    title={`${point.health_status} - Score: ${point.health_score}/100 at ${new Date(point.timestamp).toLocaleString()}`}
                                >
                                    <div className="text-2xl mb-1">{point.health_emoji}</div>
                                    <div className="text-xs text-gray-500">
                                        {new Date(point.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-sm text-gray-500 text-center py-4">No health history available</p>
                    )}
                </div>
            </div>

            {/* Performance Metrics Chart */}
            <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Performance Metrics (5-min intervals)</h3>
                <SimpleTimeseriesChart data={detail.timeseries} />
            </div>
        </div>
    );
};

// Simple Timeseries Chart
const SimpleTimeseriesChart: React.FC<{ data: TimeseriesDataPoint[] }> = ({ data }) => {
    if (data.length === 0) {
        return (
            <div className="bg-gray-50 rounded-lg p-12 text-center">
                <TrendingUp className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                <p className="text-gray-500">No timeseries data available</p>
            </div>
        );
    }

    return (
        <div className="bg-gray-50 rounded-lg p-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
                <thead>
                    <tr>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Time</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Leads</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">DMs Sent</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Pool Size</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Health</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                    {data.slice(0, 20).map((point, idx) => (
                        <tr key={idx} className="hover:bg-gray-100">
                            <td className="px-3 py-2 text-sm text-gray-900">
                                {new Date(point.window_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </td>
                            <td className="px-3 py-2 text-sm text-gray-900">{point.leads_scraped}</td>
                            <td className="px-3 py-2 text-sm text-gray-900">{point.dms_sent}</td>
                            <td className="px-3 py-2 text-sm text-gray-900">{point.pool_size_end}</td>
                            <td className="px-3 py-2 text-sm">
                                <span className="capitalize">{point.health_status}</span> ({point.health_score})
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

// DMs Tab
const DMsTab: React.FC<{ recentDMs: any[] }> = ({ recentDMs }) => {
    const getStatusBadge = (status: string) => {
        const colors: Record<string, string> = {
            queued: 'bg-gray-100 text-gray-800',
            sending: 'bg-blue-100 text-blue-800',
            sent: 'bg-green-100 text-green-800',
            delivered: 'bg-green-100 text-green-800',
            failed: 'bg-red-100 text-red-800',
            replied: 'bg-purple-100 text-purple-800'
        };
        return colors[status] || colors.queued;
    };

    return (
        <div className="space-y-4">
            {recentDMs.length === 0 ? (
                <div className="text-center py-12">
                    <MessageSquare className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                    <p className="text-gray-500">No recent DMs</p>
                </div>
            ) : (
                recentDMs.map((dm) => (
                    <div key={dm.id} className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                        <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-3">
                                <span className="font-medium text-gray-900">@{dm.target_username}</span>
                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusBadge(dm.status)}`}>
                                    {dm.status}
                                </span>
                            </div>
                            <span className="text-sm text-gray-500">
                                {new Date(dm.created_at).toLocaleString()}
                            </span>
                        </div>
                        <p className="text-sm text-gray-600 line-clamp-2">{dm.message_sent}</p>
                    </div>
                ))
            )}
        </div>
    );
};

// Keywords Tab
const KeywordsTab: React.FC<{ keywords: any[] }> = ({ keywords }) => {
    return (
        <div className="space-y-4">
            {keywords.length === 0 ? (
                <div className="text-center py-12">
                    <Key className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                    <p className="text-gray-500">No keywords</p>
                </div>
            ) : (
                keywords.map((keyword) => (
                    <div key={keyword.id} className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <span className="font-medium text-gray-900">{keyword.keyword}</span>
                                {keyword.ai_generated && (
                                    <span className="px-2 py-1 bg-purple-100 text-purple-800 rounded text-xs">AI</span>
                                )}
                                <span className={`px-2 py-1 rounded text-xs ${
                                    keyword.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                                }`}>
                                    {keyword.status}
                                </span>
                            </div>
                            <span className="text-sm text-gray-600">
                                {keyword.total_leads_generated} leads
                            </span>
                        </div>
                    </div>
                ))
            )}
        </div>
    );
};

// Pool Tab
const PoolTab: React.FC<{ poolHistory: any[] }> = ({ poolHistory }) => {
    return (
        <div>
            {poolHistory.length === 0 ? (
                <div className="text-center py-12">
                    <Database className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                    <p className="text-gray-500">No pool history</p>
                </div>
            ) : (
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Time</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Size</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Refill Rate</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Consumption Rate</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {poolHistory.slice(0, 50).map((point, idx) => (
                                <tr key={idx}>
                                    <td className="px-6 py-4 text-sm text-gray-900">
                                        {new Date(point.created_at).toLocaleString()}
                                    </td>
                                    <td className="px-6 py-4 text-sm text-gray-900">{point.current_size}</td>
                                    <td className="px-6 py-4 text-sm text-gray-900">
                                        {point.refill_rate_per_hour?.toFixed(1) || 'N/A'} leads/hr
                                    </td>
                                    <td className="px-6 py-4 text-sm text-gray-900">
                                        {point.consumption_rate_per_hour?.toFixed(1) || 'N/A'} leads/hr
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

// Worker Tab
const WorkerTab: React.FC<{ workerInfo: any }> = ({ workerInfo }) => {
    if (!workerInfo) {
        return (
            <div className="text-center py-12">
                <Server className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                <p className="text-gray-500">No worker assigned</p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="text-sm text-gray-600">Worker ID</label>
                    <p className="font-medium text-gray-900">{workerInfo.worker_id}</p>
                </div>
                <div>
                    <label className="text-sm text-gray-600">Status</label>
                    <p className="font-medium capitalize">{workerInfo.status}</p>
                </div>
                <div>
                    <label className="text-sm text-gray-600">Active Jobs</label>
                    <p className="font-medium text-gray-900">{workerInfo.active_jobs} / {workerInfo.max_concurrent_jobs}</p>
                </div>
                <div>
                    <label className="text-sm text-gray-600">CPU Usage</label>
                    <p className="font-medium text-gray-900">{workerInfo.cpu_usage?.toFixed(1) || 'N/A'}%</p>
                </div>
                <div>
                    <label className="text-sm text-gray-600">Memory Usage</label>
                    <p className="font-medium text-gray-900">{workerInfo.memory_usage_mb || 'N/A'} MB</p>
                </div>
                <div>
                    <label className="text-sm text-gray-600">Last Heartbeat</label>
                    <p className="font-medium text-gray-900">
                        {new Date(workerInfo.last_heartbeat_at).toLocaleTimeString()}
                    </p>
                </div>
            </div>
        </div>
    );
};

export default WorkflowDetailView;
