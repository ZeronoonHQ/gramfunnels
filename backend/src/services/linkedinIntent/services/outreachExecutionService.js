/**
 * Outreach Execution Service
 *
 * Orchestrates the full connection request flow:
 * - Validates sender account and lead
 * - Renders message template
 * - Sends connection request via Unipile
 * - Records activity
 * - Updates lead status
 * - Handles errors with categorization
 */

import { createClient } from '@supabase/supabase-js';
import { linkedInIntentClient } from '../client.js';
import {
    selectSenderAccountForCampaign,
    incrementSenderAccountUsage,
    resetSenderAccountErrors,
    penalizeSenderAccountHealth,
    suspendSenderAccount,
    setSenderAccountCooldown,
    getRandomDelay,
    sleep
} from '../pools/senderAccountPool.js';
import { CONFIG } from '../config.js';

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

/**
 * Send connection request to a lead
 * @param {string} campaignId - Campaign ID
 * @param {string} leadId - Lead ID
 * @param {string} senderAccountId - Sender account ID
 * @returns {Promise<{success: boolean, activityId: string}>}
 */
export async function sendConnectionRequest(campaignId, leadId, senderAccountId, options = {}) {
    console.log(`[OutreachExecution] Processing connection request: campaign=${campaignId}, lead=${leadId}`);

    try {
        // 1. Validate sender account
        const senderAccount = await selectSenderAccountForCampaign(campaignId, options);

        if (senderAccount.id !== senderAccountId) {
            throw new Error(`Sender account mismatch: expected ${senderAccountId}, got ${senderAccount.id}`);
        }

        // 2. Fetch lead details
        const { data: lead, error: leadError } = await supabase
            .from('linkedin_intent_leads')
            .select('*')
            .eq('id', leadId)
            .single();

        if (leadError || !lead) {
            throw new Error(`Lead not found: ${leadError?.message || 'Not found'}`);
        }

        // 3. Validate lead is eligible for outreach
        if (lead.outreach_status !== CONFIG.OUTREACH_STATUS.NOT_CONTACTED) {
            console.warn(`[OutreachExecution] Lead ${leadId} already contacted (status: ${lead.outreach_status}), skipping`);
            return { success: false, skipped: true, reason: 'Already contacted' };
        }

        if (lead.is_archived) {
            console.warn(`[OutreachExecution] Lead ${leadId} is archived, skipping`);
            return { success: false, skipped: true, reason: 'Lead archived' };
        }

        // 4. Check for existing activity (idempotency)
        const { data: existingActivity } = await supabase
            .from('linkedin_intent_outreach_activities')
            .select('id')
            .eq('campaign_id', campaignId)
            .eq('lead_id', leadId)
            .eq('activity_type', CONFIG.ACTIVITY_TYPES.CONNECTION_REQUEST_SENT)
            .single();

        if (existingActivity) {
            console.warn(`[OutreachExecution] Activity already exists for lead ${leadId}, skipping (idempotency)`);
            return { success: false, skipped: true, reason: 'Activity already exists' };
        }

        // 5. Fetch campaign outreach config
        const { data: campaign, error: campaignError } = await supabase
            .from('linkedin_intent_campaigns')
            .select('outreach_config, ai_personalization_config')
            .eq('id', campaignId)
            .single();

        if (campaignError) {
            throw new Error(`Failed to fetch campaign config: ${campaignError.message}`);
        }

        // 6. Determine which message to send: AI-personalized or no message
        let finalMessage = null;

        if (lead.ai_message) {
            finalMessage = lead.ai_message;
            console.log(`[OutreachExecution] Using AI-personalized message for lead ${leadId}`);

            // Validate message length (LinkedIn limit: 300 characters)
            if (finalMessage.length > CONFIG.MAX_MESSAGE_LENGTH) {
                console.warn(`[OutreachExecution] Message too long (${finalMessage.length} chars), truncating to ${CONFIG.MAX_MESSAGE_LENGTH}`);
                finalMessage = finalMessage.substring(0, CONFIG.MAX_MESSAGE_LENGTH - 3) + '...';
            }

            console.log(`[OutreachExecution] Final message (ai, ${finalMessage.length} chars): ${finalMessage.substring(0, 50)}...`);
        } else {
            console.log(`[OutreachExecution] No AI message for lead ${leadId}, sending connection request without message`);
        }

        // 7. Determine LinkedIn profile identifier to use
        // Unipile requires the public_identifier from the profile API response, not the username
        let profileIdentifier = lead.linkedin_profile_id; // Fallback to username

        if (lead.linkedin_profile_data && lead.linkedin_profile_data.public_identifier) {
            profileIdentifier = lead.linkedin_profile_data.public_identifier;
            console.log(`[OutreachExecution] Using public_identifier from profile data: ${profileIdentifier}`);
        } else {
            console.log(`[OutreachExecution] No public_identifier found, using linkedin_profile_id: ${profileIdentifier}`);
        }

        // 8. Send connection request via Unipile (with note-limit fallback)
        console.log(`[OutreachExecution] Sending connection request to ${profileIdentifier}`);

        let result;
        try {
            result = await linkedInIntentClient.sendConnectionRequest(
                senderAccount.unipile_account_id,
                profileIdentifier,
                finalMessage
            );
        } catch (sendError) {
            if (sendError.isConnectionNoteLimit && finalMessage) {
                console.warn(`[OutreachExecution] Note limit hit for lead ${leadId}, retrying without message`);
                finalMessage = null;
                result = await linkedInIntentClient.sendConnectionRequest(
                    senderAccount.unipile_account_id,
                    profileIdentifier,
                    null
                );
            } else {
                throw sendError;
            }
        }

        console.log(`[OutreachExecution] Connection request sent successfully, invitation_id: ${result.invitation_id}`);

        // 9. Record activity in database
        const { data: activity, error: activityError } = await supabase
            .from('linkedin_intent_outreach_activities')
            .insert({
                campaign_id: campaignId,
                lead_id: leadId,
                sender_account_id: senderAccountId,
                activity_type: CONFIG.ACTIVITY_TYPES.CONNECTION_REQUEST_SENT,
                message_text: finalMessage,
                invitation_id: result.invitation_id,
                tracking_id: result.tracking_id,
                status: CONFIG.ACTIVITY_STATUS.PENDING,
                sent_at: new Date().toISOString(),
                scheduled_at: new Date().toISOString()
            })
            .select()
            .single();

        if (activityError) {
            // Log error but don't fail the request (activity recorded on Unipile side)
            console.error(`[OutreachExecution] Failed to record activity: ${activityError.message}`);
        }

        // 10. Update lead outreach status
        const { error: leadUpdateError } = await supabase
            .from('linkedin_intent_leads')
            .update({
                outreach_status: CONFIG.OUTREACH_STATUS.INVITE_PENDING,
                last_outreach_at: new Date().toISOString()
            })
            .eq('id', leadId);

        if (leadUpdateError) {
            console.error(`[OutreachExecution] Failed to update lead status: ${leadUpdateError.message}`);
        }

        // 11. Increment sender account usage
        await incrementSenderAccountUsage(senderAccountId, 'connections');

        // 11b. Increment campaign-specific sent count
        const { data: campaignAccount, error: fetchError } = await supabase
            .from('linkedin_intent_campaign_sender_accounts')
            .select('sent_today_count')
            .eq('campaign_id', campaignId)
            .eq('sender_account_id', senderAccountId)
            .single();

        if (fetchError) {
            console.error(`[OutreachExecution] Error fetching campaign account for usage increment: ${fetchError.message}`);
        } else {
            const { error: updateError } = await supabase
                .from('linkedin_intent_campaign_sender_accounts')
                .update({
                    sent_today_count: (campaignAccount.sent_today_count || 0) + 1,
                    last_used_at: new Date().toISOString()
                })
                .eq('campaign_id', campaignId)
                .eq('sender_account_id', senderAccountId);

            if (updateError) {
                console.error(`[OutreachExecution] Error incrementing campaign usage: ${updateError.message}`);
            }
        }

        // 12. Reset error counter (success)
        await resetSenderAccountErrors(senderAccountId);

        // 13. Add random delay for human-like behavior
        const delay = getRandomDelay();
        console.log(`[OutreachExecution] Adding human-like delay: ${delay / 1000}s`);
        await sleep(delay);

        return {
            success: true,
            activityId: activity?.id,
            invitation_id: result.invitation_id
        };

    } catch (error) {
        console.error(`[OutreachExecution] Error sending connection request:`, error);
        return await handleOutreachError(error, campaignId, leadId, senderAccountId);
    }
}

/**
 * Handle errors during outreach execution
 * @private
 */
async function handleOutreachError(error, campaignId, leadId, senderAccountId) {
    const errorCategory = error.category || CONFIG.ERROR_CATEGORIES.UNKNOWN;
    const errorMessage = error.message;

    console.error(`[OutreachExecution] Error category: ${errorCategory}, message: ${errorMessage}`);

    // Time window violations are NOT errors - don't apply penalties
    if (error.isTimeWindowViolation) {
        console.log(`[OutreachExecution] Time window violation (not an error), skipping without penalty`);
        return {
            success: false,
            error: errorMessage,
            category: 'time_window',
            retryable: true,
            skipped: true
        };
    }

    // Cooldown violations are NOT errors - don't apply penalties
    if (error.isCooldownViolation) {
        console.log(`[OutreachExecution] Cooldown violation (not an error), skipping without penalty`);
        return {
            success: false,
            error: errorMessage,
            category: 'cooldown',
            retryable: true,
            skipped: true
        };
    }

    // Capacity limit violations are NOT errors - don't apply penalties
    if (error.isCapacityLimit) {
        console.log(`[OutreachExecution] Capacity limit reached (not an error), skipping without penalty`);
        return {
            success: false,
            error: errorMessage,
            category: 'capacity_limit',
            retryable: false,
            skipped: true
        };
    }

    // Suspended/invalid sender account config — not a lead-level error, don't penalize
    if (
        errorMessage?.includes('status: suspended') ||
        errorMessage?.includes('No sender account configured') ||
        errorMessage?.includes('Sender account not found') ||
        errorMessage?.includes('Sender account mismatch')
    ) {
        console.log(`[OutreachExecution] Sender account config issue (not a lead error), skipping without penalty: ${errorMessage}`);
        return {
            success: false,
            error: errorMessage,
            category: 'sender_account',
            retryable: false,
            skipped: true
        };
    }

    // Apply penalties based on error category
    if (errorCategory === CONFIG.ERROR_CATEGORIES.RATE_LIMIT) {
        // Rate limit hit: apply cooldown and penalty
        await setSenderAccountCooldown(senderAccountId, CONFIG.ERROR_COOLDOWN_MINUTES);
        await penalizeSenderAccountHealth(
            senderAccountId,
            CONFIG.HEALTH_PENALTY_RATE_LIMIT,
            errorMessage
        );

        // Record failed activity
        await recordFailedActivity(campaignId, leadId, senderAccountId, errorMessage, errorCategory);

        return {
            success: false,
            error: errorMessage,
            category: errorCategory,
            retryable: true
        };
    }

    if (errorCategory === CONFIG.ERROR_CATEGORIES.ACCOUNT_RESTRICTED) {
        // Account restricted: suspend account
        await suspendSenderAccount(senderAccountId, errorMessage);
        await penalizeSenderAccountHealth(
            senderAccountId,
            CONFIG.HEALTH_PENALTY_ACCOUNT_RESTRICTED,
            errorMessage
        );

        // Record failed activity
        await recordFailedActivity(campaignId, leadId, senderAccountId, errorMessage, errorCategory);

        return {
            success: false,
            error: errorMessage,
            category: errorCategory,
            retryable: false
        };
    }

    if (errorCategory === CONFIG.ERROR_CATEGORIES.INVALID_PROFILE) {
        // Profile not found: mark lead as bounced
        await supabase
            .from('linkedin_intent_leads')
            .update({
                outreach_status: CONFIG.OUTREACH_STATUS.BOUNCED,
                last_outreach_at: new Date().toISOString()
            })
            .eq('id', leadId);

        return {
            success: false,
            error: errorMessage,
            category: errorCategory,
            bounced: true,
            retryable: false
        };
    }

    if (errorCategory === CONFIG.ERROR_CATEGORIES.ALREADY_CONNECTED ||
        errorCategory === CONFIG.ERROR_CATEGORIES.ALREADY_INVITED) {
        // Already contacted: update lead status (idempotency)
        await supabase
            .from('linkedin_intent_leads')
            .update({
                outreach_status: CONFIG.OUTREACH_STATUS.INVITE_PENDING,
                last_outreach_at: new Date().toISOString()
            })
            .eq('id', leadId);

        return {
            success: false,
            error: errorMessage,
            category: errorCategory,
            skipped: true,
            retryable: false
        };
    }

    // Generic error: apply small penalty, allow retry
    await penalizeSenderAccountHealth(
        senderAccountId,
        CONFIG.HEALTH_PENALTY_GENERIC_ERROR,
        errorMessage
    );

    await recordFailedActivity(campaignId, leadId, senderAccountId, errorMessage, errorCategory);

    return {
        success: false,
        error: errorMessage,
        category: errorCategory,
        retryable: error.retryable || false
    };
}

/**
 * Record failed outreach activity
 * @private
 */
async function recordFailedActivity(campaignId, leadId, senderAccountId, errorMessage, errorCategory) {
    const { error } = await supabase
        .from('linkedin_intent_outreach_activities')
        .insert({
            campaign_id: campaignId,
            lead_id: leadId,
            sender_account_id: senderAccountId,
            activity_type: CONFIG.ACTIVITY_TYPES.CONNECTION_REQUEST_SENT,
            status: CONFIG.ACTIVITY_STATUS.FAILED,
            error_message: `[${errorCategory}] ${errorMessage}`,
            scheduled_at: new Date().toISOString()
        });

    if (error) {
        console.error(`[OutreachExecution] Failed to record failed activity: ${error.message}`);
    }
}

/**
 * Helper: Extract first name from full name
 * @private
 */
function extractFirstName(fullName) {
    if (!fullName) return null;
    const parts = fullName.trim().split(/\s+/);
    return parts[0] || null;
}

export default {
    sendConnectionRequest
};
