import { supabase } from '../lib/supabase';
import type {
    Course,
    Lesson,
    LessonResource,
    CourseAccess,
    LessonModule,
    CourseWithProgress
} from '../types/course';

/**
 * Fetch all published courses
 */
export async function fetchPublishedCourses(): Promise<Course[]> {
    try {
        const { data, error } = await supabase
            .from('courses')
            .select('*')
            .eq('status', 'published')
            .order('sort_order', { ascending: true })
            .order('created_at', { ascending: false });

        if (error) throw error;
        return data || [];
    } catch (error) {
        console.error('Error fetching courses:', error);
        throw error;
    }
}

/**
 * Fetch a single course by slug
 */
export async function fetchCourseBySlug(slug: string): Promise<Course | null> {
    try {
        const { data, error } = await supabase
            .from('courses')
            .select('*')
            .eq('slug', slug)
            .eq('status', 'published')
            .single();

        if (error) {
            if (error.code === 'PGRST116') return null; // Not found
            throw error;
        }
        return data;
    } catch (error) {
        console.error('Error fetching course by slug:', error);
        throw error;
    }
}

/**
 * Fetch a single course by ID
 */
export async function fetchCourseById(courseId: string): Promise<Course | null> {
    try {
        const { data, error } = await supabase
            .from('courses')
            .select('*')
            .eq('id', courseId)
            .eq('status', 'published')
            .single();

        if (error) {
            if (error.code === 'PGRST116') return null; // Not found
            throw error;
        }
        return data;
    } catch (error) {
        console.error('Error fetching course by ID:', error);
        throw error;
    }
}

/**
 * Fetch all lessons for a course, grouped by modules
 */
export async function fetchCourseLessons(courseId: string): Promise<Lesson[]> {
    try {
        const { data, error } = await supabase
            .from('lessons')
            .select('*')
            .eq('course_id', courseId)
            .eq('status', 'published')
            .order('module_number', { ascending: true })
            .order('lesson_number', { ascending: true });

        if (error) throw error;
        return data || [];
    } catch (error) {
        console.error('Error fetching course lessons:', error);
        throw error;
    }
}

/**
 * Fetch resources for a specific lesson
 */
export async function fetchLessonResources(lessonId: string): Promise<LessonResource[]> {
    try {
        const { data, error } = await supabase
            .from('lesson_resources')
            .select('*')
            .eq('lesson_id', lessonId)
            .order('sort_order', { ascending: true });

        if (error) throw error;
        return data || [];
    } catch (error) {
        console.error('Error fetching lesson resources:', error);
        throw error;
    }
}

/**
 * Check if user has access to a course
 */
export async function checkCourseAccess(courseId: string, userId: string): Promise<boolean> {
    try {
        const { data, error } = await supabase
            .from('course_access')
            .select('id, expires_at')
            .eq('user_id', userId)
            .eq('course_id', courseId)
            .single();

        if (error) {
            if (error.code === 'PGRST116') return false; // No access record
            throw error;
        }

        // Check if access has expired
        if (data.expires_at) {
            const expiresAt = new Date(data.expires_at);
            if (expiresAt < new Date()) {
                return false;
            }
        }

        return true;
    } catch (error) {
        console.error('Error checking course access:', error);
        return false;
    }
}

/**
 * Grant course access to a user
 */
export async function grantCourseAccess(
    courseId: string,
    userId: string,
    accessType: 'full' | 'preview' | 'trial' = 'full',
    expiresAt?: string
): Promise<CourseAccess> {
    try {
        const { data, error } = await supabase
            .from('course_access')
            .upsert({
                user_id: userId,
                course_id: courseId,
                access_type: accessType,
                expires_at: expiresAt || null
            }, {
                onConflict: 'user_id,course_id'
            })
            .select()
            .single();

        if (error) throw error;
        return data;
    } catch (error) {
        console.error('Error granting course access:', error);
        throw error;
    }
}

/**
 * Group lessons into modules for UI display
 */
export function groupLessonsIntoModules(lessons: Lesson[]): LessonModule[] {
    const moduleMap = new Map<number, LessonModule>();

    lessons.forEach(lesson => {
        if (!moduleMap.has(lesson.module_number)) {
            moduleMap.set(lesson.module_number, {
                module_number: lesson.module_number,
                module_title: lesson.module_title,
                module_duration: '', // Will calculate
                lessons: [],
                expanded: false
            });
        }

        moduleMap.get(lesson.module_number)!.lessons.push(lesson);
    });

    // Calculate module duration
    const modules = Array.from(moduleMap.values());
    modules.forEach(module => {
        const totalSeconds = module.lessons.reduce(
            (sum, lesson) => sum + (lesson.video_duration_seconds || 0),
            0
        );
        module.module_duration = formatDuration(totalSeconds);
    });

    return modules.sort((a, b) => a.module_number - b.module_number);
}

/**
 * Format duration in seconds to human-readable format (e.g., "25min" or "1h 15min")
 */
export function formatDuration(seconds: number): string {
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    if (hours > 0) {
        return `${hours}h ${remainingMinutes}min`;
    }
    return `${minutes}min`;
}

/**
 * Fetch complete course data with lessons and user progress
 */
export async function fetchCourseWithProgress(
    courseId: string,
    userId: string
): Promise<CourseWithProgress | null> {
    try {
        // Fetch course
        const course = await fetchCourseById(courseId);
        if (!course) return null;

        // Check access
        const hasAccess = await checkCourseAccess(courseId, userId);

        // Fetch lessons
        const lessons = await fetchCourseLessons(courseId);
        const modules = groupLessonsIntoModules(lessons);

        // Fetch user progress (maybeSingle returns null if no rows, instead of error)
        const { data: progressData } = await supabase
            .from('user_course_progress')
            .select('*')
            .eq('user_id', userId)
            .eq('course_id', courseId)
            .maybeSingle();

        return {
            course,
            modules,
            userProgress: progressData || null,
            hasAccess
        };
    } catch (error) {
        console.error('Error fetching course with progress:', error);
        throw error;
    }
}

/**
 * Fetch all courses accessible by a user
 */
export async function fetchUserCourses(userId: string): Promise<Course[]> {
    try {
        const { data, error } = await supabase
            .from('course_access')
            .select(`
                course_id,
                courses (*)
            `)
            .eq('user_id', userId);

        if (error) throw error;

        // Extract courses from the joined data
        const courses = data
            .map(item => item.courses)
            .filter(course => course && course.status === 'published') as Course[];

        return courses;
    } catch (error) {
        console.error('Error fetching user courses:', error);
        throw error;
    }
}
