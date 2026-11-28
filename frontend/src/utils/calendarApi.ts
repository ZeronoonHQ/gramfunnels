// ============================================================================
// Calendar API Client - Optimized with Direct Supabase Access
// ============================================================================

import { supabase } from '../lib/supabase';
import { MultiPlatformAPIClient } from './apiClient';
import type {
    CalendarEvent,
    PersonalEvent,
    ScheduledActivity,
    CreateEventDTO,
    UpdateEventDTO,
    ScheduledActivitiesResponse,
    AgendaResponse,
    EventDeleteResponse,
    CalendarEventsOptions
} from '../types/calendar';

// Initialize API client for scheduled activities only
const apiClient = new MultiPlatformAPIClient();

// ============================================================================
// Database to Frontend Data Transformers
// ============================================================================

/**
 * Transform database row (snake_case) to frontend PersonalEvent (camelCase)
 */
function transformDbToPersonalEvent(dbRow: any): PersonalEvent {
    return {
        id: dbRow.id,
        type: 'personal',
        eventType: dbRow.event_type,

        // Core Fields
        title: dbRow.title,
        description: dbRow.description || undefined,

        // Temporal Information
        eventDate: dbRow.event_date,
        startTime: dbRow.start_time || undefined,
        endTime: dbRow.end_time || undefined,
        isAllDay: dbRow.is_all_day,
        timezone: dbRow.timezone,

        // Classification
        category: dbRow.category || undefined,
        priority: dbRow.priority,

        // Status
        status: dbRow.status,
        completedAt: dbRow.completed_at || undefined,

        // Visual
        color: dbRow.color,

        // Additional Data
        location: dbRow.location || undefined,
        attendees: dbRow.attendees || [],
        metadata: dbRow.metadata || {},

        // Flags
        editable: true,

        // Audit
        createdAt: dbRow.created_at,
        updatedAt: dbRow.updated_at
    };
}

/**
 * Transform frontend DTO (camelCase) to database format (snake_case)
 */
function transformDtoToDb(dto: CreateEventDTO | UpdateEventDTO): any {
    return {
        title: dto.title,
        description: dto.description || null,
        event_date: dto.event_date,
        start_time: dto.start_time || null,
        end_time: dto.end_time || null,
        timezone: dto.timezone || 'UTC',
        is_all_day: dto.is_all_day || false,
        event_type: dto.event_type,
        category: dto.category || null,
        priority: dto.priority || 0,
        status: dto.status || 'pending',
        color: dto.color || '#4CAF50',
        location: dto.location || null,
        attendees: dto.attendees || [],
        metadata: dto.metadata || {}
    };
}

// ============================================================================
// Personal Calendar Events - Direct Supabase Queries (FAST)
// ============================================================================

/**
 * Get personal calendar events for a date range
 * Uses direct Supabase call for maximum performance
 */
export async function getEvents(
    startDate: Date,
    endDate: Date,
    options: CalendarEventsOptions = {}
): Promise<PersonalEvent[]> {
    try {
        const start_date = startDate.toISOString().split('T')[0];
        const end_date = endDate.toISOString().split('T')[0];

        let query = supabase
            .from('calendar_events')
            .select('*')
            .gte('event_date', start_date)
            .lte('event_date', end_date)
            .is('deleted_at', null)
            .order('event_date', { ascending: true })
            .order('start_time', { ascending: true });

        // Apply optional filters
        if (options.event_type) {
            query = query.eq('event_type', options.event_type);
        }
        if (options.status) {
            query = query.eq('status', options.status);
        }

        const { data, error } = await query;

        if (error) {
            console.error('[Calendar] Supabase error fetching events:', error);
            throw new Error(error.message);
        }

        return (data || []).map(transformDbToPersonalEvent);
    } catch (error) {
        console.error('[Calendar] Error fetching events:', error);
        throw error;
    }
}

/**
 * Get a single calendar event by ID
 * Uses direct Supabase call for maximum performance
 */
export async function getEvent(eventId: string): Promise<PersonalEvent> {
    try {
        const { data, error } = await supabase
            .from('calendar_events')
            .select('*')
            .eq('id', eventId)
            .is('deleted_at', null)
            .single();

        if (error) {
            console.error('[Calendar] Supabase error fetching event:', error);
            throw new Error(error.message);
        }

        if (!data) {
            throw new Error('Event not found');
        }

        return transformDbToPersonalEvent(data);
    } catch (error) {
        console.error('[Calendar] Error fetching event:', error);
        throw error;
    }
}

/**
 * Create a new calendar event
 * Uses direct Supabase call for maximum performance
 */
export async function createEvent(dto: CreateEventDTO): Promise<PersonalEvent> {
    try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            throw new Error('User not authenticated');
        }

        const dbData = {
            ...transformDtoToDb(dto),
            user_id: user.id
        };

        const { data, error } = await supabase
            .from('calendar_events')
            .insert([dbData])
            .select()
            .single();

        if (error) {
            console.error('[Calendar] Supabase error creating event:', error);
            throw new Error(error.message);
        }

        return transformDbToPersonalEvent(data);
    } catch (error) {
        console.error('[Calendar] Error creating event:', error);
        throw error;
    }
}

/**
 * Update an existing calendar event
 * Uses direct Supabase call for maximum performance
 */
export async function updateEvent(
    eventId: string,
    dto: UpdateEventDTO
): Promise<PersonalEvent> {
    try {
        const dbData = transformDtoToDb(dto);

        const { data, error } = await supabase
            .from('calendar_events')
            .update(dbData)
            .eq('id', eventId)
            .is('deleted_at', null)
            .select()
            .single();

        if (error) {
            console.error('[Calendar] Supabase error updating event:', error);
            throw new Error(error.message);
        }

        if (!data) {
            throw new Error('Event not found or already deleted');
        }

        return transformDbToPersonalEvent(data);
    } catch (error) {
        console.error('[Calendar] Error updating event:', error);
        throw error;
    }
}

/**
 * Delete a calendar event (soft delete)
 * Uses direct Supabase call for maximum performance
 */
export async function deleteEvent(eventId: string): Promise<EventDeleteResponse> {
    try {
        const { data, error } = await supabase
            .from('calendar_events')
            .update({ deleted_at: new Date().toISOString() })
            .eq('id', eventId)
            .is('deleted_at', null)
            .select()
            .single();

        if (error) {
            console.error('[Calendar] Supabase error deleting event:', error);
            throw new Error(error.message);
        }

        if (!data) {
            throw new Error('Event not found or already deleted');
        }

        return {
            success: true,
            message: 'Event deleted successfully'
        };
    } catch (error) {
        console.error('[Calendar] Error deleting event:', error);
        throw error;
    }
}

// ============================================================================
// Scheduled Activities - API Endpoint (Needs Backend Aggregation)
// ============================================================================

/**
 * Get scheduled activities (campaigns, workflows, sequences) for a date range
 * Uses API endpoint because it aggregates data from multiple tables
 */
export async function getScheduledActivities(
    startDate: Date,
    endDate: Date
): Promise<ScheduledActivity[]> {
    try {
        const start_date = startDate.toISOString().split('T')[0];
        const end_date = endDate.toISOString().split('T')[0];

        const queryParams = new URLSearchParams({
            start_date,
            end_date
        });

        const response = await apiClient.request<ScheduledActivitiesResponse>(
            `/calendar/scheduled-activities?${queryParams.toString()}`,
            { method: 'GET' }
        );

        return response.activities;
    } catch (error) {
        console.error('[Calendar] Error fetching scheduled activities:', error);
        // Return empty array on error to avoid breaking the UI
        return [];
    }
}

// ============================================================================
// Agenda View - API Endpoint (Convenient Combined View)
// ============================================================================

/**
 * Get agenda view (combined personal events + scheduled activities)
 * Uses API endpoint for convenience, but could be replaced with client-side combination
 */
export async function getAgendaView(
    startDate: Date,
    endDate: Date,
    limit: number = 100
): Promise<AgendaResponse> {
    try {
        const start_date = startDate.toISOString().split('T')[0];
        const end_date = endDate.toISOString().split('T')[0];

        const queryParams = new URLSearchParams({
            start_date,
            end_date,
            limit: limit.toString()
        });

        const response = await apiClient.request<AgendaResponse>(
            `/calendar/agenda?${queryParams.toString()}`,
            { method: 'GET' }
        );

        return response;
    } catch (error) {
        console.error('[Calendar] Error fetching agenda:', error);
        throw error;
    }
}

// ============================================================================
// Combined Helper Functions
// ============================================================================

/**
 * Get all calendar items (personal events + scheduled activities) for a date range
 * This is a client-side helper that combines both data sources
 * OPTIMIZED: Uses direct Supabase for personal events + API for scheduled activities
 */
export async function getAllCalendarItems(
    startDate: Date,
    endDate: Date,
    options: CalendarEventsOptions = {}
): Promise<CalendarEvent[]> {
    try {
        // Fetch both personal events (Supabase) and scheduled activities (API) in parallel
        const [personalEvents, scheduledActivities] = await Promise.all([
            getEvents(startDate, endDate, options),
            getScheduledActivities(startDate, endDate)
        ]);

        // Combine and sort by date/time
        const allItems: CalendarEvent[] = [...personalEvents, ...scheduledActivities];

        allItems.sort((a, b) => {
            const dateA = new Date(a.eventDate + 'T' + (a.startTime || '00:00:00'));
            const dateB = new Date(b.eventDate + 'T' + (b.startTime || '00:00:00'));
            return dateA.getTime() - dateB.getTime();
        });

        return allItems;
    } catch (error) {
        console.error('[Calendar] Error fetching all calendar items:', error);
        throw error;
    }
}

/**
 * Get events for a specific day
 * OPTIMIZED: Uses direct Supabase for personal events
 */
export async function getEventsForDay(
    date: Date,
    includeScheduled: boolean = true
): Promise<CalendarEvent[]> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const allItems = await getAllCalendarItems(startOfDay, endOfDay);

    return allItems.filter(item => {
        const itemDate = new Date(item.eventDate);
        return itemDate.toDateString() === date.toDateString();
    });
}

// ============================================================================
// Export all calendar API functions
// ============================================================================

export const calendarApi = {
    // Personal Events (Direct Supabase - FAST)
    getEvents,
    getEvent,
    createEvent,
    updateEvent,
    deleteEvent,

    // Scheduled Activities (API - Aggregation Required)
    getScheduledActivities,

    // Agenda (API - Convenience)
    getAgendaView,

    // Helpers
    getAllCalendarItems,
    getEventsForDay
};

export default calendarApi;
