import React, { useState, useEffect } from 'react';
import {
    Calendar,
    Clock,
    Play,
    Pause,
    Square,
    Plus,
    Edit3,
    Trash2,
    Eye,
    RefreshCw,
    Settings,
    Users,
    MessageSquare,
    Target,
    Activity,
    AlertTriangle,
    CheckCircle,
    XCircle,
    Timer,
    Zap,
    BarChart3,
    Filter,
    Search,
    MoreHorizontal,
    ArrowRight,
    ArrowUp,
    ArrowDown,
    Shuffle,
    Copy
} from 'lucide-react';
import { supabase } from '../lib/supabase';

import { API_BASE_URL } from '../config/api';

interface ScheduledTask {
    id: string;
    type: 'campaign_launch' | 'message_batch' | 'lead_scraping' | 'follow_up' | 'warmup_activity';
    campaign_id?: string;
    campaign_name?: string;
    account_id: string;
    account_username: string;
    platform: string;
    status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
    scheduled_time: string;
    execute_time?: string;
    completed_time?: string;
    priority: 'low' | 'medium' | 'high' | 'critical';
    recurring: boolean;
    recurrence_pattern?: string;
    retry_count: number;
    max_retries: number;
    error_message?: string;
    metadata?: {
        batch_size?: number;
        message_count?: number;
        target_count?: number;
        delay_between?: number;
    };
}

interface QueueStats {
    total_tasks: number;
    pending_tasks: number;
    running_tasks: number;
    completed_tasks: number;
    failed_tasks: number;
    avg_completion_time: number;
    queue_health_score: number;
    next_execution: string;
}

interface AccountQueue {
    account_id: string;
    account_username: string;
    platform: string;
    daily_limit: number;
    used_today: number;
    remaining_today: number;
    queue_length: number;
    estimated_completion: string;
    status: 'active' | 'paused' | 'limited' | 'error';
    last_activity?: string;
    warmup_phase?: string;
}

const ScheduleManager = () => {
    const [scheduledTasks, setScheduledTasks] = useState<ScheduledTask[]>([]);
    const [accountQueues, setAccountQueues] = useState<AccountQueue[]>([]);
    const [queueStats, setQueueStats] = useState<QueueStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [selectedTask, setSelectedTask] = useState<ScheduledTask | null>(null);
    const [showTaskDetails, setShowTaskDetails] = useState(false);
    const [showNewTask, setShowNewTask] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [typeFilter, setTypeFilter] = useState('all');
    const [platformFilter, setPlatformFilter] = useState('all');
    const [showActions, setShowActions] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);
    const [activeTab, setActiveTab] = useState<'schedule' | 'queue' | 'settings'>('schedule');

    useEffect(() => {
        fetchData();
        // Auto-refresh every 30 seconds
        const interval = setInterval(fetchData, 30000);
        return () => clearInterval(interval);
    }, []);

    const fetchData = async () => {
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            const headers = {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            };

            const [tasksRes, queuesRes, statsRes] = await Promise.all([
                fetch(`${API_BASE_URL}/schedule/tasks`, { headers }),
                fetch(`${API_BASE_URL}/schedule/queues`, { headers }),
                fetch(`${API_BASE_URL}/schedule/stats`, { headers })
            ]);

            if (tasksRes.ok) {
                const tasksData = await tasksRes.json();
                setScheduledTasks(tasksData);
            }

            if (queuesRes.ok) {
                const queuesData = await queuesRes.json();
                setAccountQueues(queuesData);
            }

            if (statsRes.ok) {
                const statsData = await statsRes.json();
                setQueueStats(statsData);
            }
        } catch (error) {
            console.error('Error fetching schedule data:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleTaskAction = async (taskId: string, action: 'pause' | 'resume' | 'cancel' | 'retry' | 'delete') => {
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            let endpoint = `${API_BASE_URL}/schedule/tasks/${taskId}`;
            let method = 'PATCH';
            let body: any = {};

            switch (action) {
                case 'pause':
                    body = { status: 'paused' };
                    break;
                case 'resume':
                    body = { status: 'pending' };
                    break;
                case 'cancel':
                    body = { status: 'cancelled' };
                    break;
                case 'retry':
                    endpoint = `${API_BASE_URL}/schedule/tasks/${taskId}/retry`;
                    method = 'POST';
                    body = undefined;
                    break;
                case 'delete':
                    method = 'DELETE';
                    body = undefined;
                    break;
            }

            const response = await fetch(endpoint, {
                method,
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: body ? JSON.stringify(body) : undefined
            });

            if (response.ok) {
                await fetchData();
                setShowActions(null);
            } else {
                const error = await response.json();
                alert(`Failed to ${action} task: ${error.error}`);
            }
        } catch (error) {
            console.error(`Error ${action} task:`, error);
            alert(`Failed to ${action} task. Please try again.`);
        }
    };

    const handleQueueAction = async (accountId: string, action: 'pause' | 'resume' | 'clear' | 'priority_boost') => {
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            const response = await fetch(`${API_BASE_URL}/schedule/queues/${accountId}/${action}`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                await fetchData();
            } else {
                const error = await response.json();
                alert(`Failed to ${action} queue: ${error.error}`);
            }
        } catch (error) {
            console.error(`Error ${action} queue:`, error);
            alert(`Failed to ${action} queue. Please try again.`);
        }
    };

    const handleBulkReschedule = async (taskIds: string[], newTime: string) => {
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            const response = await fetch(`${API_BASE_URL}/schedule/tasks/bulk-reschedule`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ task_ids: taskIds, scheduled_time: newTime })
            });

            if (response.ok) {
                await fetchData();
            } else {
                const error = await response.json();
                alert(`Failed to reschedule tasks: ${error.error}`);
            }
        } catch (error) {
            console.error('Error rescheduling tasks:', error);
            alert('Failed to reschedule tasks. Please try again.');
        }
    };

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'pending':
                return <Clock className="h-4 w-4 text-yellow-600" />;
            case 'running':
                return <Play className="h-4 w-4 text-blue-600" />;
            case 'completed':
                return <CheckCircle className="h-4 w-4 text-green-600" />;
            case 'failed':
                return <XCircle className="h-4 w-4 text-red-600" />;
            case 'cancelled':
                return <Square className="h-4 w-4 text-gray-600" />;
            default:
                return <Clock className="h-4 w-4 text-gray-600" />;
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'pending':
                return 'bg-yellow-100 text-yellow-800 border-yellow-200';
            case 'running':
                return 'bg-blue-100 text-blue-800 border-blue-200';
            case 'completed':
                return 'bg-green-100 text-green-800 border-green-200';
            case 'failed':
                return 'bg-red-100 text-red-800 border-red-200';
            case 'cancelled':
                return 'bg-gray-100 text-gray-800 border-gray-200';
            default:
                return 'bg-gray-100 text-gray-800 border-gray-200';
        }
    };

    const getPriorityColor = (priority: string) => {
        switch (priority) {
            case 'critical':
                return 'bg-red-600 text-white';
            case 'high':
                return 'bg-orange-600 text-white';
            case 'medium':
                return 'bg-yellow-600 text-white';
            case 'low':
                return 'bg-green-600 text-white';
            default:
                return 'bg-gray-600 text-white';
        }
    };

    const getQueueHealthColor = (score: number) => {
        if (score >= 90) return 'text-green-600';
        if (score >= 70) return 'text-yellow-600';
        return 'text-red-600';
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const formatDuration = (minutes: number) => {
        if (minutes < 60) return `${minutes}m`;
        if (minutes < 1440) return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
        return `${Math.floor(minutes / 1440)}d ${Math.floor((minutes % 1440) / 60)}h`;
    };

    const filteredTasks = scheduledTasks.filter(task => {
        const matchesSearch = task.campaign_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                             task.account_username.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesStatus = statusFilter === 'all' || task.status === statusFilter;
        const matchesType = typeFilter === 'all' || task.type === typeFilter;
        const matchesPlatform = platformFilter === 'all' || task.platform === platformFilter;
        
        return matchesSearch && matchesStatus && matchesType && matchesPlatform;
    });

    const platforms = [...new Set(scheduledTasks.map(t => t.platform))];

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Stats Overview */}
            {queueStats && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
                    <div className="bg-white p-4 rounded-lg border border-gray-200">
                        <div className="flex items-center">
                            <Calendar className="h-5 w-5 text-blue-600 mr-2" />
                            <div>
                                <p className="text-sm font-medium text-gray-600">Total Tasks</p>
                                <p className="text-xl font-bold text-gray-900">{queueStats.total_tasks}</p>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white p-4 rounded-lg border border-gray-200">
                        <div className="flex items-center">
                            <Clock className="h-5 w-5 text-yellow-600 mr-2" />
                            <div>
                                <p className="text-sm font-medium text-gray-600">Pending</p>
                                <p className="text-xl font-bold text-gray-900">{queueStats.pending_tasks}</p>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white p-4 rounded-lg border border-gray-200">
                        <div className="flex items-center">
                            <Play className="h-5 w-5 text-blue-600 mr-2" />
                            <div>
                                <p className="text-sm font-medium text-gray-600">Running</p>
                                <p className="text-xl font-bold text-gray-900">{queueStats.running_tasks}</p>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white p-4 rounded-lg border border-gray-200">
                        <div className="flex items-center">
                            <CheckCircle className="h-5 w-5 text-green-600 mr-2" />
                            <div>
                                <p className="text-sm font-medium text-gray-600">Completed</p>
                                <p className="text-xl font-bold text-gray-900">{queueStats.completed_tasks}</p>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white p-4 rounded-lg border border-gray-200">
                        <div className="flex items-center">
                            <Timer className="h-5 w-5 text-purple-600 mr-2" />
                            <div>
                                <p className="text-sm font-medium text-gray-600">Avg Time</p>
                                <p className="text-xl font-bold text-gray-900">
                                    {formatDuration(queueStats.avg_completion_time)}
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white p-4 rounded-lg border border-gray-200">
                        <div className="flex items-center">
                            <Activity className={`h-5 w-5 mr-2 ${getQueueHealthColor(queueStats.queue_health_score)}`} />
                            <div>
                                <p className="text-sm font-medium text-gray-600">Health Score</p>
                                <p className={`text-xl font-bold ${getQueueHealthColor(queueStats.queue_health_score)}`}>
                                    {queueStats.queue_health_score}%
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Tabs */}
            <div className="bg-white rounded-lg border border-gray-200">
                <div className="flex border-b border-gray-200">
                    <button
                        onClick={() => setActiveTab('schedule')}
                        className={`px-6 py-3 text-sm font-medium border-b-2 ${
                            activeTab === 'schedule'
                                ? 'border-blue-600 text-blue-600'
                                : 'border-transparent text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        <Calendar className="h-4 w-4 inline mr-2" />
                        Scheduled Tasks ({scheduledTasks.length})
                    </button>
                    <button
                        onClick={() => setActiveTab('queue')}
                        className={`px-6 py-3 text-sm font-medium border-b-2 ${
                            activeTab === 'queue'
                                ? 'border-blue-600 text-blue-600'
                                : 'border-transparent text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        <Users className="h-4 w-4 inline mr-2" />
                        Account Queues ({accountQueues.length})
                    </button>
                    <button
                        onClick={() => setActiveTab('settings')}
                        className={`px-6 py-3 text-sm font-medium border-b-2 ${
                            activeTab === 'settings'
                                ? 'border-blue-600 text-blue-600'
                                : 'border-transparent text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        <Settings className="h-4 w-4 inline mr-2" />
                        Queue Settings
                    </button>
                </div>

                {/* Filters */}
                <div className="p-6 border-b border-gray-200">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-4 md:space-y-0">
                        <div className="flex items-center space-x-4">
                            <div className="relative">
                                <Search className="h-4 w-4 absolute left-3 top-3 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder="Search tasks..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>

                            {activeTab === 'schedule' && (
                                <>
                                    <select
                                        value={statusFilter}
                                        onChange={(e) => setStatusFilter(e.target.value)}
                                        className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    >
                                        <option value="all">All Statuses</option>
                                        <option value="pending">Pending</option>
                                        <option value="running">Running</option>
                                        <option value="completed">Completed</option>
                                        <option value="failed">Failed</option>
                                        <option value="cancelled">Cancelled</option>
                                    </select>

                                    <select
                                        value={typeFilter}
                                        onChange={(e) => setTypeFilter(e.target.value)}
                                        className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    >
                                        <option value="all">All Types</option>
                                        <option value="campaign_launch">Campaign Launch</option>
                                        <option value="message_batch">Message Batch</option>
                                        <option value="lead_scraping">Lead Scraping</option>
                                        <option value="follow_up">Follow Up</option>
                                        <option value="warmup_activity">Warmup Activity</option>
                                    </select>
                                </>
                            )}

                            <select
                                value={platformFilter}
                                onChange={(e) => setPlatformFilter(e.target.value)}
                                className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            >
                                <option value="all">All Platforms</option>
                                {platforms.map(platform => (
                                    <option key={platform} value={platform}>
                                        {platform.charAt(0).toUpperCase() + platform.slice(1)}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex items-center space-x-2">
                            <button
                                onClick={fetchData}
                                disabled={refreshing}
                                className="inline-flex items-center px-3 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                            >
                                <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
                                Refresh
                            </button>

                            {activeTab === 'schedule' && (
                                <button
                                    onClick={() => setShowNewTask(true)}
                                    className="inline-flex items-center px-3 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
                                >
                                    <Plus className="h-4 w-4 mr-2" />
                                    Schedule Task
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Content */}
                {activeTab === 'schedule' ? (
                    // Scheduled Tasks
                    <div className="overflow-x-auto">
                        {filteredTasks.length === 0 ? (
                            <div className="text-center py-12">
                                <Calendar className="mx-auto h-12 w-12 text-gray-400" />
                                <h3 className="mt-2 text-sm font-medium text-gray-900">No tasks found</h3>
                                <p className="mt-1 text-sm text-gray-500">
                                    {scheduledTasks.length === 0 
                                        ? "Create your first scheduled task to get started."
                                        : "Try adjusting your search or filters."
                                    }
                                </p>
                            </div>
                        ) : (
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Task
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Type
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Status
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Priority
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Scheduled Time
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Account
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Actions
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {filteredTasks.map((task) => (
                                        <tr key={task.id} className="hover:bg-gray-50">
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div>
                                                    <div className="text-sm font-medium text-gray-900">
                                                        {task.campaign_name || `${task.type.replace('_', ' ')} task`}
                                                    </div>
                                                    <div className="text-sm text-gray-500">
                                                        {task.metadata?.batch_size && `${task.metadata.batch_size} messages`}
                                                        {task.metadata?.target_count && `${task.metadata.target_count} leads`}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                                                    {task.type.replace('_', ' ')}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStatusColor(task.status)}`}>
                                                    {getStatusIcon(task.status)}
                                                    <span className="ml-1 capitalize">{task.status}</span>
                                                </span>
                                                {task.retry_count > 0 && (
                                                    <div className="text-xs text-gray-500 mt-1">
                                                        Retry {task.retry_count}/{task.max_retries}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${getPriorityColor(task.priority)}`}>
                                                    {task.priority}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                                <div>
                                                    {formatDate(task.scheduled_time)}
                                                    {task.recurring && (
                                                        <div className="text-xs text-blue-600 flex items-center mt-1">
                                                            <RefreshCw className="h-3 w-3 mr-1" />
                                                            Recurring
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                                <div>
                                                    <div>@{task.account_username}</div>
                                                    <div className="text-xs text-gray-500 capitalize">{task.platform}</div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                                <div className="relative">
                                                    <button
                                                        onClick={() => setShowActions(showActions === task.id ? null : task.id)}
                                                        className="inline-flex items-center p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100"
                                                    >
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </button>

                                                    {showActions === task.id && (
                                                        <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg border border-gray-200 z-10">
                                                            <div className="py-1">
                                                                <button
                                                                    onClick={() => {
                                                                        setSelectedTask(task);
                                                                        setShowTaskDetails(true);
                                                                        setShowActions(null);
                                                                    }}
                                                                    className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                                                                >
                                                                    <Eye className="h-4 w-4 mr-2" />
                                                                    View Details
                                                                </button>

                                                                {task.status === 'pending' && (
                                                                    <button
                                                                        onClick={() => handleTaskAction(task.id, 'pause')}
                                                                        className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                                                                    >
                                                                        <Pause className="h-4 w-4 mr-2" />
                                                                        Pause Task
                                                                    </button>
                                                                )}

                                                                {task.status === 'paused' && (
                                                                    <button
                                                                        onClick={() => handleTaskAction(task.id, 'resume')}
                                                                        className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                                                                    >
                                                                        <Play className="h-4 w-4 mr-2" />
                                                                        Resume Task
                                                                    </button>
                                                                )}

                                                                {task.status === 'failed' && task.retry_count < task.max_retries && (
                                                                    <button
                                                                        onClick={() => handleTaskAction(task.id, 'retry')}
                                                                        className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                                                                    >
                                                                        <RefreshCw className="h-4 w-4 mr-2" />
                                                                        Retry Task
                                                                    </button>
                                                                )}

                                                                <div className="border-t border-gray-100 my-1"></div>

                                                                <button
                                                                    onClick={() => {
                                                                        if (confirm('Are you sure you want to delete this task?')) {
                                                                            handleTaskAction(task.id, 'delete');
                                                                        }
                                                                    }}
                                                                    className="flex items-center px-4 py-2 text-sm text-red-700 hover:bg-red-50 w-full text-left"
                                                                >
                                                                    <Trash2 className="h-4 w-4 mr-2" />
                                                                    Delete Task
                                                                </button>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                ) : activeTab === 'queue' ? (
                    // Account Queues
                    <div className="p-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {accountQueues.map((queue) => (
                                <div key={queue.account_id} className="border border-gray-200 rounded-lg p-6">
                                    <div className="flex items-center justify-between mb-4">
                                        <div>
                                            <h4 className="text-lg font-medium text-gray-900">
                                                @{queue.account_username}
                                            </h4>
                                            <p className="text-sm text-gray-500 capitalize">{queue.platform}</p>
                                        </div>
                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStatusColor(queue.status)}`}>
                                            {queue.status}
                                        </span>
                                    </div>

                                    <div className="space-y-3">
                                        <div className="flex justify-between items-center">
                                            <span className="text-sm text-gray-600">Daily Limit</span>
                                            <span className="text-sm font-medium text-gray-900">{queue.daily_limit}</span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-sm text-gray-600">Used Today</span>
                                            <span className="text-sm font-medium text-gray-900">{queue.used_today}</span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-sm text-gray-600">Remaining</span>
                                            <span className="text-sm font-medium text-green-600">{queue.remaining_today}</span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-sm text-gray-600">Queue Length</span>
                                            <span className="text-sm font-medium text-blue-600">{queue.queue_length}</span>
                                        </div>
                                    </div>

                                    <div className="mt-4">
                                        <div className="bg-gray-200 rounded-full h-2">
                                            <div 
                                                className="bg-blue-600 h-2 rounded-full" 
                                                style={{ width: `${(queue.used_today / queue.daily_limit) * 100}%` }}
                                            ></div>
                                        </div>
                                        <p className="text-xs text-gray-500 mt-1">
                                            {((queue.used_today / queue.daily_limit) * 100).toFixed(1)}% of daily limit used
                                        </p>
                                    </div>

                                    {queue.estimated_completion && (
                                        <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                                            <p className="text-xs text-gray-600">Est. Completion</p>
                                            <p className="text-sm font-medium text-blue-800">
                                                {formatDate(queue.estimated_completion)}
                                            </p>
                                        </div>
                                    )}

                                    {queue.warmup_phase && (
                                        <div className="mt-3">
                                            <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-yellow-100 text-yellow-800">
                                                <Zap className="h-3 w-3 mr-1" />
                                                {queue.warmup_phase} phase
                                            </span>
                                        </div>
                                    )}

                                    <div className="flex space-x-2 mt-4">
                                        {queue.status === 'active' ? (
                                            <button
                                                onClick={() => handleQueueAction(queue.account_id, 'pause')}
                                                className="flex-1 px-3 py-1 text-xs bg-yellow-600 text-white rounded hover:bg-yellow-700"
                                            >
                                                Pause
                                            </button>
                                        ) : (
                                            <button
                                                onClick={() => handleQueueAction(queue.account_id, 'resume')}
                                                className="flex-1 px-3 py-1 text-xs bg-green-600 text-white rounded hover:bg-green-700"
                                            >
                                                Resume
                                            </button>
                                        )}
                                        
                                        <button
                                            onClick={() => handleQueueAction(queue.account_id, 'priority_boost')}
                                            className="flex-1 px-3 py-1 text-xs bg-purple-600 text-white rounded hover:bg-purple-700"
                                            title="Boost queue priority"
                                        >
                                            Boost
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                ) : (
                    // Queue Settings
                    <div className="p-6">
                        <div className="max-w-2xl">
                            <h3 className="text-lg font-medium text-gray-900 mb-6">Queue Configuration</h3>
                            
                            <div className="space-y-6">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Global Queue Settings
                                    </label>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs text-gray-600 mb-1">Max Concurrent Tasks</label>
                                            <input
                                                type="number"
                                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                defaultValue="10"
                                                min="1"
                                                max="50"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs text-gray-600 mb-1">Retry Delay (minutes)</label>
                                            <input
                                                type="number"
                                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                defaultValue="15"
                                                min="1"
                                                max="1440"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Task Priorities
                                    </label>
                                    <div className="space-y-2">
                                        {['campaign_launch', 'message_batch', 'lead_scraping', 'follow_up', 'warmup_activity'].map(type => (
                                            <div key={type} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                                <span className="text-sm font-medium text-gray-900 capitalize">
                                                    {type.replace('_', ' ')}
                                                </span>
                                                <select className="px-3 py-1 border border-gray-300 rounded text-xs">
                                                    <option value="low">Low</option>
                                                    <option value="medium">Medium</option>
                                                    <option value="high">High</option>
                                                    <option value="critical">Critical</option>
                                                </select>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="flex justify-end space-x-3">
                                    <button className="px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50">
                                        Reset to Defaults
                                    </button>
                                    <button className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700">
                                        Save Settings
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Task Details Modal */}
            {showTaskDetails && selectedTask && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
                    <div className="relative top-10 mx-auto p-5 border w-full max-w-4xl shadow-lg rounded-md bg-white mb-10">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold text-gray-900">Task Details</h2>
                            <button 
                                onClick={() => setShowTaskDetails(false)} 
                                className="text-gray-400 hover:text-gray-600"
                            >
                                ×
                            </button>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            <div className="lg:col-span-2 space-y-6">
                                <div className="bg-gray-50 p-6 rounded-lg">
                                    <h3 className="text-lg font-medium text-gray-900 mb-4">Task Information</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-500">Type</label>
                                            <p className="text-sm text-gray-900 capitalize">{selectedTask.type.replace('_', ' ')}</p>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-500">Status</label>
                                            <div className="flex items-center mt-1">
                                                {getStatusIcon(selectedTask.status)}
                                                <span className="ml-1 text-sm text-gray-900 capitalize">{selectedTask.status}</span>
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-500">Priority</label>
                                            <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${getPriorityColor(selectedTask.priority)}`}>
                                                {selectedTask.priority}
                                            </span>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-500">Account</label>
                                            <p className="text-sm text-gray-900">@{selectedTask.account_username}</p>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-500">Platform</label>
                                            <p className="text-sm text-gray-900 capitalize">{selectedTask.platform}</p>
                                        </div>
                                        {selectedTask.campaign_name && (
                                            <div>
                                                <label className="block text-sm font-medium text-gray-500">Campaign</label>
                                                <p className="text-sm text-gray-900">{selectedTask.campaign_name}</p>
                                            </div>
                                        )}
                                    </div>

                                    {selectedTask.error_message && (
                                        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                                            <h4 className="text-sm font-medium text-red-900 flex items-center">
                                                <AlertTriangle className="h-4 w-4 mr-2" />
                                                Error Details
                                            </h4>
                                            <p className="text-sm text-red-800 mt-1">{selectedTask.error_message}</p>
                                        </div>
                                    )}
                                </div>

                                {selectedTask.metadata && (
                                    <div className="bg-gray-50 p-6 rounded-lg">
                                        <h3 className="text-lg font-medium text-gray-900 mb-4">Task Configuration</h3>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            {selectedTask.metadata.batch_size && (
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-500">Batch Size</label>
                                                    <p className="text-sm text-gray-900">{selectedTask.metadata.batch_size}</p>
                                                </div>
                                            )}
                                            {selectedTask.metadata.message_count && (
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-500">Message Count</label>
                                                    <p className="text-sm text-gray-900">{selectedTask.metadata.message_count}</p>
                                                </div>
                                            )}
                                            {selectedTask.metadata.target_count && (
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-500">Target Count</label>
                                                    <p className="text-sm text-gray-900">{selectedTask.metadata.target_count}</p>
                                                </div>
                                            )}
                                            {selectedTask.metadata.delay_between && (
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-500">Delay Between</label>
                                                    <p className="text-sm text-gray-900">{selectedTask.metadata.delay_between}s</p>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="space-y-6">
                                <div className="bg-blue-50 p-6 rounded-lg">
                                    <h3 className="text-lg font-medium text-gray-900 mb-4">Schedule</h3>
                                    <div className="space-y-3">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-500">Scheduled</label>
                                            <p className="text-sm text-gray-900">{formatDate(selectedTask.scheduled_time)}</p>
                                        </div>
                                        
                                        {selectedTask.execute_time && (
                                            <div>
                                                <label className="block text-sm font-medium text-gray-500">Started</label>
                                                <p className="text-sm text-gray-900">{formatDate(selectedTask.execute_time)}</p>
                                            </div>
                                        )}
                                        
                                        {selectedTask.completed_time && (
                                            <div>
                                                <label className="block text-sm font-medium text-gray-500">Completed</label>
                                                <p className="text-sm text-gray-900">{formatDate(selectedTask.completed_time)}</p>
                                            </div>
                                        )}

                                        {selectedTask.recurring && (
                                            <div>
                                                <label className="block text-sm font-medium text-gray-500">Recurrence</label>
                                                <p className="text-sm text-gray-900">{selectedTask.recurrence_pattern}</p>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="bg-gray-50 p-6 rounded-lg">
                                    <h3 className="text-lg font-medium text-gray-900 mb-4">Retry Information</h3>
                                    <div className="space-y-3">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-500">Current Attempts</label>
                                            <p className="text-sm text-gray-900">{selectedTask.retry_count}</p>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-500">Max Retries</label>
                                            <p className="text-sm text-gray-900">{selectedTask.max_retries}</p>
                                        </div>
                                        {selectedTask.retry_count < selectedTask.max_retries && selectedTask.status === 'failed' && (
                                            <button
                                                onClick={() => {
                                                    handleTaskAction(selectedTask.id, 'retry');
                                                    setShowTaskDetails(false);
                                                }}
                                                className="w-full px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                                            >
                                                Retry Now
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ScheduleManager;