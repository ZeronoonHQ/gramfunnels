// ============================================================================
// Calendar Type Definitions
// ============================================================================

// Event Types
export type EventType = 'event' | 'task' | 'reminder';
export type EventStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';
export type ScheduledType = 'scheduled_campaign' | 'workflow_execution' | 'sequence_action';
export type SourceType = 'campaign_schedule' | 'workflow' | 'sequence_enrollment';

// ============================================================================
// Personal Calendar Event Interface
// ============================================================================

export interface PersonalEvent {
    id: string;
    type: 'personal';
    eventType: EventType;

    // Core Fields
    title: string;
    description?: string;

    // Temporal Information
    eventDate: string;  // ISO date string (YYYY-MM-DD)
    startTime?: string;  // ISO time string (HH:mm:ss) or null for all-day events
    endTime?: string;
    isAllDay: boolean;
    timezone: string;

    // Classification
    category?: string;
    priority: number;  // 0-5

    // Status
    status: EventStatus;
    completedAt?: string;  // ISO timestamp

    // Visual
    color: string;  // Hex color code

    // Additional Data
    location?: string;
    attendees: Array<{
        name?: string;
        email?: string;
        avatar?: string;
    }>;
    metadata: Record<string, any>;

    // Flags
    editable: true;  // Always true for personal events

    // Audit
    createdAt: string;  // ISO timestamp
    updatedAt: string;  // ISO timestamp
}

// ============================================================================
// Scheduled Activity Interface (Read-Only)
// ============================================================================

export interface ScheduledActivity {
    id: string;
    type: ScheduledType;
    sourceType: SourceType;
    sourceId: string;

    // Core Fields
    title: string;
    description?: string;

    // Temporal Information
    eventDate: string;  // ISO date string (YYYY-MM-DD)
    startTime: string;  // ISO time string (HH:mm:ss)

    // Status
    status: string;

    // Visual
    color: string;  // Hex color code

    // Flags
    editable: false;  // Always false for scheduled activities

    // Source-specific metadata
    metadata: {
        // Campaign Schedule Metadata
        campaignId?: string;
        campaignName?: string;
        leadUsername?: string;
        messageType?: string;

        // Workflow Metadata
        workflowId?: string;
        workflowName?: string;

        // Sequence Metadata
        sequenceId?: string;
        sequenceName?: string;
        enrollmentId?: string;
        currentStep?: number;

        // Additional fields
        [key: string]: any;
    };
}

// ============================================================================
// Union Type for All Calendar Items
// ============================================================================

export type CalendarEvent = PersonalEvent | ScheduledActivity;

// ============================================================================
// Data Transfer Objects (DTOs)
// ============================================================================

export interface CreateEventDTO {
    title: string;
    description?: string;
    event_date: string;  // ISO date string (YYYY-MM-DD)
    start_time?: string;  // ISO time string (HH:mm:ss)
    end_time?: string;
    event_type: EventType;
    category?: string;
    priority?: number;
    color?: string;
    location?: string;
    is_all_day?: boolean;
    timezone?: string;
    attendees?: Array<{
        name?: string;
        email?: string;
        avatar?: string;
    }>;
    metadata?: Record<string, any>;
}

export interface UpdateEventDTO {
    title?: string;
    description?: string;
    event_date?: string;  // ISO date string (YYYY-MM-DD)
    start_time?: string;  // ISO time string (HH:mm:ss)
    end_time?: string;
    event_type?: EventType;
    category?: string;
    priority?: number;
    status?: EventStatus;
    color?: string;
    location?: string;
    is_all_day?: boolean;
    timezone?: string;
    attendees?: Array<{
        name?: string;
        email?: string;
        avatar?: string;
    }>;
    metadata?: Record<string, any>;
}

// ============================================================================
// API Response Types
// ============================================================================

export interface CalendarEventsResponse {
    events: PersonalEvent[];
    total: number;
}

export interface ScheduledActivitiesResponse {
    activities: ScheduledActivity[];
    total: number;
}

export interface AgendaResponse {
    items: CalendarEvent[];
    total: number;
    personalCount: number;
    scheduledCount: number;
}

export interface EventCreateResponse extends PersonalEvent {}
export interface EventUpdateResponse extends PersonalEvent {}

export interface EventDeleteResponse {
    success: boolean;
    message: string;
    id: string;
}

// ============================================================================
// Query Options
// ============================================================================

export interface CalendarEventsOptions {
    event_type?: EventType;
    status?: EventStatus;
}

// ============================================================================
// Utility Types
// ============================================================================

export type EventTypeConfig = {
    label: string;
    icon: string;
    defaultColor: string;
};

export type EventSourceConfig = {
    label: string;
    icon: string;
    color: string;
};

// ============================================================================
// Constants for UI
// ============================================================================

export const EVENT_TYPE_CONFIGS: Record<EventType, EventTypeConfig> = {
    event: {
        label: 'Event',
        icon: 'Calendar',
        defaultColor: '#00C853'  // Green
    },
    task: {
        label: 'Task',
        icon: 'CheckSquare',
        defaultColor: '#2196F3'  // Blue
    },
    reminder: {
        label: 'Reminder',
        icon: 'Bell',
        defaultColor: '#FF9800'  // Orange
    }
};

export const SCHEDULED_SOURCE_CONFIGS: Record<SourceType, EventSourceConfig> = {
    campaign_schedule: {
        label: 'Campaign',
        icon: 'MessageSquare',
        color: '#9C27B0'  // Purple
    },
    workflow: {
        label: 'Workflow',
        icon: 'Zap',
        color: '#00BCD4'  // Cyan
    },
    sequence_enrollment: {
        label: 'Sequence',
        icon: 'GitBranch',
        color: '#FF5722'  // Deep Orange
    }
};

export const STATUS_COLORS: Record<EventStatus, string> = {
    pending: '#808080',      // Gray
    in_progress: '#FFC107', // Amber
    completed: '#4CAF50',   // Green
    cancelled: '#F44336'    // Red
};
