/**
 * AI Qualification Service
 *
 * Batches leads and uses Claude Haiku to qualify them against the campaign's ICP.
 * Follows the same pattern as aiPersonalizationService.js:
 * - Lazy Bedrock client initialization
 * - Same error handling patterns
 *
 * Qualification modes:
 *   'volume' → AI is never called (isLeadQualified handles threshold)
 *   'quality' → leads are queued with ai_qualification_status='pending', then processed here
 *
 * AI limit fallback: always 'pause' — remaining leads stay 'pending' until tomorrow.
 */

import { createClient } from '@supabase/supabase-js';
import { CONFIG } from '../config.js';
import { createClaudeClient } from '../../../lib/bedrockClient.js';
import { checkAILimit, incrementLeadsSentToAI } from './dailyLimitsService.js';

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

let anthropic = null;
async function getClaudeClient() {
    if (!anthropic) {
        anthropic = await createClaudeClient();
    }
    return anthropic;
}

// ============================================================
// Public API
// ============================================================

/**
 * Process the AI qualification queue for a campaign.
 * Fetches all 'pending' leads, checks the daily AI limit, and batches them through Claude.
 *
 * @param {string} campaignId
 * @param {object} campaign - Full campaign record
 * @returns {Promise<{processed: number, approved: number, rejected: number, paused: number}>}
 */
export async function processQualificationQueue(campaignId, campaign) {
    console.log(`[AIQualification] Processing qualification queue for campaign ${campaignId}`);

    // Fetch all pending leads
    const { data: pendingLeads, error: fetchError } = await supabase
        .from('linkedin_intent_leads')
        .select('id, name, title, company, intent_score, score_breakdown, total_comments, total_reactions')
        .eq('campaign_id', campaignId)
        .eq('ai_qualification_status', 'pending')
        .order('intent_score', { ascending: false });

    if (fetchError) {
        console.error(`[AIQualification] Failed to fetch pending leads: ${fetchError.message}`);
        return { processed: 0, approved: 0, rejected: 0, paused: 0 };
    }

    if (!pendingLeads || pendingLeads.length === 0) {
        return { processed: 0, approved: 0, rejected: 0, paused: 0 };
    }

    console.log(`[AIQualification] Found ${pendingLeads.length} pending lead(s)`);

    // Check daily AI limit before starting
    const aiLimitCheck = await checkAILimit(campaignId, campaign);
    if (aiLimitCheck.blocked) {
        console.log(`[AIQualification] ${aiLimitCheck.reason} — all pending leads remain paused`);
        return { processed: 0, approved: 0, rejected: 0, paused: pendingLeads.length };
    }

    const batchSize = campaign.ai_qualification_batch_size ?? CONFIG.DAILY_LIMITS.DEFAULT_AI_QUALIFICATION_BATCH_SIZE;
    let processed = 0;
    let approved = 0;
    let rejected = 0;
    let paused = 0;

    // Split into batches
    for (let i = 0; i < pendingLeads.length; i += batchSize) {
        // Re-check limit before each batch
        const limitCheck = await checkAILimit(campaignId, campaign);
        if (limitCheck.blocked) {
            const remaining = pendingLeads.length - i;
            console.log(`[AIQualification] AI limit reached mid-run. ${remaining} lead(s) remain pending.`);
            paused += remaining;
            break;
        }

        const batch = pendingLeads.slice(i, i + batchSize);
        console.log(`[AIQualification] Processing batch ${Math.floor(i / batchSize) + 1}: ${batch.length} lead(s)`);

        const results = await qualifyLeadsBatch(batch, campaign);

        // Increment counter before writing results
        await incrementLeadsSentToAI(campaignId, batch.length);

        // Write results back to DB
        for (const result of results) {
            try {
                await supabase
                    .from('linkedin_intent_leads')
                    .update({
                        ai_qualification_status: result.qualified ? 'approved' : 'rejected',
                        ai_qualification_reason: result.reason || null,
                        ai_qualification_at: new Date().toISOString(),
                        is_qualified: result.qualified,
                        ...(result.qualified ? { qualified_at: new Date().toISOString() } : {}),
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', result.id);

                if (result.qualified) {
                    approved++;
                } else {
                    rejected++;
                }
                processed++;
            } catch (writeError) {
                console.error(`[AIQualification] Failed to write result for lead ${result.id}:`, writeError.message);
            }
        }
    }

    console.log(
        `[AIQualification] Queue complete: ${processed} processed, ` +
        `${approved} approved, ${rejected} rejected, ${paused} paused`
    );

    return { processed, approved, rejected, paused };
}

/**
 * Qualify a batch of leads via a single Claude Haiku call.
 * On parse failure, falls back to the campaign scoring threshold.
 *
 * @param {Array<object>} leads
 * @param {object} campaign
 * @returns {Promise<Array<{id: string, qualified: boolean, reason: string}>>}
 */
export async function qualifyLeadsBatch(leads, campaign) {
    const context = await getQualificationContext(campaign, campaign.user_id);

    const systemPrompt = buildSystemPrompt(campaign, context);
    const userMessage = buildLeadsBatchMessage(leads);

    let rawResponse = null;

    try {
        const claude = await getClaudeClient();

        const response = await claude.messages.create({
            model: CONFIG.AI_QUALIFICATION.MODEL,
            max_tokens: CONFIG.AI_QUALIFICATION.MAX_TOKENS,
            system: systemPrompt,
            messages: [{ role: 'user', content: userMessage }]
        });

        rawResponse = response.content[0]?.text?.trim();

        if (!rawResponse) {
            throw new Error('Empty response from Claude');
        }

        // Extract JSON array from response (may be wrapped in markdown)
        const jsonMatch = rawResponse.match(/\[[\s\S]*\]/);
        if (!jsonMatch) {
            throw new Error('No JSON array found in response');
        }

        const parsed = JSON.parse(jsonMatch[0]);

        // Validate structure
        if (!Array.isArray(parsed)) {
            throw new Error('Response is not an array');
        }

        // Map parsed results, fill in any missing lead IDs with fallback
        const resultMap = new Map(parsed.map(r => [String(r.id), r]));

        return leads.map(lead => {
            const result = resultMap.get(String(lead.id));
            if (result && typeof result.qualified === 'boolean') {
                return { id: lead.id, qualified: result.qualified, reason: result.reason || null };
            }
            // Fallback: use score threshold
            return _scoreFallback(lead, campaign);
        });

    } catch (error) {
        console.warn(
            `[AIQualification] Batch parse failed (${error.message}), falling back to score threshold for ${leads.length} lead(s)`
        );
        if (rawResponse) {
            console.warn(`[AIQualification] Raw response was: ${rawResponse.substring(0, 200)}`);
        }
        return leads.map(lead => _scoreFallback(lead, campaign));
    }
}

// ============================================================
// Context resolution
// ============================================================

/**
 * Resolve the qualification context for a campaign.
 * If source = 'custom' and campaign has stored context, use it.
 * Otherwise, fall back to the user's account defaults from user_profiles.
 *
 * @param {object} campaign
 * @param {string} userId
 * @returns {Promise<object>}
 */
export async function getQualificationContext(campaign, userId) {
    if (
        campaign.qualification_context_source === 'custom' &&
        campaign.qualification_context &&
        Object.keys(campaign.qualification_context).length > 0
    ) {
        return campaign.qualification_context;
    }

    // Fall back to user_profiles (account defaults)
    const { data, error } = await supabase
        .from('user_profiles')
        .select('pain_points, value_proposition, offer_details, key_messaging, unique_differentiators, icp_description, campaign_goal, business_description')
        .eq('id', userId)
        .single();

    if (error) {
        console.warn(`[AIQualification] Could not fetch user_profiles for ${userId}: ${error.message}`);
        return {};
    }

    return data || {};
}

// ============================================================
// Prompt builders
// ============================================================

function buildSystemPrompt(campaign, context) {
    const scoringThreshold = campaign.scoring_threshold ?? CONFIG.DEFAULT_SCORING_THRESHOLD;

    const contextLines = [];
    if (context.pain_points) contextLines.push(`Pain Points Solved: ${context.pain_points}`);
    if (context.offer_details) contextLines.push(`Offer: ${context.offer_details}`);
    if (context.value_proposition) contextLines.push(`Value Proposition: ${context.value_proposition}`);
    if (context.key_messaging) contextLines.push(`Key Messaging: ${context.key_messaging}`);
    if (context.unique_differentiators) contextLines.push(`Differentiators: ${context.unique_differentiators}`);
    if (context.icp_description) contextLines.push(`Ideal Customer Profile: ${context.icp_description}`);
    if (context.campaign_goal) contextLines.push(`Campaign Goal: ${context.campaign_goal}`);
    if (context.business_description) contextLines.push(`Business: ${context.business_description}`);

    const contextSection = contextLines.length > 0
        ? `\n\nBusiness Context:\n${contextLines.join('\n')}`
        : '';

    const customPromptAddition = campaign.ai_qualification_prompt
        ? `\n\nAdditional qualification criteria:\n${campaign.ai_qualification_prompt}`
        : '';

    return `You are a sales qualification expert. Your job is to evaluate LinkedIn leads and determine if they match an ideal customer profile (ICP).

For each lead, decide: does this person's role, company context, and engagement behavior suggest they could benefit from this offer?

Scoring context: leads have intent scores (0-100) based on engagement. The baseline threshold is ${scoringThreshold}. Higher scores = stronger signal.${contextSection}${customPromptAddition}

Return a JSON array ONLY — no explanation, no markdown fences:
[{"id": "<lead_id>", "qualified": true/false, "reason": "<1 sentence>"}]

Rules:
- Be decisive. When in doubt, lean towards qualifying leads with intent scores above ${scoringThreshold}.
- reason must be under 100 characters.
- Return exactly one object per lead, in any order.`;
}

function buildLeadsBatchMessage(leads) {
    const leadLines = leads.map(lead => {
        const breakdown = lead.score_breakdown?.detailed;
        const commentSamples = breakdown?.allComments
            ?.slice(0, 2)
            .map(c => `"${c.text?.substring(0, 80)}"`)
            .join(', ') || '';

        return [
            `ID: ${lead.id}`,
            `Name: ${lead.name || 'Unknown'}`,
            `Title: ${lead.title || 'Unknown'}`,
            `Company: ${lead.company || 'Unknown'}`,
            `Intent Score: ${lead.intent_score ?? 0}/100`,
            `Comments: ${lead.total_comments ?? 0}, Reactions: ${lead.total_reactions ?? 0}`,
            commentSamples ? `Recent comments: ${commentSamples}` : null
        ]
            .filter(Boolean)
            .join('\n');
    });

    return `Please qualify the following ${leads.length} lead(s):\n\n${leadLines.join('\n\n---\n\n')}`;
}

// ============================================================
// Fallback
// ============================================================

function _scoreFallback(lead, campaign) {
    const threshold = campaign.scoring_threshold ?? CONFIG.DEFAULT_SCORING_THRESHOLD;
    const qualified = (lead.intent_score ?? 0) >= threshold;
    return {
        id: lead.id,
        qualified,
        reason: `Score-based fallback (${lead.intent_score}/${threshold})`
    };
}

export default {
    processQualificationQueue,
    qualifyLeadsBatch,
    getQualificationContext
};
