-- Contact Lists System Migration
-- WARNING: This migration creates new tables for the contact management system
-- Run this migration in staging environment first to test

-- Table: contact_lists
-- Stores contact list metadata (collections of contacts)
CREATE TABLE public.contact_lists (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name text NOT NULL,
    description text,
    contact_count integer DEFAULT 0 CHECK (contact_count >= 0),

    -- UI Customization
    color text DEFAULT '#1D9BF0',
    icon text DEFAULT 'users',

    -- Metadata
    is_favorite boolean DEFAULT false,
    sort_order integer DEFAULT 0,

    -- Timestamps
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    last_contact_added_at timestamptz
);

CREATE INDEX idx_contact_lists_user_id ON contact_lists(user_id);
CREATE INDEX idx_contact_lists_user_favorite ON contact_lists(user_id, is_favorite);

-- Table: contact_list_contacts
-- Stores individual contacts with rich metadata
CREATE TABLE public.contact_list_contacts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    contact_list_id uuid NOT NULL REFERENCES contact_lists(id) ON DELETE CASCADE,

    -- Identity (normalized to prevent duplicates)
    username text NOT NULL,
    platform_id uuid REFERENCES platforms(id),
    platform_username text NOT NULL, -- lowercase normalized username

    -- Profile Data
    profile_data jsonb DEFAULT '{}'::jsonb,
    display_name text,
    bio text,
    profile_image_url text,
    followers_count integer DEFAULT 0,
    following_count integer DEFAULT 0,
    is_verified boolean DEFAULT false,

    -- Contact Management
    tags jsonb DEFAULT '[]'::jsonb,
    notes text,

    -- Scoring & Priority
    quality_score numeric(5,2) DEFAULT 0.00 CHECK (quality_score >= 0 AND quality_score <= 100),
    priority text DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
    engagement_level text DEFAULT 'unknown' CHECK (engagement_level IN ('unknown', 'cold', 'warm', 'hot', 'active')),

    -- Interaction Tracking
    interaction_history jsonb DEFAULT '{
        "messages_sent": 0,
        "messages_received": 0,
        "last_message_sent_at": null,
        "last_message_received_at": null,
        "reply_rate": 0,
        "campaigns": []
    }'::jsonb,

    -- Status
    status text DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'replied', 'interested', 'converted', 'not_interested', 'unresponsive')),

    -- Source
    source_campaign_id uuid REFERENCES scraping_campaigns(id),
    source_type text,

    -- Timestamps
    first_added_at timestamptz DEFAULT now() NOT NULL,
    last_interaction_at timestamptz,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL
);

-- Prevent duplicate contacts in same list
CREATE UNIQUE INDEX idx_contact_unique ON contact_list_contacts(contact_list_id, platform_username, platform_id);

-- Performance indexes
CREATE INDEX idx_contacts_list ON contact_list_contacts(contact_list_id);
CREATE INDEX idx_contacts_status ON contact_list_contacts(status);
CREATE INDEX idx_contacts_priority ON contact_list_contacts(priority);
CREATE INDEX idx_contacts_tags ON contact_list_contacts USING gin(tags);
CREATE INDEX idx_contacts_search ON contact_list_contacts
    USING gin(to_tsvector('english', coalesce(display_name, '') || ' ' || coalesce(bio, '') || ' ' || coalesce(notes, '')));

-- Table: contact_interactions (Activity Timeline)
CREATE TABLE public.contact_interactions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    contact_id uuid NOT NULL REFERENCES contact_list_contacts(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES auth.users(id),

    interaction_type text NOT NULL CHECK (interaction_type IN (
        'message_sent', 'message_received', 'note_added', 'tag_added',
        'status_changed', 'campaign_added', 'profile_updated', 'contact_added'
    )),

    content text,
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX idx_interactions_contact ON contact_interactions(contact_id, created_at DESC);

-- Function: Auto-update contact count
CREATE OR REPLACE FUNCTION update_contact_list_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE contact_lists
        SET contact_count = contact_count + 1,
            last_contact_added_at = NEW.created_at
        WHERE id = NEW.contact_list_id;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE contact_lists
        SET contact_count = GREATEST(contact_count - 1, 0)
        WHERE id = OLD.contact_list_id;
    END IF
;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_contact_count
AFTER INSERT OR DELETE ON contact_list_contacts
FOR EACH ROW EXECUTE FUNCTION update_contact_list_count();

-- Function: Auto-update timestamps
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_contact_lists_updated_at
BEFORE UPDATE ON contact_lists
FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trigger_contacts_updated_at
BEFORE UPDATE ON contact_list_contacts
FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Row-Level Security (RLS)
ALTER TABLE contact_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_list_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_interactions ENABLE ROW LEVEL SECURITY;

-- Contact Lists Policies
CREATE POLICY "Users view own lists" ON contact_lists FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users manage own lists" ON contact_lists FOR ALL
    USING (auth.uid() = user_id);

-- Contact Policies
CREATE POLICY "Users view contacts in their lists" ON contact_list_contacts FOR SELECT
    USING (EXISTS (
        SELECT 1 FROM contact_lists
        WHERE contact_lists.id = contact_list_contacts.contact_list_id
        AND contact_lists.user_id = auth.uid()
    ));

CREATE POLICY "Users manage contacts in their lists" ON contact_list_contacts FOR ALL
    USING (EXISTS (
        SELECT 1 FROM contact_lists
        WHERE contact_lists.id = contact_list_contacts.contact_list_id
        AND contact_lists.user_id = auth.uid()
    ));

-- Interaction Policies
CREATE POLICY "Users view own interactions" ON contact_interactions FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users create own interactions" ON contact_interactions FOR INSERT
    WITH CHECK (auth.uid() = user_id);
