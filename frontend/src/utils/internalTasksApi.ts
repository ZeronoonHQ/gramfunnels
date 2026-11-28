// ============================================================================
// Internal Tasks API Client - Direct Supabase Access
// ============================================================================

import { supabase } from '../lib/supabase';
import type {
    InternalTask,
    InternalTaskSubtask,
    InternalTaskInstance,
    InternalTaskCompletion,
    InternalTaskRow,
    InternalTaskSubtaskRow,
    InternalTaskInstanceRow,
    InternalTaskCompletionRow,
    CreateTaskDTO,
    UpdateTaskDTO,
    CreateSubtaskDTO,
    UpdateSubtaskDTO,
    UpdateInstanceDTO,
    DailyTasksView,
    GetTasksOptions,
    GetCompletionsOptions,
    GetInstancesOptions,
    TaskDeleteResponse,
    SubtaskSnapshot
} from '../types/internalTasks';
import {
    transformDbToTask,
    transformDbToSubtask,
    transformDbToInstance,
    transformDbToCompletion,
    calculateNextInstanceDate
} from '../types/internalTasks';

// ============================================================================
// Tasks CRUD Operations
// ============================================================================

/**
 * Get all tasks for the current user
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
            .order('created_at', { ascending: false });

        // Apply optional filters
        if (options.status) {
            query = query.eq('status', options.status);
        }
        if (options.is_recurring !== undefined) {
            query = query.eq('is_recurring', options.is_recurring);
        }
        if (!options.include_completed) {
            query = query.neq('status', 'completed');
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
                // Not found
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

        // Prepare task data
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

        // Set next_instance_date for recurring tasks
        if (dto.is_recurring && dto.recurrence_type) {
            const today = new Date().toISOString().split('T')[0];
            taskData.next_instance_date = calculateNextInstanceDate(today, {
                type: dto.recurrence_type,
                interval: dto.recurrence_interval,
                weekdays: dto.recurrence_weekdays,
                endDate: dto.recurrence_end_date
            });
        }

        // Insert task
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
                // Task is already created, so we don't throw here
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
// Task Instances Operations (Recurring Tasks)
// ============================================================================

/**
 * Get task instances for a specific date
 */
export async function getTaskInstancesForDate(date: string): Promise<InternalTaskInstance[]> {
    try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            throw new Error('User not authenticated');
        }

        const { data, error } = await supabase
            .from('internal_task_instances')
            .select('*')
            .eq('user_id', user.id)
            .eq('scheduled_date', date)
            .order('created_at', { ascending: true });

        if (error) {
            console.error('[InternalTasks] Error fetching task instances:', error);
            throw new Error(error.message);
        }

        return (data || []).map(transformDbToInstance);
    } catch (error) {
        console.error('[InternalTasks] Error fetching task instances:', error);
        throw error;
    }
}

/**
 * Get all instances for a date range
 */
export async function getTaskInstances(options: GetInstancesOptions = {}): Promise<InternalTaskInstance[]> {
    try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            throw new Error('User not authenticated');
        }

        let query = supabase
            .from('internal_task_instances')
            .select('*')
            .eq('user_id', user.id)
            .order('scheduled_date', { ascending: true });

        // Apply optional filters
        if (options.scheduled_date) {
            query = query.eq('scheduled_date', options.scheduled_date);
        }
        if (options.status) {
            query = query.eq('status', options.status);
        }

        const { data, error } = await query;

        if (error) {
            console.error('[InternalTasks] Error fetching task instances:', error);
            throw new Error(error.message);
        }

        return (data || []).map(transformDbToInstance);
    } catch (error) {
        console.error('[InternalTasks] Error fetching task instances:', error);
        throw error;
    }
}

/**
 * Update a task instance (typically to mark as completed/skipped)
 */
export async function updateTaskInstance(
    instanceId: string,
    dto: UpdateInstanceDTO
): Promise<InternalTaskInstance> {
    try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            throw new Error('User not authenticated');
        }

        const updateData: Partial<InternalTaskInstanceRow> = {
            status: dto.status,
            ...(dto.subtasks && { subtasks: dto.subtasks })
        };

        const { data, error } = await supabase
            .from('internal_task_instances')
            .update(updateData)
            .eq('id', instanceId)
            .eq('user_id', user.id)
            .select()
            .single();

        if (error) {
            console.error('[InternalTasks] Error updating task instance:', error);
            throw new Error(error.message);
        }

        if (!data) {
            throw new Error('Task instance not found');
        }

        return transformDbToInstance(data);
    } catch (error) {
        console.error('[InternalTasks] Error updating task instance:', error);
        throw error;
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

        // Apply optional filters
        if (options.start_date) {
            query = query.gte('completed_at', new Date(options.start_date).toISOString());
        }
        if (options.end_date) {
            const endDate = new Date(options.end_date);
            endDate.setHours(23, 59, 59, 999);
            query = query.lte('completed_at', endDate.toISOString());
        }
        if (options.task_type) {
            query = query.eq('task_type', options.task_type);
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
 * Get daily view - combines one-time tasks and recurring instances for today
 */
export async function getDailyView(date?: string): Promise<DailyTasksView> {
    try {
        const targetDate = date || new Date().toISOString().split('T')[0];

        // DEBUG: Log user info
        const { data: { user } } = await supabase.auth.getUser();
        console.log('[getDailyView] Current user ID:', user?.id);

        // Fetch one-time tasks (pending/in_progress)
        const oneTimeTasks = await getTasks({
            is_recurring: false,
            include_completed: false
        });

        // DEBUG: Log all tasks for this user
        const { data: allTasks } = await supabase
            .from('internal_tasks')
            .select('*')
            .eq('user_id', user?.id)
            .is('deleted_at', null);

        console.log('[getDailyView] Total tasks in DB:', allTasks?.length);
        console.log('[getDailyView] All tasks:', allTasks);
        console.log('[getDailyView] Filtered one-time tasks:', oneTimeTasks);

        // Fetch recurring instances for the date
        const recurringInstances = await getTaskInstancesForDate(targetDate);

        const totalTasks = oneTimeTasks.length + recurringInstances.length;
        const completedCount =
            oneTimeTasks.filter(t => t.status === 'completed').length +
            recurringInstances.filter(i => i.status === 'completed').length;
        const pendingCount = totalTasks - completedCount;

        return {
            date: targetDate,
            oneTimeTasks,
            recurringInstances,
            totalTasks,
            completedCount,
            pendingCount
        };
    } catch (error) {
        console.error('[InternalTasks] Error fetching daily view:', error);
        throw error;
    }
}

/**
 * Toggle task completion status
 */
export async function toggleTaskCompletion(taskId: string): Promise<InternalTask> {
    try {
        const task = await getTask(taskId);
        if (!task) {
            throw new Error('Task not found');
        }

        const newStatus: 'pending' | 'completed' = task.status === 'completed' ? 'pending' : 'completed';
        return await updateTask(taskId, { status: newStatus });
    } catch (error) {
        console.error('[InternalTasks] Error toggling task completion:', error);
        throw error;
    }
}

/**
 * Toggle subtask completion status
 */
export async function toggleSubtaskCompletion(subtaskId: string): Promise<InternalTaskSubtask> {
    try {
        // First, fetch the current subtask to get its status
        const { data, error } = await supabase
            .from('internal_task_subtasks')
            .select('status')
            .eq('id', subtaskId)
            .single();

        if (error || !data) {
            throw new Error('Subtask not found');
        }

        const newStatus: 'pending' | 'completed' = data.status === 'completed' ? 'pending' : 'completed';
        return await updateSubtask(subtaskId, { status: newStatus });
    } catch (error) {
        console.error('[InternalTasks] Error toggling subtask completion:', error);
        throw error;
    }
}

/**
 * Toggle task instance completion status
 */
export async function toggleInstanceCompletion(instanceId: string): Promise<InternalTaskInstance> {
    try {
        const { data, error } = await supabase
            .from('internal_task_instances')
            .select('status')
            .eq('id', instanceId)
            .single();

        if (error || !data) {
            throw new Error('Task instance not found');
        }

        const newStatus: 'pending' | 'completed' = data.status === 'completed' ? 'pending' : 'completed';
        return await updateTaskInstance(instanceId, { status: newStatus });
    } catch (error) {
        console.error('[InternalTasks] Error toggling instance completion:', error);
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
    deleteTask,
    toggleTaskCompletion,

    // Subtasks
    getSubtasks,
    createSubtask,
    updateSubtask,
    deleteSubtask,
    toggleSubtaskCompletion,

    // Instances
    getTaskInstancesForDate,
    getTaskInstances,
    updateTaskInstance,
    toggleInstanceCompletion,

    // Completions/History
    getCompletions,

    // High-Level Views
    getDailyView
};

export default internalTasksApi;
