import React, { useState, useEffect } from 'react';
import { CheckSquare, History, Loader2, Activity } from 'lucide-react';
import AITaskInput from '../components/internal-tasks/AITaskInput';
import UnifiedTaskList from '../components/internal-tasks/UnifiedTaskList';
import TaskHistoryView from '../components/internal-tasks/TaskHistoryView';
import DaytrackTab from '../components/internal-tasks/DaytrackTab';
import { getDailyView } from '../utils/internalTasksApi.v2';
import type { DailyTasksView } from '../types/internalTasks.v2';

type ViewMode = 'tasks' | 'history' | 'daytrack';

const InternalTasksPage: React.FC = () => {
    const [viewMode, setViewMode] = useState<ViewMode>('tasks');
    const [dailyView, setDailyView] = useState<DailyTasksView | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const loadDailyView = async () => {
        setIsLoading(true);
        setError(null);
        try {
            const view = await getDailyView();
            setDailyView(view);
        } catch (err) {
            console.error('[InternalTasksPage] Error loading daily view:', err);
            setError('Failed to load tasks');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadDailyView();
    }, []);

    const handleTasksChange = () => {
        loadDailyView();
    };

    return (
        <div className="min-h-screen bg-[#121212] text-[#F5F5F5]">
            {/* Header */}
            <div className="border-b border-[#2A2A2A] bg-[#1A1A1A]">
                <div className="max-w-6xl mx-auto px-6 py-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <h1 className="text-3xl font-bold text-[#F5F5F5]">Daily Tasks</h1>
                            <p className="text-[#B0B0B0] mt-2">
                                Track your daily tasks - check them off and add notes for accountability
                            </p>
                        </div>

                        {/* Stats */}
                        {dailyView && (
                            <div className="flex gap-6">
                                <div className="text-center">
                                    <div className="text-2xl font-bold text-[#00C853]">{dailyView.completedToday}</div>
                                    <div className="text-[#808080] text-sm">Completed Today</div>
                                </div>
                                <div className="text-center">
                                    <div className="text-2xl font-bold text-[#0D47A1]">{dailyView.pendingToday}</div>
                                    <div className="text-[#808080] text-sm">Pending</div>
                                </div>
                                <div className="text-center">
                                    <div className="text-2xl font-bold text-[#F5F5F5]">{dailyView.totalTasks}</div>
                                    <div className="text-[#808080] text-sm">Total</div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* View Mode Tabs */}
                    <div className="flex gap-2 mt-6">
                        <button
                            onClick={() => setViewMode('tasks')}
                            className={`px-4 py-2 rounded-lg font-medium transition-all duration-300 flex items-center gap-2 ${
                                viewMode === 'tasks'
                                    ? 'bg-[#0D47A1] text-white'
                                    : 'bg-[#121212] text-[#808080] hover:text-[#F5F5F5]'
                            }`}
                        >
                            <CheckSquare className="w-5 h-5" />
                            Tasks
                        </button>
                        <button
                            onClick={() => setViewMode('history')}
                            className={`px-4 py-2 rounded-lg font-medium transition-all duration-300 flex items-center gap-2 ${
                                viewMode === 'history'
                                    ? 'bg-[#0D47A1] text-white'
                                    : 'bg-[#121212] text-[#808080] hover:text-[#F5F5F5]'
                            }`}
                        >
                            <History className="w-5 h-5" />
                            History
                        </button>
                        <button
                            onClick={() => setViewMode('daytrack')}
                            className={`px-4 py-2 rounded-lg font-medium transition-all duration-300 flex items-center gap-2 ${
                                viewMode === 'daytrack'
                                    ? 'bg-[#0D47A1] text-white'
                                    : 'bg-[#121212] text-[#808080] hover:text-[#F5F5F5]'
                            }`}
                        >
                            <Activity className="w-5 h-5" />
                            Daytrack
                        </button>
                    </div>
                </div>
            </div>

            {/* Content */}
            <div className="max-w-6xl mx-auto px-6 py-8">
                {/* Tasks View */}
                {viewMode === 'tasks' && (
                    <div className="space-y-8">
                        {/* AI Task Input */}
                        <div className="bg-[#1A1A1A] rounded-2xl p-6 border-2 border-[#2A2A2A]">
                            <h2 className="text-xl font-semibold mb-4">Add New Task</h2>
                            <AITaskInput onTaskCreated={handleTasksChange} />
                        </div>

                        {/* Loading State */}
                        {isLoading && (
                            <div className="flex items-center justify-center py-12">
                                <Loader2 className="w-8 h-8 text-[#0D47A1] animate-spin" />
                            </div>
                        )}

                        {/* Error State */}
                        {error && (
                            <div className="bg-[#1A1A1A] border-2 border-[#F44336] rounded-xl p-6 text-center">
                                <p className="text-[#F44336] font-medium">{error}</p>
                                <button
                                    onClick={loadDailyView}
                                    className="mt-4 px-6 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg font-medium transition-all duration-300"
                                >
                                    Retry
                                </button>
                            </div>
                        )}

                        {/* Unified Task List */}
                        {!isLoading && !error && dailyView && (
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <h2 className="text-xl font-semibold">Your Tasks</h2>
                                    <div className="flex items-center gap-3 text-sm">
                                        <span className="text-[#808080]">
                                            {dailyView.tasks.filter(t => t.completedToday).length} done
                                        </span>
                                        <span className="text-[#606060]">•</span>
                                        <span className="text-[#808080]">
                                            {dailyView.tasks.filter(t => !t.completedToday).length} remaining
                                        </span>
                                    </div>
                                </div>
                                <UnifiedTaskList
                                    tasks={dailyView.tasks}
                                    onTasksChange={handleTasksChange}
                                />
                            </div>
                        )}
                    </div>
                )}

                {/* History View */}
                {viewMode === 'history' && (
                    <TaskHistoryView />
                )}

                {/* Daytrack View */}
                {viewMode === 'daytrack' && (
                    <DaytrackTab />
                )}
            </div>
        </div>
    );
};

export default InternalTasksPage;
