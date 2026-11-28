// src/components/WorkerStatusView.tsx - Worker Nodes Status View

import React, { useState, useEffect } from 'react';
import {
    Server,
    RefreshCw,
    Activity,
    Cpu,
    HardDrive,
    Zap,
    AlertCircle,
    CheckCircle,
    XCircle,
    Clock
} from 'lucide-react';
import { API_BASE_URL } from '../config/api';
import { WorkersResponse, WorkerNode } from '../types/monitoring';

const WorkerStatusView = () => {
    const [workersData, setWorkersData] = useState<WorkersResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

    useEffect(() => {
        fetchWorkers();
        const interval = setInterval(fetchWorkers, 10000); // Refresh every 10s
        return () => clearInterval(interval);
    }, []);

    const fetchWorkers = async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/monitoring/workers`);
            if (!response.ok) throw new Error('Failed to fetch workers');
            const data: WorkersResponse = await response.json();
            setWorkersData(data);
            setLastUpdated(new Date());
            setError(null);
        } catch (err: any) {
            console.error('Error fetching workers:', err);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center py-12">
                <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
            </div>
        );
    }

    if (error || !workersData) {
        return (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
                <AlertCircle className="w-5 h-5 inline mr-2" />
                {error || 'Failed to load worker data'}
            </div>
        );
    }

    const totalCapacity = workersData.workers.reduce((sum, w) => sum + w.max_concurrent_jobs, 0);
    const totalActiveJobs = workersData.workers.reduce((sum, w) => sum + w.active_jobs, 0);
    const capacityUsedPct = totalCapacity > 0 ? Math.round((totalActiveJobs / totalCapacity) * 100) : 0;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <Server className="w-6 h-6 text-blue-600" />
                    <div>
                        <h2 className="text-xl font-semibold text-gray-900">Worker Nodes</h2>
                        <p className="text-sm text-gray-500">
                            Last updated: {lastUpdated.toLocaleTimeString()}
                        </p>
                    </div>
                </div>
                <button
                    onClick={fetchWorkers}
                    className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                    <RefreshCw className="w-4 h-4" />
                    Refresh
                </button>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <SummaryCard
                    icon={<Server className="w-5 h-5 text-blue-600" />}
                    label="Total Workers"
                    value={workersData.workers.length}
                    color="blue"
                />
                <SummaryCard
                    icon={<Zap className="w-5 h-5 text-green-600" />}
                    label="Active Jobs"
                    value={`${totalActiveJobs} / ${totalCapacity}`}
                    color="green"
                />
                <SummaryCard
                    icon={<Activity className="w-5 h-5 text-purple-600" />}
                    label="Capacity Used"
                    value={`${capacityUsedPct}%`}
                    color="purple"
                />
                <SummaryCard
                    icon={<CheckCircle className="w-5 h-5 text-green-600" />}
                    label="Healthy"
                    value={workersData.workers.filter(w => w.status === 'active' && !w.is_stale).length}
                    color="green"
                />
            </div>

            {/* Brain Nodes */}
            {workersData.brain.length > 0 && (
                <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Brain Nodes</h3>
                    <div className="space-y-4">
                        {workersData.brain.map((worker) => (
                            <WorkerCard key={worker.worker_id} worker={worker} />
                        ))}
                    </div>
                </div>
            )}

            {/* Worker Nodes */}
            <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Worker Nodes</h3>
                {workersData.workers.length === 0 ? (
                    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12 text-center">
                        <Server className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                        <p className="text-gray-600">No worker nodes registered</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {workersData.workers.map((worker) => (
                            <WorkerCard key={worker.worker_id} worker={worker} />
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
    value: string | number;
    color: 'blue' | 'green' | 'purple' | 'orange';
}

const SummaryCard: React.FC<SummaryCardProps> = ({ icon, label, value, color }) => {
    const colors = {
        blue: 'bg-blue-50 border-blue-200',
        green: 'bg-green-50 border-green-200',
        purple: 'bg-purple-50 border-purple-200',
        orange: 'bg-orange-50 border-orange-200'
    };

    return (
        <div className={`${colors[color]} rounded-lg border p-4`}>
            <div className="flex items-center justify-between mb-2">
                {icon}
                <span className="text-2xl font-bold text-gray-900">{value}</span>
            </div>
            <p className="text-sm font-medium text-gray-700">{label}</p>
        </div>
    );
};

// Worker Card Component
interface WorkerCardProps {
    worker: WorkerNode;
}

const WorkerCard: React.FC<WorkerCardProps> = ({ worker }) => {
    const getStatusColor = (status: string, isStale: boolean) => {
        if (isStale) return 'bg-orange-100 text-orange-800 border-orange-200';
        switch (status) {
            case 'active':
                return 'bg-green-100 text-green-800 border-green-200';
            case 'degraded':
                return 'bg-yellow-100 text-yellow-800 border-yellow-200';
            case 'offline':
                return 'bg-red-100 text-red-800 border-red-200';
            default:
                return 'bg-gray-100 text-gray-800 border-gray-200';
        }
    };

    const getStatusIcon = (status: string, isStale: boolean) => {
        if (isStale) return <AlertCircle className="w-4 h-4" />;
        switch (status) {
            case 'active':
                return <CheckCircle className="w-4 h-4" />;
            case 'degraded':
                return <AlertCircle className="w-4 h-4" />;
            case 'offline':
                return <XCircle className="w-4 h-4" />;
            default:
                return <Server className="w-4 h-4" />;
        }
    };

    const capacityPct = worker.max_concurrent_jobs > 0
        ? Math.round((worker.active_jobs / worker.max_concurrent_jobs) * 100)
        : 0;

    return (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-5">
            {/* Header */}
            <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                        <Server className="w-5 h-5 text-gray-600" />
                        <h4 className="font-semibold text-gray-900">{worker.worker_id}</h4>
                    </div>
                    <p className="text-sm text-gray-600">{worker.hostname}</p>
                    {worker.ip_address && (
                        <p className="text-xs text-gray-500">{worker.ip_address}</p>
                    )}
                </div>
                <span className={`flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-medium ${getStatusColor(worker.status, worker.is_stale)}`}>
                    {getStatusIcon(worker.status, worker.is_stale)}
                    {worker.is_stale ? 'Stale' : worker.status}
                </span>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="flex items-start gap-2">
                    <Zap className="w-4 h-4 text-gray-400 mt-0.5" />
                    <div>
                        <p className="text-xs text-gray-600">Active Jobs</p>
                        <p className="font-semibold text-gray-900">
                            {worker.active_jobs} / {worker.max_concurrent_jobs}
                        </p>
                    </div>
                </div>
                <div className="flex items-start gap-2">
                    <Activity className="w-4 h-4 text-gray-400 mt-0.5" />
                    <div>
                        <p className="text-xs text-gray-600">Capacity</p>
                        <p className="font-semibold text-gray-900">{capacityPct}%</p>
                    </div>
                </div>
                {worker.cpu_usage !== null && (
                    <div className="flex items-start gap-2">
                        <Cpu className="w-4 h-4 text-gray-400 mt-0.5" />
                        <div>
                            <p className="text-xs text-gray-600">CPU</p>
                            <p className="font-semibold text-gray-900">{worker.cpu_usage.toFixed(1)}%</p>
                        </div>
                    </div>
                )}
                {worker.memory_usage_mb !== null && (
                    <div className="flex items-start gap-2">
                        <HardDrive className="w-4 h-4 text-gray-400 mt-0.5" />
                        <div>
                            <p className="text-xs text-gray-600">Memory</p>
                            <p className="font-semibold text-gray-900">{worker.memory_usage_mb} MB</p>
                        </div>
                    </div>
                )}
            </div>

            {/* Capacity Bar */}
            <div className="mb-4">
                <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
                    <span>Job Capacity</span>
                    <span>{worker.active_jobs} / {worker.max_concurrent_jobs}</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                        className={`h-full rounded-full transition-all ${
                            capacityPct >= 80
                                ? 'bg-orange-500'
                                : capacityPct >= 60
                                ? 'bg-yellow-500'
                                : 'bg-green-500'
                        }`}
                        style={{ width: `${capacityPct}%` }}
                    />
                </div>
            </div>

            {/* Capabilities */}
            <div className="mb-4">
                <p className="text-xs text-gray-600 mb-2">Capabilities</p>
                <div className="flex flex-wrap gap-1">
                    {worker.capabilities.scraping && (
                        <span className="px-2 py-0.5 bg-purple-100 text-purple-800 rounded text-xs">
                            Scraping
                        </span>
                    )}
                    {worker.capabilities.dm && (
                        <span className="px-2 py-0.5 bg-green-100 text-green-800 rounded text-xs">
                            DM
                        </span>
                    )}
                    {worker.capabilities.orchestration && (
                        <span className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded text-xs">
                            Orchestration
                        </span>
                    )}
                    {worker.capabilities.api && (
                        <span className="px-2 py-0.5 bg-indigo-100 text-indigo-800 rounded text-xs">
                            API
                        </span>
                    )}
                    {worker.capabilities.platforms?.map((platform) => (
                        <span key={platform} className="px-2 py-0.5 bg-gray-100 text-gray-800 rounded text-xs capitalize">
                            {platform}
                        </span>
                    ))}
                </div>
            </div>

            {/* Heartbeat */}
            <div className="flex items-center gap-2 text-xs text-gray-500">
                <Clock className="w-3 h-3" />
                <span>Last heartbeat: {new Date(worker.last_heartbeat_at).toLocaleTimeString()}</span>
                {worker.is_stale && (
                    <span className="text-orange-600 font-medium">
                        ({worker.seconds_since_heartbeat}s ago)
                    </span>
                )}
            </div>
        </div>
    );
};

export default WorkerStatusView;
