/**
 * Intent Scoring Service
 *
 * Calculates intent scores for leads based on engagement patterns
 * Groups events by engager, calculates scores, upserts leads, and tracks history
 */

import { supabase } from '../../../config/supabase.js';
import { CONFIG } from '../config.js';
import {
    calculateIntentScore,
    calculateEngagementFrequency,
    isLeadQualified,
    calculateScoreDelta,
    buildDetailedEngagementBreakdown
} from '../utils/scoreCalculator.js';
import { upsertLead } from '../utils/deduplication.js';
import { processQualificationQueue } from './aiQualificationService.js';
import { incrementLeadsScored } from './dailyLimitsService.js';

/**
 * Process unprocessed events and calculate intent scores
 * @param {string} campaignId - Campaign ID
 * @param {number} batchSize - Maximum events to process
 * @returns {Promise<object>} - Processing statistics
 */
export async function processUnprocessedEvents(campaignId, batchSize = CONFIG.INTENT_SCORING_BATCH_SIZE) {
    console.log(`[IntentScoring] Processing unprocessed events for campaign ${campaignId}...`);

    try {
        // Get campaign with scoring configuration
        const { data: campaign, error: campaignError } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id, scoring_threshold, scoring_weights, qualification_mode, daily_ai_qualification_limit, ai_qualification_batch_size, ai_qualification_prompt, qualification_context, qualification_context_source, user_id, ai_personalization_enabled')
            .eq('id', campaignId)
            .single();

        if (campaignError || !campaign) {
            throw new Error(`Campaign not found: ${campaignId}`);
        }

        // Get unprocessed events
        const { data: events, error: eventsError } = await supabase
            .from('linkedin_intent_events')
            .select('*')
            .eq('campaign_id', campaignId)
            .eq('is_processed', false)
            .order('event_timestamp', { ascending: true })
            .limit(batchSize);

        if (eventsError) {
            throw eventsError;
        }

        if (!events || events.length === 0) {
            console.log(`[IntentScoring] No unprocessed events for campaign ${campaignId}`);
            return {
                eventsProcessed: 0,
                leadsUpdated: 0,
                leadsQualified: 0
            };
        }

        console.log(`[IntentScoring] Found ${events.length} unprocessed events`);

        // Group events by engager
        const eventsByEngager = groupEventsByEngager(events);

        console.log(`[IntentScoring] Grouped events into ${Object.keys(eventsByEngager).length} unique engagers`);

        let leadsUpdated = 0;
        let leadsQualified = 0;

        // Get user_id for blocklist check
        const { data: campaignWithUser } = await supabase
            .from('linkedin_intent_campaigns')
            .select('user_id')
            .eq('id', campaignId)
            .single();

        const userId = campaignWithUser?.user_id;

        // Process each engager
        for (const [linkedinProfileId, engagerEvents] of Object.entries(eventsByEngager)) {
            try {
                // Check if profile is blocked
                if (userId) {
                    const { data: blockedProfile } = await supabase
                        .from('linkedin_intent_blocked_profiles')
                        .select('id')
                        .eq('user_id', userId)
                        .eq('linkedin_profile_id', linkedinProfileId)
                        .single();

                    if (blockedProfile) {
                        console.log(`[IntentScoring] Skipping blocked profile: ${linkedinProfileId}`);
                        continue;
                    }
                }

                await processEngagerEvents(
                    campaignId,
                    linkedinProfileId,
                    engagerEvents,
                    campaign.scoring_weights,
                    campaign.scoring_threshold,
                    campaign.qualification_mode || 'volume',
                    campaign.ai_personalization_enabled || false
                );

                leadsUpdated++;

                // Check if lead became qualified (volume mode only; quality mode uses AI)
                const { data: lead } = await supabase
                    .from('linkedin_intent_leads')
                    .select('is_qualified')
                    .eq('campaign_id', campaignId)
                    .eq('linkedin_profile_id', linkedinProfileId)
                    .single();

                if (lead?.is_qualified) {
                    leadsQualified++;
                }

            } catch (error) {
                console.error(
                    `[IntentScoring] Error processing engager ${linkedinProfileId}:`,
                    error.message
                );
            }
        }

        // Increment daily scored counter
        if (leadsUpdated > 0) {
            await incrementLeadsScored(campaignId, leadsUpdated).catch(err =>
                console.error('[IntentScoring] incrementLeadsScored error:', err.message)
            );
        }

        // In quality mode: run AI qualification queue after scoring
        if (campaign.qualification_mode === 'quality' && leadsUpdated > 0) {
            try {
                const aiResult = await processQualificationQueue(campaignId, campaign);
                leadsQualified = aiResult.approved;
                console.log(
                    `[IntentScoring] AI qualification: ${aiResult.approved} approved, ` +
                    `${aiResult.rejected} rejected, ${aiResult.paused} paused`
                );
            } catch (aiError) {
                console.error('[IntentScoring] AI qualification queue error:', aiError.message);
            }
        }

        // Mark events as processed
        const eventIds = events.map(e => e.id);
        await supabase
            .from('linkedin_intent_events')
            .update({
                is_processed: true,
                processed_at: new Date().toISOString()
            })
            .in('id', eventIds);

        console.log(
            `[IntentScoring] ✓ Processed ${events.length} events, ` +
            `updated ${leadsUpdated} leads (${leadsQualified} qualified)`
        );

        return {
            eventsProcessed: events.length,
            leadsUpdated,
            leadsQualified
        };

    } catch (error) {
        console.error('[IntentScoring] Error processing events:', error);
        throw error;
    }
}

/**
 * Group events by engager LinkedIn profile ID
 * @private
 */
function groupEventsByEngager(events) {
    const grouped = {};

    for (const event of events) {
        const profileId = event.engager_linkedin_id;

        if (!profileId) continue; // Skip events without engager ID

        if (!grouped[profileId]) {
            grouped[profileId] = [];
        }

        grouped[profileId].push(event);
    }

    return grouped;
}

/**
 * Process events for a single engager and update/create lead
 * @private
 */
async function processEngagerEvents(campaignId, linkedinProfileId, events, scoringWeights, scoringThreshold, qualificationMode = 'volume', aiPersonalizationEnabled = false) {
    // Get existing lead (if any)
    const { data: existingLead } = await supabase
        .from('linkedin_intent_leads')
        .select('*')
        .eq('campaign_id', campaignId)
        .eq('linkedin_profile_id', linkedinProfileId)
        .single();

    // Get ALL events for this engager (not just the new ones)
    const { data: allEvents } = await supabase
        .from('linkedin_intent_events')
        .select('*')
        .eq('campaign_id', campaignId)
        .eq('engager_linkedin_id', linkedinProfileId)
        .order('event_timestamp', { ascending: false });

    if (!allEvents || allEvents.length === 0) {
        return;
    }

    // Calculate intent score based on all events
    const { score, breakdown } = calculateIntentScore(allEvents, scoringWeights);

    // Calculate engagement metrics
    const totalComments = allEvents.filter(e => e.event_type === CONFIG.EVENT_TYPES.COMMENT).length;
    const totalReactions = allEvents.filter(e => e.event_type === CONFIG.EVENT_TYPES.REACTION).length;
    const uniquePosts = new Set(allEvents.map(e => e.tracked_post_id)).size;

    const timestamps = allEvents.map(e => new Date(e.event_timestamp).getTime()).sort((a, b) => a - b);
    const firstEngagement = new Date(timestamps[0]);
    const lastEngagement = new Date(timestamps[timestamps.length - 1]);

    const engagementFrequency = calculateEngagementFrequency(allEvents);
    const qualified = isLeadQualified(score, scoringThreshold, qualificationMode);

    // Get profile data from most recent event
    const latestEvent = allEvents[0]; // Already sorted by timestamp desc

    // Get the most recent profile picture (prefer non-null values)
    const profilePictureUrl = allEvents.find(e => e.engager_picture_url)?.engager_picture_url || null;

    // Extract company and title from headline (format: "Job Title at Company Name")
    const headline = latestEvent.engager_headline || '';
    const { title, company } = parseHeadlineForTitleAndCompany(headline);

    // Fetch tracked posts for detailed breakdown
    const uniquePostIds = Array.from(new Set(allEvents.map(e => e.tracked_post_id)));
    const { data: trackedPosts } = await supabase
        .from('linkedin_intent_tracked_posts')
        .select('id, post_url, post_text, author_name')
        .in('id', uniquePostIds);

    // Extract engagement context (topic) from most meaningful engagement
    const context = extractEngagementContext(allEvents, trackedPosts || []);

    // Build detailed engagement breakdown
    const detailedBreakdown = await buildDetailedEngagementBreakdown(allEvents, trackedPosts);

    // Merge detailed breakdown with score breakdown
    const fullBreakdown = {
        ...breakdown,
        detailed: detailedBreakdown
    };

    // Determine AI qualification status for this lead
    // - If quality mode and the lead is new or currently 'pending'/'skipped': set to 'pending' (will be processed by AI)
    // - If quality mode and already 'approved' or 'rejected': preserve existing status (re-scoring doesn't reset AI decision)
    // - If volume mode: don't touch AI status
    let aiQualificationUpdate = {};
    if (qualificationMode === 'quality') {
        const existingAIStatus = existingLead?.ai_qualification_status;
        if (!existingAIStatus || existingAIStatus === 'skipped' || existingAIStatus === 'pending') {
            aiQualificationUpdate.ai_qualification_status = 'pending';
        }
        // If 'approved' or 'rejected', leave as-is
    }

    // Determine ai_message_status for personalization prep
    // When a lead becomes newly qualified and the campaign has AI personalization enabled,
    // mark it 'pending' so the prep cron generates a message before outreach.
    // Never reset a lead that already has 'ready' (don't wipe a prepared message on re-score).
    let aiMessageUpdate = {};
    if (aiPersonalizationEnabled && qualified) {
        const existingMsgStatus = existingLead?.ai_message_status;
        if (!existingMsgStatus || existingMsgStatus === 'skipped') {
            aiMessageUpdate.ai_message_status = 'pending';
        }
        // 'ready' or already 'pending' → leave as-is
    }

    // Prepare lead data
    const leadData = {
        campaign_id: campaignId,
        linkedin_profile_id: linkedinProfileId,
        profile_url: latestEvent.engager_profile_url,
        name: latestEvent.engager_name,
        headline: latestEvent.engager_headline,
        location: latestEvent.engager_location,
        profile_picture_url: profilePictureUrl,
        company: company,
        title: title,
        context: context,
        intent_score: score,
        score_breakdown: fullBreakdown,
        total_comments: totalComments,
        total_reactions: totalReactions,
        unique_posts_engaged: uniquePosts,
        first_engagement_at: firstEngagement.toISOString(),
        last_engagement_at: lastEngagement.toISOString(),
        engagement_frequency_days: engagementFrequency,
        is_qualified: qualified,
        updated_at: new Date().toISOString(),
        ...aiQualificationUpdate,
        ...aiMessageUpdate
    };

    // Set qualified_at if newly qualified (volume mode)
    if (qualified && (!existingLead || !existingLead.is_qualified)) {
        leadData.qualified_at = new Date().toISOString();
    }

    // Upsert lead
    const lead = await upsertLead(leadData);

    // Record score history
    if (existingLead) {
        const scoreDelta = calculateScoreDelta(score, existingLead.intent_score);

        if (scoreDelta !== 0) {
            await recordScoreHistory(
                lead.id,
                campaignId,
                existingLead.intent_score,
                score,
                scoreDelta,
                events[0]?.id, // Trigger event (most recent)
                fullBreakdown
            );
        }
    } else {
        // First time - record initial score
        await recordScoreHistory(
            lead.id,
            campaignId,
            null,
            score,
            score,
            events[0]?.id,
            fullBreakdown
        );
    }

    // If newly qualified and campaign has auto-add enabled, add to lead list
    if (qualified && (!existingLead || !existingLead.is_qualified)) {
        await maybeAddToLeadList(campaignId, lead);
    }

    return lead;
}

/**
 * Record score history entry
 * @private
 */
async function recordScoreHistory(leadId, campaignId, previousScore, newScore, scoreDelta, triggerEventId, breakdown) {
    const { error } = await supabase
        .from('linkedin_intent_score_history')
        .insert({
            lead_id: leadId,
            campaign_id: campaignId,
            previous_score: previousScore,
            new_score: newScore,
            score_delta: scoreDelta,
            trigger_event_id: triggerEventId,
            score_breakdown: breakdown,
            created_at: new Date().toISOString()
        });

    if (error) {
        console.error('[IntentScoring] Error recording score history:', error);
    }
}

/**
 * Add lead to lead list if campaign has auto-add enabled
 * @private
 */
async function maybeAddToLeadList(campaignId, lead) {
    try {
        // Get campaign settings
        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('auto_add_to_lead_list, target_lead_list_id')
            .eq('id', campaignId)
            .single();

        if (!campaign || !campaign.auto_add_to_lead_list || !campaign.target_lead_list_id) {
            return;
        }

        // Check if already added
        if (lead.added_to_lead_list) {
            return;
        }

        // Add to lead list (using existing lead_list_leads table)
        const { error: insertError } = await supabase
            .from('lead_list_leads')
            .insert({
                lead_list_id: campaign.target_lead_list_id,
                username: lead.name,
                profile_url: lead.profile_url,
                profile_pic_url: lead.profile_picture_url,
                bio: lead.headline,
                source: 'linkedin_intent',
                created_at: new Date().toISOString()
            });

        if (insertError && insertError.code !== '23505') { // Ignore duplicates
            console.error('[IntentScoring] Error adding to lead list:', insertError);
            return;
        }

        // Update lead record
        await supabase
            .from('linkedin_intent_leads')
            .update({
                added_to_lead_list: true,
                lead_list_id: campaign.target_lead_list_id,
                added_to_list_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            })
            .eq('id', lead.id);

        console.log(`[IntentScoring] ✓ Added lead ${lead.name} to lead list ${campaign.target_lead_list_id}`);

    } catch (error) {
        console.error('[IntentScoring] Error in maybeAddToLeadList:', error);
    }
}

/**
 * Recalculate scores for all leads in a campaign
 * (Useful when scoring weights are changed)
 * @param {string} campaignId - Campaign ID
 * @returns {Promise<number>} - Number of leads recalculated
 */
export async function recalculateAllScores(campaignId) {
    console.log(`[IntentScoring] Recalculating all scores for campaign ${campaignId}...`);

    try {
        // Get campaign
        const { data: campaign } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id, scoring_threshold, scoring_weights, qualification_mode')
            .eq('id', campaignId)
            .single();

        if (!campaign) {
            throw new Error(`Campaign not found: ${campaignId}`);
        }

        // Get all leads
        const { data: leads } = await supabase
            .from('linkedin_intent_leads')
            .select('linkedin_profile_id')
            .eq('campaign_id', campaignId);

        if (!leads || leads.length === 0) {
            return 0;
        }

        let recalculated = 0;

        for (const lead of leads) {
            try {
                // Get all events for this lead
                const { data: events } = await supabase
                    .from('linkedin_intent_events')
                    .select('*')
                    .eq('campaign_id', campaignId)
                    .eq('engager_linkedin_id', lead.linkedin_profile_id);

                if (events && events.length > 0) {
                    await processEngagerEvents(
                        campaignId,
                        lead.linkedin_profile_id,
                        events,
                        campaign.scoring_weights,
                        campaign.scoring_threshold,
                        campaign.qualification_mode || 'volume'
                    );
                    recalculated++;
                }
            } catch (error) {
                console.error(
                    `[IntentScoring] Error recalculating for ${lead.linkedin_profile_id}:`,
                    error.message
                );
            }
        }

        console.log(`[IntentScoring] ✓ Recalculated scores for ${recalculated} leads`);
        return recalculated;

    } catch (error) {
        console.error('[IntentScoring] Error recalculating scores:', error);
        throw error;
    }
}

/**
 * Get campaign scoring statistics
 * @param {string} campaignId - Campaign ID
 * @returns {Promise<object>} - Scoring statistics
 */
export async function getScoringStats(campaignId) {
    const { data: leads } = await supabase
        .from('linkedin_intent_leads')
        .select('intent_score, is_qualified')
        .eq('campaign_id', campaignId);

    if (!leads || leads.length === 0) {
        return {
            totalLeads: 0,
            qualifiedLeads: 0,
            avgScore: 0,
            maxScore: 0,
            minScore: 0
        };
    }

    const scores = leads.map(l => l.intent_score);

    return {
        totalLeads: leads.length,
        qualifiedLeads: leads.filter(l => l.is_qualified).length,
        avgScore: scores.reduce((sum, s) => sum + s, 0) / scores.length,
        maxScore: Math.max(...scores),
        minScore: Math.min(...scores)
    };
}

/**
 * Parse headline to extract job title and company
 * LinkedIn headlines typically follow format: "Job Title at Company Name"
 * @param {string} headline - LinkedIn headline
 * @returns {object} - { title, company }
 */
function parseHeadlineForTitleAndCompany(headline) {
    if (!headline || typeof headline !== 'string') {
        return { title: null, company: null };
    }

    // Common separators: "at", "with", "@", "|"
    const atPattern = /^(.+?)\s+(?:at|@)\s+(.+)$/i;
    const withPattern = /^(.+?)\s+with\s+(.+)$/i;
    const pipePattern = /^(.+?)\s*\|\s*(.+)$/;

    let match;

    // Try "at" or "@" pattern first (most common)
    match = headline.match(atPattern);
    if (match) {
        return {
            title: match[1].trim(),
            company: match[2].trim()
        };
    }

    // Try "with" pattern
    match = headline.match(withPattern);
    if (match) {
        return {
            title: match[1].trim(),
            company: match[2].trim()
        };
    }

    // Try pipe separator
    match = headline.match(pipePattern);
    if (match) {
        return {
            title: match[1].trim(),
            company: match[2].trim()
        };
    }

    // If no pattern matches, assume entire headline is the title
    return {
        title: headline.trim(),
        company: null
    };
}

/**
 * Extract engagement context (topic) from events
 * Prioritizes comment text, then post text
 * @param {Array} events - Array of engagement events
 * @param {Array} trackedPosts - Array of tracked post data
 * @returns {string|null} - Engagement context
 */
function extractEngagementContext(events, trackedPosts = []) {
    if (!events || events.length === 0) {
        return null;
    }

    // Priority 1: Find a meaningful comment (longer than 20 chars)
    const commentEvents = events.filter(e =>
        e.event_type === CONFIG.EVENT_TYPES.COMMENT &&
        e.comment_text &&
        e.comment_text.length > 20
    );

    if (commentEvents.length > 0) {
        // Use the most recent meaningful comment
        const comment = commentEvents[0].comment_text;
        // Return first 200 characters as context
        return comment.length > 200 ? comment.substring(0, 200).trim() + '...' : comment.trim();
    }

    // Priority 2: Get post text from the most engaged post
    if (trackedPosts && trackedPosts.length > 0) {
        // Count events per post to find most engaged post
        const postEngagementCounts = {};
        events.forEach(e => {
            postEngagementCounts[e.tracked_post_id] = (postEngagementCounts[e.tracked_post_id] || 0) + 1;
        });

        // Find the post with most engagement
        const mostEngagedPostId = Object.keys(postEngagementCounts).reduce((a, b) =>
            postEngagementCounts[a] > postEngagementCounts[b] ? a : b
        );

        const mostEngagedPost = trackedPosts.find(p => p.id === mostEngagedPostId);

        if (mostEngagedPost && mostEngagedPost.post_text) {
            const postText = mostEngagedPost.post_text;
            // Return first 200 characters as context
            return postText.length > 200 ? postText.substring(0, 200).trim() + '...' : postText.trim();
        }

        // Fallback to any post with text
        const postWithText = trackedPosts.find(p => p.post_text);
        if (postWithText && postWithText.post_text) {
            const postText = postWithText.post_text;
            return postText.length > 200 ? postText.substring(0, 200).trim() + '...' : postText.trim();
        }
    }

    // Priority 3: Generic fallback
    return 'recent LinkedIn engagement';
}

export default {
    processUnprocessedEvents,
    recalculateAllScores,
    getScoringStats
};
