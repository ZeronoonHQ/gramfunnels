// ============================================================================
// Calendar Events React Query Hooks
// ============================================================================

import { useQuery } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import {
    calendarApi,
    getEvents,
    getEvent,
    getScheduledActivities,
    getAllCalendarItems,
    getEventsForDay,
    getAgendaView
} from '../utils/calendarApi';
import type {
    PersonalEvent,
    ScheduledActivity,
    CalendarEvent,
    CalendarEventsOptions,
    AgendaResponse
} from '../types/calendar';

// ============================================================================
// Query Keys
// ============================================================================

export const calendarKeys = {
    all: ['calendar'] as const,
    events: () => [...calendarKeys.all, 'events'] as const,
    eventsRange: (startDate: Date, endDate: Date, options?: CalendarEventsOptions) =>
        [...calendarKeys.events(), { startDate, endDate, options }] as const,
    event: (id: string) => [...calendarKeys.events(), id] as const,
    scheduled: () => [...calendarKeys.all, 'scheduled'] as const,
    scheduledRange: (startDate: Date, endDate: Date) =>
        [...calendarKeys.scheduled(), { startDate, endDate }] as const,
    agenda: () => [...calendarKeys.all, 'agenda'] as const,
    agendaRange: (startDate: Date, endDate: Date, limit?: number) =>
        [...calendarKeys.agenda(), { startDate, endDate, limit }] as const,
    allItems: () => [...calendarKeys.all, 'allItems'] as const,
    allItemsRange: (startDate: Date, endDate: Date, options?: CalendarEventsOptions) =>
        [...calendarKeys.allItems(), { startDate, endDate, options }] as const,
    dayEvents: (date: Date) => [...calendarKeys.all, 'day', date.toISOString().split('T')[0]] as const
};

// ============================================================================
// Personal Events Hooks
// ============================================================================

/**
 * Hook to fetch personal calendar events for a date range
 *
 * @param startDate - Start of date range
 * @param endDate - End of date range
 * @param options - Filter options (event_type, status)
 */
export function useCalendarEvents(
    startDate: Date,
    endDate: Date,
    options: CalendarEventsOptions = {}
): UseQueryResult<PersonalEvent[], Error> {
    return useQuery({
        queryKey: calendarKeys.eventsRange(startDate, endDate, options),
        queryFn: () => getEvents(startDate, endDate, options),
        staleTime: 1000 * 60 * 5, // 5 minutes
        gcTime: 1000 * 60 * 10,   // 10 minutes (formerly cacheTime)
        retry: 2
    });
}

/**
 * Hook to fetch a single calendar event by ID
 *
 * @param eventId - Event ID
 * @param enabled - Whether to enable the query
 */
export function useCalendarEvent(
    eventId: string | null,
    enabled: boolean = true
): UseQueryResult<PersonalEvent, Error> {
    return useQuery({
        queryKey: calendarKeys.event(eventId || ''),
        queryFn: () => getEvent(eventId!),
        enabled: enabled && !!eventId,
        staleTime: 1000 * 60 * 5,
        gcTime: 1000 * 60 * 10,
        retry: 2
    });
}

// ============================================================================
// Scheduled Activities Hooks
// ============================================================================

/**
 * Hook to fetch scheduled activities (campaigns, workflows, sequences)
 *
 * @param startDate - Start of date range
 * @param endDate - End of date range
 */
export function useScheduledActivities(
    startDate: Date,
    endDate: Date
): UseQueryResult<ScheduledActivity[], Error> {
    return useQuery({
        queryKey: calendarKeys.scheduledRange(startDate, endDate),
        queryFn: () => getScheduledActivities(startDate, endDate),
        staleTime: 1000 * 60 * 2, // 2 minutes (more frequent for real-time data)
        gcTime: 1000 * 60 * 5,    // 5 minutes
        retry: 1 // Less retry for scheduled activities
    });
}

// ============================================================================
// Combined Hooks
// ============================================================================

/**
 * Hook to fetch all calendar items (personal events + scheduled activities)
 *
 * @param startDate - Start of date range
 * @param endDate - End of date range
 * @param options - Filter options for personal events
 */
export function useAllCalendarItems(
    startDate: Date,
    endDate: Date,
    options: CalendarEventsOptions = {}
): UseQueryResult<CalendarEvent[], Error> {
    return useQuery({
        queryKey: calendarKeys.allItemsRange(startDate, endDate, options),
        queryFn: () => getAllCalendarItems(startDate, endDate, options),
        staleTime: 1000 * 60 * 3, // 3 minutes (balance between personal and scheduled)
        gcTime: 1000 * 60 * 10,
        retry: 2
    });
}

/**
 * Hook to fetch events for a specific day
 *
 * @param date - The date to fetch events for
 * @param includeScheduled - Whether to include scheduled activities
 */
export function useEventsForDay(
    date: Date,
    includeScheduled: boolean = true
): UseQueryResult<CalendarEvent[], Error> {
    return useQuery({
        queryKey: calendarKeys.dayEvents(date),
        queryFn: () => getEventsForDay(date, includeScheduled),
        staleTime: 1000 * 60 * 3,
        gcTime: 1000 * 60 * 10,
        retry: 2
    });
}

// ============================================================================
// Agenda View Hook
// ============================================================================

/**
 * Hook to fetch agenda view (combined and sorted calendar items)
 *
 * @param startDate - Start of date range
 * @param endDate - End of date range
 * @param limit - Maximum number of items to return
 */
export function useAgendaView(
    startDate: Date,
    endDate: Date,
    limit: number = 100
): UseQueryResult<AgendaResponse, Error> {
    return useQuery({
        queryKey: calendarKeys.agendaRange(startDate, endDate, limit),
        queryFn: () => getAgendaView(startDate, endDate, limit),
        staleTime: 1000 * 60 * 3,
        gcTime: 1000 * 60 * 10,
        retry: 2
    });
}

// ============================================================================
// Export all hooks
// ============================================================================

export default {
    useCalendarEvents,
    useCalendarEvent,
    useScheduledActivities,
    useAllCalendarItems,
    useEventsForDay,
    useAgendaView
};
