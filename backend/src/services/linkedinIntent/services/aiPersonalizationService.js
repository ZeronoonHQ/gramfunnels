/**
 * AI Personalization Service
 *
 * Handles AI-powered message personalization for LinkedIn Intent outreach.
 * Uses a user-provided prompt (system message) with full LinkedIn profile context
 * to generate individualized connection messages via Claude Sonnet 4.5.
 *
 * Key Features:
 * - Individual lead processing (one API call per lead for maximum quality)
 * - User-defined personalization prompt stored on campaign
 * - Full LinkedIn profile fetching via Unipile
 * - Test endpoint for previewing messages against real profiles
 */

import { createClient } from '@supabase/supabase-js';
import { linkedInIntentClient } from '../client.js';
import { CONFIG } from '../config.js';
import { createClaudeClient } from '../../../lib/bedrockClient.js';
import { selectWatcherAccount } from './watcherAccountPool.js';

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

// =========================================================================
// PUBLIC API
// =========================================================================

/**
 * Personalize a message for a single lead
 * Fetches their LinkedIn profile and generates a message using the campaign's AI prompt.
 *
 * @param {Object} lead - Lead record (must have linkedin_profile_id, name)
 * @param {Object} campaign - Campaign record (must have ai_personalization_prompt)
 * @param {Object} senderAccount - Sender account (must have unipile_account_id)
 * @returns {Promise<Object>} - Lead with ai_message populated
 */
export async function personalizeMessageForLead(lead, campaign, senderAccount) {
    console.log(`[AI Personalization] Processing lead: ${lead.name} (${lead.linkedin_profile_id})`);

    try {
        // 1. Fetch LinkedIn profile
        const profileData = await fetchLinkedInProfile(
            senderAccount.unipile_account_id,
            lead.linkedin_profile_id,
            lead
        );

        if (!profileData) {
            console.warn(`[AI Personalization] No profile data for ${lead.name}, skipping AI personalization`);
            return lead;
        }

        // 2. Build prompt components
        const systemPrompt = campaign.ai_personalization_prompt || CONFIG.AI_PERSONALIZATION.DEFAULT_PROMPT;
        const userMessage = buildUserMessage(profileData, campaign);

        // 3. Call Claude
        const message = await callClaude(systemPrompt, userMessage);

        if (message) {
            // Enforce length limit
            lead.ai_message = message.length <= CONFIG.AI_PERSONALIZATION.MAX_MESSAGE_LENGTH
                ? message
                : message.substring(0, CONFIG.AI_PERSONALIZATION.MAX_MESSAGE_LENGTH - 3) + '...';
            lead.ai_message_generated_at = new Date().toISOString();

            console.log(`[AI Personalization] Generated message for ${lead.name} (${lead.ai_message.length} chars)`);
        }

        // 4. Save to database
        await saveLeadPersonalization(lead, profileData);

        return lead;

    } catch (error) {
        console.error(`[AI Personalization] Error personalizing for ${lead.name}:`, error.message);
        return lead;
    }
}

/**
 * Generate a test message from a LinkedIn profile URL
 * Used by the test UI to preview AI personalization against a real profile.
 * Uses a watcher account (not the sender account) for profile fetching.
 *
 * @param {string} prompt - The AI personalization prompt to use
 * @param {string} profileUrl - LinkedIn profile URL
 * @param {Object} campaignContext - Campaign context fields (painPoints, offerDetails, etc.)
 * @returns {Promise<{message: string, profile: Object, characterCount: number, model: string}>}
 */
export async function generateTestMessage(prompt, profileUrl, campaignContext = {}) {
    console.log(`[AI Personalization] Generating test message for URL: ${profileUrl}`);

    // 1. Select a watcher account for profile fetching
    const watcherAccount = await selectWatcherAccount('profile_view');

    if (!watcherAccount) {
        throw new Error('No watcher account available. Please ensure at least one watcher account is active and healthy.');
    }

    // 2. Extract identifier from URL and fetch profile
    const identifier = extractIdentifierFromUrl(profileUrl);
    const profileData = await fetchLinkedInProfile(watcherAccount.unipile_account_id, identifier);

    if (!profileData) {
        throw new Error('Failed to fetch LinkedIn profile. Check the URL and try again.');
    }

    // 3. Build a mock campaign object for context
    const mockCampaign = {
        name: campaignContext.campaignName || 'Test Campaign',
        pain_points: campaignContext.painPoints || '',
        ai_target_description: campaignContext.targetDescription || '',
        ai_personalization_config: {
            offer_details: campaignContext.offerDetails || '',
            value_proposition: campaignContext.valueProposition || '',
            key_messaging: campaignContext.keyMessaging || '',
            unique_differentiators: campaignContext.uniqueDifferentiators || ''
        }
    };

    // 4. Build prompt and call Claude
    const systemPrompt = prompt || CONFIG.AI_PERSONALIZATION.DEFAULT_PROMPT;
    const userMessage = buildUserMessage(profileData, mockCampaign);
    const message = await callClaude(systemPrompt, userMessage);

    if (!message) {
        throw new Error('AI failed to generate a message. Try adjusting your prompt.');
    }

    const finalMessage = message.length <= CONFIG.AI_PERSONALIZATION.MAX_MESSAGE_LENGTH
        ? message
        : message.substring(0, CONFIG.AI_PERSONALIZATION.MAX_MESSAGE_LENGTH - 3) + '...';

    return {
        message: finalMessage,
        profile: profileData,
        characterCount: finalMessage.length,
        model: CONFIG.AI_PERSONALIZATION.MODEL
    };
}

// =========================================================================
// HELPERS
// =========================================================================

/**
 * Fetch a LinkedIn profile via Unipile
 * @param {string} unipileAccountId - Unipile account ID
 * @param {string} identifier - LinkedIn profile ID or username
 * @param {Object} [leadFallback] - Optional lead data for fallback fields
 * @returns {Promise<Object|null>} - Extracted profile data or null
 */
async function fetchLinkedInProfile(unipileAccountId, identifier, leadFallback = {}) {
    try {
        const profile = await linkedInIntentClient.getUserProfile(
            unipileAccountId,
            identifier,
            CONFIG.AI_PERSONALIZATION.PROFILE_SECTIONS
        );

        return extractProfileData(profile, leadFallback);
    } catch (error) {
        console.error(`[AI Personalization] Profile fetch failed for ${identifier}:`, error.message);
        return null;
    }
}

/**
 * Extract relevant fields from a raw Unipile profile response
 */
function extractProfileData(profile, leadFallback = {}) {
    // Try different Unipile fields in order of preference for connection requests
    const public_identifier = profile.provider_id || profile.id || profile.public_identifier || leadFallback.linkedin_profile_id || null;

    console.log(`[AI Personalization] Extracted identifiers - provider_id: ${profile.provider_id}, id: ${profile.id}, public_identifier: ${profile.public_identifier}, using: ${public_identifier}`);

    return {
        public_identifier,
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

/**
 * Format profile data into a readable string for the AI prompt
 */
function formatProfileForPrompt(profileData) {
    const lines = [];
    lines.push(`Name: ${profileData.first_name} ${profileData.last_name}`.trim());
    if (profileData.headline) lines.push(`Headline: ${profileData.headline}`);
    if (profileData.current_position) lines.push(`Current Role: ${profileData.current_position}`);
    if (profileData.current_company) lines.push(`Current Company: ${profileData.current_company}`);
    if (profileData.location) lines.push(`Location: ${profileData.location}`);
    if (profileData.summary) lines.push(`Summary: ${profileData.summary}`);
    if (profileData.skills.length > 0) lines.push(`Top Skills: ${profileData.skills.slice(0, 5).join(', ')}`);
    if (profileData.education) lines.push(`Education: ${profileData.education}`);
    if (profileData.work_experience.length > 0) {
        const expStr = profileData.work_experience
            .map(exp => `${exp.position} at ${exp.company}${exp.duration ? ` (${exp.duration})` : ''}`)
            .join('; ');
        lines.push(`Work Experience: ${expStr}`);
    }
    return lines.join('\n');
}

/**
 * Build the campaign context section for the user message
 */
function buildCampaignContext(campaign) {
    const config = campaign.ai_personalization_config || {};
    const parts = [];

    if (campaign.name) parts.push(`Campaign: ${campaign.name}`);
    if (config.pain_points) parts.push(`Pain Points We Solve: ${config.pain_points}`);
    if (campaign.ai_target_description) parts.push(`Target Audience: ${campaign.ai_target_description}`);
    if (config.offer_details) parts.push(`Our Offer: ${config.offer_details}`);
    if (config.value_proposition) parts.push(`Value Proposition: ${config.value_proposition}`);
    if (config.key_messaging) parts.push(`Key Messaging: ${config.key_messaging}`);
    if (config.unique_differentiators) parts.push(`Differentiators: ${config.unique_differentiators}`);

    return parts.length > 0 ? parts.join('\n') : '';
}

/**
 * Build the full user message (profile + campaign context)
 */
function buildUserMessage(profileData, campaign) {
    const profileSection = formatProfileForPrompt(profileData);
    const contextSection = buildCampaignContext(campaign);

    let message = `Here is the LinkedIn profile of the person I want to connect with:\n\n${profileSection}`;

    if (contextSection) {
        message += `\n\nCampaign context (use this to make the message relevant):\n${contextSection}`;
    }

    message += '\n\nWrite a personalized connection request message for this person.';

    return message;
}

/**
 * Call Claude with system + user messages
 */
async function callClaude(systemPrompt, userMessage) {
    const claude = await getClaudeClient();

    console.log(`[AI Personalization] Calling Claude (${CONFIG.AI_PERSONALIZATION.MODEL})`);

    const response = await claude.messages.create({
        model: CONFIG.AI_PERSONALIZATION.MODEL,
        max_tokens: CONFIG.AI_PERSONALIZATION.MAX_TOKENS,
        system: systemPrompt,
        messages: [{ role: 'user', content: userMessage }]
    });

    const text = response.content[0]?.text?.trim();

    if (!text) {
        console.warn('[AI Personalization] Empty response from Claude');
        return null;
    }

    // Clean up: remove quotes if the model wrapped the message in them
    let cleaned = text;
    if ((cleaned.startsWith('"') && cleaned.endsWith('"')) ||
        (cleaned.startsWith("'") && cleaned.endsWith("'"))) {
        cleaned = cleaned.slice(1, -1);
    }

    // Replace typographic characters with plain ASCII equivalents
    cleaned = cleaned
        .replace(/\u2014/g, '-')   // em dash
        .replace(/\u2013/g, '-')   // en dash
        .replace(/\u2018/g, "'")   // left single quote
        .replace(/\u2019/g, "'")   // right single quote
        .replace(/\u201C/g, '"')   // left double quote
        .replace(/\u201D/g, '"')   // right double quote
        .replace(/\u2026/g, '...') // ellipsis

    return cleaned;
}

/**
 * Extract LinkedIn identifier from a profile URL
 * Handles: linkedin.com/in/username, linkedin.com/in/username/, full URLs with query params
 */
function extractIdentifierFromUrl(url) {
    if (!url) throw new Error('Profile URL is required');

    // If it's already an identifier (no slashes), return as-is
    if (!url.includes('/')) return url;

    try {
        const parsed = new URL(url.startsWith('http') ? url : `https://${url}`);
        const pathParts = parsed.pathname.split('/').filter(Boolean);

        // linkedin.com/in/username
        if (pathParts[0] === 'in' && pathParts[1]) {
            return pathParts[1];
        }

        // Fallback: last non-empty path segment
        return pathParts[pathParts.length - 1] || url;
    } catch {
        // If URL parsing fails, try regex
        const match = url.match(/linkedin\.com\/in\/([^/?]+)/);
        return match ? match[1] : url;
    }
}

/**
 * Save AI personalization results to the lead record
 */
async function saveLeadPersonalization(lead, profileData) {
    const updateData = {};

    if (lead.ai_message) {
        updateData.ai_message = lead.ai_message;
        updateData.ai_message_generated_at = lead.ai_message_generated_at;
    }

    if (profileData) {
        updateData.linkedin_profile_data = profileData;
        updateData.linkedin_profile_fetched_at = new Date().toISOString();
    }

    if (Object.keys(updateData).length === 0) return;

    const { error } = await supabase
        .from('linkedin_intent_leads')
        .update(updateData)
        .eq('id', lead.id);

    if (error) {
        console.error(`[AI Personalization] Failed to save data for lead ${lead.id}:`, error.message);
    }
}

/**
 * Extract first name from full name
 */
function extractFirstName(fullName) {
    if (!fullName) return '';
    return fullName.trim().split(/\s+/)[0] || '';
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

export default {
    personalizeMessageForLead,
    generateTestMessage
};
