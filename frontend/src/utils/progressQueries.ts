import { supabase } from '../lib/supabase';
import type {
    UserCourseProgress,
    UserLessonProgress
} from '../types/course';

/**
 * Fetch user's progress for a specific course
 */
export async function fetchCourseProgress(
    userId: string,
    courseId: string
): Promise<UserCourseProgress | null> {
    try {
        const { data, error } = await supabase
            .from('user_course_progress')
            .select('*')
            .eq('user_id', userId)
            .eq('course_id', courseId)
            .single();

        if (error) {
            if (error.code === 'PGRST116') return null; // Not found
            throw error;
        }
        return data;
    } catch (error) {
        console.error('Error fetching course progress:', error);
        throw error;
    }
}

/**
 * Fetch user's progress for all lessons in a course
 */
export async function fetchLessonProgressForCourse(
    userId: string,
    courseId: string
): Promise<UserLessonProgress[]> {
    try {
        const { data, error } = await supabase
            .from('user_lesson_progress')
            .select('*')
            .eq('user_id', userId)
            .eq('course_id', courseId);

        if (error) throw error;
        return data || [];
    } catch (error) {
        console.error('Error fetching lesson progress:', error);
        throw error;
    }
}

/**
 * Fetch user's progress for a specific lesson
 */
export async function fetchLessonProgress(
    userId: string,
    lessonId: string
): Promise<UserLessonProgress | null> {
    try {
        const { data, error } = await supabase
            .from('user_lesson_progress')
            .select('*')
            .eq('user_id', userId)
            .eq('lesson_id', lessonId)
            .single();

        if (error) {
            if (error.code === 'PGRST116') return null; // Not found
            throw error;
        }
        return data;
    } catch (error) {
        console.error('Error fetching lesson progress:', error);
        throw error;
    }
}

/**
 * Update or create lesson progress
 */
export async function updateLessonProgress(
    userId: string,
    lessonId: string,
    courseId: string,
    updates: {
        is_completed?: boolean;
        watch_time_seconds?: number;
        progress_percentage?: number;
        last_position_seconds?: number;
    }
): Promise<UserLessonProgress> {
    try {
        const { data, error } = await supabase
            .from('user_lesson_progress')
            .upsert({
                user_id: userId,
                lesson_id: lessonId,
                course_id: courseId,
                ...updates,
                last_watched_at: new Date().toISOString(),
                ...(updates.is_completed && { completed_at: new Date().toISOString() })
            }, {
                onConflict: 'user_id,lesson_id'
            })
            .select()
            .single();

        if (error) throw error;
        return data;
    } catch (error) {
        console.error('Error updating lesson progress:', error);
        throw error;
    }
}

/**
 * Mark a lesson as complete
 */
export async function markLessonComplete(
    userId: string,
    lessonId: string,
    courseId: string
): Promise<UserLessonProgress> {
    return updateLessonProgress(userId, lessonId, courseId, {
        is_completed: true,
        progress_percentage: 100
    });
}

/**
 * Mark a lesson as incomplete
 */
export async function markLessonIncomplete(
    userId: string,
    lessonId: string,
    courseId: string
): Promise<UserLessonProgress> {
    return updateLessonProgress(userId, lessonId, courseId, {
        is_completed: false,
        progress_percentage: 0
    });
}

/**
 * Update video watch progress
 */
export async function updateVideoProgress(
    userId: string,
    lessonId: string,
    courseId: string,
    currentTime: number,
    duration: number
): Promise<UserLessonProgress> {
    const progressPercentage = duration > 0 ? (currentTime / duration) * 100 : 0;
    const isCompleted = progressPercentage >= 90; // Consider complete if 90%+ watched

    return updateLessonProgress(userId, lessonId, courseId, {
        watch_time_seconds: Math.floor(currentTime),
        last_position_seconds: Math.floor(currentTime),
        progress_percentage: Math.min(progressPercentage, 100),
        is_completed: isCompleted
    });
}

/**
 * Get aggregated progress stats for all user's courses
 */
export async function fetchAllCourseProgress(userId: string): Promise<UserCourseProgress[]> {
    try {
        const { data, error } = await supabase
            .from('user_course_progress')
            .select('*')
            .eq('user_id', userId)
            .order('last_accessed_at', { ascending: false });

        if (error) throw error;
        return data || [];
    } catch (error) {
        console.error('Error fetching all course progress:', error);
        throw error;
    }
}

/**
 * Calculate and get progress statistics
 */
export async function getProgressStats(
    userId: string,
    courseId: string
): Promise<{
    totalLessons: number;
    completedLessons: number;
    progressPercentage: number;
    currentStreak: number;
}> {
    try {
        // Fetch all lesson progress for the course
        const lessonProgress = await fetchLessonProgressForCourse(userId, courseId);

        // Fetch total lessons in course
        const { count: totalLessons } = await supabase
            .from('lessons')
            .select('*', { count: 'exact', head: true })
            .eq('course_id', courseId)
            .eq('status', 'published');

        const completedLessons = lessonProgress.filter(p => p.is_completed).length;
        const progressPercentage = totalLessons
            ? (completedLessons / totalLessons) * 100
            : 0;

        // Calculate current streak (consecutive days with activity)
        const currentStreak = await calculateStreak(userId, courseId);

        return {
            totalLessons: totalLessons || 0,
            completedLessons,
            progressPercentage,
            currentStreak
        };
    } catch (error) {
        console.error('Error calculating progress stats:', error);
        return {
            totalLessons: 0,
            completedLessons: 0,
            progressPercentage: 0,
            currentStreak: 0
        };
    }
}

/**
 * Calculate learning streak (consecutive days)
 */
async function calculateStreak(userId: string, courseId: string): Promise<number> {
    try {
        const { data, error } = await supabase
            .from('user_lesson_progress')
            .select('last_watched_at')
            .eq('user_id', userId)
            .eq('course_id', courseId)
            .order('last_watched_at', { ascending: false });

        if (error || !data || data.length === 0) return 0;

        // Group by date and count consecutive days
        const dates = data
            .map(p => new Date(p.last_watched_at).toDateString())
            .filter((date, index, self) => self.indexOf(date) === index);

        let streak = 0;
        const today = new Date();

        for (let i = 0; i < dates.length; i++) {
            const date = new Date(dates[i]);
            const expectedDate = new Date(today);
            expectedDate.setDate(today.getDate() - i);

            if (date.toDateString() === expectedDate.toDateString()) {
                streak++;
            } else {
                break;
            }
        }

        return streak;
    } catch (error) {
        console.error('Error calculating streak:', error);
        return 0;
    }
}

/**
 * Reset course progress (mark all lessons incomplete)
 */
export async function resetCourseProgress(
    userId: string,
    courseId: string
): Promise<void> {
    try {
        // Update all lesson progress to incomplete
        const { error: lessonError } = await supabase
            .from('user_lesson_progress')
            .update({
                is_completed: false,
                progress_percentage: 0,
                watch_time_seconds: 0,
                last_position_seconds: 0,
                completed_at: null
            })
            .eq('user_id', userId)
            .eq('course_id', courseId);

        if (lessonError) throw lessonError;

        // Reset course progress
        const { error: courseError } = await supabase
            .from('user_course_progress')
            .update({
                lessons_completed: 0,
                progress_percentage: 0,
                completed_at: null
            })
            .eq('user_id', userId)
            .eq('course_id', courseId);

        if (courseError) throw courseError;
    } catch (error) {
        console.error('Error resetting course progress:', error);
        throw error;
    }
}
