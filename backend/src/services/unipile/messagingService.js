// src/services/unipile/messagingService.js - Instagram DM messaging via Unipile

import { unipileClient } from './client.js';
import { supabase } from '../../config/supabase.js';

/**
 * Send Instagram DM via Unipile
 * @param {string} accountId - Social account ID (database)
 * @param {string} unipileAccountId - Unipile account ID
 * @param {object} lead - Lead object with username and profile_data
 * @param {string} messageTemplate - Message template with variables
 * @param {object} variables - Variable values for personalization
 * @returns {Promise<object>} - Send result
 */
export async function sendInstagramDM(accountId, unipileAccountId, lead, messageTemplate, variables = {}) {
    try {
        console.log(`[Instagram DM] Sending message to @${lead.username}`);

        // Step 1: Get messaging_id from lead profile_data
        let messagingId = lead.profile_data?.messaging_id;

        // If no messaging_id, fetch user profile to get it
        if (!messagingId) {
            console.log(`[Instagram DM] No messaging_id found, fetching profile for ${lead.username}`);

            try {
                const profile = await unipileClient.getUserProfile(unipileAccountId, lead.username);

                // Log the full profile response to debug
                console.log(`[Instagram DM] Profile response:`, JSON.stringify(profile, null, 2));

                messagingId = profile.provider_messaging_id;

                if (!messagingId) {
                    console.error(`[Instagram DM] Profile fetched but no provider_messaging_id in response. Profile keys:`, Object.keys(profile));
                }

                // Update lead with FULL profile data from Unipile
                if (messagingId) {
                    // Extract full profile info
                    const updatedProfileData = {
                        ...lead.profile_data,
                        messaging_id: messagingId,
                        full_name: profile.full_name || profile.name || lead.username,
                        bio: profile.biography || profile.bio,
                        followers_count: profile.followers_count,
                        is_verified: profile.is_verified,
                        is_private: profile.is_private,
                        profile_picture_url: profile.profile_picture_url
                    };

                    // Save to database
                    // Try updating campaign_leads (for regular campaigns)
                    const { error: campaignLeadsError } = await supabase
                        .from('campaign_leads')
                        .update({ profile_data: updatedProfileData })
                        .eq('id', lead.id);

                    // Also try updating scraping_campaign_leads (for infinite campaigns)
                    // One of these will succeed, the other will fail silently
                    const { error: scrapingLeadsError } = await supabase
                        .from('scraping_campaign_leads')
                        .update({ profile_data: updatedProfileData })
                        .eq('id', lead.id);

                    // Log if both failed (shouldn't happen)
                    if (campaignLeadsError && scrapingLeadsError) {
                        console.warn(`[Instagram DM] Failed to update profile in both tables for @${lead.username}`);
                    }

                    // IMPORTANT: Update the lead object in memory for immediate use
                    lead.profile_data = updatedProfileData;

                    console.log(`[Instagram DM] Retrieved messaging_id and updated profile for @${lead.username}`);
                } else {
                    console.log(`[Instagram DM] No messaging_id found in profile response`);
                }
            } catch (profileError) {
                console.error(`[Instagram DM] Failed to get profile:`, profileError);
                console.error(`[Instagram DM] Error details:`, {
                    message: profileError.message,
                    response: profileError.response?.data,
                    status: profileError.response?.status
                });
                return {
                    success: false,
                    error: `Could not fetch messaging ID for @${lead.username}: ${profileError.message}`,
                    shouldSkip: true,
                    skipReason: 'PROFILE_FETCH_FAILED'
                };
            }
        }

        if (!messagingId) {
            return {
                success: false,
                error: `No messaging_id available for @${lead.username}`,
                shouldSkip: true,
                skipReason: 'NO_MESSAGING_ID'
            };
        }

        // Step 2: Personalize message
        // Extract first name from full_name (e.g., "Fort Michael" -> "Fort")
        const fullName = lead.profile_data?.full_name || '';
        const firstName = fullName ? fullName.split(' ')[0] : '';
        const bio = lead.profile_data?.bio || lead.profile_data?.biography || '';

        const variableValues = {
            firstname: firstName || variables.firstname || '',
            fullname: fullName || variables.fullname || lead.username,
            displayname: fullName || variables.displayname || lead.username,
            username: lead.username,
            bio: bio || variables.bio || ''
        };

        // ========================================
        // LOG MESSAGE PERSONALIZATION
        // ========================================
        console.log('\n' + '='.repeat(80));
        console.log('📝 MESSAGE PERSONALIZATION');
        console.log('='.repeat(80));
        console.log(`Recipient: @${lead.username}`);
        console.log('\n--- TEMPLATE (BEFORE) ---');
        console.log(messageTemplate);
        console.log('\n--- VARIABLES ---');
        console.log('firstname:', variableValues.firstname || '(empty)');
        console.log('fullname:', variableValues.fullname || '(empty)');
        console.log('displayname:', variableValues.displayname || '(empty)');
        console.log('username:', variableValues.username || '(empty)');
        console.log('bio:', variableValues.bio ? variableValues.bio.substring(0, 50) + '...' : '(empty)');
        console.log('\n--- PROFILE DATA SOURCE ---');
        console.log('full_name from profile:', lead.profile_data?.full_name || '(not available)');
        console.log('bio from profile:', lead.profile_data?.bio ? lead.profile_data.bio.substring(0, 50) + '...' : '(not available)');

        const personalizedMessage = personalizeMessage(messageTemplate, variableValues);

        console.log('\n--- FINAL MESSAGE (AFTER) ---');
        console.log(personalizedMessage);
        console.log('='.repeat(80) + '\n');

        // Step 3: Send DM via Unipile
        const result = await unipileClient.sendDirectMessage(
            unipileAccountId,
            messagingId,
            personalizedMessage
        );

        if (result.success) {
            console.log(`[Instagram DM] ✓ Successfully sent to @${lead.username}`);
        } else {
            console.error(`[Instagram DM] ✗ Failed to send to @${lead.username}: ${result.error}`);
        }

        return result;

    } catch (error) {
        console.error(`[Instagram DM] Error sending message:`, error);
        return {
            success: false,
            error: error.message
        };
    }
}

/**
 * Personalize message template with variable replacement
 * Supports fallback syntax: {displayname:buddy}
 * @param {string} template - Message template
 * @param {object} vars - Variable values
 * @returns {string} - Personalized message
 */
function personalizeMessage(template, vars) {
    let message = template;

    // Replace {firstname} or {firstname:fallback}
    message = message.replace(/\{firstname(?::([^}]+))?\}/gi, (match, fallback) => {
        return vars.firstname || fallback || vars.username;
    });

    // Replace {fullname} or {fullname:fallback}
    message = message.replace(/\{fullname(?::([^}]+))?\}/gi, (match, fallback) => {
        return vars.fullname || fallback || vars.username;
    });

    // Replace {displayname} or {displayname:fallback}
    message = message.replace(/\{displayname(?::([^}]+))?\}/gi, (match, fallback) => {
        return vars.displayname || fallback || vars.username;
    });

    // Replace {username}
    message = message.replace(/\{username\}/gi, vars.username);

    // Replace {bio} or {bio:fallback}
    message = message.replace(/\{bio(?::([^}]+))?\}/gi, (match, fallback) => {
        return vars.bio || fallback || '';
    });

    return message;
}

/**
 * Extract messaging_id from various lead sources
 * @param {object} lead - Lead object
 * @param {string} unipileAccountId - Unipile account ID
 * @returns {Promise<string|null>} - messaging_id or null
 */
export async function getMessagingId(lead, unipileAccountId) {
    // Check if already in profile_data
    if (lead.profile_data?.messaging_id) {
        return lead.profile_data.messaging_id;
    }

    // Fetch from Unipile API
    try {
        const profile = await unipileClient.getUserProfile(unipileAccountId, lead.username);
        return profile.messaging_id;
    } catch (error) {
        console.error(`[Instagram DM] Failed to get messaging_id for ${lead.username}:`, error);
        return null;
    }
}
