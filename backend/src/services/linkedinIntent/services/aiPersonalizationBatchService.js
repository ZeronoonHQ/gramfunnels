/**
 * AI Personalization Batch Service
 *
 * Prepares personalized connection messages BEFORE outreach scheduling so
 * the scheduler never blocks on Unipile or Claude calls.
 *
 * Flow per cron tick:
 *   1. Find campaigns with ai_personalization_enabled = true and active outreach
 *   2. Per campaign: find leads with ai_message_status = 'pending'
 *   3. Fetch LinkedIn profiles in parallel (PROFILE_FETCH_CONCURRENCY at a time)
 *   4. Batch profiles into groups of BATCH_SIZE and call Claude ONCE per group
 *      → Claude returns [{id, message}] JSON
 *   5. Bulk-write ai_message + ai_message_status = 'ready' back to leads
 *   6. On profile-fetch failure or JSON parse failure → mark that lead 'skipped'
 *      (outreach still sends, just without a message)
 */

import { createClient } from '@supabase/supabase-js';
import { linkedInIntentClient } from '../client.js';
import { CONFIG } from '../config.js';
import { createClaudeClient } from '../../../lib/bedrockClient.js';

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

let anthropic = null;
async function getClaudeClient() {
    if (!anthropic) anthropic = await createClaudeClient();
    return anthropic;
}

// =========================================================================
// PUBLIC API
// =========================================================================

/**
 * Main entry point — processes all campaigns that need message prep.
 * Called by personalizationPrepCron every 10 minutes.
 *
 * @returns {Promise<{campaignsProcessed: number, messagesGenerated: number, skipped: number}>}
 */
export async function runPersonalizationPrep() {
    console.log('[PersonalizationPrep] Starting batch personalization run...');
    const startTime = Date.now();

    let campaignsProcessed = 0;
    let totalGenerated = 0;
    let totalSkipped = 0;

    try {
        // Find active campaigns with AI personalization enabled
        const { data: campaigns, error } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id, user_id, sender_account_id, ai_personalization_enabled, ai_personalization_prompt, ai_personalization_config, qualification_mode')
            .eq('status', CONFIG.CAMPAIGN_STATUS.ACTIVE)
            .eq('enable_outreach', true)
            .eq('ai_personalization_enabled', true)
            .not('sender_account_id', 'is', null);

        if (error) {
            console.error('[PersonalizationPrep] Error fetching campaigns:', error.message);
            return { campaignsProcessed: 0, messagesGenerated: 0, skipped: 0 };
        }

        if (!campaigns || campaigns.length === 0) {
            console.log('[PersonalizationPrep] No campaigns need personalization prep');
            return { campaignsProcessed: 0, messagesGenerated: 0, skipped: 0 };
        }

        console.log(`[PersonalizationPrep] Found ${campaigns.length} campaign(s) with AI personalization enabled`);

        for (const campaign of campaigns) {
            try {
                const { generated, skipped } = await processCampaign(campaign);
                totalGenerated += generated;
                totalSkipped += skipped;
                campaignsProcessed++;
            } catch (err) {
                console.error(`[PersonalizationPrep] Error processing campaign ${campaign.id}:`, err.message);
            }
        }

        const duration = Date.now() - startTime;
        console.log(
            `[PersonalizationPrep] Done in ${duration}ms — ` +
            `${campaignsProcessed} campaigns, ${totalGenerated} messages generated, ${totalSkipped} skipped`
        );

        return { campaignsProcessed, messagesGenerated: totalGenerated, skipped: totalSkipped };

    } catch (err) {
        console.error('[PersonalizationPrep] Fatal error:', err.message);
        return { campaignsProcessed, messagesGenerated: totalGenerated, skipped: totalSkipped };
    }
}

// =========================================================================
// PRIVATE — per-campaign processing
// =========================================================================

/**
 * Process all pending leads for one campaign.
 */
async function processCampaign(campaign, limit = null) {
    // Fetch sender account for Unipile profile fetching
    const { data: senderAccount, error: senderError } = await supabase
        .from('social_accounts')
        .select('id, unipile_account_id, username')
        .eq('id', campaign.sender_account_id)
        .single();

    if (senderError || !senderAccount?.unipile_account_id) {
        console.warn(`[PersonalizationPrep] Campaign ${campaign.id}: sender account unavailable, skipping`);
        return { generated: 0, skipped: 0 };
    }

    // Reset any 'skipped' uncontacted qualified leads to 'pending' so they get personalized.
    // This handles leads that existed before the ai_message_status column was added (migration
    // defaulted them to 'skipped') and allows retries for previously failed profile fetches.
    const resetQuery = supabase
        .from('linkedin_intent_leads')
        .update({ ai_message_status: 'pending', updated_at: new Date().toISOString() })
        .eq('campaign_id', campaign.id)
        .eq('ai_message_status', 'skipped')
        .eq('is_archived', false)
        .eq('outreach_status', CONFIG.OUTREACH_STATUS.NOT_CONTACTED);

    if (campaign.qualification_mode === 'quality') {
        await resetQuery.eq('ai_qualification_status', 'approved');
    } else {
        await resetQuery.eq('is_qualified', true);
    }

    // Find leads with ai_message_status = 'pending'
    // In quality mode: only approved leads; in volume mode: qualified leads
    let leadsQuery = supabase
        .from('linkedin_intent_leads')
        .select('id, name, linkedin_profile_id, headline, company, title')
        .eq('campaign_id', campaign.id)
        .eq('ai_message_status', 'pending')
        .eq('is_archived', false)
        .eq('outreach_status', CONFIG.OUTREACH_STATUS.NOT_CONTACTED);

    if (campaign.qualification_mode === 'quality') {
        leadsQuery = leadsQuery.eq('ai_qualification_status', 'approved');
    } else {
        leadsQuery = leadsQuery.eq('is_qualified', true);
    }

    if (limit) leadsQuery = leadsQuery.limit(limit);

    const { data: leads, error: leadsError } = await leadsQuery;

    if (leadsError) {
        console.error(`[PersonalizationPrep] Campaign ${campaign.id}: error fetching leads:`, leadsError.message);
        return { generated: 0, skipped: 0 };
    }

    if (!leads || leads.length === 0) {
        return { generated: 0, skipped: 0 };
    }

    console.log(`[PersonalizationPrep] Campaign ${campaign.id}: ${leads.length} lead(s) need personalization`);

    let generated = 0;
    let skipped = 0;

    // Split leads into batches of BATCH_SIZE
    const batches = chunkArray(leads, CONFIG.AI_PERSONALIZATION.BATCH_SIZE);

    for (const batch of batches) {
        try {
            const { generated: g, skipped: s } = await processBatch(batch, campaign, senderAccount);
            generated += g;
            skipped += s;
        } catch (err) {
            console.error(`[PersonalizationPrep] Campaign ${campaign.id}: batch error:`, err.message);
            // Mark the whole batch as skipped so outreach isn't blocked
            await markBatchSkipped(batch.map(l => l.id));
            skipped += batch.length;
        }
    }

    return { generated, skipped };
}

/**
 * Process one batch: parallel profile fetches → single Claude call → bulk write.
 */
async function processBatch(leads, campaign, senderAccount) {
    // 1. Fetch LinkedIn profiles in parallel (chunked by PROFILE_FETCH_CONCURRENCY)
    const profileResults = await parallelFetchProfiles(leads, senderAccount.unipile_account_id);

    // Separate leads with profiles from those that failed
    const withProfiles = profileResults.filter(r => r.profile !== null);
    const failedProfileIds = profileResults.filter(r => r.profile === null).map(r => r.lead.id);

    if (failedProfileIds.length > 0) {
        console.warn(`[PersonalizationPrep] ${failedProfileIds.length} profile fetch(es) failed → skipped`);
        await markBatchSkipped(failedProfileIds);
    }

    if (withProfiles.length === 0) {
        return { generated: 0, skipped: failedProfileIds.length };
    }

    // 2. Single Claude call for the entire batch
    const systemPrompt = campaign.ai_personalization_prompt || CONFIG.AI_PERSONALIZATION.DEFAULT_PROMPT;
    console.log(`[PersonalizationPrep] System prompt being sent to Claude: ${campaign.ai_personalization_prompt ? 'CUSTOM' : 'DEFAULT'} — first 80 chars: "${systemPrompt.slice(0, 80)}"`);
    const messages = await callClaudeBatch(withProfiles, campaign, systemPrompt);

    // 3. Bulk write results
    let generated = 0;
    let skipped = failedProfileIds.length;

    const maxLength = CONFIG.AI_PERSONALIZATION.MAX_MESSAGE_LENGTH;

    const updates = [];
    for (const { lead, profile } of withProfiles) {
        const raw = messages.get(lead.id);
        const message = raw ? sanitizeMessage(raw, maxLength) : null;

        updates.push({
            id: lead.id,
            ai_message: message || null,
            ai_message_status: message ? 'ready' : 'skipped',
            ai_message_generated_at: new Date().toISOString(),
            // Also persist the profile data so outreach worker has it
            linkedin_profile_data: profile,
            linkedin_profile_fetched_at: new Date().toISOString(),
        });

        if (message) generated++;
        else skipped++;
    }

    await bulkUpdateLeads(updates);

    return { generated, skipped };
}

/**
 * Fetch LinkedIn profiles in parallel, respecting PROFILE_FETCH_CONCURRENCY.
 * Returns [{lead, profile|null}]
 */
async function parallelFetchProfiles(leads, unipileAccountId) {
    const results = [];
    const chunks = chunkArray(leads, CONFIG.AI_PERSONALIZATION.PROFILE_FETCH_CONCURRENCY);

    for (const chunk of chunks) {
        const chunkResults = await Promise.all(
            chunk.map(async (lead) => {
                try {
                    const raw = await linkedInIntentClient.getUserProfile(
                        unipileAccountId,
                        lead.linkedin_profile_id,
                        CONFIG.AI_PERSONALIZATION.PROFILE_SECTIONS
                    );
                    const profile = extractProfileData(raw, lead);
                    return { lead, profile };
                } catch (err) {
                    console.warn(`[PersonalizationPrep] Profile fetch failed for ${lead.name} (${lead.linkedin_profile_id}):`, err.message);
                    return { lead, profile: null };
                }
            })
        );
        results.push(...chunkResults);
    }

    return results;
}

/**
 * Single Claude call for N leads — returns a Map<leadId, message>.
 * Falls back to empty map on JSON parse failure (all leads → skipped).
 */
async function callClaudeBatch(profileResults, campaign, systemPrompt) {
    const claude = await getClaudeClient();

    const batchPrompt = buildBatchPrompt(profileResults, campaign);

    console.log(`[PersonalizationPrep] Calling Claude for ${profileResults.length} lead(s) in one request`);

    let rawResponse;
    try {
        const response = await claude.messages.create({
            model: CONFIG.AI_PERSONALIZATION.MODEL,
            max_tokens: CONFIG.AI_PERSONALIZATION.BATCH_SIZE * 300, // ~300 tokens per message max
            system: systemPrompt,
            messages: [{ role: 'user', content: batchPrompt }]
        });
        rawResponse = response.content[0]?.text?.trim() || '';
    } catch (err) {
        console.error('[PersonalizationPrep] Claude API error:', err.message);
        return new Map(); // All leads will be marked skipped
    }

    return parseBatchResponse(rawResponse, profileResults.map(r => r.lead.id));
}

/**
 * Build the user message for a batch of leads.
 */
function buildBatchPrompt(profileResults, campaign) {
    const config = campaign.ai_personalization_config || {};

    const contextLines = [];
    if (config.pain_points) contextLines.push(`Pain Points We Solve: ${config.pain_points}`);
    if (config.offer_details) contextLines.push(`Our Offer: ${config.offer_details}`);
    if (config.value_proposition) contextLines.push(`Value Proposition: ${config.value_proposition}`);
    if (config.key_messaging) contextLines.push(`Key Messaging: ${config.key_messaging}`);
    if (config.unique_differentiators) contextLines.push(`Differentiators: ${config.unique_differentiators}`);

    const contextSection = contextLines.length > 0
        ? `\n\nCampaign context:\n${contextLines.join('\n')}`
        : '';

    const leadsSection = profileResults.map(({ lead, profile }) => {
        const lines = [
            `--- Lead ${lead.id} ---`,
            `Name: ${profile.first_name} ${profile.last_name}`.trim(),
        ];
        if (profile.headline) lines.push(`Headline: ${profile.headline}`);
        if (profile.current_position) lines.push(`Role: ${profile.current_position}`);
        if (profile.current_company) lines.push(`Company: ${profile.current_company}`);
        if (profile.location) lines.push(`Location: ${profile.location}`);
        if (profile.skills.length > 0) lines.push(`Skills: ${profile.skills.slice(0, 5).join(', ')}`);
        if (profile.work_experience.length > 0) {
            const exp = profile.work_experience.map(e => `${e.position} at ${e.company}`).join('; ');
            lines.push(`Experience: ${exp}`);
        }
        return lines.join('\n');
    }).join('\n\n');

    // When the user has supplied a custom system prompt it already defines the
    // message structure, tone, and length rules — don't repeat or override them here.
    const hasCustomPrompt = !!(campaign.ai_personalization_prompt);
    const formatInstruction = hasCustomPrompt
        ? `Generate one message per person below following the instructions in the system prompt.`
        : `Generate one LinkedIn connection request for each person below.` +
          `\n\nEach message must be under ${CONFIG.AI_PERSONALIZATION.MAX_MESSAGE_LENGTH} characters, ` +
          `start with the person's first name, and reference something specific to their profile.`;

    return (
        `${formatInstruction}` +
        `\nReturn ONLY a valid JSON array — no commentary, no markdown — with this shape:` +
        `\n[{"id":"<lead_id>","message":"<message text>"}]` +
        `${contextSection}` +
        `\n\nLEADS:\n${leadsSection}`
    );
}

/**
 * Parse Claude's JSON response into a Map<leadId, message>.
 * Falls back to empty map on any parse failure.
 */
function parseBatchResponse(raw, expectedIds) {
    const map = new Map();

    try {
        // Strip markdown code fences if present
        const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
        const parsed = JSON.parse(cleaned);

        if (!Array.isArray(parsed)) {
            throw new Error('Response is not a JSON array');
        }

        for (const item of parsed) {
            if (item && typeof item.id === 'string' && typeof item.message === 'string') {
                map.set(item.id, item.message);
            }
        }

        const missing = expectedIds.filter(id => !map.has(id));
        if (missing.length > 0) {
            console.warn(`[PersonalizationPrep] Claude omitted ${missing.length} lead(s) from response`);
        }

    } catch (err) {
        console.error('[PersonalizationPrep] JSON parse failed:', err.message);
        console.error('[PersonalizationPrep] Raw response snippet:', raw.slice(0, 300));
        // Return empty map — caller will mark all these leads as skipped
    }

    return map;
}

// =========================================================================
// HELPERS
// =========================================================================

function extractProfileData(profile, leadFallback = {}) {
    return {
        public_identifier: profile.provider_id || profile.id || profile.public_identifier || leadFallback.linkedin_profile_id || null,
        first_name: profile.first_name || extractFirstName(leadFallback.name),
        last_name: profile.last_name || '',
        headline: profile.headline || leadFallback.headline || '',
        summary: profile.summary || '',
        location: profile.location || '',
        current_company: profile.work_experience?.[0]?.company || leadFallback.company || null,
        current_position: profile.work_experience?.[0]?.position || leadFallback.title || null,
        skills: profile.skills?.map(s => s.name || s).slice(0, 10) || [],
        education: profile.education?.[0]?.school || null,
        work_experience: profile.work_experience?.slice(0, 3).map(exp => ({
            company: exp.company,
            position: exp.position,
            duration: exp.duration
        })) || []
    };
}

function extractFirstName(fullName) {
    if (!fullName) return '';
    return fullName.trim().split(/\s+/)[0] || '';
}

function sanitizeMessage(text, maxLength) {
    if (!text) return null;

    let cleaned = text.trim();

    // Strip wrapping quotes if present
    if ((cleaned.startsWith('"') && cleaned.endsWith('"')) ||
        (cleaned.startsWith("'") && cleaned.endsWith("'"))) {
        cleaned = cleaned.slice(1, -1);
    }

    // Replace typographic characters with plain ASCII
    cleaned = cleaned
        .replace(/\u2014/g, '-')
        .replace(/\u2013/g, '-')
        .replace(/\u2018/g, "'")
        .replace(/\u2019/g, "'")
        .replace(/\u201C/g, '"')
        .replace(/\u201D/g, '"')
        .replace(/\u2026/g, '...');

    if (cleaned.length > maxLength) {
        cleaned = cleaned.substring(0, maxLength - 3) + '...';
    }

    return cleaned || null;
}

async function markBatchSkipped(leadIds) {
    if (leadIds.length === 0) return;
    const { error } = await supabase
        .from('linkedin_intent_leads')
        .update({ ai_message_status: 'skipped' })
        .in('id', leadIds);
    if (error) console.error('[PersonalizationPrep] Error marking leads skipped:', error.message);
}

async function bulkUpdateLeads(updates) {
    // Supabase doesn't support bulk upsert with different values per row via one call,
    // so we fire them in parallel (still much faster than sequential Claude calls were).
    await Promise.all(
        updates.map(({ id, ...fields }) =>
            supabase
                .from('linkedin_intent_leads')
                .update({ ...fields, updated_at: new Date().toISOString() })
                .eq('id', id)
                .then(({ error }) => {
                    if (error) console.error(`[PersonalizationPrep] Update failed for lead ${id}:`, error.message);
                })
        )
    );
}

function chunkArray(arr, size) {
    const chunks = [];
    for (let i = 0; i < arr.length; i += size) {
        chunks.push(arr.slice(i, i + size));
    }
    return chunks;
}

/**
 * Process a single campaign immediately by ID.
 * Used by the admin "Generate Now" endpoint to skip the cron delay.
 *
 * @param {string} campaignId
 * @returns {Promise<{messagesGenerated: number, skipped: number}>}
 */
export async function runPersonalizationPrepForCampaign(campaignId, limit = null) {
    const { data: campaign, error } = await supabase
        .from('linkedin_intent_campaigns')
        .select('id, user_id, sender_account_id, ai_personalization_enabled, ai_personalization_prompt, ai_personalization_config, qualification_mode')
        .eq('id', campaignId)
        .single();

    if (error || !campaign) {
        throw new Error(`Campaign ${campaignId} not found`);
    }

    console.log(`[PersonalizationPrep] GenerateNow — campaign ${campaignId} prompt from DB:`, campaign.ai_personalization_prompt ? `CUSTOM (${campaign.ai_personalization_prompt.length} chars)` : 'NULL (will use default)');

    if (!campaign.ai_personalization_enabled) {
        throw new Error('AI personalization is not enabled for this campaign');
    }

    // If the campaign has no top-level sender_account_id, fall back to the
    // first active account from the multi-account junction table.
    if (!campaign.sender_account_id) {
        const { data: junctionAccount } = await supabase
            .from('linkedin_intent_campaign_sender_accounts')
            .select('sender_account_id')
            .eq('campaign_id', campaignId)
            .eq('is_active', true)
            .limit(1)
            .single();

        if (!junctionAccount?.sender_account_id) {
            throw new Error('Campaign has no sender account configured');
        }

        campaign.sender_account_id = junctionAccount.sender_account_id;
    }

    const { generated, skipped } = await processCampaign(campaign, limit);
    return { messagesGenerated: generated, skipped };
}

export default { runPersonalizationPrep, runPersonalizationPrepForCampaign };
