// TypeScript interfaces for Learning Section

// Video configuration for provider-agnostic video hosting
export interface VideoConfig {
    provider: 'bunny' | 'youtube' | 'vimeo' | 'custom';
    videoId?: string; // For provider-specific IDs (YouTube, Vimeo)
    libraryId?: string; // For Bunny.net library ID
    embedCode?: string; // For custom embeds
    directUrl?: string; // Direct video URL
    posterUrl?: string; // Thumbnail/poster image
    duration?: number; // Duration in seconds
    qualities?: string[]; // Available qualities ['360p', '720p', '1080p']
    subtitles?: Array<{
        lang: string;
        url: string;
        label?: string;
    }>;
    settings?: {
        autoplay?: boolean;
        controls?: boolean;
        responsive?: boolean;
        muted?: boolean;
        loop?: boolean;
        preload?: 'auto' | 'metadata' | 'none';
    };
}

export interface CourseCategory {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    icon: string | null;
    sort_order: number;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface Course {
    id: string;
    title: string;
    slug: string;
    subtitle: string | null;
    description: string | null;
    category_id: string | null;

    // Instructor information
    instructor_name: string;
    instructor_title: string | null;
    instructor_bio: string | null;
    instructor_avatar_url: string | null;
    instructor_rating: number;

    // Course metadata
    thumbnail_url: string | null;
    preview_video_url: string | null;
    difficulty_level: 'beginner' | 'intermediate' | 'advanced' | null;
    estimated_duration_minutes: number | null;

    // Stats
    total_lessons: number;
    total_students: number;
    average_rating: number;
    total_reviews: number;

    // Status and visibility
    status: 'draft' | 'published' | 'archived';
    is_featured: boolean;
    sort_order: number;

    // SEO
    meta_title: string | null;
    meta_description: string | null;

    // Timestamps
    published_at: string | null;
    created_at: string;
    updated_at: string;

    // Relations (optional, loaded via joins)
    category?: CourseCategory;
}

export interface Lesson {
    id: string;
    course_id: string;

    // Lesson organization
    module_number: number;
    module_title: string;
    lesson_number: number;

    // Lesson content
    title: string;
    description: string | null;
    content_type: 'video' | 'article' | 'mixed';

    // Video content (provider-agnostic JSONB configuration)
    video_config: VideoConfig | null;
    video_duration_seconds: number | null; // Kept for quick queries

    // Legacy fields (deprecated, for backwards compatibility during migration)
    video_url?: string | null;
    video_thumbnail_url?: string | null;

    // Article content
    article_content: string | null;

    // Metadata
    is_preview: boolean;
    is_locked: boolean;

    // Status
    status: 'draft' | 'published' | 'archived';

    // Timestamps
    created_at: string;
    updated_at: string;

    // Relations (optional)
    resources?: LessonResource[];
    user_progress?: UserLessonProgress;
}

export interface LessonResource {
    id: string;
    lesson_id: string;

    // Resource details
    title: string;
    description: string | null;
    resource_type: 'pdf' | 'document' | 'template' | 'worksheet' | 'code' | 'other';
    file_url: string;
    file_size_bytes: number | null;

    // Metadata
    sort_order: number;
    download_count: number;

    // Timestamps
    created_at: string;
    updated_at: string;
}

export interface CourseAccess {
    id: string;
    user_id: string;
    course_id: string;

    // Access details
    access_type: 'full' | 'preview' | 'trial';
    granted_at: string;
    expires_at: string | null;

    // Metadata
    granted_by: string | null;
    notes: string | null;

    // Timestamps
    created_at: string;
    updated_at: string;
}

export interface UserCourseProgress {
    id: string;
    user_id: string;
    course_id: string;

    // Progress tracking
    lessons_completed: number;
    total_lessons: number;
    progress_percentage: number;

    // Timestamps
    started_at: string;
    last_accessed_at: string;
    completed_at: string | null;

    // Metadata
    current_lesson_id: string | null;
}

export interface UserLessonProgress {
    id: string;
    user_id: string;
    lesson_id: string;
    course_id: string;

    // Progress tracking
    is_completed: boolean;
    watch_time_seconds: number;
    progress_percentage: number;

    // Timestamps
    started_at: string;
    last_watched_at: string;
    completed_at: string | null;

    // Metadata
    last_position_seconds: number;
}

// Grouped lesson structure for UI
export interface LessonModule {
    module_number: number;
    module_title: string;
    module_duration: string;
    lessons: Lesson[];
    expanded?: boolean;
}

// Combined course data for course player
export interface CourseWithProgress {
    course: Course;
    modules: LessonModule[];
    userProgress: UserCourseProgress | null;
    hasAccess: boolean;
}

// Stats for course overview
export interface CourseStats {
    lessons: number;
    duration: string;
    rating: number;
    reviews: number;
}

// Instructor info for course overview
export interface InstructorInfo {
    name: string;
    title: string;
    bio: string | null;
    avatarUrl: string | null;
    rating: number;
    students: number;
}
