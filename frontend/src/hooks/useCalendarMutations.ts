// ============================================================================
// Calendar Mutations React Query Hooks
// ============================================================================

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { UseMutationResult } from '@tanstack/react-query';
import { createEvent, updateEvent, deleteEvent } from '../utils/calendarApi';
import { calendarKeys } from './useCalendarEvents';
import type {
    PersonalEvent,
    CreateEventDTO,
    UpdateEventDTO,
    EventDeleteResponse
} from '../types/calendar';

// ============================================================================
// Mutation Types
// ============================================================================

interface UpdateEventParams {
    id: string;
    data: UpdateEventDTO;
}

// ============================================================================
// Main Hook
// ============================================================================

/**
 * Hook that provides calendar event mutation operations
 * Includes automatic query invalidation on success
 */
export function useCalendarMutations() {
    const queryClient = useQueryClient();

    // Create Event Mutation
    const createEventMutation = useMutation({
        mutationFn: (data: CreateEventDTO) => createEvent(data),
        onSuccess: (newEvent: PersonalEvent) => {
            // Invalidate all calendar queries to refetch with new event
            queryClient.invalidateQueries({ queryKey: calendarKeys.all });

            console.log('[Calendar Mutations] Event created successfully:', newEvent.id);
        },
        onError: (error: Error) => {
            console.error('[Calendar Mutations] Error creating event:', error);
        }
    });

    // Update Event Mutation
    const updateEventMutation = useMutation({
        mutationFn: ({ id, data }: UpdateEventParams) => updateEvent(id, data),
        onMutate: async ({ id, data }: UpdateEventParams) => {
            // Cancel any outgoing refetches to avoid overwriting optimistic update
            await queryClient.cancelQueries({ queryKey: calendarKeys.events() });

            // Snapshot the previous value
            const previousEvents = queryClient.getQueriesData({ queryKey: calendarKeys.events() });

            // Optimistically update all event queries
            queryClient.setQueriesData(
                { queryKey: calendarKeys.events() },
                (old: PersonalEvent[] | undefined) => {
                    if (!old) return old;
                    return old.map(event =>
                        event.id === id ? { ...event, ...data } : event
                    );
                }
            );

            // Return context with previous data
            return { previousEvents };
        },
        onSuccess: (updatedEvent: PersonalEvent, variables) => {
            // Invalidate specific queries
            queryClient.invalidateQueries({ queryKey: calendarKeys.event(variables.id) });
            queryClient.invalidateQueries({ queryKey: calendarKeys.all });

            console.log('[Calendar Mutations] Event updated successfully:', updatedEvent.id);
        },
        onError: (error: Error, variables, context) => {
            console.error('[Calendar Mutations] Error updating event:', error);

            // Rollback optimistic update on error
            if (context?.previousEvents) {
                context.previousEvents.forEach(([queryKey, data]) => {
                    queryClient.setQueryData(queryKey, data);
                });
            }
        },
        onSettled: () => {
            // Always refetch after error or success
            queryClient.invalidateQueries({ queryKey: calendarKeys.events() });
        }
    });

    // Delete Event Mutation
    const deleteEventMutation = useMutation({
        mutationFn: (eventId: string) => deleteEvent(eventId),
        onMutate: async (eventId: string) => {
            // Cancel queries
            await queryClient.cancelQueries({ queryKey: calendarKeys.events() });

            // Snapshot previous data
            const previousEvents = queryClient.getQueriesData({ queryKey: calendarKeys.events() });

            // Optimistically remove the event
            queryClient.setQueriesData(
                { queryKey: calendarKeys.events() },
                (old: PersonalEvent[] | undefined) => {
                    if (!old) return old;
                    return old.filter(event => event.id !== eventId);
                }
            );

            return { previousEvents };
        },
        onSuccess: (result: EventDeleteResponse, eventId: string) => {
            // Invalidate queries
            queryClient.invalidateQueries({ queryKey: calendarKeys.event(eventId) });
            queryClient.invalidateQueries({ queryKey: calendarKeys.all });

            console.log('[Calendar Mutations] Event deleted successfully:', eventId);
        },
        onError: (error: Error, eventId: string, context) => {
            console.error('[Calendar Mutations] Error deleting event:', error);

            // Rollback on error
            if (context?.previousEvents) {
                context.previousEvents.forEach(([queryKey, data]) => {
                    queryClient.setQueryData(queryKey, data);
                });
            }
        },
        onSettled: () => {
            // Refetch to ensure consistency
            queryClient.invalidateQueries({ queryKey: calendarKeys.events() });
        }
    });

    return {
        createEvent: createEventMutation,
        updateEvent: updateEventMutation,
        deleteEvent: deleteEventMutation,

        // Convenience properties
        isCreating: createEventMutation.isPending,
        isUpdating: updateEventMutation.isPending,
        isDeleting: deleteEventMutation.isPending,
        isMutating: createEventMutation.isPending || updateEventMutation.isPending || deleteEventMutation.isPending
    };
}

// ============================================================================
// Individual Mutation Hooks (for more granular control)
// ============================================================================

/**
 * Hook for creating a calendar event
 */
export function useCreateEvent(): UseMutationResult<PersonalEvent, Error, CreateEventDTO> {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (data: CreateEventDTO) => createEvent(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: calendarKeys.all });
        }
    });
}

/**
 * Hook for updating a calendar event
 */
export function useUpdateEvent(): UseMutationResult<PersonalEvent, Error, UpdateEventParams> {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, data }: UpdateEventParams) => updateEvent(id, data),
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: calendarKeys.event(variables.id) });
            queryClient.invalidateQueries({ queryKey: calendarKeys.all });
        }
    });
}

/**
 * Hook for deleting a calendar event
 */
export function useDeleteEvent(): UseMutationResult<EventDeleteResponse, Error, string> {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (eventId: string) => deleteEvent(eventId),
        onSuccess: (_, eventId) => {
            queryClient.invalidateQueries({ queryKey: calendarKeys.event(eventId) });
            queryClient.invalidateQueries({ queryKey: calendarKeys.all });
        }
    });
}

// ============================================================================
// Export all
// ============================================================================

export default {
    useCalendarMutations,
    useCreateEvent,
    useUpdateEvent,
    useDeleteEvent
};
