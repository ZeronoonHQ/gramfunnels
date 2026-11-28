/**
 * Deduplication Utilities
 *
 * Helper functions for deduplicating events, posts, and leads
 * using database constraints and upsert patterns
 */

import { supabase } from '../../../config/supabase.js';

/**
 * Upsert event (idempotent insert with conflict handling)
 * @param {object} eventData - Event data to insert
 * @returns {Promise<object>} - Inserted or existing event
 */
export async function upsertEvent(eventData) {
    const { data, error } = await supabase
        .from('linkedin_intent_events')
        .upsert(eventData, {
            onConflict: 'campaign_id,event_id',
            ignoreDuplicates: true
        })
        .select()
        .single();

    if (error && error.code !== '23505') { // Ignore unique constraint violation
        throw error;
    }

    return data;
}

/**
 * Upsert tracked post
 * @param {object} postData - Post data to insert
 * @returns {Promise<object>} - Inserted or existing post
 */
export async function upsertTrackedPost(postData) {
    const { data, error } = await supabase
        .from('linkedin_intent_tracked_posts')
        .upsert(postData, {
            onConflict: 'campaign_id,linkedin_post_id',
            ignoreDuplicates: true
        })
        .select()
        .single();

    if (error && error.code !== '23505') {
        throw error;
    }

    return data;
}

/**
 * Upsert lead
 * @param {object} leadData - Lead data to insert/update
 * @returns {Promise<object>} - Inserted or updated lead
 */
export async function upsertLead(leadData) {
    const { data, error } = await supabase
        .from('linkedin_intent_leads')
        .upsert(leadData, {
            onConflict: 'campaign_id,linkedin_profile_id',
            ignoreDuplicates: false // Update existing leads with new scores
        })
        .select()
        .single();

    if (error) {
        throw error;
    }

    return data;
}

/**
 * Batch upsert events
 * @param {Array} events - Array of event data
 * @returns {Promise<number>} - Number of events inserted
 */
export async function batchUpsertEvents(events) {
    if (!events || events.length === 0) {
        return 0;
    }

    const { data, error } = await supabase
        .from('linkedin_intent_events')
        .upsert(events, {
            onConflict: 'campaign_id,event_id',
            ignoreDuplicates: true
        })
        .select('id');

    if (error && error.code !== '23505') {
        console.error('[Deduplication] Error batch upserting events:', error);
        throw error;
    }

    return data ? data.length : 0;
}

/**
 * Batch upsert tracked posts
 * @param {Array} posts - Array of post data
 * @returns {Promise<number>} - Number of posts inserted
 */
export async function batchUpsertTrackedPosts(posts) {
    if (!posts || posts.length === 0) {
        return 0;
    }

    const { data, error } = await supabase
        .from('linkedin_intent_tracked_posts')
        .upsert(posts, {
            onConflict: 'campaign_id,linkedin_post_id',
            ignoreDuplicates: true
        })
        .select('id');

    if (error && error.code !== '23505') {
        console.error('[Deduplication] Error batch upserting posts:', error);
        throw error;
    }

    return data ? data.length : 0;
}

/**
 * Check if event already exists
 * @param {string} campaignId - Campaign ID
 * @param {string} eventId - Event ID
 * @returns {Promise<boolean>} - True if exists
 */
export async function eventExists(campaignId, eventId) {
    const { data, error } = await supabase
        .from('linkedin_intent_events')
        .select('id')
        .eq('campaign_id', campaignId)
        .eq('event_id', eventId)
        .single();

    return !!data && !error;
}

/**
 * Check if post already tracked
 * @param {string} campaignId - Campaign ID
 * @param {string} linkedinPostId - LinkedIn post ID
 * @returns {Promise<boolean>} - True if tracked
 */
export async function postExists(campaignId, linkedinPostId) {
    const { data, error } = await supabase
        .from('linkedin_intent_tracked_posts')
        .select('id')
        .eq('campaign_id', campaignId)
        .eq('linkedin_post_id', linkedinPostId)
        .single();

    return !!data && !error;
}

/**
 * Filter out already tracked posts
 * @param {string} campaignId - Campaign ID
 * @param {Array} posts - Array of posts with linkedin_post_id
 * @returns {Promise<Array>} - Filtered array of new posts
 */
export async function filterNewPosts(campaignId, posts) {
    if (!posts || posts.length === 0) {
        return [];
    }

    const postIds = posts.map(p => p.linkedin_post_id || p.id);

    const { data: existingPosts } = await supabase
        .from('linkedin_intent_tracked_posts')
        .select('linkedin_post_id')
        .eq('campaign_id', campaignId)
        .in('linkedin_post_id', postIds);

    const existingIds = new Set((existingPosts || []).map(p => p.linkedin_post_id));

    return posts.filter(post => {
        const postId = post.linkedin_post_id || post.id;
        return !existingIds.has(postId);
    });
}

/**
 * Filter out already tracked events
 * @param {string} campaignId - Campaign ID
 * @param {Array} events - Array of events with event_id
 * @returns {Promise<Array>} - Filtered array of new events
 */
export async function filterNewEvents(campaignId, events) {
    if (!events || events.length === 0) {
        return [];
    }

    const eventIds = events.map(e => e.event_id);

    const { data: existingEvents } = await supabase
        .from('linkedin_intent_events')
        .select('event_id')
        .eq('campaign_id', campaignId)
        .in('event_id', eventIds);

    const existingIds = new Set((existingEvents || []).map(e => e.event_id));

    return events.filter(event => !existingIds.has(event.event_id));
}

export default {
    upsertEvent,
    upsertTrackedPost,
    upsertLead,
    batchUpsertEvents,
    batchUpsertTrackedPosts,
    eventExists,
    postExists,
    filterNewPosts,
    filterNewEvents
};
