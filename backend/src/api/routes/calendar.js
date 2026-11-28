// src/api/routes/calendar.js - Calendar Events API Routes

import express from 'express';
import { supabase } from '../../config/supabase.js';
import { authMiddleware } from '../middleware/auth.js';

const router = express.Router();

// ============================================================================
// CALENDAR EVENTS ENDPOINTS
// ============================================================================

/**
 * GET /api/calendar/events
 * Get personal calendar events for a date range
 * Query params:
 *   - start_date: ISO date string (required)
 *   - end_date: ISO date string (required)
 *   - event_type: 'event' | 'task' | 'reminder' (optional)
 *   - status: 'pending' | 'in_progress' | 'completed' | 'cancelled' (optional)
 */
router.get('/events', authMiddleware, async (req, res) => {
    try {
        const { start_date, end_date, event_type, status } = req.query;
        const userId = req.user.id;

        console.log(`[Calendar API] Fetching events for user ${userId}, range: ${start_date} to ${end_date}`);

        // Validate required params
        if (!start_date || !end_date) {
            return res.status(400).json({
                error: 'Missing required parameters: start_date and end_date'
            });
        }

        // Build query
        let query = supabase
            .from('calendar_events')
            .select('*')
            .eq('user_id', userId)
            .is('deleted_at', null)
            .gte('event_date', start_date)
            .lte('event_date', end_date)
            .order('event_date', { ascending: true })
            .order('start_time', { ascending: true });

        // Apply optional filters
        if (event_type) {
            query = query.eq('event_type', event_type);
        }
        if (status) {
            query = query.eq('status', status);
        }

        const { data: events, error } = await query;

        if (error) {
            console.error('[Calendar API] Error fetching events:', error);
            return res.status(500).json({ error: error.message });
        }

        console.log(`[Calendar API] Found ${events.length} events`);

        // Transform to API response format
        const transformedEvents = events.map(event => ({
            id: event.id,
            type: 'personal',
            eventType: event.event_type,
            title: event.title,
            description: event.description,
            eventDate: event.event_date,
            startTime: event.start_time,
            endTime: event.end_time,
            isAllDay: event.is_all_day,
            timezone: event.timezone,
            category: event.category,
            priority: event.priority,
            status: event.status,
            color: event.color,
            location: event.location,
            attendees: event.attendees || [],
            metadata: event.metadata || {},
            editable: true,
            completedAt: event.completed_at,
            createdAt: event.created_at,
            updatedAt: event.updated_at
        }));

        res.json({
            events: transformedEvents,
            total: transformedEvents.length
        });

    } catch (error) {
        console.error('[Calendar API] Unexpected error fetching events:', error);
        res.status(500).json({ error: 'Failed to fetch calendar events' });
    }
});

/**
 * GET /api/calendar/events/:id
 * Get a single calendar event by ID
 */
router.get('/events/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;

        const { data: event, error } = await supabase
            .from('calendar_events')
            .select('*')
            .eq('id', id)
            .eq('user_id', userId)
            .is('deleted_at', null)
            .single();

        if (error || !event) {
            return res.status(404).json({ error: 'Event not found' });
        }

        // Transform to API response format
        const transformedEvent = {
            id: event.id,
            type: 'personal',
            eventType: event.event_type,
            title: event.title,
            description: event.description,
            eventDate: event.event_date,
            startTime: event.start_time,
            endTime: event.end_time,
            isAllDay: event.is_all_day,
            timezone: event.timezone,
            category: event.category,
            priority: event.priority,
            status: event.status,
            color: event.color,
            location: event.location,
            attendees: event.attendees || [],
            metadata: event.metadata || {},
            editable: true,
            completedAt: event.completed_at,
            createdAt: event.created_at,
            updatedAt: event.updated_at
        };

        res.json(transformedEvent);

    } catch (error) {
        console.error('[Calendar API] Error fetching event:', error);
        res.status(500).json({ error: 'Failed to fetch event' });
    }
});

/**
 * POST /api/calendar/events
 * Create a new calendar event
 */
router.post('/events', authMiddleware, async (req, res) => {
    try {
        const userId = req.user.id;
        const {
            title,
            description,
            event_date,
            start_time,
            end_time,
            event_type,
            category,
            priority,
            color,
            location,
            is_all_day,
            timezone,
            attendees,
            metadata
        } = req.body;

        console.log(`[Calendar API] Creating event for user ${userId}: ${title}`);

        // Validate required fields
        if (!title || !event_date || !event_type) {
            return res.status(400).json({
                error: 'Missing required fields: title, event_date, event_type'
            });
        }

        // Validate event_type
        if (!['event', 'task', 'reminder'].includes(event_type)) {
            return res.status(400).json({
                error: 'Invalid event_type. Must be: event, task, or reminder'
            });
        }

        // Build event data
        const eventData = {
            user_id: userId,
            title,
            description: description || null,
            event_date,
            start_time: start_time || null,
            end_time: end_time || null,
            event_type,
            category: category || null,
            priority: priority !== undefined ? priority : 0,
            color: color || '#00C853',
            location: location || null,
            is_all_day: is_all_day || false,
            timezone: timezone || 'UTC',
            attendees: attendees || [],
            metadata: metadata || {},
            status: 'pending'
        };

        const { data: newEvent, error } = await supabase
            .from('calendar_events')
            .insert([eventData])
            .select()
            .single();

        if (error) {
            console.error('[Calendar API] Error creating event:', error);
            return res.status(500).json({ error: error.message });
        }

        console.log(`[Calendar API] Event created successfully: ${newEvent.id}`);

        // Transform to API response format
        const transformedEvent = {
            id: newEvent.id,
            type: 'personal',
            eventType: newEvent.event_type,
            title: newEvent.title,
            description: newEvent.description,
            eventDate: newEvent.event_date,
            startTime: newEvent.start_time,
            endTime: newEvent.end_time,
            isAllDay: newEvent.is_all_day,
            timezone: newEvent.timezone,
            category: newEvent.category,
            priority: newEvent.priority,
            status: newEvent.status,
            color: newEvent.color,
            location: newEvent.location,
            attendees: newEvent.attendees || [],
            metadata: newEvent.metadata || {},
            editable: true,
            completedAt: newEvent.completed_at,
            createdAt: newEvent.created_at,
            updatedAt: newEvent.updated_at
        };

        res.status(201).json(transformedEvent);

    } catch (error) {
        console.error('[Calendar API] Unexpected error creating event:', error);
        res.status(500).json({ error: 'Failed to create event' });
    }
});

/**
 * PUT /api/calendar/events/:id
 * Update an existing calendar event
 */
router.put('/events/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;
        const {
            title,
            description,
            event_date,
            start_time,
            end_time,
            event_type,
            category,
            priority,
            status,
            color,
            location,
            is_all_day,
            timezone,
            attendees,
            metadata
        } = req.body;

        console.log(`[Calendar API] Updating event ${id} for user ${userId}`);

        // Verify event exists and belongs to user
        const { data: existingEvent, error: fetchError } = await supabase
            .from('calendar_events')
            .select('id')
            .eq('id', id)
            .eq('user_id', userId)
            .is('deleted_at', null)
            .single();

        if (fetchError || !existingEvent) {
            return res.status(404).json({ error: 'Event not found' });
        }

        // Build update data (only include provided fields)
        const updateData = {};
        if (title !== undefined) updateData.title = title;
        if (description !== undefined) updateData.description = description;
        if (event_date !== undefined) updateData.event_date = event_date;
        if (start_time !== undefined) updateData.start_time = start_time;
        if (end_time !== undefined) updateData.end_time = end_time;
        if (event_type !== undefined) {
            if (!['event', 'task', 'reminder'].includes(event_type)) {
                return res.status(400).json({
                    error: 'Invalid event_type. Must be: event, task, or reminder'
                });
            }
            updateData.event_type = event_type;
        }
        if (category !== undefined) updateData.category = category;
        if (priority !== undefined) updateData.priority = priority;
        if (status !== undefined) {
            if (!['pending', 'in_progress', 'completed', 'cancelled'].includes(status)) {
                return res.status(400).json({
                    error: 'Invalid status. Must be: pending, in_progress, completed, or cancelled'
                });
            }
            updateData.status = status;
            // Auto-set completed_at when status changes to completed
            if (status === 'completed') {
                updateData.completed_at = new Date().toISOString();
            }
        }
        if (color !== undefined) updateData.color = color;
        if (location !== undefined) updateData.location = location;
        if (is_all_day !== undefined) updateData.is_all_day = is_all_day;
        if (timezone !== undefined) updateData.timezone = timezone;
        if (attendees !== undefined) updateData.attendees = attendees;
        if (metadata !== undefined) updateData.metadata = metadata;

        const { data: updatedEvent, error } = await supabase
            .from('calendar_events')
            .update(updateData)
            .eq('id', id)
            .eq('user_id', userId)
            .select()
            .single();

        if (error) {
            console.error('[Calendar API] Error updating event:', error);
            return res.status(500).json({ error: error.message });
        }

        console.log(`[Calendar API] Event updated successfully: ${id}`);

        // Transform to API response format
        const transformedEvent = {
            id: updatedEvent.id,
            type: 'personal',
            eventType: updatedEvent.event_type,
            title: updatedEvent.title,
            description: updatedEvent.description,
            eventDate: updatedEvent.event_date,
            startTime: updatedEvent.start_time,
            endTime: updatedEvent.end_time,
            isAllDay: updatedEvent.is_all_day,
            timezone: updatedEvent.timezone,
            category: updatedEvent.category,
            priority: updatedEvent.priority,
            status: updatedEvent.status,
            color: updatedEvent.color,
            location: updatedEvent.location,
            attendees: updatedEvent.attendees || [],
            metadata: updatedEvent.metadata || {},
            editable: true,
            completedAt: updatedEvent.completed_at,
            createdAt: updatedEvent.created_at,
            updatedAt: updatedEvent.updated_at
        };

        res.json(transformedEvent);

    } catch (error) {
        console.error('[Calendar API] Unexpected error updating event:', error);
        res.status(500).json({ error: 'Failed to update event' });
    }
});

/**
 * DELETE /api/calendar/events/:id
 * Soft delete a calendar event
 */
router.delete('/events/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;

        console.log(`[Calendar API] Deleting event ${id} for user ${userId}`);

        // Verify event exists and belongs to user
        const { data: existingEvent, error: fetchError } = await supabase
            .from('calendar_events')
            .select('id')
            .eq('id', id)
            .eq('user_id', userId)
            .is('deleted_at', null)
            .single();

        if (fetchError || !existingEvent) {
            return res.status(404).json({ error: 'Event not found' });
        }

        // Soft delete by setting deleted_at timestamp
        const { error } = await supabase
            .from('calendar_events')
            .update({ deleted_at: new Date().toISOString() })
            .eq('id', id)
            .eq('user_id', userId);

        if (error) {
            console.error('[Calendar API] Error deleting event:', error);
            return res.status(500).json({ error: error.message });
        }

        console.log(`[Calendar API] Event soft-deleted successfully: ${id}`);

        res.json({
            success: true,
            message: 'Event deleted successfully',
            id
        });

    } catch (error) {
        console.error('[Calendar API] Unexpected error deleting event:', error);
        res.status(500).json({ error: 'Failed to delete event' });
    }
});

// ============================================================================
// SCHEDULED ACTIVITIES ENDPOINTS
// ============================================================================

/**
 * GET /api/calendar/scheduled-activities
 * Get read-only scheduled activities from campaigns, workflows, and sequences
 * Query params:
 *   - start_date: ISO date string (required)
 *   - end_date: ISO date string (required)
 */
router.get('/scheduled-activities', authMiddleware, async (req, res) => {
    try {
        const { start_date, end_date } = req.query;
        const userId = req.user.id;

        console.log(`[Calendar API] Fetching scheduled activities for user ${userId}`);

        // Validate required params
        if (!start_date || !end_date) {
            return res.status(400).json({
                error: 'Missing required parameters: start_date and end_date'
            });
        }

        const startDateTime = new Date(start_date + 'T00:00:00Z');
        const endDateTime = new Date(end_date + 'T23:59:59Z');

        const activities = [];

        // Fetch Campaign Schedule items
        try {
            const { data: campaignSchedule, error: csError } = await supabase
                .from('campaign_schedule')
                .select(`
                    id,
                    scheduled_for,
                    status,
                    message_type,
                    campaign_id,
                    campaigns!inner (
                        id,
                        name,
                        user_id
                    ),
                    campaign_leads!inner (
                        username
                    )
                `)
                .eq('campaigns.user_id', userId)
                .gte('scheduled_for', startDateTime.toISOString())
                .lte('scheduled_for', endDateTime.toISOString())
                .in('status', ['pending', 'queued']);

            if (!csError && campaignSchedule) {
                campaignSchedule.forEach(item => {
                    const scheduledDate = new Date(item.scheduled_for);
                    activities.push({
                        id: item.id,
                        type: 'scheduled_campaign',
                        sourceType: 'campaign_schedule',
                        sourceId: item.campaign_id,
                        title: `${item.campaigns.name} - DM`,
                        description: `Scheduled ${item.message_type} to @${item.campaign_leads?.username || 'lead'}`,
                        eventDate: scheduledDate.toISOString().split('T')[0],
                        startTime: scheduledDate.toISOString().split('T')[1].split('.')[0],
                        status: item.status,
                        color: '#9C27B0',  // Purple for campaigns
                        editable: false,
                        metadata: {
                            campaignId: item.campaign_id,
                            campaignName: item.campaigns.name,
                            leadUsername: item.campaign_leads?.username,
                            messageType: item.message_type
                        }
                    });
                });
            }
        } catch (err) {
            console.error('[Calendar API] Error fetching campaign schedule:', err);
        }

        // Fetch Workflow executions
        try {
            const { data: workflows, error: wfError } = await supabase
                .from('workflows')
                .select('id, name, next_execution_at, status')
                .eq('user_id', userId)
                .not('next_execution_at', 'is', null)
                .gte('next_execution_at', startDateTime.toISOString())
                .lte('next_execution_at', endDateTime.toISOString())
                .in('status', ['running', 'active']);

            if (!wfError && workflows) {
                workflows.forEach(workflow => {
                    const executionDate = new Date(workflow.next_execution_at);
                    activities.push({
                        id: workflow.id,
                        type: 'workflow_execution',
                        sourceType: 'workflow',
                        sourceId: workflow.id,
                        title: `${workflow.name} - Execution`,
                        description: 'Scheduled workflow execution',
                        eventDate: executionDate.toISOString().split('T')[0],
                        startTime: executionDate.toISOString().split('T')[1].split('.')[0],
                        status: workflow.status,
                        color: '#00BCD4',  // Cyan for workflows
                        editable: false,
                        metadata: {
                            workflowId: workflow.id,
                            workflowName: workflow.name
                        }
                    });
                });
            }
        } catch (err) {
            console.error('[Calendar API] Error fetching workflows:', err);
        }

        // Fetch Sequence enrollments
        try {
            const { data: sequences, error: seqError } = await supabase
                .from('sequence_enrollments')
                .select(`
                    id,
                    next_action_at,
                    current_step,
                    status,
                    lead_username,
                    sequence_templates!inner (
                        id,
                        name,
                        user_id
                    )
                `)
                .eq('sequence_templates.user_id', userId)
                .not('next_action_at', 'is', null)
                .gte('next_action_at', startDateTime.toISOString())
                .lte('next_action_at', endDateTime.toISOString())
                .eq('status', 'active');

            if (!seqError && sequences) {
                sequences.forEach(seq => {
                    const actionDate = new Date(seq.next_action_at);
                    activities.push({
                        id: seq.id,
                        type: 'sequence_action',
                        sourceType: 'sequence_enrollment',
                        sourceId: seq.id,
                        title: `${seq.sequence_templates.name} - Step ${seq.current_step}`,
                        description: `Next action for @${seq.lead_username || 'lead'}`,
                        eventDate: actionDate.toISOString().split('T')[0],
                        startTime: actionDate.toISOString().split('T')[1].split('.')[0],
                        status: seq.status,
                        color: '#FF5722',  // Deep Orange for sequences
                        editable: false,
                        metadata: {
                            sequenceId: seq.sequence_templates.id,
                            sequenceName: seq.sequence_templates.name,
                            enrollmentId: seq.id,
                            leadUsername: seq.lead_username,
                            currentStep: seq.current_step
                        }
                    });
                });
            }
        } catch (err) {
            console.error('[Calendar API] Error fetching sequences:', err);
        }

        // Sort activities by date and time
        activities.sort((a, b) => {
            const dateTimeA = new Date(a.eventDate + 'T' + a.startTime);
            const dateTimeB = new Date(b.eventDate + 'T' + b.startTime);
            return dateTimeA - dateTimeB;
        });

        console.log(`[Calendar API] Found ${activities.length} scheduled activities`);

        res.json({
            activities,
            total: activities.length
        });

    } catch (error) {
        console.error('[Calendar API] Unexpected error fetching scheduled activities:', error);
        res.status(500).json({ error: 'Failed to fetch scheduled activities' });
    }
});

/**
 * GET /api/calendar/agenda
 * Get combined agenda view of personal events and scheduled activities
 * Query params:
 *   - start_date: ISO date string (required)
 *   - end_date: ISO date string (required)
 *   - limit: Number of items to return (optional, default: 100)
 */
router.get('/agenda', authMiddleware, async (req, res) => {
    try {
        const { start_date, end_date, limit = 100 } = req.query;
        const userId = req.user.id;

        console.log(`[Calendar API] Fetching agenda for user ${userId}`);

        // Validate required params
        if (!start_date || !end_date) {
            return res.status(400).json({
                error: 'Missing required parameters: start_date and end_date'
            });
        }

        // Fetch personal events
        const { data: personalEvents, error: eventsError } = await supabase
            .from('calendar_events')
            .select('*')
            .eq('user_id', userId)
            .is('deleted_at', null)
            .gte('event_date', start_date)
            .lte('event_date', end_date)
            .order('event_date', { ascending: true })
            .order('start_time', { ascending: true });

        if (eventsError) {
            console.error('[Calendar API] Error fetching personal events for agenda:', eventsError);
            return res.status(500).json({ error: eventsError.message });
        }

        // Transform personal events
        const transformedPersonalEvents = (personalEvents || []).map(event => ({
            id: event.id,
            type: 'personal',
            eventType: event.event_type,
            title: event.title,
            description: event.description,
            eventDate: event.event_date,
            startTime: event.start_time,
            endTime: event.end_time,
            isAllDay: event.is_all_day,
            status: event.status,
            color: event.color,
            editable: true,
            metadata: event.metadata || {}
        }));

        // Fetch scheduled activities (reuse the logic from scheduled-activities endpoint)
        // Note: This is a simplified version - in production, you might want to extract this logic
        const scheduledActivitiesReq = await fetch(
            `${req.protocol}://${req.get('host')}/api/calendar/scheduled-activities?start_date=${start_date}&end_date=${end_date}`,
            {
                headers: {
                    'Authorization': req.headers.authorization
                }
            }
        );

        let scheduledActivities = [];
        if (scheduledActivitiesReq.ok) {
            const scheduledData = await scheduledActivitiesReq.json();
            scheduledActivities = scheduledData.activities || [];
        }

        // Combine and sort all items
        const allItems = [...transformedPersonalEvents, ...scheduledActivities];
        allItems.sort((a, b) => {
            const dateA = new Date(a.eventDate + 'T' + (a.startTime || '00:00:00'));
            const dateB = new Date(b.eventDate + 'T' + (b.startTime || '00:00:00'));
            return dateA - dateB;
        });

        // Apply limit
        const limitedItems = allItems.slice(0, parseInt(limit));

        console.log(`[Calendar API] Agenda: ${limitedItems.length} items (${transformedPersonalEvents.length} personal, ${scheduledActivities.length} scheduled)`);

        res.json({
            items: limitedItems,
            total: allItems.length,
            personalCount: transformedPersonalEvents.length,
            scheduledCount: scheduledActivities.length
        });

    } catch (error) {
        console.error('[Calendar API] Unexpected error fetching agenda:', error);
        res.status(500).json({ error: 'Failed to fetch agenda' });
    }
});

// ============================================================================
// Export Router
// ============================================================================

export default router;
