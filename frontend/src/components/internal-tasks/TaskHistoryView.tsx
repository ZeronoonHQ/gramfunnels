import React, { useState, useEffect } from 'react';
import { Calendar, Clock, ChevronDown, ChevronRight, Loader2, CheckCircle2, X } from 'lucide-react';
import type { InternalTaskCompletion } from '../../types/internalTasks.v2';
import { getCompletions } from '../../utils/internalTasksApi.v2';

export const TaskHistoryView: React.FC = () => {
    const [completions, setCompletions] = useState<InternalTaskCompletion[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());
    const [dateRange, setDateRange] = useState<'week' | 'month' | 'all'>('week');

    const loadCompletions = async () => {
        setIsLoading(true);
        setError(null);

        try {
            const today = new Date();
            let startDate: string | undefined;

            if (dateRange === 'week') {
                const weekAgo = new Date(today);
                weekAgo.setDate(weekAgo.getDate() - 7);
                startDate = weekAgo.toISOString().split('T')[0];
            } else if (dateRange === 'month') {
                const monthAgo = new Date(today);
                monthAgo.setMonth(monthAgo.getMonth() - 1);
                startDate = monthAgo.toISOString().split('T')[0];
            }

            const data = await getCompletions({
                start_date: startDate,
                limit: 100
            });

            setCompletions(data);
        } catch (err) {
            console.error('[TaskHistoryView] Error loading completions:', err);
            setError('Failed to load completion history');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadCompletions();
    }, [dateRange]);

    const handleToggleExpand = (taskId: string) => {
        const newExpanded = new Set(expandedTasks);
        if (newExpanded.has(taskId)) {
            newExpanded.delete(taskId);
        } else {
            newExpanded.add(taskId);
        }
        setExpandedTasks(newExpanded);
    };

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });
    };

    const formatTime = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
        });
    };

    // Group completions by date
    const groupedCompletions = completions.reduce((acc, completion) => {
        const date = completion.completedAt.split('T')[0];
        if (!acc[date]) {
            acc[date] = [];
        }
        acc[date].push(completion);
        return acc;
    }, {} as Record<string, InternalTaskCompletion[]>);

    const sortedDates = Object.keys(groupedCompletions).sort((a, b) => b.localeCompare(a));

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 text-[#0D47A1] animate-spin" />
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-[#1A1A1A] border-2 border-[#F44336] rounded-xl p-6 text-center">
                <p className="text-[#F44336] font-medium">{error}</p>
                <button
                    onClick={loadCompletions}
                    className="mt-4 px-6 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg font-medium transition-all duration-300"
                >
                    Retry
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Filter Bar */}
            <div className="bg-[#1A1A1A] rounded-xl p-4 border-2 border-[#2A2A2A]">
                <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-[#F5F5F5]">
                        Completion History
                    </h3>
                    <div className="flex gap-2">
                        <button
                            onClick={() => setDateRange('week')}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${
                                dateRange === 'week'
                                    ? 'bg-[#0D47A1] text-white'
                                    : 'bg-[#121212] text-[#808080] hover:text-[#F5F5F5]'
                            }`}
                        >
                            Last 7 days
                        </button>
                        <button
                            onClick={() => setDateRange('month')}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${
                                dateRange === 'month'
                                    ? 'bg-[#0D47A1] text-white'
                                    : 'bg-[#121212] text-[#808080] hover:text-[#F5F5F5]'
                            }`}
                        >
                            Last 30 days
                        </button>
                        <button
                            onClick={() => setDateRange('all')}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${
                                dateRange === 'all'
                                    ? 'bg-[#0D47A1] text-white'
                                    : 'bg-[#121212] text-[#808080] hover:text-[#F5F5F5]'
                            }`}
                        >
                            All time
                        </button>
                    </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-4 mt-4">
                    <div className="bg-[#121212] rounded-lg p-4">
                        <div className="text-2xl font-bold text-[#00C853]">{completions.length}</div>
                        <div className="text-[#808080] text-sm mt-1">Tasks Completed</div>
                    </div>
                    <div className="bg-[#121212] rounded-lg p-4">
                        <div className="text-2xl font-bold text-[#0D47A1]">
                            {completions.filter(c => c.taskType === 'one_time').length}
                        </div>
                        <div className="text-[#808080] text-sm mt-1">One-Time</div>
                    </div>
                    <div className="bg-[#121212] rounded-lg p-4">
                        <div className="text-2xl font-bold text-[#0D47A1]">
                            {completions.filter(c => c.taskType === 'recurring_daily').length}
                        </div>
                        <div className="text-[#808080] text-sm mt-1">Recurring</div>
                    </div>
                </div>
            </div>

            {/* Completions List */}
            {sortedDates.length === 0 ? (
                <div className="text-center py-12">
                    <CheckCircle2 className="w-16 h-16 text-[#808080] mx-auto mb-4" />
                    <p className="text-[#808080] text-lg">No completed tasks in this period</p>
                    <p className="text-[#606060] text-sm mt-2">
                        Complete some tasks to see them here
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {sortedDates.map(date => {
                        const tasksForDate = groupedCompletions[date];
                        const dateObj = new Date(date);
                        const isToday = date === new Date().toISOString().split('T')[0];
                        const isYesterday = (() => {
                            const yesterday = new Date();
                            yesterday.setDate(yesterday.getDate() - 1);
                            return date === yesterday.toISOString().split('T')[0];
                        })();

                        return (
                            <div key={date} className="space-y-2">
                                {/* Date Header */}
                                <div className="flex items-center gap-3 px-2">
                                    <Calendar className="w-5 h-5 text-[#0D47A1]" />
                                    <h3 className="text-lg font-semibold text-[#F5F5F5]">
                                        {isToday ? 'Today' : isYesterday ? 'Yesterday' : formatDate(date)}
                                    </h3>
                                    <span className="text-[#808080] text-sm">
                                        {tasksForDate.length} {tasksForDate.length === 1 ? 'task' : 'tasks'}
                                    </span>
                                </div>

                                {/* Tasks for this date */}
                                <div className="space-y-2">
                                    {tasksForDate.map(completion => {
                                        const isExpanded = expandedTasks.has(completion.id);
                                        const hasSubtasks = completion.subtasks && completion.subtasks.length > 0;

                                        return (
                                            <div
                                                key={completion.id}
                                                className="bg-[#1A1A1A] rounded-xl overflow-hidden transition-all duration-300"
                                            >
                                                <div className="flex items-start gap-4 p-4">
                                                    {/* Expand Button */}
                                                    {hasSubtasks && (
                                                        <button
                                                            onClick={() => handleToggleExpand(completion.id)}
                                                            className="mt-1 text-[#808080] hover:text-[#F5F5F5] transition-colors duration-200 flex-shrink-0"
                                                        >
                                                            {isExpanded ? (
                                                                <ChevronDown className="w-5 h-5" />
                                                            ) : (
                                                                <ChevronRight className="w-5 h-5" />
                                                            )}
                                                        </button>
                                                    )}

                                                    {/* Checkmark or Skip Icon */}
                                                    <div className={`mt-1 flex-shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center ${
                                                        completion.wasSkipped
                                                            ? 'bg-[#FF9800] border-[#FF9800]'
                                                            : 'bg-[#00C853] border-[#00C853]'
                                                    }`}>
                                                        {completion.wasSkipped ? (
                                                            <X className="w-4 h-4 text-white" strokeWidth={3} />
                                                        ) : (
                                                            <svg
                                                                className="w-full h-full text-white"
                                                                viewBox="0 0 20 20"
                                                                fill="none"
                                                                stroke="currentColor"
                                                                strokeWidth="3"
                                                            >
                                                                <polyline points="4,10 8,14 16,6" />
                                                            </svg>
                                                        )}
                                                    </div>

                                                    {/* Task Content */}
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-start justify-between gap-4">
                                                            <div className="flex-1 min-w-0">
                                                                <h4 className="text-[#F5F5F5] font-medium">
                                                                    {completion.title}
                                                                </h4>
                                                                {completion.wasSkipped && completion.skipReason && (
                                                                    <p className="text-[#FF9800] text-sm mt-1">
                                                                        Skipped: {completion.skipReason}
                                                                    </p>
                                                                )}
                                                                {!completion.wasSkipped && completion.notes && (
                                                                    <p className="text-[#B0B0B0] text-sm mt-1">
                                                                        {completion.notes}
                                                                    </p>
                                                                )}
                                                                <div className="flex items-center gap-3 mt-2">
                                                                    <div className="flex items-center gap-1 text-[#808080] text-xs">
                                                                        <Clock className="w-3 h-3" />
                                                                        {formatTime(completion.completedAt)}
                                                                    </div>
                                                                    <span
                                                                        className={`px-2 py-0.5 rounded text-xs font-medium ${
                                                                            completion.taskType === 'one_time'
                                                                                ? 'bg-[#0D47A1] bg-opacity-20 text-[#0D47A1]'
                                                                                : 'bg-[#9C27B0] bg-opacity-20 text-[#9C27B0]'
                                                                        }`}
                                                                    >
                                                                        {completion.taskType === 'one_time'
                                                                            ? 'One-time'
                                                                            : 'Recurring'}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Subtasks (Expanded) */}
                                                {isExpanded && hasSubtasks && (
                                                    <div className="px-4 pb-4 pl-16 space-y-2">
                                                        {completion.subtasks.map((subtask, index) => (
                                                            <div
                                                                key={index}
                                                                className="flex items-start gap-3 py-2 px-2"
                                                            >
                                                                <div
                                                                    className={`mt-0.5 flex-shrink-0 w-4 h-4 rounded border-2 flex items-center justify-center ${
                                                                        subtask.status === 'completed'
                                                                            ? 'bg-[#00C853] border-[#00C853]'
                                                                            : 'bg-[#0A0A0A] border-[#2A2A2A]'
                                                                    }`}
                                                                >
                                                                    {subtask.status === 'completed' && (
                                                                        <svg
                                                                            className="w-full h-full text-white"
                                                                            viewBox="0 0 16 16"
                                                                            fill="none"
                                                                            stroke="currentColor"
                                                                            strokeWidth="3"
                                                                        >
                                                                            <polyline points="3,8 6,11 13,4" />
                                                                        </svg>
                                                                    )}
                                                                </div>
                                                                <div className="flex-1 min-w-0">
                                                                    <p
                                                                        className={`text-sm ${
                                                                            subtask.status === 'completed'
                                                                                ? 'text-[#F5F5F5]'
                                                                                : 'text-[#808080]'
                                                                        }`}
                                                                    >
                                                                        {subtask.title}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default TaskHistoryView;
