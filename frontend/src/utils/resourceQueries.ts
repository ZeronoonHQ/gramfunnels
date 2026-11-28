import { supabase } from '../lib/supabase';
import type { LessonResource } from '../types/course';

/**
 * Fetch all resources for a specific lesson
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
 * Fetch resources by type
 */
export async function fetchResourcesByType(
    lessonId: string,
    resourceType: string
): Promise<LessonResource[]> {
    try {
        const { data, error } = await supabase
            .from('lesson_resources')
            .select('*')
            .eq('lesson_id', lessonId)
            .eq('resource_type', resourceType)
            .order('sort_order', { ascending: true });

        if (error) throw error;
        return data || [];
    } catch (error) {
        console.error('Error fetching resources by type:', error);
        throw error;
    }
}

/**
 * Fetch a single resource by ID
 */
export async function fetchResourceById(resourceId: string): Promise<LessonResource | null> {
    try {
        const { data, error } = await supabase
            .from('lesson_resources')
            .select('*')
            .eq('id', resourceId)
            .single();

        if (error) {
            if (error.code === 'PGRST116') return null; // Not found
            throw error;
        }
        return data;
    } catch (error) {
        console.error('Error fetching resource by ID:', error);
        throw error;
    }
}

/**
 * Track a resource download (increment download count)
 */
export async function trackResourceDownload(resourceId: string): Promise<void> {
    try {
        // Increment download count
        const { error } = await supabase.rpc('increment_resource_downloads', {
            resource_id: resourceId
        });

        // If RPC function doesn't exist, fall back to manual update
        if (error && error.code === '42883') {
            // Function not found, use manual increment
            const { data: resource } = await supabase
                .from('lesson_resources')
                .select('download_count')
                .eq('id', resourceId)
                .single();

            if (resource) {
                await supabase
                    .from('lesson_resources')
                    .update({ download_count: (resource.download_count || 0) + 1 })
                    .eq('id', resourceId);
            }
        } else if (error) {
            throw error;
        }
    } catch (error) {
        console.error('Error tracking resource download:', error);
        // Don't throw - download tracking is non-critical
    }
}

/**
 * Get download statistics for a lesson's resources
 */
export async function getResourceDownloadStats(
    lessonId: string
): Promise<{
    totalResources: number;
    totalDownloads: number;
    mostDownloaded: LessonResource | null;
}> {
    try {
        const resources = await fetchLessonResources(lessonId);

        const totalResources = resources.length;
        const totalDownloads = resources.reduce(
            (sum, resource) => sum + resource.download_count,
            0
        );

        const mostDownloaded = resources.length > 0
            ? resources.reduce((max, resource) =>
                resource.download_count > max.download_count ? resource : max
            )
            : null;

        return {
            totalResources,
            totalDownloads,
            mostDownloaded
        };
    } catch (error) {
        console.error('Error getting resource download stats:', error);
        return {
            totalResources: 0,
            totalDownloads: 0,
            mostDownloaded: null
        };
    }
}

/**
 * Download a resource (returns file URL for download)
 */
export async function downloadResource(resourceId: string): Promise<string | null> {
    try {
        const resource = await fetchResourceById(resourceId);
        if (!resource) {
            throw new Error('Resource not found');
        }

        // Track the download
        await trackResourceDownload(resourceId);

        // Return file URL for download
        return resource.file_url;
    } catch (error) {
        console.error('Error downloading resource:', error);
        throw error;
    }
}

/**
 * Get all resources for a course (across all lessons)
 */
export async function fetchCourseResources(courseId: string): Promise<LessonResource[]> {
    try {
        const { data, error } = await supabase
            .from('lesson_resources')
            .select(`
                *,
                lessons!inner (
                    course_id
                )
            `)
            .eq('lessons.course_id', courseId)
            .order('sort_order', { ascending: true });

        if (error) throw error;
        return data || [];
    } catch (error) {
        console.error('Error fetching course resources:', error);
        throw error;
    }
}

/**
 * Helper function to create increment RPC if needed
 * Add this SQL function to your database:
 *
 * CREATE OR REPLACE FUNCTION increment_resource_downloads(resource_id UUID)
 * RETURNS VOID AS $$
 * BEGIN
 *   UPDATE lesson_resources
 *   SET download_count = download_count + 1
 *   WHERE id = resource_id;
 * END;
 * $$ LANGUAGE plpgsql SECURITY DEFINER;
 */
