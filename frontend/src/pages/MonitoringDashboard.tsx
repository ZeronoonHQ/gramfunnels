// src/pages/MonitoringDashboard.tsx - Monitoring Dashboard Overview

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Activity,
    RefreshCw,
    Search,
    Filter,
    TrendingUp,
    TrendingDown,
    Clock,
    Server,
    AlertCircle,
    Eye,
    ArrowRight,
    Zap,
    Database
} from 'lucide-react';
import { API_BASE_URL } from '../config/api';
import type { MonitoringOverview, WorkflowSummary, HealthStatus } from '../types/monitoring';
import { HealthBadge, HealthScoreBar } from '../components/HealthIndicator';

const MonitoringDashboard = () => {
    const navigate = useNavigate();
    const [overview, setOverview] = useState<MonitoringOverview | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<HealthStatus | 'all'>('all');
    const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

    useEffect(() => {
        fetchOverview();
        const interval = setInterval(fetchOverview, 30000); // Refresh every 30s
        return () => clearInterval(interval);
    }, []);

    const fetchOverview = async () => {
        try {
            setRefreshing(true);
            const response = await fetch(`${API_BASE_URL}/monitoring/workflows`, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                throw new Error('Failed to fetch monitoring data');
            }

            const data: MonitoringOverview = await response.json();
            setOverview(data);
            setLastUpdated(new Date());
            setError(null);
        } catch (err: any) {
            console.error('Error fetching monitoring overview:', err);
            setError(err.message);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const filteredWorkflows = overview?.workflows.filter(workflow => {
        const matchesSearch = workflow.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            workflow.account.username.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesStatus = statusFilter === 'all' || workflow.health_indicator.status === statusFilter;
        return matchesSearch && matchesStatus;
    }) || [];

    const handleRefresh = () => {
        fetchOverview();
    };

    const handleViewDetails = (workflowId: string) => {
        navigate(`/monitoring/workflows/${workflowId}`);
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-center">
                    <RefreshCw className="w-12 h-12 text-blue-600 animate-spin mx-auto mb-4" />
                    <p className="text-gray-600">Loading monitoring data...</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="bg-white rounded-lg shadow-lg p-8 max-w-md">
                    <AlertCircle className="w-12 h-12 text-red-600 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">Error Loading Dashboard</h3>
                    <p className="text-gray-600 mb-4">{error}</p>
                    <button
                        onClick={handleRefresh}
                        className="w-full bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                    >
                        Retry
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
                        <div className="flex items-center gap-3">
                            <Activity className="w-8 h-8 text-blue-600" />
                            <div>
                                <h1 className="text-2xl font-bold text-gray-900">Workflow Monitoring</h1>
                                <p className="text-sm text-gray-500">Real-time health and performance</p>
                            </div>
                        </div>

                        <div className="flex items-center gap-3">
                            <div className="text-right text-sm">
                                <p className="text-gray-500">Last Updated</p>
                                <p className="font-medium text-gray-900">
                                    {lastUpdated.toLocaleTimeString()}
                                </p>
                            </div>
                            <button
                                onClick={handleRefresh}
                                disabled={refreshing}
                                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                            >
                                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                                Refresh
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Summary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
                    <SummaryCard
                        icon={<Activity className="w-5 h-5" />}
                        label="Total Workflows"
                        value={overview?.summary.total || 0}
                        color="blue"
                    />
                    <SummaryCard
                        icon={<span className="text-lg">🟢</span>}
                        label="Stable"
                        value={overview?.summary.stable || 0}
                        color="green"
                    />
                    <SummaryCard
                        icon={<span className="text-lg">🟡</span>}
                        label="Slow"
                        value={overview?.summary.slow || 0}
                        color="yellow"
                    />
                    <SummaryCard
                        icon={<span className="text-lg">🔴</span>}
                        label="Dead"
                        value={overview?.summary.dead || 0}
                        color="red"
                    />
                    <SummaryCard
                        icon={<span className="text-lg">⚫</span>}
                        label="Stale"
                        value={overview?.summary.stale || 0}
                        color="gray"
                    />
                </div>

                {/* Search and Filter */}
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
                    <div className="flex flex-col sm:flex-row gap-4">
                        <div className="flex-1 relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Search workflows or accounts..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            />
                        </div>
                        <div className="flex gap-2">
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value as HealthStatus | 'all')}
                                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            >
                                <option value="all">All Status</option>
                                <option value="stable">🟢 Stable</option>
                                <option value="slow">🟡 Slow</option>
                                <option value="dead">🔴 Dead</option>
                                <option value="stale">⚫ Stale</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* Workflows List */}
                {filteredWorkflows.length === 0 ? (
                    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12 text-center">
                        <Database className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                        <p className="text-gray-600 mb-2">No workflows found</p>
                        <p className="text-sm text-gray-400">
                            {searchQuery || statusFilter !== 'all'
                                ? 'Try adjusting your filters'
                                : 'Create a workflow to get started'}
                        </p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {filteredWorkflows.map((workflow) => (
                            <WorkflowCard
                                key={workflow.id}
                                workflow={workflow}
                                onViewDetails={() => handleViewDetails(workflow.id)}
                            />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

// Summary Card Component
interface SummaryCardProps {
    icon: React.ReactNode;
    label: string;
    value: number;
    color: 'blue' | 'green' | 'yellow' | 'red' | 'gray';
}

const SummaryCard: React.FC<SummaryCardProps> = ({ icon, label, value, color }) => {
    const colors = {
        blue: 'bg-blue-50 text-blue-700 border-blue-200',
        green: 'bg-green-50 text-green-700 border-green-200',
        yellow: 'bg-yellow-50 text-yellow-700 border-yellow-200',
        red: 'bg-red-50 text-red-700 border-red-200',
        gray: 'bg-gray-50 text-gray-700 border-gray-200'
    };

    return (
        <div className={`${colors[color]} rounded-lg border p-4`}>
            <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                    {icon}
                </div>
                <span className="text-2xl font-bold">{value}</span>
            </div>
            <p className="text-sm font-medium">{label}</p>
        </div>
    );
};

// Workflow Card Component
interface WorkflowCardProps {
    workflow: WorkflowSummary;
    onViewDetails: () => void;
}

const WorkflowCard: React.FC<WorkflowCardProps> = ({ workflow, onViewDetails }) => {
    const getStatusBadge = (status: string) => {
        const statusColors: Record<string, string> = {
            running: 'bg-green-100 text-green-800 border-green-200',
            paused: 'bg-yellow-100 text-yellow-800 border-yellow-200',
            draft: 'bg-gray-100 text-gray-800 border-gray-200',
            error: 'bg-red-100 text-red-800 border-red-200',
            completed: 'bg-blue-100 text-blue-800 border-blue-200'
        };

        return (
            <span className={`px-2 py-1 rounded-full text-xs font-medium border ${statusColors[status] || statusColors.draft}`}>
                {status}
            </span>
        );
    };

    const timeAgo = (dateString: string) => {
        const date = new Date(dateString);
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffMins = Math.floor(diffMs / 60000);

        if (diffMins < 1) return 'just now';
        if (diffMins < 60) return `${diffMins}m ago`;
        const diffHours = Math.floor(diffMins / 60);
        if (diffHours < 24) return `${diffHours}h ago`;
        const diffDays = Math.floor(diffHours / 24);
        return `${diffDays}d ago`;
    };

    return (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-semibold text-gray-900">{workflow.name}</h3>
                        {getStatusBadge(workflow.status)}
                        <HealthBadge indicator={workflow.health_indicator} />
                    </div>
                    <div className="flex items-center gap-4 text-sm text-gray-600">
                        <span>@{workflow.account.username}</span>
                        <span className="text-gray-400">•</span>
                        <span className="capitalize">{workflow.account.platform}</span>
                        <span className="text-gray-400">•</span>
                        <span className="flex items-center gap-1">
                            <Clock className="w-4 h-4" />
                            {timeAgo(workflow.last_activity_at)}
                        </span>
                    </div>
                </div>
                <button
                    onClick={onViewDetails}
                    className="flex items-center gap-2 px-4 py-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                >
                    <Eye className="w-4 h-4" />
                    View Details
                    <ArrowRight className="w-4 h-4" />
                </button>
            </div>

            {/* Health Reason */}
            <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-700">{workflow.health_indicator.reason}</p>
            </div>

            {/* Health Score */}
            {workflow.analytics && (
                <div className="mb-4">
                    <div className="flex items-center justify-between text-sm text-gray-600 mb-2">
                        <span>Health Score</span>
                        <span className="font-medium">{workflow.analytics.health_score}/100</span>
                    </div>
                    <HealthScoreBar score={workflow.analytics.health_score} />
                </div>
            )}

            {/* Metrics Grid */}
            {workflow.analytics && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <MetricItem
                        label="Pool Size"
                        value={workflow.pool_size}
                        suffix="leads"
                        icon={<Database className="w-4 h-4" />}
                    />
                    <MetricItem
                        label="DMs Sent (24h)"
                        value={workflow.analytics.dms_sent_24h}
                        suffix="DMs"
                        icon={<Zap className="w-4 h-4" />}
                    />
                    <MetricItem
                        label="Leads Scraped (24h)"
                        value={workflow.analytics.leads_scraped_24h}
                        suffix="leads"
                        icon={<TrendingUp className="w-4 h-4" />}
                    />
                    <MetricItem
                        label="DM Rate"
                        value={workflow.analytics.avg_dm_speed.toFixed(1)}
                        suffix="DMs/hr"
                        icon={<Activity className="w-4 h-4" />}
                    />
                </div>
            )}
        </div>
    );
};

// Metric Item Component
interface MetricItemProps {
    label: string;
    value: number | string;
    suffix?: string;
    icon: React.ReactNode;
}

const MetricItem: React.FC<MetricItemProps> = ({ label, value, suffix, icon }) => {
    return (
        <div className="flex items-start gap-2">
            <div className="text-gray-400 mt-0.5">{icon}</div>
            <div>
                <p className="text-sm text-gray-600">{label}</p>
                <p className="font-semibold text-gray-900">
                    {value} {suffix && <span className="text-xs text-gray-500 font-normal">{suffix}</span>}
                </p>
            </div>
        </div>
    );
};

export default MonitoringDashboard;
