import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Trash2, Loader2 } from 'lucide-react';
import type { InternalTask, InternalTaskSubtask } from '../../types/internalTasks';
import { toggleTaskCompletion, toggleSubtaskCompletion, getSubtasks, deleteTask } from '../../utils/internalTasksApi';

interface TaskListProps {
    tasks: InternalTask[];
    onTasksChange: () => void;
    showCompleted?: boolean;
}

export const TaskList: React.FC<TaskListProps> = ({ tasks, onTasksChange, showCompleted = false }) => {
    const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());
    const [subtasksCache, setSubtasksCache] = useState<Record<string, InternalTaskSubtask[]>>({});
    const [loadingSubtasks, setLoadingSubtasks] = useState<Set<string>>(new Set());
    const [togglingTasks, setTogglingTasks] = useState<Set<string>>(new Set());
    const [deletingTasks, setDeletingTasks] = useState<Set<string>>(new Set());

    const filteredTasks = showCompleted
        ? tasks
        : tasks.filter(t => t.status !== 'completed');

    const handleToggleTask = async (taskId: string) => {
        setTogglingTasks(prev => new Set(prev).add(taskId));
        try {
            await toggleTaskCompletion(taskId);
            onTasksChange();
        } catch (error) {
            console.error('[TaskList] Error toggling task:', error);
        } finally {
            setTogglingTasks(prev => {
                const newSet = new Set(prev);
                newSet.delete(taskId);
                return newSet;
            });
        }
    };

    const handleToggleSubtask = async (subtaskId: string) => {
        setTogglingTasks(prev => new Set(prev).add(subtaskId));
        try {
            await toggleSubtaskCompletion(subtaskId);
            // Refresh subtasks cache for parent task
            const parentTaskId = Object.keys(subtasksCache).find(taskId =>
                subtasksCache[taskId].some(s => s.id === subtaskId)
            );
            if (parentTaskId) {
                const updatedSubtasks = await getSubtasks(parentTaskId);
                setSubtasksCache(prev => ({ ...prev, [parentTaskId]: updatedSubtasks }));
            }
        } catch (error) {
            console.error('[TaskList] Error toggling subtask:', error);
        } finally {
            setTogglingTasks(prev => {
                const newSet = new Set(prev);
                newSet.delete(subtaskId);
                return newSet;
            });
        }
    };

    const handleToggleExpand = async (taskId: string) => {
        const newExpanded = new Set(expandedTasks);

        if (newExpanded.has(taskId)) {
            newExpanded.delete(taskId);
            setExpandedTasks(newExpanded);
        } else {
            newExpanded.add(taskId);
            setExpandedTasks(newExpanded);

            // Load subtasks if not cached
            if (!subtasksCache[taskId]) {
                setLoadingSubtasks(prev => new Set(prev).add(taskId));
                try {
                    const subtasks = await getSubtasks(taskId);
                    setSubtasksCache(prev => ({ ...prev, [taskId]: subtasks }));
                } catch (error) {
                    console.error('[TaskList] Error loading subtasks:', error);
                } finally {
                    setLoadingSubtasks(prev => {
                        const newSet = new Set(prev);
                        newSet.delete(taskId);
                        return newSet;
                    });
                }
            }
        }
    };

    const handleDeleteTask = async (taskId: string, e: React.MouseEvent) => {
        e.stopPropagation();

        if (!confirm('Are you sure you want to delete this task?')) {
            return;
        }

        setDeletingTasks(prev => new Set(prev).add(taskId));
        try {
            await deleteTask(taskId);
            onTasksChange();
        } catch (error) {
            console.error('[TaskList] Error deleting task:', error);
        } finally {
            setDeletingTasks(prev => {
                const newSet = new Set(prev);
                newSet.delete(taskId);
                return newSet;
            });
        }
    };

    if (filteredTasks.length === 0) {
        return (
            <div className="text-center py-12">
                <p className="text-[#808080] text-lg">No tasks yet</p>
                <p className="text-[#606060] text-sm mt-2">
                    {showCompleted ? 'Complete some tasks to see them here' : 'Add your first task above'}
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-2">
            {filteredTasks.map((task) => {
                const isExpanded = expandedTasks.has(task.id);
                const subtasks = subtasksCache[task.id] || [];
                const hasSubtasks = task.isRecurring || subtasks.length > 0;
                const isLoading = loadingSubtasks.has(task.id);
                const isToggling = togglingTasks.has(task.id);
                const isDeleting = deletingTasks.has(task.id);
                const isCompleted = task.status === 'completed';

                return (
                    <div key={task.id} className="bg-[#1A1A1A] rounded-xl overflow-hidden transition-all duration-300">
                        {/* Main Task Row */}
                        <div className="flex items-start gap-4 p-4 hover:bg-[#1E1E1E] transition-colors duration-200">
                            {/* Expand Button */}
                            {hasSubtasks && (
                                <button
                                    onClick={() => handleToggleExpand(task.id)}
                                    className="mt-1 text-[#808080] hover:text-[#F5F5F5] transition-colors duration-200 flex-shrink-0"
                                >
                                    {isExpanded ? (
                                        <ChevronDown className="w-5 h-5" />
                                    ) : (
                                        <ChevronRight className="w-5 h-5" />
                                    )}
                                </button>
                            )}

                            {/* Checkbox */}
                            <button
                                onClick={() => handleToggleTask(task.id)}
                                disabled={isToggling}
                                className={`mt-1 flex-shrink-0 w-5 h-5 rounded border-2 transition-all duration-150 ${
                                    !hasSubtasks ? '' : 'ml-0'
                                } ${
                                    isCompleted
                                        ? 'bg-[#0D47A1] border-[#0D47A1]'
                                        : 'bg-[#0A0A0A] border-[#2A2A2A] hover:border-[#0D47A1]'
                                }`}
                            >
                                {isToggling ? (
                                    <Loader2 className="w-4 h-4 text-white animate-spin" />
                                ) : isCompleted ? (
                                    <svg
                                        className="w-full h-full text-white"
                                        viewBox="0 0 20 20"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="3"
                                    >
                                        <polyline points="4,10 8,14 16,6" />
                                    </svg>
                                ) : null}
                            </button>

                            {/* Task Content */}
                            <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex-1 min-w-0">
                                        <h3
                                            className={`text-[#F5F5F5] font-medium transition-all duration-200 ${
                                                isCompleted ? 'line-through opacity-50' : ''
                                            }`}
                                        >
                                            {task.title}
                                        </h3>
                                        {task.notes && (
                                            <p className={`text-[#B0B0B0] text-sm mt-1 ${isCompleted ? 'opacity-50' : ''}`}>
                                                {task.notes}
                                            </p>
                                        )}
                                        {task.isRecurring && (
                                            <span className="inline-block mt-2 px-2 py-1 bg-[#0D47A1] bg-opacity-20 text-[#0D47A1] text-xs font-medium rounded">
                                                Recurring
                                            </span>
                                        )}
                                    </div>

                                    {/* Delete Button */}
                                    <button
                                        onClick={(e) => handleDeleteTask(task.id, e)}
                                        disabled={isDeleting}
                                        className="text-[#808080] hover:text-[#F44336] transition-colors duration-200 flex-shrink-0"
                                    >
                                        {isDeleting ? (
                                            <Loader2 className="w-5 h-5 animate-spin" />
                                        ) : (
                                            <Trash2 className="w-5 h-5" />
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Subtasks (Expanded) */}
                        {isExpanded && hasSubtasks && (
                            <div className="px-4 pb-4 pl-16 space-y-2">
                                {isLoading ? (
                                    <div className="flex items-center gap-2 text-[#808080] py-2">
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span className="text-sm">Loading subtasks...</span>
                                    </div>
                                ) : subtasks.length === 0 ? (
                                    <p className="text-[#808080] text-sm py-2">No subtasks</p>
                                ) : (
                                    subtasks.map((subtask) => {
                                        const isSubtaskCompleted = subtask.status === 'completed';
                                        const isSubtaskToggling = togglingTasks.has(subtask.id);

                                        return (
                                            <div
                                                key={subtask.id}
                                                className="flex items-start gap-3 py-2 hover:bg-[#121212] rounded-lg px-2 -mx-2 transition-colors duration-200"
                                            >
                                                <button
                                                    onClick={() => handleToggleSubtask(subtask.id)}
                                                    disabled={isSubtaskToggling}
                                                    className={`mt-0.5 flex-shrink-0 w-4 h-4 rounded border-2 transition-all duration-150 ${
                                                        isSubtaskCompleted
                                                            ? 'bg-[#0D47A1] border-[#0D47A1]'
                                                            : 'bg-[#0A0A0A] border-[#2A2A2A] hover:border-[#0D47A1]'
                                                    }`}
                                                >
                                                    {isSubtaskToggling ? (
                                                        <Loader2 className="w-3 h-3 text-white animate-spin" />
                                                    ) : isSubtaskCompleted ? (
                                                        <svg
                                                            className="w-full h-full text-white"
                                                            viewBox="0 0 16 16"
                                                            fill="none"
                                                            stroke="currentColor"
                                                            strokeWidth="3"
                                                        >
                                                            <polyline points="3,8 6,11 13,4" />
                                                        </svg>
                                                    ) : null}
                                                </button>
                                                <div className="flex-1 min-w-0">
                                                    <p
                                                        className={`text-[#F5F5F5] text-sm transition-all duration-200 ${
                                                            isSubtaskCompleted ? 'line-through opacity-50' : ''
                                                        }`}
                                                    >
                                                        {subtask.title}
                                                    </p>
                                                    {subtask.notes && (
                                                        <p
                                                            className={`text-[#B0B0B0] text-xs mt-1 ${
                                                                isSubtaskCompleted ? 'opacity-50' : ''
                                                            }`}
                                                        >
                                                            {subtask.notes}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
};

export default TaskList;
