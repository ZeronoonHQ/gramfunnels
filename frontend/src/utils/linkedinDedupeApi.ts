// LinkedIn Dedupe Tool API Client
// TypeScript types and API functions for LinkedIn handle deduplication

import { supabase } from '../lib/supabase';

export interface LinkedInHandle {
    id: string;
    user_id: string;
    handle: string;
    created_at: string;
}

export interface CheckResult {
    handle: string;
    normalized: string;
    exists: boolean;
    inserted: boolean;
}

export interface BulkCheckResult {
    handle: string;
    normalized: string;
    exists: boolean;
}

/**
 * Normalize a LinkedIn handle/URL to a consistent format
 * Examples:
 *   https://www.linkedin.com/in/john-doe/?trk=public -> john-doe
 *   linkedin.com/in/john-doe/ -> john-doe
 *   JOHN-DOE -> john-doe
 */
export function normalizeLinkedInHandle(input: string): string {
    let handle = input.trim().toLowerCase();

    // Remove protocol
    handle = handle.replace(/^https?:\/\//, '');

    // Remove www.
    handle = handle.replace(/^www\./, '');

    // Remove linkedin.com/in/
    handle = handle.replace(/^linkedin\.com\/in\//, '');

    // Remove trailing slash
    handle = handle.replace(/\/$/, '');

    // Remove query params
    handle = handle.split('?')[0];

    // Take first path segment only (in case of extra paths)
    handle = handle.split('/')[0];

    return handle;
}

/**
 * Check if a handle exists and insert if new (live paste workflow)
 */
export async function checkAndInsert(handle: string): Promise<CheckResult> {
    const normalized = normalizeLinkedInHandle(handle);

    if (!normalized) {
        throw new Error('Invalid handle');
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    // Check if exists
    const { data: existing, error: selectError } = await supabase
        .from('tool_li_dedupe_handles')
        .select('id')
        .eq('user_id', user.id)
        .eq('handle', normalized)
        .maybeSingle();

    if (selectError) throw new Error(selectError.message);

    if (existing) {
        return {
            handle,
            normalized,
            exists: true,
            inserted: false,
        };
    }

    // Insert new handle
    const { error: insertError } = await supabase
        .from('tool_li_dedupe_handles')
        .insert({
            user_id: user.id,
            handle: normalized,
        });

    if (insertError) throw new Error(insertError.message);

    return {
        handle,
        normalized,
        exists: false,
        inserted: true,
    };
}

/**
 * Check multiple handles without inserting (CSV workflow)
 */
export async function bulkCheckHandles(handles: string[]): Promise<BulkCheckResult[]> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    // Normalize all handles and remove empties
    const normalizedHandles = handles
        .map(h => ({ original: h, normalized: normalizeLinkedInHandle(h) }))
        .filter(h => h.normalized);

    if (normalizedHandles.length === 0) {
        return [];
    }

    // Get unique normalized handles for the query
    const uniqueNormalized = [...new Set(normalizedHandles.map(h => h.normalized))];

    // Query database for existing handles
    const { data: existingHandles, error } = await supabase
        .from('tool_li_dedupe_handles')
        .select('handle')
        .eq('user_id', user.id)
        .in('handle', uniqueNormalized);

    if (error) throw new Error(error.message);

    const existingSet = new Set(existingHandles?.map(h => h.handle) || []);

    // Map results back
    return normalizedHandles.map(h => ({
        handle: h.original,
        normalized: h.normalized,
        exists: existingSet.has(h.normalized),
    }));
}

/**
 * Get total count of saved handles for current user
 */
export async function getHandleCount(): Promise<number> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const { count, error } = await supabase
        .from('tool_li_dedupe_handles')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id);

    if (error) throw new Error(error.message);

    return count || 0;
}

export interface DailyStat {
    date: string;
    count: number;
}

export interface DailyStatsResult {
    stats: DailyStat[];
    total: number;
}

/**
 * Get daily handle counts with pagination
 */
export async function getDailyStats(page: number = 1, pageSize: number = 10): Promise<DailyStatsResult> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    // Get all handles for user, ordered by date
    const { data, error } = await supabase
        .from('tool_li_dedupe_handles')
        .select('created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);

    // Group by date
    const dailyCounts = new Map<string, number>();
    (data || []).forEach(row => {
        const date = row.created_at.split('T')[0];
        dailyCounts.set(date, (dailyCounts.get(date) || 0) + 1);
    });

    // Convert to array and sort by date descending
    const allStats: DailyStat[] = Array.from(dailyCounts.entries())
        .map(([date, count]) => ({ date, count }))
        .sort((a, b) => b.date.localeCompare(a.date));

    // Paginate
    const start = (page - 1) * pageSize;
    const stats = allStats.slice(start, start + pageSize);

    return {
        stats,
        total: allStats.length,
    };
}

/**
 * Clear all handles for current user
 */
export async function clearAllHandles(): Promise<{ deleted: number }> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    // Get count before deletion
    const count = await getHandleCount();

    const { error } = await supabase
        .from('tool_li_dedupe_handles')
        .delete()
        .eq('user_id', user.id);

    if (error) throw new Error(error.message);

    return { deleted: count };
}
