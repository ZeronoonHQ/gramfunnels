// src/components/DLQManager.tsx - Dead Letter Queue Manager

import React, { useState, useEffect } from 'react';
import {
    AlertTriangle,
    RefreshCw,
    RotateCcw,
    Clock,
    XCircle,
    CheckCircle,
    Filter,
    Search
} from 'lucide-react';
import { API_BASE_URL } from '../config/api';
import { DLQJob, DLQResponse, RetryResponse } from '../types/monitoring';

const DLQManager = () => {
    const [jobs, setJobs] = useState<DLQJob[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [statusFilter, setStatusFilter] = useState<'pending' | 'retried' | 'failed'>('pending');
    const [searchQuery, setSearchQuery] = useState('');
    const [retrying, setRetrying] = useState<Set<string>>(new Set());
    const [selectedJobs, setSelectedJobs] = useState<Set<string>>(new Set());

    useEffect(() => {
        fetchDLQJobs();
        const interval = setInterval(fetchDLQJobs, 30000); // Refresh every 30s
        return () => clearInterval(interval);
    }, [statusFilter]);

    const fetchDLQJobs = async () => {
        try {
            const response = await fetch(
                `${API_BASE_URL}/monitoring/dlq?status=${statusFilter}&limit=100`
            );
            if (!response.ok) throw new Error('Failed to fetch DLQ jobs');
            const data: DLQResponse = await response.json();
            setJobs(data.jobs);
            setError(null);
        } catch (err: any) {
            console.error('Error fetching DLQ jobs:', err);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleRetryJob = async (jobId: string, workflowId: string) => {
        try {
            setRetrying(prev => new Set(prev).add(jobId));

            const response = await fetch(
                `${API_BASE_URL}/monitoring/workflows/${workflowId}/retry`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ dlq_job_id: jobId })
                }
            );

            if (!response.ok) throw new Error('Failed to retry job');
            const result: RetryResponse = await response.json();

            // Refresh the list
            await fetchDLQJobs();

            // Show success
            alert(`Successfully retried ${result.retried} job(s)`);
        } catch (err: any) {
            console.error('Error retrying job:', err);
            alert(`Failed to retry job: ${err.message}`);
        } finally {
            setRetrying(prev => {
                const next = new Set(prev);
                next.delete(jobId);
                return next;
            });
        }
    };

    const handleRetrySelected = async () => {
        if (selectedJobs.size === 0) {
            alert('No jobs selected');
            return;
        }

        if (!confirm(`Retry ${selectedJobs.size} selected job(s)?`)) {
            return;
        }

        for (const jobId of selectedJobs) {
            const job = jobs.find(j => j.id === jobId);
            if (job) {
                await handleRetryJob(job.id, job.workflow_id);
            }
        }

        setSelectedJobs(new Set());
    };

    const toggleJobSelection = (jobId: string) => {
        setSelectedJobs(prev => {
            const next = new Set(prev);
            if (next.has(jobId)) {
                next.delete(jobId);
            } else {
                next.add(jobId);
            }
            return next;
        });
    };

    const toggleSelectAll = () => {
        if (selectedJobs.size === filteredJobs.length) {
            setSelectedJobs(new Set());
        } else {
            setSelectedJobs(new Set(filteredJobs.map(j => j.id)));
        }
    };

    const filteredJobs = jobs.filter(job => {
        const matchesSearch =
            job.workflow_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
            job.job_type.toLowerCase().includes(searchQuery.toLowerCase()) ||
            job.last_error?.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesSearch;
    });

    if (loading) {
        return (
            <div className="flex items-center justify-center py-12">
                <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <AlertTriangle className="w-6 h-6 text-orange-600" />
                    <div>
                        <h2 className="text-xl font-semibold text-gray-900">Dead Letter Queue</h2>
                        <p className="text-sm text-gray-500">Manage failed jobs and retry operations</p>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    {selectedJobs.size > 0 && (
                        <button
                            onClick={handleRetrySelected}
                            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                        >
                            <RotateCcw className="w-4 h-4" />
                            Retry Selected ({selectedJobs.size})
                        </button>
                    )}
                    <button
                        onClick={fetchDLQJobs}
                        className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                    >
                        <RefreshCw className="w-4 h-4" />
                        Refresh
                    </button>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
                <div className="flex flex-col sm:flex-row gap-4">
                    <div className="flex-1 relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search by workflow ID, job type, or error..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                    </div>
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value as any)}
                        className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    >
                        <option value="pending">Pending</option>
                        <option value="retried">Retried</option>
                        <option value="failed">Failed</option>
                    </select>
                </div>
            </div>

            {/* Jobs List */}
            {error ? (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
                    <AlertTriangle className="w-5 h-5 inline mr-2" />
                    {error}
                </div>
            ) : filteredJobs.length === 0 ? (
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12 text-center">
                    <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">No {statusFilter} jobs</h3>
                    <p className="text-gray-600">All jobs are running smoothly!</p>
                </div>
            ) : (
                <div className="bg-white rounded-lg shadow-sm border border-gray-200">
                    {/* Select All Header */}
                    {statusFilter === 'pending' && (
                        <div className="border-b border-gray-200 p-4">
                            <label className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={selectedJobs.size === filteredJobs.length && filteredJobs.length > 0}
                                    onChange={toggleSelectAll}
                                    className="w-4 h-4 text-blue-600 rounded"
                                />
                                <span className="text-sm text-gray-600">Select All</span>
                            </label>
                        </div>
                    )}

                    {/* Jobs List */}
                    <div className="divide-y divide-gray-200">
                        {filteredJobs.map((job) => (
                            <DLQJobCard
                                key={job.id}
                                job={job}
                                onRetry={() => handleRetryJob(job.id, job.workflow_id)}
                                isRetrying={retrying.has(job.id)}
                                isSelected={selectedJobs.has(job.id)}
                                onToggleSelect={() => toggleJobSelection(job.id)}
                                showCheckbox={statusFilter === 'pending'}
                            />
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

// DLQ Job Card Component
interface DLQJobCardProps {
    job: DLQJob;
    onRetry: () => void;
    isRetrying: boolean;
    isSelected: boolean;
    onToggleSelect: () => void;
    showCheckbox: boolean;
}

const DLQJobCard: React.FC<DLQJobCardProps> = ({
    job,
    onRetry,
    isRetrying,
    isSelected,
    onToggleSelect,
    showCheckbox
}) => {
    const getStatusBadge = (status: string) => {
        const colors: Record<string, string> = {
            pending: 'bg-yellow-100 text-yellow-800 border-yellow-200',
            retried: 'bg-blue-100 text-blue-800 border-blue-200',
            failed: 'bg-red-100 text-red-800 border-red-200'
        };
        return colors[status] || colors.pending;
    };

    const getJobTypeBadge = (jobType: string) => {
        const colors: Record<string, string> = {
            scraping: 'bg-purple-100 text-purple-800',
            dm: 'bg-green-100 text-green-800',
            other: 'bg-gray-100 text-gray-800'
        };
        return colors[jobType] || colors.other;
    };

    return (
        <div className="p-4 hover:bg-gray-50 transition-colors">
            <div className="flex items-start gap-4">
                {showCheckbox && (
                    <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={onToggleSelect}
                        className="mt-1 w-4 h-4 text-blue-600 rounded"
                    />
                )}

                <div className="flex-1 min-w-0">
                    {/* Header */}
                    <div className="flex items-center gap-3 mb-2">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${getJobTypeBadge(job.job_type)}`}>
                            {job.job_type}
                        </span>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getStatusBadge(job.retry_status)}`}>
                            {job.retry_status}
                        </span>
                        <span className="text-xs text-gray-500">
                            Failure Count: {job.failure_count}
                        </span>
                    </div>

                    {/* Workflow ID */}
                    <div className="text-sm text-gray-600 mb-2">
                        <span className="font-medium">Workflow:</span> {job.workflow_id}
                    </div>

                    {/* Error Message */}
                    <div className="bg-red-50 border border-red-100 rounded p-2 mb-2">
                        <p className="text-sm text-red-800 font-mono break-words">{job.last_error}</p>
                    </div>

                    {/* Timestamps */}
                    <div className="flex items-center gap-4 text-xs text-gray-500">
                        <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            Created: {new Date(job.created_at).toLocaleString()}
                        </span>
                        <span>Updated: {new Date(job.updated_at).toLocaleString()}</span>
                    </div>
                </div>

                {/* Actions */}
                {job.retry_status === 'pending' && (
                    <button
                        onClick={onRetry}
                        disabled={isRetrying}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
                    >
                        <RotateCcw className={`w-4 h-4 ${isRetrying ? 'animate-spin' : ''}`} />
                        {isRetrying ? 'Retrying...' : 'Retry'}
                    </button>
                )}
            </div>
        </div>
    );
};

export default DLQManager;
