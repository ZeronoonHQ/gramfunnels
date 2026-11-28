-- ============================================================================
-- Calendar System Database Migration
-- ============================================================================
-- Description: Creates tables for personal calendar events and reminders
-- Author: AI Assistant
-- Date: 2025-12-22
-- ============================================================================

-- ============================================================================
-- TABLE: calendar_events
-- ============================================================================
-- Stores personal calendar events, tasks, and reminders for users
CREATE TABLE IF NOT EXISTS public.calendar_events (
    -- Primary Key
    id uuid NOT NULL DEFAULT gen_random_uuid(),

    -- User Relationship
    user_id uuid NOT NULL,

    -- Event Core Information
    title text NOT NULL,
    description text,

    -- Temporal Information
    event_date date NOT NULL,
    start_time time,  -- NULL for all-day events or tasks without specific times
    end_time time,    -- NULL for all-day events or tasks without specific times
    timezone text DEFAULT 'UTC' NOT NULL,
    is_all_day boolean DEFAULT false NOT NULL,

    -- Classification
    event_type text NOT NULL CHECK (event_type IN ('event', 'task', 'reminder')),
    category text,  -- User-defined category (e.g., 'personal', 'business', 'follow-up')
    priority integer DEFAULT 0 CHECK (priority BETWEEN 0 AND 5),

    -- Task Management
    status text DEFAULT 'pending' NOT NULL CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
    completed_at timestamp with time zone,

    -- Recurrence Support (Future Enhancement)
    recurrence_rule text,  -- iCal RRULE format
    recurrence_parent_id uuid,  -- References parent event if this is a recurrence instance

    -- Visual Customization
    color text DEFAULT '#4CAF50',  -- Hex color for UI theming (Muted green)

    -- Additional Metadata
    location text,
    attendees jsonb DEFAULT '[]'::jsonb,  -- Array of attendee objects
    attachments jsonb DEFAULT '[]'::jsonb,  -- Array of attachment objects
    metadata jsonb DEFAULT '{}'::jsonb,  -- Flexible storage for additional data

    -- Audit Fields
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,  -- Soft delete timestamp

    -- Constraints
    CONSTRAINT calendar_events_pkey PRIMARY KEY (id),
    CONSTRAINT calendar_events_user_id_fkey FOREIGN KEY (user_id)
        REFERENCES auth.users(id) ON DELETE CASCADE,
    CONSTRAINT calendar_events_recurrence_parent_fkey FOREIGN KEY (recurrence_parent_id)
        REFERENCES public.calendar_events(id) ON DELETE CASCADE
);

-- ============================================================================
-- INDEXES for calendar_events
-- ============================================================================

-- Primary query pattern: Get user's events for a date range
CREATE INDEX IF NOT EXISTS idx_calendar_events_user_date
    ON public.calendar_events(user_id, event_date)
    WHERE deleted_at IS NULL;

-- Filter by status
CREATE INDEX IF NOT EXISTS idx_calendar_events_user_status
    ON public.calendar_events(user_id, status)
    WHERE deleted_at IS NULL;

-- Filter by event type
CREATE INDEX IF NOT EXISTS idx_calendar_events_event_type
    ON public.calendar_events(user_id, event_type)
    WHERE deleted_at IS NULL;

-- Global date range queries (for system-wide calendar views)
CREATE INDEX IF NOT EXISTS idx_calendar_events_date_range
    ON public.calendar_events(event_date)
    WHERE deleted_at IS NULL;

-- ============================================================================
-- TABLE: calendar_event_reminders
-- ============================================================================
-- Stores reminder notifications for calendar events
CREATE TABLE IF NOT EXISTS public.calendar_event_reminders (
    -- Primary Key
    id uuid NOT NULL DEFAULT gen_random_uuid(),

    -- Event Relationship
    event_id uuid NOT NULL,

    -- Reminder Configuration
    remind_at timestamp with time zone NOT NULL,
    reminder_type text NOT NULL CHECK (reminder_type IN ('notification', 'email', 'both')),

    -- Status Tracking
    status text DEFAULT 'pending' NOT NULL CHECK (status IN ('pending', 'sent', 'failed')),
    sent_at timestamp with time zone,
    error_message text,

    -- Audit
    created_at timestamp with time zone DEFAULT now() NOT NULL,

    -- Constraints
    CONSTRAINT calendar_event_reminders_pkey PRIMARY KEY (id),
    CONSTRAINT calendar_event_reminders_event_fkey FOREIGN KEY (event_id)
        REFERENCES public.calendar_events(id) ON DELETE CASCADE
);

-- ============================================================================
-- INDEXES for calendar_event_reminders
-- ============================================================================

-- Primary query pattern: Find pending reminders that need to be sent
CREATE INDEX IF NOT EXISTS idx_calendar_reminders_pending
    ON public.calendar_event_reminders(remind_at)
    WHERE status = 'pending';

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

-- Enable RLS on calendar_events
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;

-- Enable RLS on calendar_event_reminders
ALTER TABLE public.calendar_event_reminders ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- RLS POLICIES for calendar_events
-- ============================================================================

-- Policy: Users can view their own calendar events
CREATE POLICY "Users can view own calendar events"
    ON public.calendar_events
    FOR SELECT
    USING (auth.uid() = user_id AND deleted_at IS NULL);

-- Policy: Users can insert their own calendar events
CREATE POLICY "Users can insert own calendar events"
    ON public.calendar_events
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own calendar events
CREATE POLICY "Users can update own calendar events"
    ON public.calendar_events
    FOR UPDATE
    USING (auth.uid() = user_id);

-- Policy: Users can delete their own calendar events
CREATE POLICY "Users can delete own calendar events"
    ON public.calendar_events
    FOR DELETE
    USING (auth.uid() = user_id);

-- ============================================================================
-- RLS POLICIES for calendar_event_reminders
-- ============================================================================

-- Policy: Users can view reminders for their own events
CREATE POLICY "Users can view own event reminders"
    ON public.calendar_event_reminders
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.calendar_events
            WHERE id = event_id AND user_id = auth.uid()
        )
    );

-- Policy: Users can manage reminders for their own events
CREATE POLICY "Users can insert own event reminders"
    ON public.calendar_event_reminders
    FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.calendar_events
            WHERE id = event_id AND user_id = auth.uid()
        )
    );

CREATE POLICY "Users can update own event reminders"
    ON public.calendar_event_reminders
    FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM public.calendar_events
            WHERE id = event_id AND user_id = auth.uid()
        )
    );

CREATE POLICY "Users can delete own event reminders"
    ON public.calendar_event_reminders
    FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM public.calendar_events
            WHERE id = event_id AND user_id = auth.uid()
        )
    );

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Function to auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_calendar_events_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to call the function before UPDATE
CREATE TRIGGER calendar_events_updated_at_trigger
    BEFORE UPDATE ON public.calendar_events
    FOR EACH ROW
    EXECUTE FUNCTION update_calendar_events_updated_at();

-- ============================================================================
-- COMMENTS (Documentation)
-- ============================================================================

COMMENT ON TABLE public.calendar_events IS 'Personal calendar events, tasks, and reminders for users';
COMMENT ON TABLE public.calendar_event_reminders IS 'Reminder notifications for calendar events';

COMMENT ON COLUMN public.calendar_events.event_type IS 'Type of calendar entry: event, task, or reminder';
COMMENT ON COLUMN public.calendar_events.status IS 'Current status: pending, in_progress, completed, or cancelled';
COMMENT ON COLUMN public.calendar_events.deleted_at IS 'Soft delete timestamp - NULL means not deleted';
COMMENT ON COLUMN public.calendar_events.recurrence_rule IS 'iCal RRULE format for recurring events (future feature)';

-- ============================================================================
-- MIGRATION COMPLETE
-- ============================================================================
-- Tables created: calendar_events, calendar_event_reminders
-- Indexes created: 5 indexes for optimized queries
-- RLS enabled: Full row-level security on both tables
-- Triggers created: Auto-update timestamp trigger
-- ============================================================================
