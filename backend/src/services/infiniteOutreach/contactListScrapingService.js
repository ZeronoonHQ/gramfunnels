/**
 * Contact List Scraping Service for Infinite Outreach
 *
 * Handles pulling contacts from user's contact lists as leads
 * for infinite outreach campaigns.
 */

import { supabase } from '../../config/supabase.js';
import { unipileClient } from '../unipile/client.js';

/**
 * Pull contacts from a contact list as leads
 *
 * @param {object} params
 * @param {string} params.workflowId - Workflow ID
 * @param {string} params.sourceId - workflow_audience_sources ID
 * @param {string} params.contactListId - Contact list ID
 * @param {string} params.contactListName - Contact list name
 * @param {number} params.targetCount - Leads needed
 * @param {string} params.scrapingCampaignId - Scraping campaign ID
 * @param {string} params.unipileAccountId - Unipile account ID
 * @param {string} params.accountId - Database account ID
 * @param {string} params.userId - User ID
 * @param {string} params.leadListId - Lead list ID
 * @returns {Promise<object>} - { collected, totalAvailable }
 */
export async function scrapeContactListLeads(params) {
    const {
        workflowId,
        sourceId,
        contactListId,
        contactListName,
        targetCount,
        scrapingCampaignId,
        unipileAccountId,
        accountId,
        userId,
        leadListId
    } = params;

    try {
        console.log(`[ContactListScraping] Starting contact list scraping for "${contactListName}"`);
        console.log(`[ContactListScraping] Target count: ${targetCount}`);

        // ========================================
        // 1. VERIFY CONTACT LIST OWNERSHIP
        // ========================================
        const { data: contactList, error: listError } = await supabase
            .from('contact_lists')
            .select('id, name, contact_count')
            .eq('id', contactListId)
            .eq('user_id', userId)
            .single();

        if (listError || !contactList) {
            throw new Error(`Contact list ${contactListId} not found or access denied`);
        }

        console.log(`[ContactListScraping] Contact list "${contactList.name}" has ${contactList.contact_count} total contacts`);

        // ========================================
        // 2. FETCH CONTACTS FROM LIST
        // ========================================
        // Get contacts that haven't been used yet in this workflow
        // by checking against scraping_campaign_leads
        const { data: contacts, error: contactsError } = await supabase
            .from('contact_list_contacts')
            .select('*')
            .eq('contact_list_id', contactListId)
            .limit(targetCount * 2); // Fetch extra in case some are duplicates

        if (contactsError) {
            console.error('[ContactListScraping] Error fetching contacts:', contactsError);
            throw contactsError;
        }

        if (!contacts || contacts.length === 0) {
            console.log(`[ContactListScraping] No contacts found in list "${contactListName}"`);

            // Update scraping campaign status
            await supabase
                .from('scraping_campaigns')
                .update({
                    status: 'completed',
                    leads_collected: 0,
                    completed_at: new Date().toISOString()
                })
                .eq('id', scrapingCampaignId);

            return {
                collected: 0,
                totalAvailable: 0
            };
        }

        console.log(`[ContactListScraping] Found ${contacts.length} contacts in list`);

        // ========================================
        // 3. FILTER OUT ALREADY USED CONTACTS
        // ========================================
        // Check which contacts have already been scraped for this workflow
        const contactUsernames = contacts.map(c => c.username.toLowerCase());

        const { data: existingLeads } = await supabase
            .from('scraping_campaign_leads')
            .select('username')
            .in('username', contactUsernames)
            .eq('scraping_campaign_id', scrapingCampaignId);

        const usedUsernames = new Set(
            (existingLeads || []).map(lead => lead.username.toLowerCase())
        );

        const newContacts = contacts.filter(
            contact => !usedUsernames.has(contact.username.toLowerCase())
        );

        console.log(`[ContactListScraping] ${newContacts.length} new contacts, ${contacts.length - newContacts.length} already used`);

        // ========================================
        // 4. TRIM TO TARGET COUNT
        // ========================================
        const leadsToSave = newContacts.slice(0, targetCount);

        console.log(`[ContactListScraping] Saving ${leadsToSave.length} leads`);

        // ========================================
        // 5. SAVE TO scraping_campaign_leads
        // ========================================
        let savedCount = 0;

        if (leadsToSave.length > 0) {
            savedCount = await saveContactListLeads({
                contacts: leadsToSave,
                campaignId: scrapingCampaignId,
                accountId,
                leadListId,
                contactListName
            });
        }

        // ========================================
        // 5B. ENRICH WITH REAL INSTAGRAM PROFILES
        // ========================================
        // Fetch actual Instagram profiles for AI qualification
        if (savedCount > 0) {
            console.log(`[ContactListScraping] Enriching ${savedCount} leads with Instagram profile data...`);

            // Get the saved leads from database
            const { data: savedLeads } = await supabase
                .from('scraping_campaign_leads')
                .select('id, username, profile_data')
                .eq('scraping_campaign_id', scrapingCampaignId)
                .eq('source_type', 'contact_list');

            if (savedLeads && savedLeads.length > 0) {
                let enrichedCount = 0;
                let failedCount = 0;

                for (const lead of savedLeads) {
                    try {
                        // Fetch real Instagram profile
                        const profile = await unipileClient.getUserProfile(unipileAccountId, lead.username);

                        // DEBUG: Log raw Unipile response
                        console.log(`[ContactListScraping] RAW Unipile response for @${lead.username}:`, JSON.stringify(profile, null, 2));

                        // DEBUG: Log what we extracted from Unipile
                        console.log(`[ContactListScraping] Extracted from Unipile for @${lead.username}:`, {
                            full_name: profile?.full_name || profile?.name,
                            bio: profile?.biography || profile?.bio,
                            followers: profile?.followers_count,
                            verified: profile?.is_verified
                        });

                        if (profile) {
                            // Build the updated profile_data object
                            const updatedProfileData = {
                                ...lead.profile_data,
                                full_name: profile.full_name || profile.name || lead.username,
                                bio: profile.biography || profile.bio || null,
                                followers_count: profile.followers_count || 0,
                                following_count: profile.following_count || 0,
                                is_verified: profile.is_verified || false,
                                is_private: profile.is_private || false,
                                profile_picture_url: profile.profile_picture_url || null
                            };

                            // DEBUG: Log what we're trying to save
                            console.log(`[ContactListScraping] Saving to DB for @${lead.username}:`, {
                                bio: updatedProfileData.bio,
                                full_name: updatedProfileData.full_name,
                                followers_count: updatedProfileData.followers_count
                            });

                            // Update with real profile data
                            const { data: updateData, error: updateError } = await supabase
                                .from('scraping_campaign_leads')
                                .update({
                                    profile_data: updatedProfileData
                                })
                                .eq('id', lead.id)
                                .select();

                            if (updateError) {
                                failedCount++;
                                console.error(`[ContactListScraping] ✗ Database update failed for @${lead.username}:`, updateError);
                            } else if (!updateData || updateData.length === 0) {
                                failedCount++;
                                console.error(`[ContactListScraping] ✗ No rows updated for @${lead.username} (lead.id: ${lead.id})`);
                            } else {
                                // DEBUG: Verify what was actually saved
                                const savedData = updateData[0].profile_data;
                                console.log(`[ContactListScraping] DB returned after update for @${lead.username}:`, {
                                    bio: savedData?.bio,
                                    full_name: savedData?.full_name,
                                    followers_count: savedData?.followers_count
                                });

                                enrichedCount++;
                                console.log(`[ContactListScraping] ✓ Enriched @${lead.username}`);
                            }
                        } else {
                            failedCount++;
                            console.warn(`[ContactListScraping] ✗ Could not fetch profile for @${lead.username}`);
                        }
                    } catch (error) {
                        failedCount++;
                        console.error(`[ContactListScraping] Error enriching @${lead.username}:`, error.message);
                    }

                    // Human-like delay to avoid Instagram bot detection (2-5 seconds, randomized)
                    const delay = 2000 + Math.random() * 3000; // Random between 2-5 seconds
                    await new Promise(resolve => setTimeout(resolve, delay));
                }

                console.log(`[ContactListScraping] Profile enrichment: ${enrichedCount} enriched, ${failedCount} failed`);
            }
        }

        // ========================================
        // 6. UPDATE CAMPAIGN STATUS
        // ========================================
        await supabase
            .from('scraping_campaigns')
            .update({
                status: 'completed',
                leads_collected: savedCount,
                completed_at: new Date().toISOString()
            })
            .eq('id', scrapingCampaignId);

        console.log(`[ContactListScraping] ✅ Complete: ${savedCount} contacts saved from "${contactListName}"`);

        return {
            collected: savedCount,
            totalAvailable: newContacts.length,
            duplicatesSkipped: contacts.length - newContacts.length
        };

    } catch (error) {
        console.error('[ContactListScraping] Fatal error:', error);

        // Mark campaign as failed
        await supabase
            .from('scraping_campaigns')
            .update({
                status: 'error',
                error_message: error.message,
                completed_at: new Date().toISOString()
            })
            .eq('id', scrapingCampaignId);

        throw error;
    }
}

/**
 * Save contacts from contact list to scraping_campaign_leads table
 * @param {object} params
 * @param {Array} params.contacts - Array of contact objects from contact_list_contacts
 * @param {string} params.campaignId - Scraping campaign ID
 * @param {string} params.accountId - Database account ID
 * @param {string} params.leadListId - Lead list ID
 * @param {string} params.contactListName - Contact list name (for source tracking)
 * @returns {Promise<number>} - Number of leads saved
 */
async function saveContactListLeads(params) {
    const { contacts, campaignId, accountId, leadListId, contactListName } = params;

    try {
        console.log(`[ContactListScraping] Saving ${contacts.length} contacts to database...`);

        // Transform contact list contacts to lead records
        const leadRecords = contacts.map(contact => ({
            scraping_campaign_id: campaignId,
            account_id: accountId,
            // lead_list_id removed - doesn't exist in scraping_campaign_leads schema
            username: contact.username,
            source_type: 'contact_list',
            source_value: contactListName,
            profile_data: {
                id: contact.id,
                username: contact.username,
                full_name: contact.display_name || contact.username,
                bio: contact.bio || null,
                followers_count: contact.followers_count || 0,
                following_count: contact.following_count || 0,
                is_verified: contact.is_verified || false,
                is_private: false, // Contact lists typically have accessible profiles
                profile_picture_url: contact.profile_image_url || null,
                platform_id: contact.platform_id,
                platform_username: contact.platform_username,
                // Include additional contact list metadata
                quality_score: contact.quality_score,
                priority: contact.priority,
                engagement_level: contact.engagement_level,
                status: contact.status,
                tags: contact.tags,
                notes: contact.notes
            },
            status: 'new',
            is_filtered: null,  // Explicitly set to null so AI qualification can find these leads
            ai_qualification_score: null,
            priority: null,
            created_at: new Date().toISOString()
        }));

        // Insert leads in batch, ignoring duplicates
        const { data, error } = await supabase
            .from('scraping_campaign_leads')
            .upsert(leadRecords, {
                onConflict: 'scraping_campaign_id,username',
                ignoreDuplicates: true
            })
            .select();

        if (error) {
            console.error('[ContactListScraping] Error saving leads:', error);
            throw error;
        }

        const actualInserted = data?.length || 0;
        console.log(`[ContactListScraping] Saved ${actualInserted} new leads (${leadRecords.length - actualInserted} duplicates skipped)`);

        // Update lead list count
        try {
            const { error: rpcError } = await supabase.rpc('increment_lead_list_count', {
                list_id: leadListId,
                increment_by: actualInserted
            });

            if (rpcError) {
                // RPC failed, update manually
                console.warn('[ContactListScraping] RPC failed, updating lead count manually');

                const { data: listData } = await supabase
                    .from('lead_lists')
                    .select('lead_count')
                    .eq('id', leadListId)
                    .single();

                if (listData) {
                    const newCount = (listData.lead_count || 0) + actualInserted;
                    await supabase
                        .from('lead_lists')
                        .update({ lead_count: newCount })
                        .eq('id', leadListId);
                }
            }
        } catch (err) {
            console.warn('[ContactListScraping] Error updating lead count:', err.message);
            // Non-critical
        }

        return actualInserted;

    } catch (error) {
        console.error('[ContactListScraping] Error saving leads:', error);
        throw error;
    }
}
