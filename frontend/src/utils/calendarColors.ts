// ============================================================================
// Calendar Color Utilities
// ============================================================================

import type {
    CalendarEvent,
    PersonalEvent,
    ScheduledActivity,
    EventType,
    EventStatus,
    SourceType
} from '../types/calendar';

// ============================================================================
// Color Palettes
// ============================================================================

// Personal Event Colors (Subtle tones - Editable)
export const PERSONAL_EVENT_COLORS = {
    event: '#4CAF50',      // Muted Green
    task: '#64B5F6',       // Muted Blue
    reminder: '#FFB74D'    // Muted Orange
} as const;

// Scheduled Activity Colors (Cool tones - Read-only)
export const SCHEDULED_ACTIVITY_COLORS = {
    campaign_schedule: '#9C27B0',      // Purple
    workflow: '#00BCD4',               // Cyan
    sequence_enrollment: '#FF5722'     // Deep Orange
} as const;

// Status Colors
export const STATUS_COLORS = {
    pending: '#808080',       // Gray
    in_progress: '#FFC107',  // Amber
    completed: '#4CAF50',    // Green
    cancelled: '#F44336'     // Red
} as const;

// Priority Colors
export const PRIORITY_COLORS = [
    '#B0B0B0',  // 0 - None
    '#81C784',  // 1 - Low (Light Green)
    '#64B5F6',  // 2 - Medium-Low (Light Blue)
    '#FFD54F',  // 3 - Medium (Yellow)
    '#FF8A65',  // 4 - Medium-High (Light Orange)
    '#E57373'   // 5 - High (Light Red)
] as const;

// ============================================================================
// Color Helper Functions
// ============================================================================

/**
 * Get the color for a calendar event
 * Personal events use their custom color or default by type
 * Scheduled activities use color based on source type
 */
export function getEventColor(event: CalendarEvent): string {
    if (event.type === 'personal') {
        const personalEvent = event as PersonalEvent;
        // Use custom color if set, otherwise use default for event type
        return personalEvent.color || PERSONAL_EVENT_COLORS[personalEvent.eventType];
    } else {
        const scheduledActivity = event as ScheduledActivity;
        return scheduledActivity.color || SCHEDULED_ACTIVITY_COLORS[scheduledActivity.sourceType];
    }
}

/**
 * Get color for a specific event type
 */
export function getEventTypeColor(eventType: EventType): string {
    return PERSONAL_EVENT_COLORS[eventType];
}

/**
 * Get color for a scheduled source type
 */
export function getSourceTypeColor(sourceType: SourceType): string {
    return SCHEDULED_ACTIVITY_COLORS[sourceType];
}

/**
 * Get color for event status
 */
export function getStatusColor(status: EventStatus): string {
    return STATUS_COLORS[status];
}

/**
 * Get color for priority level (0-5)
 */
export function getPriorityColor(priority: number): string {
    const clampedPriority = Math.max(0, Math.min(5, Math.floor(priority)));
    return PRIORITY_COLORS[clampedPriority];
}

/**
 * Get a lighter version of a color (for backgrounds)
 */
export function getLightColor(hexColor: string, opacity: number = 0.15): string {
    // Remove # if present
    const hex = hexColor.replace('#', '');

    // Convert to RGB
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);

    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

/**
 * Get contrasting text color (white or black) for a background color
 */
export function getContrastTextColor(hexColor: string): string {
    // Remove # if present
    const hex = hexColor.replace('#', '');

    // Convert to RGB
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);

    // Calculate relative luminance
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    // Return black for light colors, white for dark colors
    return luminance > 0.5 ? '#000000' : '#FFFFFF';
}

/**
 * Convert status to user-friendly label
 */
export function getStatusLabel(status: EventStatus): string {
    const labels: Record<EventStatus, string> = {
        pending: 'Pending',
        in_progress: 'In Progress',
        completed: 'Completed',
        cancelled: 'Cancelled'
    };
    return labels[status];
}

/**
 * Convert event type to user-friendly label
 */
export function getEventTypeLabel(eventType: EventType): string {
    const labels: Record<EventType, string> = {
        event: 'Event',
        task: 'Task',
        reminder: 'Reminder'
    };
    return labels[eventType];
}

/**
 * Get all available preset colors for event creation
 */
export function getPresetColors(): string[] {
    return [
        '#4CAF50',  // Muted Green
        '#64B5F6',  // Muted Blue
        '#FFB74D',  // Muted Orange
        '#E57373',  // Muted Pink
        '#9C27B0',  // Purple
        '#4DD0E1',  // Muted Cyan
        '#FF8A65',  // Muted Deep Orange
        '#81C784',  // Light Green
        '#FFD54F',  // Muted Amber
        '#9575CD',  // Muted Deep Purple
        '#7986CB',  // Muted Indigo
        '#E57373'   // Muted Red
    ];
}

/**
 * Generate a semi-transparent background color for event cards
 */
export function getEventCardBackground(event: CalendarEvent, selected: boolean = false): string {
    const baseColor = getEventColor(event);
    const opacity = selected ? 0.25 : 0.15;
    return getLightColor(baseColor, opacity);
}

/**
 * Get border color for event cards
 */
export function getEventCardBorder(event: CalendarEvent, selected: boolean = false): string {
    const baseColor = getEventColor(event);

    if (selected) {
        return baseColor;
    }

    // For read-only scheduled activities, use a dimmed border
    if (event.editable === false) {
        return getLightColor(baseColor, 0.3);
    }

    return getLightColor(baseColor, 0.5);
}

/**
 * Get a readable label for scheduled activity source
 */
export function getSourceTypeLabel(sourceType: SourceType): string {
    const labels: Record<SourceType, string> = {
        campaign_schedule: 'Campaign DM',
        workflow: 'Workflow',
        sequence_enrollment: 'Sequence'
    };
    return labels[sourceType];
}

// ============================================================================
// Export All Color Constants
// ============================================================================

export const CALENDAR_COLORS = {
    personalEvent: PERSONAL_EVENT_COLORS,
    scheduledActivity: SCHEDULED_ACTIVITY_COLORS,
    status: STATUS_COLORS,
    priority: PRIORITY_COLORS
} as const;
