// ============================================================================
// Internal Tasks Type Definitions
// ============================================================================

// ============================================================================
// Enums and Constants
// ============================================================================

export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';
export type SubtaskStatus = 'pending' | 'completed';
export type InstanceStatus = 'pending' | 'completed' | 'skipped';
export type RecurrenceType = 'daily' | 'every_x_days' | 'weekdays';
export type TaskType = 'one_time' | 'recurring_instance';

// ============================================================================
// Database Row Types (snake_case) - Match Supabase Schema Exactly
// ============================================================================

/**
 * Database row structure for internal_tasks table
 */
export interface InternalTaskRow {
    id: string;
    user_id: string;

    // Core Fields
    title: string;
    notes: string | null;

    // Status & Priority
    status: TaskStatus;
    priority: number;

    // Recurrence Configuration
    is_recurring: boolean;
    recurrence_type: RecurrenceType | null;
    recurrence_interval: number | null;
    recurrence_weekdays: number[] | null;
    recurrence_end_date: string | null; // ISO date string

    // Recurring Task Tracking
    last_instance_date: string | null; // ISO date string
    next_instance_date: string | null; // ISO date string

    // AI Metadata
    ai_parsed: boolean;
    ai_original_input: string | null;
    ai_confidence_score: number | null;
    ai_parsing_metadata: Record<string, any> | null;

    // Completion Tracking
    completed_at: string | null; // ISO timestamp

    // Audit Fields
    created_at: string; // ISO timestamp
    updated_at: string; // ISO timestamp
    deleted_at: string | null; // ISO timestamp
}

/**
 * Database row structure for internal_task_subtasks table
 */
export interface InternalTaskSubtaskRow {
    id: string;
    task_id: string;

    // Core Fields
    title: string;
    notes: string | null;

    // Status
    status: SubtaskStatus;

    // Display Order
    display_order: number;

    // Completion Tracking
    completed_at: string | null; // ISO timestamp

    // Audit Fields
    created_at: string; // ISO timestamp
    updated_at: string; // ISO timestamp
}

/**
 * Database row structure for internal_task_instances table
 */
export interface InternalTaskInstanceRow {
    id: string;
    user_id: string;
    template_task_id: string;

    // Instance Metadata
    title: string;
    notes: string | null;

    // Scheduled Date
    scheduled_date: string; // ISO date string

    // Status
    status: InstanceStatus;

    // Subtasks Snapshot
    subtasks: SubtaskSnapshot[];

    // Completion Tracking
    completed_at: string | null; // ISO timestamp

    // Audit Fields
    created_at: string; // ISO timestamp
    updated_at: string; // ISO timestamp
}

/**
 * Database row structure for internal_task_completions table
 */
export interface InternalTaskCompletionRow {
    id: string;
    user_id: string;
    original_task_id: string;
    task_type: TaskType;

    // Snapshot
    title: string;
    notes: string | null;
    subtasks: SubtaskSnapshot[];

    // Completion Metadata
    completed_at: string; // ISO timestamp
    scheduled_date: string | null; // ISO date string

    // Analytics Metadata
    metadata: Record<string, any>;

    // Audit Fields
    created_at: string; // ISO timestamp
}

/**
 * Subtask snapshot structure (stored in JSONB)
 */
export interface SubtaskSnapshot {
    id: string;
    title: string;
    notes?: string | null;
    status: SubtaskStatus;
    completed_at?: string | null;
}

// ============================================================================
// Frontend Types (camelCase) - For React Components
// ============================================================================

/**
 * Frontend Task type (transformed from InternalTaskRow)
 */
export interface InternalTask {
    id: string;
    userId: string;

    // Core Fields
    title: string;
    notes?: string;

    // Status & Priority
    status: TaskStatus;
    priority: number;

    // Recurrence Configuration
    isRecurring: boolean;
    recurrenceType?: RecurrenceType;
    recurrenceInterval?: number;
    recurrenceWeekdays?: number[];
    recurrenceEndDate?: string; // ISO date string

    // Recurring Task Tracking
    lastInstanceDate?: string; // ISO date string
    nextInstanceDate?: string; // ISO date string

    // AI Metadata
    aiParsed: boolean;
    aiOriginalInput?: string;
    aiConfidenceScore?: number;
    aiParsingMetadata?: Record<string, any>;

    // Completion Tracking
    completedAt?: string; // ISO timestamp

    // Audit Fields
    createdAt: string; // ISO timestamp
    updatedAt: string; // ISO timestamp

    // Client-side additions
    subtasks?: InternalTaskSubtask[]; // Loaded separately
}

/**
 * Frontend Subtask type (transformed from InternalTaskSubtaskRow)
 */
export interface InternalTaskSubtask {
    id: string;
    taskId: string;

    // Core Fields
    title: string;
    notes?: string;

    // Status
    status: SubtaskStatus;

    // Display Order
    displayOrder: number;

    // Completion Tracking
    completedAt?: string; // ISO timestamp

    // Audit Fields
    createdAt: string; // ISO timestamp
    updatedAt: string; // ISO timestamp
}

/**
 * Frontend Task Instance type (transformed from InternalTaskInstanceRow)
 */
export interface InternalTaskInstance {
    id: string;
    userId: string;
    templateTaskId: string;

    // Instance Metadata
    title: string;
    notes?: string;

    // Scheduled Date
    scheduledDate: string; // ISO date string

    // Status
    status: InstanceStatus;

    // Subtasks Snapshot
    subtasks: SubtaskSnapshot[];

    // Completion Tracking
    completedAt?: string; // ISO timestamp

    // Audit Fields
    createdAt: string; // ISO timestamp
    updatedAt: string; // ISO timestamp
}

/**
 * Frontend Task Completion type (transformed from InternalTaskCompletionRow)
 */
export interface InternalTaskCompletion {
    id: string;
    userId: string;
    originalTaskId: string;
    taskType: TaskType;

    // Snapshot
    title: string;
    notes?: string;
    subtasks: SubtaskSnapshot[];

    // Completion Metadata
    completedAt: string; // ISO timestamp
    scheduledDate?: string; // ISO date string

    // Analytics Metadata
    metadata: Record<string, any>;

    // Audit Fields
    createdAt: string; // ISO timestamp
}

// ============================================================================
// Data Transfer Objects (DTOs) - For API Requests/Responses
// ============================================================================

/**
 * DTO for creating a new task
 */
export interface CreateTaskDTO {
    title: string;
    notes?: string;
    priority?: number;

    // Recurrence Configuration
    is_recurring?: boolean;
    recurrence_type?: RecurrenceType;
    recurrence_interval?: number;
    recurrence_weekdays?: number[];
    recurrence_end_date?: string; // ISO date string

    // AI Metadata (optional, set by AI parsing endpoint)
    ai_parsed?: boolean;
    ai_original_input?: string;
    ai_confidence_score?: number;
    ai_parsing_metadata?: Record<string, any>;

    // Subtasks (created in same transaction)
    subtasks?: CreateSubtaskDTO[];
}

/**
 * DTO for updating an existing task
 */
export interface UpdateTaskDTO {
    title?: string;
    notes?: string;
    status?: TaskStatus;
    priority?: number;

    // Recurrence Configuration
    recurrence_type?: RecurrenceType;
    recurrence_interval?: number;
    recurrence_weekdays?: number[];
    recurrence_end_date?: string; // ISO date string
}

/**
 * DTO for creating a subtask
 */
export interface CreateSubtaskDTO {
    title: string;
    notes?: string;
    display_order?: number;
}

/**
 * DTO for updating a subtask
 */
export interface UpdateSubtaskDTO {
    title?: string;
    notes?: string;
    status?: SubtaskStatus;
    display_order?: number;
}

/**
 * DTO for updating a task instance
 */
export interface UpdateInstanceDTO {
    status: InstanceStatus;
    subtasks?: SubtaskSnapshot[]; // Update subtask completion states
}

// ============================================================================
// AI Parsing Types
// ============================================================================

/**
 * Structure for AI parsing request
 */
export interface AIParseRequest {
    input: string;
}

/**
 * Structure for AI parsing response from OpenAI
 */
export interface AIParseResponse {
    success: boolean;
    parsed?: {
        title: string;
        notes?: string;
        subtasks: Array<{
            title: string;
            notes?: string;
        }>;
        recurrence?: {
            type: RecurrenceType;
            interval?: number; // For every_x_days
            weekdays?: number[]; // For weekdays
            end_date?: string; // ISO date string
        };
        confidence_score: number; // 0.0 to 1.0
        parsing_metadata?: Record<string, any>;
    };
    error?: string;
}

// ============================================================================
// View Types - Combined/Aggregated Data for UI
// ============================================================================

/**
 * Daily view combining one-time tasks and recurring instances
 */
export interface DailyTasksView {
    date: string; // ISO date string
    oneTimeTasks: InternalTask[];
    recurringInstances: InternalTaskInstance[];
    totalTasks: number;
    completedCount: number;
    pendingCount: number;
}

/**
 * History view with date range filters
 */
export interface TaskHistoryView {
    completions: InternalTaskCompletion[];
    startDate: string; // ISO date string
    endDate: string; // ISO date string
    totalCompletions: number;
}

/**
 * Calendar view for recurring schedule
 */
export interface TaskCalendarView {
    month: string; // YYYY-MM
    recurringTasks: Array<{
        task: InternalTask;
        scheduledDates: string[]; // Array of ISO date strings
    }>;
    instances: InternalTaskInstance[];
}

// ============================================================================
// API Response Types
// ============================================================================

export interface TaskCreateResponse {
    task: InternalTask;
    subtasks: InternalTaskSubtask[];
}

export interface TaskUpdateResponse {
    task: InternalTask;
}

export interface TaskDeleteResponse {
    success: boolean;
    message: string;
}

export interface SubtaskCreateResponse {
    subtask: InternalTaskSubtask;
}

export interface SubtaskUpdateResponse {
    subtask: InternalTaskSubtask;
}

export interface InstanceUpdateResponse {
    instance: InternalTaskInstance;
}

// ============================================================================
// Query Options
// ============================================================================

export interface GetTasksOptions {
    status?: TaskStatus;
    is_recurring?: boolean;
    include_completed?: boolean;
}

export interface GetCompletionsOptions {
    start_date?: string; // ISO date string
    end_date?: string; // ISO date string
    limit?: number;
    task_type?: TaskType;
}

export interface GetInstancesOptions {
    scheduled_date?: string; // ISO date string
    status?: InstanceStatus;
}

// ============================================================================
// Recurrence Calculation Helpers
// ============================================================================

export interface RecurrenceConfig {
    type: RecurrenceType;
    interval?: number;
    weekdays?: number[];
    endDate?: string;
}

/**
 * Calculate next instance date based on recurrence config
 */
export function calculateNextInstanceDate(
    lastDate: string,
    config: RecurrenceConfig
): string | null {
    const last = new Date(lastDate);
    const next = new Date(last);

    switch (config.type) {
        case 'daily':
            next.setDate(next.getDate() + 1);
            break;

        case 'every_x_days':
            if (!config.interval) return null;
            next.setDate(next.getDate() + config.interval);
            break;

        case 'weekdays':
            if (!config.weekdays || config.weekdays.length === 0) return null;
            // Find next matching weekday
            let daysToAdd = 1;
            for (let i = 0; i < 7; i++) {
                const testDate = new Date(last);
                testDate.setDate(testDate.getDate() + daysToAdd);
                const weekday = testDate.getDay();
                if (config.weekdays.includes(weekday)) {
                    next.setDate(next.getDate() + daysToAdd);
                    break;
                }
                daysToAdd++;
            }
            break;

        default:
            return null;
    }

    // Check if next date exceeds end date
    if (config.endDate) {
        const endDate = new Date(config.endDate);
        if (next > endDate) {
            return null;
        }
    }

    return next.toISOString().split('T')[0];
}

// ============================================================================
// Data Transformers
// ============================================================================

/**
 * Transform database row (snake_case) to frontend Task (camelCase)
 */
export function transformDbToTask(row: InternalTaskRow): InternalTask {
    return {
        id: row.id,
        userId: row.user_id,
        title: row.title,
        notes: row.notes || undefined,
        status: row.status,
        priority: row.priority,
        isRecurring: row.is_recurring,
        recurrenceType: row.recurrence_type || undefined,
        recurrenceInterval: row.recurrence_interval || undefined,
        recurrenceWeekdays: row.recurrence_weekdays || undefined,
        recurrenceEndDate: row.recurrence_end_date || undefined,
        lastInstanceDate: row.last_instance_date || undefined,
        nextInstanceDate: row.next_instance_date || undefined,
        aiParsed: row.ai_parsed,
        aiOriginalInput: row.ai_original_input || undefined,
        aiConfidenceScore: row.ai_confidence_score || undefined,
        aiParsingMetadata: row.ai_parsing_metadata || undefined,
        completedAt: row.completed_at || undefined,
        createdAt: row.created_at,
        updatedAt: row.updated_at
    };
}

/**
 * Transform database row (snake_case) to frontend Subtask (camelCase)
 */
export function transformDbToSubtask(row: InternalTaskSubtaskRow): InternalTaskSubtask {
    return {
        id: row.id,
        taskId: row.task_id,
        title: row.title,
        notes: row.notes || undefined,
        status: row.status,
        displayOrder: row.display_order,
        completedAt: row.completed_at || undefined,
        createdAt: row.created_at,
        updatedAt: row.updated_at
    };
}

/**
 * Transform database row (snake_case) to frontend Task Instance (camelCase)
 */
export function transformDbToInstance(row: InternalTaskInstanceRow): InternalTaskInstance {
    return {
        id: row.id,
        userId: row.user_id,
        templateTaskId: row.template_task_id,
        title: row.title,
        notes: row.notes || undefined,
        scheduledDate: row.scheduled_date,
        status: row.status,
        subtasks: row.subtasks || [],
        completedAt: row.completed_at || undefined,
        createdAt: row.created_at,
        updatedAt: row.updated_at
    };
}

/**
 * Transform database row (snake_case) to frontend Task Completion (camelCase)
 */
export function transformDbToCompletion(row: InternalTaskCompletionRow): InternalTaskCompletion {
    return {
        id: row.id,
        userId: row.user_id,
        originalTaskId: row.original_task_id,
        taskType: row.task_type,
        title: row.title,
        notes: row.notes || undefined,
        subtasks: row.subtasks || [],
        completedAt: row.completed_at,
        scheduledDate: row.scheduled_date || undefined,
        metadata: row.metadata || {},
        createdAt: row.created_at
    };
}
