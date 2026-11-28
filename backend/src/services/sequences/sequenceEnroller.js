// src/services/sequences/sequenceEnroller.js
// Auto-Enrollment Manager - Consumes leads from pool and creates sequence enrollments

import { supabase } from '../../config/supabase.js';

/**
 * Sequence Enroller Service
 * Monitors workflow_lead_pool and automatically enrolls leads into sequences
 */
export class SequenceEnroller {
    constructor() {
        this.stats = {
            totalEnrolled: 0,
            duplicatesSkipped: 0,
            errorsCount: 0
        };
    }

    /**
     * Enroll leads from pool into sequence
     * @param {string} workflowId - Workflow UUID
     * @param {number} batchSize - Max leads to process per call
     * @returns {Promise<object>} - Enrollment result
     */
    async enrollLeadsFromPool(workflowId, batchSize = 20) {
        console.log(`[SequenceEnroller] Processing leads for workflow ${workflowId}`);

        try {
            // Get workflow with sequence template
            const { data: workflow, error: workflowError } = await supabase
                .from('workflows')
                .select(`
                    id,
                    name,
                    sequence_enabled,
                    sequence_template_id,
                    auto_enroll_enabled,
                    account_id,
                    sequence_templates (
                        id,
                        name,
                        steps,
                        platform
                    )
                `)
                .eq('id', workflowId)
                .single();

            if (workflowError || !workflow) {
                throw new Error(`Failed to fetch workflow: ${workflowError?.message || 'Not found'}`);
            }

            // Verify sequence is enabled
            if (!workflow.sequence_enabled || !workflow.auto_enroll_enabled) {
                console.log(`[SequenceEnroller] Workflow ${workflowId} does not have sequences enabled. Skipping.`);
                return { enrolled: 0, skipped: 0, reason: 'Sequences not enabled' };
            }

            if (!workflow.sequence_template_id) {
                console.log(`[SequenceEnroller] Workflow ${workflowId} has no sequence template assigned. Skipping.`);
                return { enrolled: 0, skipped: 0, reason: 'No template assigned' };
            }

            // Get pending leads from pool
            const { data: leads, error: leadsError } = await supabase
                .from('workflow_lead_pool')
                .select('*')
                .eq('workflow_id', workflowId)
                .eq('pool_status', 'pending')
                .order('created_at', { ascending: true })
                .limit(batchSize);

            if (leadsError) {
                throw new Error(`Failed to fetch leads: ${leadsError.message}`);
            }

            if (!leads || leads.length === 0) {
                console.log(`[SequenceEnroller] No pending leads in pool for workflow ${workflowId}`);
                return { enrolled: 0, skipped: 0 };
            }

            console.log(`[SequenceEnroller] Found ${leads.length} pending leads to enroll`);

            // Enroll each lead
            let enrolled = 0;
            let skipped = 0;

            for (const lead of leads) {
                try {
                    // Extract and prepare variables from lead data
                    const variables = this.extractVariablesFromLead(lead);

                    // Create enrollment record
                    const { data: enrollment, error: enrollError } = await supabase
                        .from('sequence_enrollments')
                        .insert({
                            sequence_template_id: workflow.sequence_template_id,
                            workflow_id: workflowId,
                            lead_pool_id: lead.id,
                            account_id: workflow.account_id,
                            lead_username: lead.lead_username,
                            lead_display_name: lead.lead_display_name || '',
                            lead_platform_id: lead.lead_platform_id,
                            status: 'active',
                            current_step: 1,
                            next_action_at: new Date().toISOString(), // Execute first step immediately
                            context: {
                                variables,
                                lead_data: {
                                    username: lead.lead_username,
                                    display_name: lead.lead_display_name,
                                    bio: lead.lead_bio,
                                    followers_count: lead.lead_followers_count,
                                    profile_image_url: lead.lead_profile_image_url,
                                    metadata: lead.lead_metadata
                                },
                                keyword_used: lead.keyword_used
                            }
                        })
                        .select('id')
                        .single();

                    if (enrollError) {
                        // Check for duplicate constraint violation
                        if (enrollError.code === '23505') {
                            console.log(`[SequenceEnroller] Lead ${lead.lead_username} already enrolled (duplicate), skipping`);
                            skipped++;
                        } else {
                            throw enrollError;
                        }
                    } else {
                        console.log(`[SequenceEnroller] Enrolled lead ${lead.lead_username} (enrollment ID: ${enrollment.id})`);
                        enrolled++;
                        this.stats.totalEnrolled++;

                        // Update lead pool status to 'consumed'
                        await supabase
                            .from('workflow_lead_pool')
                            .update({ pool_status: 'consumed' })
                            .eq('id', lead.id);
                    }

                } catch (leadError) {
                    console.error(`[SequenceEnroller] Error enrolling lead ${lead.lead_username}:`, leadError.message);
                    this.stats.errorsCount++;
                }
            }

            console.log(`[SequenceEnroller] Enrollment complete: ${enrolled} enrolled, ${skipped} skipped`);

            return { enrolled, skipped };

        } catch (error) {
            console.error(`[SequenceEnroller] Error enrolling leads for workflow ${workflowId}:`, error);
            this.stats.errorsCount++;
            throw error;
        }
    }

    /**
     * Extract variables from lead data for template rendering
     * @param {object} lead - Lead pool record
     * @returns {object} - Variables for template substitution
     */
    extractVariablesFromLead(lead) {
        const displayName = lead.lead_display_name || lead.lead_username || '';
        const firstName = this.extractFirstName(displayName);
        const metadata = lead.lead_metadata || {};

        return {
            first_name: firstName,
            full_name: displayName,
            username: lead.lead_username,
            bio: lead.lead_bio || '',
            followers_count: lead.lead_followers_count || 0,
            // These will be enriched later by view_profile step
            company: '',
            title: '',
            industry: '',
            topic: '', // Can be extracted from bio or recent posts
            location: metadata.location || ''
        };
    }

    /**
     * Extract first name from full name or username
     */
    extractFirstName(name) {
        if (!name) return '';

        // Remove @ if present
        const cleanName = name.replace('@', '').trim();

        // Split by space and take first part
        const parts = cleanName.split(/\s+/);
        return parts[0] || cleanName;
    }

    /**
     * Get enroller statistics
     */
    getStats() {
        return this.stats;
    }

    /**
     * Reset statistics
     */
    resetStats() {
        this.stats = {
            totalEnrolled: 0,
            duplicatesSkipped: 0,
            errorsCount: 0
        };
    }
}

// Export singleton instance
export const sequenceEnroller = new SequenceEnroller();
