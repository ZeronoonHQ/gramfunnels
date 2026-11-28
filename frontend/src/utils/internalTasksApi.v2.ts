// ============================================================================
// Internal Tasks API Client - Simplified Version
// ============================================================================

import { supabase } from '../lib/supabase';
import type {
    InternalTask,
    InternalTaskSubtask,
    InternalTaskCompletion,
    InternalTaskRow,
    InternalTaskSubtaskRow,
    InternalTaskCompletionRow,
    CreateTaskDTO,
    UpdateTaskDTO,
    CreateSubtaskDTO,
    UpdateSubtaskDTO,
    CompleteTaskDTO,
    DailyTasksView,
    GetTasksOptions,
    GetCompletionsOptions,
    TaskDeleteResponse,
    CompleteTaskResponse
} from '../types/internalTasks.v2';
import {
    transformDbToTask,
    transformDbToSubtask,
    transformDbToCompletion
} from '../types/internalTasks.v2';

// ============================================================================
// Tasks CRUD Operations
// ============================================================================

/**
 * Get all active tasks for the current user
 */
export async function getTasks(options: GetTasksOptions = {}): Promise<InternalTask[]> {
    try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            throw new Error('User not authenticated');
        }

        let query = supabase
            .from('internal_tasks')
            .select('*')
            .eq('user_id', user.id)
            .is('deleted_at', null)
            .order('priority', { ascending: false })
            .order('created_at', { ascending: true });

        // For recurring tasks, we always show them (they never get status='completed')
        // For one-time tasks, we can filter by status
        if (options.status && !options.is_recurring) {
            query = query.eq('status', options.status);
        }

        if (options.is_recurring !== undefined) {
            query = query.eq('is_recurring', options.is_recurring);
        }

        // Exclude completed one-time tasks unless explicitly requested
        if (!options.include_completed) {
            query = query.or('is_recurring.eq.true,status.neq.completed');
        }

        const { data, error } = await query;

        if (error) {
            console.error('[InternalTasks] Error fetching tasks:', error);
            throw new Error(error.message);
        }

        return (data || []).map(transformDbToTask);
    } catch (error) {
        console.error('[InternalTasks] Error fetching tasks:', error);
        throw error;
    }
}

/**
 * Get a single task by ID
 */
export async function getTask(taskId: string): Promise<InternalTask | null> {
    try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            throw new Error('User not authenticated');
        }

        const { data, error } = await supabase
            .from('internal_tasks')
            .select('*')
            .eq('id', taskId)
            .eq('user_id', user.id)
            .is('deleted_at', null)
            .single();

        if (error) {
            if (error.code === 'PGRST116') {
                return null;
            }
            console.error('[InternalTasks] Error fetching task:', error);
            throw new Error(error.message);
        }

        return data ? transformDbToTask(data) : null;
    } catch (error) {
        console.error('[InternalTasks] Error fetching task:', error);
        throw error;
    }
}

/**
 * Create a new task with optional subtasks
 */
export async function createTask(dto: CreateTaskDTO): Promise<InternalTask> {
    try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            throw new Error('User not authenticated');
        }

        const taskData: Partial<InternalTaskRow> = {
            user_id: user.id,
            title: dto.title,
            notes: dto.notes || null,
            priority: dto.priority || 0,
            status: 'pending',
            is_recurring: dto.is_recurring || false,
            recurrence_type: dto.recurrence_type || null,
            recurrence_interval: dto.recurrence_interval || null,
            recurrence_weekdays: dto.recurrence_weekdays || null,
            recurrence_end_date: dto.recurrence_end_date || null,
            ai_parsed: dto.ai_parsed || false,
            ai_original_input: dto.ai_original_input || null,
            ai_confidence_score: dto.ai_confidence_score || null,
            ai_parsing_metadata: dto.ai_parsing_metadata || null
        };

        const { data: taskRow, error: taskError } = await supabase
            .from('internal_tasks')
            .insert([taskData])
            .select()
            .single();

        if (taskError) {
            console.error('[InternalTasks] Error creating task:', taskError);
            throw new Error(taskError.message);
        }

        // Insert subtasks if provided
        if (dto.subtasks && dto.subtasks.length > 0) {
            const subtasksData = dto.subtasks.map((subtask, index) => ({
                task_id: taskRow.id,
                title: subtask.title,
                notes: subtask.notes || null,
                display_order: subtask.display_order !== undefined ? subtask.display_order : index,
                status: 'pending' as const
            }));

            const { error: subtasksError } = await supabase
                .from('internal_task_subtasks')
                .insert(subtasksData);

            if (subtasksError) {
                console.error('[InternalTasks] Error creating subtasks:', subtasksError);
            }
        }

        return transformDbToTask(taskRow);
    } catch (error) {
        console.error('[InternalTasks] Error creating task:', error);
        throw error;
    }
}

/**
 * Update an existing task
 */
export async function updateTask(taskId: string, dto: UpdateTaskDTO): Promise<InternalTask> {
    try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            throw new Error('User not authenticated');
        }

        const updateData: Partial<InternalTaskRow> = {
            ...(dto.title && { title: dto.title }),
            ...(dto.notes !== undefined && { notes: dto.notes || null }),
            ...(dto.status && { status: dto.status }),
            ...(dto.priority !== undefined && { priority: dto.priority }),
            ...(dto.recurrence_type && { recurrence_type: dto.recurrence_type }),
            ...(dto.recurrence_interval !== undefined && { recurrence_interval: dto.recurrence_interval }),
            ...(dto.recurrence_weekdays && { recurrence_weekdays: dto.recurrence_weekdays }),
            ...(dto.recurrence_end_date !== undefined && { recurrence_end_date: dto.recurrence_end_date || null })
        };

        const { data, error } = await supabase
            .from('internal_tasks')
            .update(updateData)
            .eq('id', taskId)
            .eq('user_id', user.id)
            .is('deleted_at', null)
            .select()
            .single();

        if (error) {
            console.error('[InternalTasks] Error updating task:', error);
            throw new Error(error.message);
        }

        if (!data) {
            throw new Error('Task not found or already deleted');
        }

        return transformDbToTask(data);
    } catch (error) {
        console.error('[InternalTasks] Error updating task:', error);
        throw error;
    }
}

/**
 * Delete a task (soft delete)
 */
export async function deleteTask(taskId: string): Promise<TaskDeleteResponse> {
    try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            throw new Error('User not authenticated');
        }

        const { data, error } = await supabase
            .from('internal_tasks')
            .update({ deleted_at: new Date().toISOString() })
            .eq('id', taskId)
            .eq('user_id', user.id)
            .is('deleted_at', null)
            .select()
            .single();

        if (error) {
            console.error('[InternalTasks] Error deleting task:', error);
            throw new Error(error.message);
        }

        if (!data) {
            throw new Error('Task not found or already deleted');
        }

        return {
            success: true,
            message: 'Task deleted successfully'
        };
    } catch (error) {
        console.error('[InternalTasks] Error deleting task:', error);
        throw error;
    }
}

// ============================================================================
// Subtasks CRUD Operations
// ============================================================================

/**
 * Get all subtasks for a task
 */
export async function getSubtasks(taskId: string): Promise<InternalTaskSubtask[]> {
    try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            throw new Error('User not authenticated');
        }

        // Verify task belongs to user
        const { data: task } = await supabase
            .from('internal_tasks')
            .select('id')
            .eq('id', taskId)
            .eq('user_id', user.id)
            .single();

        if (!task) {
            throw new Error('Task not found or access denied');
        }

        const { data, error } = await supabase
            .from('internal_task_subtasks')
            .select('*')
            .eq('task_id', taskId)
            .order('display_order', { ascending: true });

        if (error) {
            console.error('[InternalTasks] Error fetching subtasks:', error);
            throw new Error(error.message);
        }

        return (data || []).map(transformDbToSubtask);
    } catch (error) {
        console.error('[InternalTasks] Error fetching subtasks:', error);
        throw error;
    }
}

/**
 * Create a new subtask
 */
export async function createSubtask(
    taskId: string,
    dto: CreateSubtaskDTO
): Promise<InternalTaskSubtask> {
    try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            throw new Error('User not authenticated');
        }

        // Verify task belongs to user
        const { data: task } = await supabase
            .from('internal_tasks')
            .select('id')
            .eq('id', taskId)
            .eq('user_id', user.id)
            .single();

        if (!task) {
            throw new Error('Task not found or access denied');
        }

        const subtaskData: Partial<InternalTaskSubtaskRow> = {
            task_id: taskId,
            title: dto.title,
            notes: dto.notes || null,
            display_order: dto.display_order || 0,
            status: 'pending'
        };

        const { data, error } = await supabase
            .from('internal_task_subtasks')
            .insert([subtaskData])
            .select()
            .single();

        if (error) {
            console.error('[InternalTasks] Error creating subtask:', error);
            throw new Error(error.message);
        }

        return transformDbToSubtask(data);
    } catch (error) {
        console.error('[InternalTasks] Error creating subtask:', error);
        throw error;
    }
}

/**
 * Update an existing subtask
 */
export async function updateSubtask(
    subtaskId: string,
    dto: UpdateSubtaskDTO
): Promise<InternalTaskSubtask> {
    try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            throw new Error('User not authenticated');
        }

        const updateData: Partial<InternalTaskSubtaskRow> = {
            ...(dto.title && { title: dto.title }),
            ...(dto.notes !== undefined && { notes: dto.notes || null }),
            ...(dto.status && { status: dto.status }),
            ...(dto.display_order !== undefined && { display_order: dto.display_order })
        };

        const { data, error } = await supabase
            .from('internal_task_subtasks')
            .update(updateData)
            .eq('id', subtaskId)
            .select()
            .single();

        if (error) {
            console.error('[InternalTasks] Error updating subtask:', error);
            throw new Error(error.message);
        }

        if (!data) {
            throw new Error('Subtask not found');
        }

        return transformDbToSubtask(data);
    } catch (error) {
        console.error('[InternalTasks] Error updating subtask:', error);
        throw error;
    }
}

/**
 * Delete a subtask
 */
export async function deleteSubtask(subtaskId: string): Promise<void> {
    try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            throw new Error('User not authenticated');
        }

        const { error } = await supabase
            .from('internal_task_subtasks')
            .delete()
            .eq('id', subtaskId);

        if (error) {
            console.error('[InternalTasks] Error deleting subtask:', error);
            throw new Error(error.message);
        }
    } catch (error) {
        console.error('[InternalTasks] Error deleting subtask:', error);
        throw error;
    }
}

// ============================================================================
// Task Completion Operations
// ============================================================================

/**
 * Mark a task as complete or skip for today with optional notes
 */
export async function completeTask(
    taskId: string,
    dto: CompleteTaskDTO = {}
): Promise<CompleteTaskResponse> {
    try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            throw new Error('User not authenticated');
        }

        // Get the task
        const { data: task, error: taskError } = await supabase
            .from('internal_tasks')
            .select('*')
            .eq('id', taskId)
            .eq('user_id', user.id)
            .single();

        if (taskError || !task) {
            throw new Error('Task not found');
        }

        // Get subtasks
        const { data: subtasks } = await supabase
            .from('internal_task_subtasks')
            .select('*')
            .eq('task_id', taskId)
            .order('display_order', { ascending: true });

        const subtasksSnapshot = (subtasks || []).map(s => ({
            id: s.id,
            title: s.title,
            notes: s.notes,
            status: s.status,
            completed_at: s.completed_at
        }));

        // Create completion record
        const completionData: Partial<InternalTaskCompletionRow> = {
            user_id: user.id,
            original_task_id: task.id,
            task_type: task.is_recurring ? 'recurring_daily' : 'one_time',
            title: task.title,
            notes: dto.notes || task.notes,
            subtasks: subtasksSnapshot,
            completed_at: new Date().toISOString(),
            was_skipped: dto.skip || false,
            skip_reason: dto.skip_reason || null,
            metadata: {
                ai_parsed: task.ai_parsed,
                priority: task.priority
            }
        };

        const { data: completion, error: completionError } = await supabase
            .from('internal_task_completions')
            .insert([completionData])
            .select()
            .single();

        if (completionError) {
            console.error('[InternalTasks] Error creating completion:', completionError);
            throw new Error(completionError.message);
        }

        // For one-time tasks, mark as completed (will trigger archive)
        if (!task.is_recurring) {
            await supabase
                .from('internal_tasks')
                .update({ status: 'completed', completed_at: new Date().toISOString() })
                .eq('id', taskId);
        }

        return {
            success: true,
            completion: transformDbToCompletion(completion)
        };
    } catch (error) {
        console.error('[InternalTasks] Error completing task:', error);
        throw error;
    }
}

/**
 * Undo a task completion (delete today's completion record)
 */
export async function undoCompletion(taskId: string): Promise<{ success: boolean }> {
    try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            throw new Error('User not authenticated');
        }

        const today = new Date().toISOString().split('T')[0];

        // Delete today's completion record
        const { error } = await supabase
            .from('internal_task_completions')
            .delete()
            .eq('original_task_id', taskId)
            .eq('user_id', user.id)
            .gte('completed_at', `${today}T00:00:00`)
            .lt('completed_at', `${today}T23:59:59`);

        if (error) {
            console.error('[InternalTasks] Error undoing completion:', error);
            throw new Error(error.message);
        }

        return { success: true };
    } catch (error) {
        console.error('[InternalTasks] Error undoing completion:', error);
        throw error;
    }
}

/**
 * Check if a task was completed today
 */
export async function isTaskCompletedToday(taskId: string): Promise<boolean> {
    try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            return false;
        }

        const today = new Date().toISOString().split('T')[0];

        const { data, error } = await supabase
            .from('internal_task_completions')
            .select('id')
            .eq('original_task_id', taskId)
            .eq('user_id', user.id)
            .gte('completed_at', `${today}T00:00:00`)
            .lt('completed_at', `${today}T23:59:59`)
            .limit(1);

        if (error) {
            console.error('[InternalTasks] Error checking completion:', error);
            return false;
        }

        return (data || []).length > 0;
    } catch (error) {
        console.error('[InternalTasks] Error checking completion:', error);
        return false;
    }
}

/**
 * Get today's completion for a task (if exists)
 */
export async function getTodayCompletion(taskId: string): Promise<InternalTaskCompletion | null> {
    try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            return null;
        }

        const today = new Date().toISOString().split('T')[0];

        const { data, error } = await supabase
            .from('internal_task_completions')
            .select('*')
            .eq('original_task_id', taskId)
            .eq('user_id', user.id)
            .gte('completed_at', `${today}T00:00:00`)
            .lt('completed_at', `${today}T23:59:59`)
            .order('completed_at', { ascending: false })
            .limit(1)
            .single();

        if (error) {
            if (error.code === 'PGRST116') {
                return null;
            }
            console.error('[InternalTasks] Error getting today completion:', error);
            return null;
        }

        return data ? transformDbToCompletion(data) : null;
    } catch (error) {
        console.error('[InternalTasks] Error getting today completion:', error);
        return null;
    }
}

// ============================================================================
// Task Completions / History Operations
// ============================================================================

/**
 * Get completion history with optional filters
 */
export async function getCompletions(
    options: GetCompletionsOptions = {}
): Promise<InternalTaskCompletion[]> {
    try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            throw new Error('User not authenticated');
        }

        let query = supabase
            .from('internal_task_completions')
            .select('*')
            .eq('user_id', user.id)
            .order('completed_at', { ascending: false });

        if (options.start_date) {
            query = query.gte('completed_at', new Date(options.start_date).toISOString());
        }
        if (options.end_date) {
            const endDate = new Date(options.end_date);
            endDate.setHours(23, 59, 59, 999);
            query = query.lte('completed_at', endDate.toISOString());
        }
        if (options.limit) {
            query = query.limit(options.limit);
        }

        const { data, error } = await query;

        if (error) {
            console.error('[InternalTasks] Error fetching completions:', error);
            throw new Error(error.message);
        }

        return (data || []).map(transformDbToCompletion);
    } catch (error) {
        console.error('[InternalTasks] Error fetching completions:', error);
        throw error;
    }
}

// ============================================================================
// High-Level View Functions
// ============================================================================

/**
 * Get daily view - all tasks with today's completion status
 */
export async function getDailyView(date?: string): Promise<DailyTasksView> {
    try {
        const targetDate = date || new Date().toISOString().split('T')[0];

        console.log('[getDailyView] Loading tasks for date:', targetDate);

        // Get all active tasks
        const tasks = await getTasks();

        // Load subtasks for all tasks in parallel
        const tasksWithSubtasks = await Promise.all(
            tasks.map(async (task) => {
                try {
                    const subtasks = await getSubtasks(task.id);
                    return { ...task, subtasks };
                } catch (error) {
                    console.error(`[getDailyView] Error loading subtasks for task ${task.id}:`, error);
                    return { ...task, subtasks: [] };
                }
            })
        );

        // Get today's completions
        const { data: { user } } = await supabase.auth.getUser();
        const { data: todayCompletions } = await supabase
            .from('internal_task_completions')
            .select('*')
            .eq('user_id', user?.id)
            .gte('completed_at', `${targetDate}T00:00:00`)
            .lt('completed_at', `${targetDate}T23:59:59`);

        // Map completions to tasks
        const completionsMap = new Map(
            (todayCompletions || []).map(c => [c.original_task_id, transformDbToCompletion(c)])
        );

        // Add completion status to tasks
        const tasksWithStatus = tasksWithSubtasks.map(task => ({
            ...task,
            completedToday: completionsMap.has(task.id),
            todayCompletion: completionsMap.get(task.id)
        }));

        const completedToday = tasksWithStatus.filter(t => t.completedToday).length;

        return {
            date: targetDate,
            tasks: tasksWithStatus,
            totalTasks: tasks.length,
            completedToday,
            pendingToday: tasks.length - completedToday
        };
    } catch (error) {
        console.error('[InternalTasks] Error fetching daily view:', error);
        throw error;
    }
}

// ============================================================================
// Export all functions
// ============================================================================

export const internalTasksApi = {
    // Tasks
    getTasks,
    getTask,
    createTask,
    updateTask,
    completeTask,
    undoCompletion,
    deleteTask,

    // Subtasks
    getSubtasks,
    createSubtask,
    updateSubtask,
    deleteSubtask,

    // Completions
    completeTask,
    isTaskCompletedToday,
    getTodayCompletion,
    getCompletions,

    // High-Level Views
    getDailyView
};

export default internalTasksApi;
