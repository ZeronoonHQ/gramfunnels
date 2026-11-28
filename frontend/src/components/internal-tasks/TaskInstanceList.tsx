import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Loader2, Calendar } from 'lucide-react';
import type { InternalTaskInstance, SubtaskSnapshot } from '../../types/internalTasks';
import { updateTaskInstance } from '../../utils/internalTasksApi';

interface TaskInstanceListProps {
    instances: InternalTaskInstance[];
    onInstancesChange: () => void;
}

export const TaskInstanceList: React.FC<TaskInstanceListProps> = ({ instances, onInstancesChange }) => {
    const [expandedInstances, setExpandedInstances] = useState<Set<string>>(new Set());
    const [togglingItems, setTogglingItems] = useState<Set<string>>(new Set());

    const handleToggleInstance = async (instanceId: string, currentStatus: string) => {
        setTogglingItems(prev => new Set(prev).add(instanceId));
        try {
            const newStatus: 'pending' | 'completed' = currentStatus === 'completed' ? 'pending' : 'completed';
            await updateTaskInstance(instanceId, { status: newStatus });
            onInstancesChange();
        } catch (error) {
            console.error('[TaskInstanceList] Error toggling instance:', error);
        } finally {
            setTogglingItems(prev => {
                const newSet = new Set(prev);
                newSet.delete(instanceId);
                return newSet;
            });
        }
    };

    const handleToggleSubtask = async (instance: InternalTaskInstance, subtaskId: string) => {
        const compositeId = `${instance.id}-${subtaskId}`;
        setTogglingItems(prev => new Set(prev).add(compositeId));

        try {
            // Toggle subtask status in the JSONB array
            const updatedSubtasks = instance.subtasks.map(s =>
                s.id === subtaskId
                    ? { ...s, status: s.status === 'completed' ? 'pending' : 'completed' as 'pending' | 'completed' }
                    : s
            );

            await updateTaskInstance(instance.id, {
                status: instance.status,
                subtasks: updatedSubtasks
            });

            onInstancesChange();
        } catch (error) {
            console.error('[TaskInstanceList] Error toggling subtask:', error);
        } finally {
            setTogglingItems(prev => {
                const newSet = new Set(prev);
                newSet.delete(compositeId);
                return newSet;
            });
        }
    };

    const handleToggleExpand = (instanceId: string) => {
        const newExpanded = new Set(expandedInstances);
        if (newExpanded.has(instanceId)) {
            newExpanded.delete(instanceId);
        } else {
            newExpanded.add(instanceId);
        }
        setExpandedInstances(newExpanded);
    };

    if (instances.length === 0) {
        return (
            <div className="text-center py-12">
                <Calendar className="w-12 h-12 text-[#808080] mx-auto mb-4" />
                <p className="text-[#808080] text-lg">No recurring tasks scheduled for today</p>
                <p className="text-[#606060] text-sm mt-2">
                    Create recurring tasks to see them appear here automatically
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-2">
            {instances.map((instance) => {
                const isExpanded = expandedInstances.has(instance.id);
                const hasSubtasks = instance.subtasks && instance.subtasks.length > 0;
                const isToggling = togglingItems.has(instance.id);
                const isCompleted = instance.status === 'completed';

                return (
                    <div key={instance.id} className="bg-[#1A1A1A] rounded-xl overflow-hidden transition-all duration-300">
                        {/* Main Instance Row */}
                        <div className="flex items-start gap-4 p-4 hover:bg-[#1E1E1E] transition-colors duration-200">
                            {/* Expand Button */}
                            {hasSubtasks && (
                                <button
                                    onClick={() => handleToggleExpand(instance.id)}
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
                                onClick={() => handleToggleInstance(instance.id, instance.status)}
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

                            {/* Instance Content */}
                            <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex-1 min-w-0">
                                        <h3
                                            className={`text-[#F5F5F5] font-medium transition-all duration-200 ${
                                                isCompleted ? 'line-through opacity-50' : ''
                                            }`}
                                        >
                                            {instance.title}
                                        </h3>
                                        {instance.notes && (
                                            <p className={`text-[#B0B0B0] text-sm mt-1 ${isCompleted ? 'opacity-50' : ''}`}>
                                                {instance.notes}
                                            </p>
                                        )}
                                        <div className="flex items-center gap-2 mt-2">
                                            <span className="inline-block px-2 py-1 bg-[#0D47A1] bg-opacity-20 text-[#0D47A1] text-xs font-medium rounded">
                                                Recurring
                                            </span>
                                            <span className="text-[#808080] text-xs">
                                                {new Date(instance.scheduledDate).toLocaleDateString('en-US', {
                                                    month: 'short',
                                                    day: 'numeric'
                                                })}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Subtasks (Expanded) */}
                        {isExpanded && hasSubtasks && (
                            <div className="px-4 pb-4 pl-16 space-y-2">
                                {instance.subtasks.map((subtask) => {
                                    const isSubtaskCompleted = subtask.status === 'completed';
                                    const compositeId = `${instance.id}-${subtask.id}`;
                                    const isSubtaskToggling = togglingItems.has(compositeId);

                                    return (
                                        <div
                                            key={subtask.id}
                                            className="flex items-start gap-3 py-2 hover:bg-[#121212] rounded-lg px-2 -mx-2 transition-colors duration-200"
                                        >
                                            <button
                                                onClick={() => handleToggleSubtask(instance, subtask.id)}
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
                                })}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
};

export default TaskInstanceList;
