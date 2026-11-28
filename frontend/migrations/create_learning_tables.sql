-- Learning Section Database Migration
-- Creates tables for courses, lessons, progress tracking, and resources

-- ============================================
-- 1. COURSE CATEGORIES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.course_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT,
    icon TEXT, -- Icon name from lucide-react
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- ============================================
-- 2. COURSES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    subtitle TEXT,
    description TEXT,
    category_id UUID REFERENCES public.course_categories(id) ON DELETE SET NULL,

    -- Instructor information
    instructor_name TEXT NOT NULL,
    instructor_title TEXT,
    instructor_bio TEXT,
    instructor_avatar_url TEXT,
    instructor_rating NUMERIC(3,2) DEFAULT 0.00,

    -- Course metadata
    thumbnail_url TEXT,
    preview_video_url TEXT, -- Provider-agnostic URL
    difficulty_level TEXT CHECK (difficulty_level IN ('beginner', 'intermediate', 'advanced')),
    estimated_duration_minutes INTEGER, -- Total course duration

    -- Stats
    total_lessons INTEGER DEFAULT 0,
    total_students INTEGER DEFAULT 0,
    average_rating NUMERIC(3,2) DEFAULT 0.00,
    total_reviews INTEGER DEFAULT 0,

    -- Status and visibility
    status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    is_featured BOOLEAN DEFAULT false,
    sort_order INTEGER DEFAULT 0,

    -- SEO
    meta_title TEXT,
    meta_description TEXT,

    -- Timestamps
    published_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- ============================================
-- 3. LESSONS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.lessons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,

    -- Lesson organization
    module_number INTEGER NOT NULL, -- Groups lessons into modules
    module_title TEXT NOT NULL,
    lesson_number INTEGER NOT NULL, -- Order within module

    -- Lesson content
    title TEXT NOT NULL,
    description TEXT,
    content_type TEXT NOT NULL CHECK (content_type IN ('video', 'article', 'mixed')),

    -- Video content (provider-agnostic)
    video_url TEXT, -- Any video URL (Bunny.net, YouTube, Vimeo, etc.)
    video_duration_seconds INTEGER,
    video_thumbnail_url TEXT,

    -- Article content
    article_content TEXT, -- HTML or Markdown content

    -- Metadata
    is_preview BOOLEAN DEFAULT false, -- Can be viewed without access
    is_locked BOOLEAN DEFAULT false, -- Requires previous completion

    -- Status
    status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),

    -- Ensure unique ordering within course
    UNIQUE(course_id, module_number, lesson_number)
);

-- ============================================
-- 4. LESSON RESOURCES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.lesson_resources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,

    -- Resource details
    title TEXT NOT NULL,
    description TEXT,
    resource_type TEXT NOT NULL CHECK (resource_type IN ('pdf', 'document', 'template', 'worksheet', 'code', 'other')),
    file_url TEXT NOT NULL, -- URL to downloadable file
    file_size_bytes BIGINT,

    -- Metadata
    sort_order INTEGER DEFAULT 0,
    download_count INTEGER DEFAULT 0,

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- ============================================
-- 5. COURSE ACCESS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.course_access (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,

    -- Access details
    access_type TEXT DEFAULT 'full' CHECK (access_type IN ('full', 'preview', 'trial')),
    granted_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    expires_at TIMESTAMP WITH TIME ZONE, -- NULL = lifetime access

    -- Metadata
    granted_by UUID REFERENCES auth.users(id), -- Admin who granted access
    notes TEXT,

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),

    -- One access record per user per course
    UNIQUE(user_id, course_id)
);

-- ============================================
-- 6. USER COURSE PROGRESS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.user_course_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,

    -- Progress tracking
    lessons_completed INTEGER DEFAULT 0,
    total_lessons INTEGER DEFAULT 0,
    progress_percentage NUMERIC(5,2) DEFAULT 0.00,

    -- Timestamps
    started_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    last_accessed_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    completed_at TIMESTAMP WITH TIME ZONE,

    -- Metadata
    current_lesson_id UUID REFERENCES public.lessons(id) ON DELETE SET NULL,

    -- One progress record per user per course
    UNIQUE(user_id, course_id)
);

-- ============================================
-- 7. USER LESSON PROGRESS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.user_lesson_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,

    -- Progress tracking
    is_completed BOOLEAN DEFAULT false,
    watch_time_seconds INTEGER DEFAULT 0, -- For video lessons
    progress_percentage NUMERIC(5,2) DEFAULT 0.00,

    -- Timestamps
    started_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    last_watched_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    completed_at TIMESTAMP WITH TIME ZONE,

    -- Metadata
    last_position_seconds INTEGER DEFAULT 0, -- Resume position for videos

    -- One progress record per user per lesson
    UNIQUE(user_id, lesson_id)
);

-- ============================================
-- INDEXES FOR PERFORMANCE
-- ============================================

-- Course lookups
CREATE INDEX idx_courses_status ON public.courses(status);
CREATE INDEX idx_courses_category ON public.courses(category_id);
CREATE INDEX idx_courses_slug ON public.courses(slug);

-- Lesson lookups
CREATE INDEX idx_lessons_course ON public.lessons(course_id);
CREATE INDEX idx_lessons_status ON public.lessons(status);
CREATE INDEX idx_lessons_module ON public.lessons(course_id, module_number, lesson_number);

-- Access lookups
CREATE INDEX idx_course_access_user ON public.course_access(user_id);
CREATE INDEX idx_course_access_course ON public.course_access(course_id);
CREATE INDEX idx_course_access_expires ON public.course_access(expires_at) WHERE expires_at IS NOT NULL;

-- Progress lookups
CREATE INDEX idx_user_course_progress_user ON public.user_course_progress(user_id);
CREATE INDEX idx_user_course_progress_course ON public.user_course_progress(course_id);
CREATE INDEX idx_user_lesson_progress_user ON public.user_lesson_progress(user_id);
CREATE INDEX idx_user_lesson_progress_lesson ON public.user_lesson_progress(lesson_id);
CREATE INDEX idx_user_lesson_progress_course ON public.user_lesson_progress(course_id);

-- Resource lookups
CREATE INDEX idx_lesson_resources_lesson ON public.lesson_resources(lesson_id);

-- ============================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================

-- Enable RLS
ALTER TABLE public.course_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_course_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_lesson_progress ENABLE ROW LEVEL SECURITY;

-- Course Categories: Public read for active categories
CREATE POLICY "Anyone can view active categories"
    ON public.course_categories FOR SELECT
    USING (is_active = true);

-- Courses: Public read for published courses
CREATE POLICY "Anyone can view published courses"
    ON public.courses FOR SELECT
    USING (status = 'published');

-- Lessons: Users can view lessons for courses they have access to
CREATE POLICY "Users can view lessons for accessible courses"
    ON public.lessons FOR SELECT
    USING (
        status = 'published'
        AND (
            is_preview = true
            OR EXISTS (
                SELECT 1 FROM public.course_access
                WHERE course_access.user_id = auth.uid()
                AND course_access.course_id = lessons.course_id
                AND (course_access.expires_at IS NULL OR course_access.expires_at > now())
            )
        )
    );

-- Lesson Resources: Users can view resources for accessible lessons
CREATE POLICY "Users can view resources for accessible lessons"
    ON public.lesson_resources FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.lessons
            WHERE lessons.id = lesson_resources.lesson_id
            AND lessons.status = 'published'
            AND (
                lessons.is_preview = true
                OR EXISTS (
                    SELECT 1 FROM public.course_access
                    WHERE course_access.user_id = auth.uid()
                    AND course_access.course_id = lessons.course_id
                    AND (course_access.expires_at IS NULL OR course_access.expires_at > now())
                )
            )
        )
    );

-- Course Access: Users can view their own access records
CREATE POLICY "Users can view their own course access"
    ON public.course_access FOR SELECT
    USING (user_id = auth.uid());

-- User Course Progress: Users can manage their own progress
CREATE POLICY "Users can view their own course progress"
    ON public.user_course_progress FOR SELECT
    USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own course progress"
    ON public.user_course_progress FOR INSERT
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own course progress"
    ON public.user_course_progress FOR UPDATE
    USING (user_id = auth.uid());

-- User Lesson Progress: Users can manage their own progress
CREATE POLICY "Users can view their own lesson progress"
    ON public.user_lesson_progress FOR SELECT
    USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own lesson progress"
    ON public.user_lesson_progress FOR INSERT
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own lesson progress"
    ON public.user_lesson_progress FOR UPDATE
    USING (user_id = auth.uid());

-- ============================================
-- FUNCTIONS AND TRIGGERS
-- ============================================

-- Function: Update course total_lessons count
CREATE OR REPLACE FUNCTION update_course_lesson_count()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE public.courses
    SET total_lessons = (
        SELECT COUNT(*)
        FROM public.lessons
        WHERE course_id = COALESCE(NEW.course_id, OLD.course_id)
        AND status = 'published'
    ),
    updated_at = now()
    WHERE id = COALESCE(NEW.course_id, OLD.course_id);
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Trigger: Update lesson count when lessons change
CREATE TRIGGER trigger_update_course_lesson_count
AFTER INSERT OR UPDATE OR DELETE ON public.lessons
FOR EACH ROW
EXECUTE FUNCTION update_course_lesson_count();

-- Function: Update course progress percentage
CREATE OR REPLACE FUNCTION update_course_progress()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE public.user_course_progress
    SET
        lessons_completed = (
            SELECT COUNT(*)
            FROM public.user_lesson_progress
            WHERE user_id = NEW.user_id
            AND course_id = NEW.course_id
            AND is_completed = true
        ),
        total_lessons = (
            SELECT COUNT(*)
            FROM public.lessons
            WHERE course_id = NEW.course_id
            AND status = 'published'
        ),
        progress_percentage = (
            (SELECT COUNT(*) FROM public.user_lesson_progress
             WHERE user_id = NEW.user_id AND course_id = NEW.course_id AND is_completed = true)::NUMERIC
            / NULLIF((SELECT COUNT(*) FROM public.lessons WHERE course_id = NEW.course_id AND status = 'published'), 0)
            * 100
        ),
        last_accessed_at = now(),
        current_lesson_id = NEW.lesson_id,
        completed_at = CASE
            WHEN (
                SELECT COUNT(*)
                FROM public.user_lesson_progress
                WHERE user_id = NEW.user_id
                AND course_id = NEW.course_id
                AND is_completed = true
            ) = (
                SELECT COUNT(*)
                FROM public.lessons
                WHERE course_id = NEW.course_id
                AND status = 'published'
            ) THEN now()
            ELSE NULL
        END
    WHERE user_id = NEW.user_id
    AND course_id = NEW.course_id;

    -- If no progress record exists, create one
    IF NOT FOUND THEN
        INSERT INTO public.user_course_progress (
            user_id,
            course_id,
            lessons_completed,
            total_lessons,
            progress_percentage,
            current_lesson_id
        )
        VALUES (
            NEW.user_id,
            NEW.course_id,
            CASE WHEN NEW.is_completed THEN 1 ELSE 0 END,
            (SELECT COUNT(*) FROM public.lessons WHERE course_id = NEW.course_id AND status = 'published'),
            CASE WHEN NEW.is_completed THEN
                (1.0 / NULLIF((SELECT COUNT(*) FROM public.lessons WHERE course_id = NEW.course_id AND status = 'published'), 0) * 100)
            ELSE 0 END,
            NEW.lesson_id
        );
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger: Update course progress when lesson progress changes
CREATE TRIGGER trigger_update_course_progress
AFTER INSERT OR UPDATE ON public.user_lesson_progress
FOR EACH ROW
EXECUTE FUNCTION update_course_progress();

-- Function: Update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers: Auto-update updated_at on all tables
CREATE TRIGGER trigger_update_course_categories_updated_at
    BEFORE UPDATE ON public.course_categories
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_update_courses_updated_at
    BEFORE UPDATE ON public.courses
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_update_lessons_updated_at
    BEFORE UPDATE ON public.lessons
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_update_lesson_resources_updated_at
    BEFORE UPDATE ON public.lesson_resources
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_update_course_access_updated_at
    BEFORE UPDATE ON public.course_access
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_update_user_course_progress_updated_at
    BEFORE UPDATE ON public.user_course_progress
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_update_user_lesson_progress_updated_at
    BEFORE UPDATE ON public.user_lesson_progress
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- COMMENTS FOR DOCUMENTATION
-- ============================================

COMMENT ON TABLE public.course_categories IS 'Categories for organizing courses (e.g., Marketing, Automation, Analytics)';
COMMENT ON TABLE public.courses IS 'Main courses table with metadata and instructor information';
COMMENT ON TABLE public.lessons IS 'Individual lessons within courses - supports video, article, or mixed content';
COMMENT ON TABLE public.lesson_resources IS 'Downloadable resources attached to lessons (PDFs, templates, etc.)';
COMMENT ON TABLE public.course_access IS 'Controls which users can access which courses (user_id based)';
COMMENT ON TABLE public.user_course_progress IS 'Tracks overall progress for each user in each course';
COMMENT ON TABLE public.user_lesson_progress IS 'Tracks individual lesson progress including watch time and completion';

COMMENT ON COLUMN public.lessons.video_url IS 'Provider-agnostic video URL - currently Bunny.net but can be any provider';
COMMENT ON COLUMN public.lessons.content_type IS 'Type of lesson content: video, article, or mixed';
COMMENT ON COLUMN public.course_access.access_type IS 'Type of access: full, preview, or trial';
