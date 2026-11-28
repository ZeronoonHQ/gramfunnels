import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Trash2, Loader2, Check, X, Repeat, MessageSquare, RotateCcw } from 'lucide-react';
import type { InternalTask, InternalTaskSubtask } from '../../types/internalTasks.v2';
import { completeTask, undoCompletion, deleteTask, updateSubtask } from '../../utils/internalTasksApi.v2';

interface UnifiedTaskListProps {
    tasks: InternalTask[];
    onTasksChange: () => void;
}

export const UnifiedTaskList: React.FC<UnifiedTaskListProps> = ({ tasks, onTasksChange }) => {
    const [processingTasks, setProcessingTasks] = useState<Set<string>>(new Set());
    const [processingSubtasks, setProcessingSubtasks] = useState<Set<string>>(new Set());
    const [deletingTasks, setDeletingTasks] = useState<Set<string>>(new Set());

    // Notes modal state
    const [notesModal, setNotesModal] = useState<{
        isOpen: boolean;
        taskId: string;
        taskTitle: string;
        isSkip: boolean;
    } | null>(null);
    const [notes, setNotes] = useState('');

    const handleToggleSubtask = async (subtaskId: string, currentStatus: string) => {
        setProcessingSubtasks(prev => new Set(prev).add(subtaskId));
        try {
            const newStatus = currentStatus === 'completed' ? 'pending' : 'completed';
            await updateSubtask(subtaskId, { status: newStatus });
            onTasksChange();
        } catch (error) {
            console.error('[UnifiedTaskList] Error toggling subtask:', error);
            alert('Failed to update subtask');
        } finally {
            setProcessingSubtasks(prev => {
                const newSet = new Set(prev);
                newSet.delete(subtaskId);
                return newSet;
            });
        }
    };

    const openNotesModal = (taskId: string, taskTitle: string, isSkip: boolean = false) => {
        setNotesModal({ isOpen: true, taskId, taskTitle, isSkip });
        setNotes('');
    };

    const closeNotesModal = () => {
        setNotesModal(null);
        setNotes('');
    };

    const handleCompleteWithNotes = async () => {
        if (!notesModal) return;

        setProcessingTasks(prev => new Set(prev).add(notesModal.taskId));
        try {
            await completeTask(notesModal.taskId, {
                notes: notes.trim() || undefined,
                skip: notesModal.isSkip,
                skip_reason: notesModal.isSkip ? notes.trim() || undefined : undefined
            });
            closeNotesModal();
            onTasksChange();
        } catch (error) {
            console.error('[UnifiedTaskList] Error completing task:', error);
            alert('Failed to complete task');
        } finally {
            setProcessingTasks(prev => {
                const newSet = new Set(prev);
                newSet.delete(notesModal.taskId);
                return newSet;
            });
        }
    };

    const handleQuickComplete = async (taskId: string) => {
        setProcessingTasks(prev => new Set(prev).add(taskId));
        try {
            await completeTask(taskId, {});
            onTasksChange();
        } catch (error) {
            console.error('[UnifiedTaskList] Error completing task:', error);
        } finally {
            setProcessingTasks(prev => {
                const newSet = new Set(prev);
                newSet.delete(taskId);
                return newSet;
            });
        }
    };

    const handleUndo = async (taskId: string) => {
        setProcessingTasks(prev => new Set(prev).add(taskId));
        try {
            await undoCompletion(taskId);
            onTasksChange();
        } catch (error) {
            console.error('[UnifiedTaskList] Error undoing completion:', error);
            alert('Failed to undo completion');
        } finally {
            setProcessingTasks(prev => {
                const newSet = new Set(prev);
                newSet.delete(taskId);
                return newSet;
            });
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
            console.error('[UnifiedTaskList] Error deleting task:', error);
        } finally {
            setDeletingTasks(prev => {
                const newSet = new Set(prev);
                newSet.delete(taskId);
                return newSet;
            });
        }
    };

    if (tasks.length === 0) {
        return (
            <div className="text-center py-12">
                <p className="text-[#808080] text-lg">No tasks yet</p>
                <p className="text-[#606060] text-sm mt-2">Add your first task above</p>
            </div>
        );
    }

    return (
        <>
            <div className="space-y-2">
                {tasks.map((task) => {
                    const subtasks = task.subtasks || [];
                    const hasSubtasks = subtasks.length > 0;
                    const isProcessing = processingTasks.has(task.id);
                    const isDeleting = deletingTasks.has(task.id);
                    const isCompletedToday = task.completedToday || false;

                    return (
                        <div key={task.id} className="bg-[#1A1A1A] rounded-xl overflow-hidden transition-all duration-300">
                            {/* Main Task Row */}
                            <div className="flex items-start gap-4 p-4 hover:bg-[#1E1E1E] transition-colors duration-200">
                                {/* Checkbox - Only show if NO subtasks */}
                                {!hasSubtasks && (
                                    <button
                                        onClick={() => handleQuickComplete(task.id)}
                                        disabled={isProcessing || isCompletedToday}
                                        className={`mt-1 flex-shrink-0 w-5 h-5 rounded border-2 transition-all duration-150 ${
                                            isCompletedToday
                                                ? 'bg-[#00C853] border-[#00C853]'
                                                : 'bg-[#0A0A0A] border-[#2A2A2A] hover:border-[#0D47A1]'
                                        }`}
                                    >
                                        {isProcessing ? (
                                            <Loader2 className="w-4 h-4 text-white animate-spin" />
                                        ) : isCompletedToday ? (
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
                                )}

                                {/* Task Content */}
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-start justify-between gap-4">
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <h3
                                                    className={`font-medium transition-all duration-200 ${
                                                        hasSubtasks
                                                            ? 'text-[#F5F5F5] text-base'
                                                            : isCompletedToday
                                                            ? 'text-[#F5F5F5] line-through opacity-50'
                                                            : 'text-[#F5F5F5]'
                                                    }`}
                                                >
                                                    {task.title}
                                                </h3>
                                                {task.isRecurring && (
                                                    <Repeat className="w-4 h-4 text-[#0D47A1] flex-shrink-0" />
                                                )}
                                                {hasSubtasks && (
                                                    <span className="text-xs text-[#808080] bg-[#121212] px-2 py-0.5 rounded">
                                                        {subtasks.filter(s => s.status === 'completed').length}/{subtasks.length}
                                                    </span>
                                                )}
                                            </div>
                                            {task.notes && !hasSubtasks && (
                                                <p className={`text-[#B0B0B0] text-sm mt-1 ${isCompletedToday ? 'opacity-50' : ''}`}>
                                                    {task.notes}
                                                </p>
                                            )}
                                            {!hasSubtasks && task.todayCompletion && (
                                                <div className="mt-2 text-xs text-[#00C853] flex items-center gap-1">
                                                    <Check className="w-3 h-3" />
                                                    Completed at {new Date(task.todayCompletion.completedAt).toLocaleTimeString('en-US', {
                                                        hour: 'numeric',
                                                        minute: '2-digit'
                                                    })}
                                                    {task.todayCompletion.notes && ` - ${task.todayCompletion.notes}`}
                                                </div>
                                            )}
                                        </div>

                                        {/* Action Buttons */}
                                        <div className="flex items-center gap-2">
                                            {!hasSubtasks && (
                                                <>
                                                    {isCompletedToday ? (
                                                        <button
                                                            onClick={() => handleUndo(task.id)}
                                                            disabled={isProcessing}
                                                            className="text-[#FF9800] hover:text-[#FB8C00] transition-colors duration-200 flex-shrink-0"
                                                            title="Undo completion"
                                                        >
                                                            <RotateCcw className="w-5 h-5" />
                                                        </button>
                                                    ) : (
                                                        <>
                                                            <button
                                                                onClick={() => openNotesModal(task.id, task.title, false)}
                                                                disabled={isProcessing}
                                                                className="text-[#0D47A1] hover:text-[#1976D2] transition-colors duration-200 flex-shrink-0"
                                                                title="Complete with notes"
                                                            >
                                                                <MessageSquare className="w-5 h-5" />
                                                            </button>
                                                            <button
                                                                onClick={() => openNotesModal(task.id, task.title, true)}
                                                                disabled={isProcessing}
                                                                className="text-[#808080] hover:text-[#FF9800] transition-colors duration-200 flex-shrink-0"
                                                                title="Skip with reason"
                                                            >
                                                                <X className="w-5 h-5" />
                                                            </button>
                                                        </>
                                                    )}
                                                </>
                                            )}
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
                            </div>

                            {/* Subtasks (Always Visible) */}
                            {hasSubtasks && (
                                <div className="px-4 pb-4 space-y-2 border-t border-[#2A2A2A] pt-3 mt-1">
                                    {subtasks.map((subtask) => {
                                        const isSubtaskProcessing = processingSubtasks.has(subtask.id);
                                        const isSubtaskCompleted = subtask.status === 'completed';

                                        return (
                                            <div
                                                key={subtask.id}
                                                className="flex items-start gap-3 py-2 px-2 hover:bg-[#1E1E1E] rounded-lg transition-colors duration-200"
                                            >
                                                {/* Subtask Checkbox */}
                                                <button
                                                    onClick={() => handleToggleSubtask(subtask.id, subtask.status)}
                                                    disabled={isSubtaskProcessing}
                                                    className={`mt-0.5 flex-shrink-0 w-4 h-4 rounded border-2 transition-all duration-150 ${
                                                        isSubtaskCompleted
                                                            ? 'bg-[#00C853] border-[#00C853]'
                                                            : 'bg-[#0A0A0A] border-[#2A2A2A] hover:border-[#0D47A1]'
                                                    }`}
                                                >
                                                    {isSubtaskProcessing ? (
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

                                                {/* Subtask Content */}
                                                <div className="flex-1 min-w-0">
                                                    <p
                                                        className={`text-sm transition-all duration-200 ${
                                                            isSubtaskCompleted
                                                                ? 'text-[#808080] line-through'
                                                                : 'text-[#F5F5F5]'
                                                        }`}
                                                    >
                                                        {subtask.title}
                                                    </p>
                                                    {subtask.notes && (
                                                        <p className="text-xs text-[#808080] mt-1">{subtask.notes}</p>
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

            {/* Notes Modal */}
            {notesModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-[#1A1A1A] rounded-xl border-2 border-[#2A2A2A] max-w-md w-full p-6">
                        <h3 className="text-xl font-semibold text-[#F5F5F5] mb-2">
                            {notesModal.isSkip ? 'Skip Task' : 'Complete Task'}
                        </h3>
                        <p className="text-[#B0B0B0] mb-4">{notesModal.taskTitle}</p>

                        <div className="mb-4">
                            <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                {notesModal.isSkip ? 'Why are you skipping this?' : 'Add notes (optional)'}
                            </label>
                            <textarea
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder={notesModal.isSkip ? 'e.g., Busy with client work' : 'e.g., Sent 10 messages, got 3 replies'}
                                className="w-full bg-[#121212] border-2 border-[#2A2A2A] rounded-lg px-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300 resize-none"
                                rows={3}
                                autoFocus
                            />
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={handleCompleteWithNotes}
                                disabled={processingTasks.has(notesModal.taskId)}
                                className={`flex-1 py-3 rounded-xl font-medium transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${
                                    notesModal.isSkip
                                        ? 'bg-[#FF9800] hover:bg-[#FB8C00] text-white'
                                        : 'bg-[#00C853] hover:bg-[#00E676] text-white'
                                }`}
                            >
                                {processingTasks.has(notesModal.taskId) ? (
                                    <>
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                        {notesModal.isSkip ? 'Skipping...' : 'Completing...'}
                                    </>
                                ) : (
                                    notesModal.isSkip ? 'Skip Task' : 'Complete Task'
                                )}
                            </button>
                            <button
                                onClick={closeNotesModal}
                                disabled={processingTasks.has(notesModal.taskId)}
                                className="px-6 py-3 bg-[#121212] hover:bg-[#2A2A2A] text-[#F5F5F5] rounded-xl font-medium transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default UnifiedTaskList;
