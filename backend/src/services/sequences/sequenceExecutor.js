// src/services/sequences/sequenceExecutor.js
// Core Step Execution Engine for Sequence Automation

import { supabase } from '../../config/supabase.js';
import { linkedinActions } from './linkedinActions.js';

/**
 * Sequence Executor Service
 * Executes individual sequence steps and manages enrollment state transitions
 */
export class SequenceExecutor {
    constructor() {
        this.linkedinActions = linkedinActions;
    }

    /**
     * Execute the next step for an enrollment
     * @param {string} enrollmentId - Enrollment UUID
     * @returns {Promise<object>} - Execution result
     */
    async executeNextStep(enrollmentId) {
        console.log(`[SequenceExecutor] Executing next step for enrollment ${enrollmentId}`);

        try {
            // Get enrollment with template
            const { data: enrollment, error: enrollmentError } = await supabase
                .from('sequence_enrollments')
                .select(`
                    *,
                    sequence_templates (
                        id,
                        name,
                        steps,
                        platform
                    )
                `)
                .eq('id', enrollmentId)
                .single();

            if (enrollmentError || !enrollment) {
                throw new Error(`Failed to fetch enrollment: ${enrollmentError?.message || 'Not found'}`);
            }

            // Check if enrollment is still active
            if (enrollment.status !== 'active') {
                console.log(`[SequenceExecutor] Enrollment ${enrollmentId} is not active (status: ${enrollment.status}). Skipping.`);
                return { skipped: true, reason: `Status is ${enrollment.status}` };
            }

            // Get current step from template
            const template = enrollment.sequence_templates;
            const currentStepNumber = enrollment.current_step;
            const step = template.steps.find(s => s.step_number === currentStepNumber);

            if (!step) {
                console.log(`[SequenceExecutor] No step ${currentStepNumber} found in template. Completing enrollment.`);
                await this.completeEnrollment(enrollmentId, 'completed');
                return { completed: true };
            }

            console.log(`[SequenceExecutor] Executing step ${currentStepNumber}/${template.steps.length}: ${step.type}`);

            // Execute step based on type
            let result;
            const startTime = Date.now();

            try {
                switch (step.type) {
                    case 'send_connection_request':
                        result = await this.executeConnectionRequest(enrollment, step);
                        break;
                    case 'send_message':
                        result = await this.executeSendMessage(enrollment, step);
                        break;
                    case 'wait':
                        result = await this.executeWait(enrollment, step);
                        break;
                    case 'check_connection_status':
                        result = await this.executeCheckConnectionStatus(enrollment, step);
                        break;
                    case 'view_profile':
                        result = await this.executeViewProfile(enrollment, step);
                        break;
                    default:
                        throw new Error(`Unknown step type: ${step.type}`);
                }

                const duration_ms = Date.now() - startTime;

                // Log successful execution
                await this.logStepExecution(enrollmentId, step, 'completed', result, null, duration_ms);

                // Handle next step based on result
                if (result.nextStep) {
                    await this.advanceToNextStep(enrollment, result.nextStep);
                } else if (result.pause) {
                    // Step requested pause (e.g., wait step)
                    console.log(`[SequenceExecutor] Step requested pause until ${result.next_action_at}`);
                } else {
                    // Move to next sequential step
                    await this.advanceToNextStep(enrollment, currentStepNumber + 1);
                }

                return { success: true, result };

            } catch (stepError) {
                const duration_ms = Date.now() - startTime;
                await this.handleStepError(enrollment, step, stepError, duration_ms);
                throw stepError;
            }

        } catch (error) {
            console.error(`[SequenceExecutor] Error executing step for enrollment ${enrollmentId}:`, error);
            throw error;
        }
    }

    /**
     * Execute send_connection_request step
     */
    async executeConnectionRequest(enrollment, stepConfig) {
        console.log(`[SequenceExecutor] Executing connection request for ${enrollment.lead_username}`);

        // Render message template
        const message = this.renderTemplate(stepConfig.config.message_template, enrollment.context);

        // Send connection request via LinkedIn
        const result = await this.linkedinActions.sendConnectionRequest(
            enrollment.account_id,
            enrollment.lead_platform_id,
            message
        );

        // Update context with message ID
        const updatedContext = {
            ...enrollment.context,
            last_connection_request_id: result.message_id,
            last_action_at: new Date().toISOString()
        };

        await this.updateEnrollmentContext(enrollment.id, updatedContext);

        return {
            unipile_message_id: result.message_id,
            tracking_id: result.tracking_id,
            rendered_message: message
        };
    }

    /**
     * Execute send_message step
     */
    async executeSendMessage(enrollment, stepConfig) {
        console.log(`[SequenceExecutor] Sending message to ${enrollment.lead_username}`);

        // Render message template
        const message = this.renderTemplate(stepConfig.config.message_template, enrollment.context);

        // Send message via LinkedIn
        const result = await this.linkedinActions.sendMessage(
            enrollment.account_id,
            enrollment.lead_platform_id,
            message
        );

        // Update context with message and chat IDs
        const updatedContext = {
            ...enrollment.context,
            last_message_id: result.message_id,
            last_chat_id: result.chat_id,
            last_action_at: new Date().toISOString()
        };

        await this.updateEnrollmentContext(enrollment.id, updatedContext);

        return {
            unipile_message_id: result.message_id,
            unipile_chat_id: result.chat_id,
            rendered_message: message
        };
    }

    /**
     * Execute wait step
     */
    async executeWait(enrollment, stepConfig) {
        const hours = stepConfig.config.duration_hours;
        console.log(`[SequenceExecutor] Wait step: ${hours} hours`);

        // Calculate next action time
        const next_action_at = new Date(Date.now() + hours * 60 * 60 * 1000);

        // Update enrollment to paused status with scheduled wake time
        await supabase
            .from('sequence_enrollments')
            .update({
                status: 'paused',
                next_action_at: next_action_at.toISOString(),
                last_activity_at: new Date().toISOString()
            })
            .eq('id', enrollment.id);

        console.log(`[SequenceExecutor] Enrollment paused until ${next_action_at.toISOString()}`);

        return {
            pause: true,
            duration_hours: hours,
            next_action_at: next_action_at.toISOString()
        };
    }

    /**
     * Execute check_connection_status step
     */
    async executeCheckConnectionStatus(enrollment, stepConfig) {
        console.log(`[SequenceExecutor] Checking connection status for ${enrollment.lead_username}`);

        // Check status via LinkedIn
        const status = await this.linkedinActions.checkConnectionStatus(
            enrollment.account_id,
            enrollment.lead_platform_id
        );

        console.log(`[SequenceExecutor] Connection status: ${status}`);

        // Update context with connection status
        const updatedContext = {
            ...enrollment.context,
            connection_status: status,
            last_action_at: new Date().toISOString()
        };

        await this.updateEnrollmentContext(enrollment.id, updatedContext);

        // Determine next step based on status
        const config = stepConfig.config;
        let nextStep;

        if (status === 'accepted' && config.on_accepted) {
            nextStep = config.on_accepted;
        } else if (status === 'pending' && config.on_pending) {
            nextStep = config.on_pending;
        } else if (status === 'rejected' && config.on_rejected) {
            nextStep = config.on_rejected;
        }

        // Handle END keyword
        if (nextStep === 'END') {
            console.log(`[SequenceExecutor] Connection status '${status}' triggered END. Completing enrollment.`);
            await this.completeEnrollment(enrollment.id, 'completed');
            return { nextStep: null, status, ended: true };
        }

        return {
            nextStep,
            status,
            branched: nextStep !== enrollment.current_step + 1
        };
    }

    /**
     * Execute view_profile step
     */
    async executeViewProfile(enrollment, stepConfig) {
        console.log(`[SequenceExecutor] Viewing profile for ${enrollment.lead_username}`);

        // View profile via LinkedIn (also fetches profile data)
        const profileData = await this.linkedinActions.viewProfile(
            enrollment.account_id,
            enrollment.lead_platform_id
        );

        // Update context with profile data for variable substitution
        const updatedContext = {
            ...enrollment.context,
            profile_data: profileData,
            variables: {
                ...enrollment.context.variables,
                first_name: this.extractFirstName(profileData.name || profileData.displayName),
                company: profileData.current_positions?.[0]?.company || profileData.company || '',
                title: profileData.current_positions?.[0]?.role || profileData.headline || '',
                industry: profileData.industry || ''
            },
            last_action_at: new Date().toISOString()
        };

        await this.updateEnrollmentContext(enrollment.id, updatedContext);

        return {
            profile_viewed: true,
            profile_data: profileData
        };
    }

    /**
     * Advance enrollment to next step
     */
    async advanceToNextStep(enrollment, nextStepNumber) {
        const template = enrollment.sequence_templates;
        const totalSteps = template.steps.length;

        if (nextStepNumber > totalSteps) {
            // Sequence completed
            console.log(`[SequenceExecutor] All steps completed for enrollment ${enrollment.id}`);
            await this.completeEnrollment(enrollment.id, 'completed');
            return;
        }

        console.log(`[SequenceExecutor] Advancing enrollment ${enrollment.id} to step ${nextStepNumber}`);

        await supabase
            .from('sequence_enrollments')
            .update({
                current_step: nextStepNumber,
                status: 'active',
                next_action_at: new Date().toISOString(), // Execute immediately
                last_activity_at: new Date().toISOString()
            })
            .eq('id', enrollment.id);
    }

    /**
     * Complete enrollment (all steps done OR reply received)
     */
    async completeEnrollment(enrollmentId, status = 'completed') {
        console.log(`[SequenceExecutor] Completing enrollment ${enrollmentId} with status: ${status}`);

        await supabase
            .from('sequence_enrollments')
            .update({
                status,
                completed_at: new Date().toISOString(),
                last_activity_at: new Date().toISOString()
            })
            .eq('id', enrollmentId);
    }

    /**
     * Handle step execution error
     */
    async handleStepError(enrollment, step, error, duration_ms) {
        console.error(`[SequenceExecutor] Step execution error:`, error.message);

        // Log failed execution
        await this.logStepExecution(
            enrollment.id,
            step,
            'failed',
            null,
            { message: error.message, type: error.type || 'unknown' },
            duration_ms
        );

        // Update enrollment error tracking
        const errorCount = (enrollment.error_count || 0) + 1;

        const updates = {
            error_count: errorCount,
            last_error_message: error.message,
            last_error_at: new Date().toISOString(),
            last_activity_at: new Date().toISOString()
        };

        // Determine if we should pause or fail the enrollment
        if (error.type === 'rate_limit') {
            // Rate limit hit - pause until reset
            updates.status = 'rate_limited';
            updates.next_action_at = error.reset_at || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
            console.log(`[SequenceExecutor] Rate limit hit. Pausing enrollment until ${updates.next_action_at}`);
        } else if (error.type === 'permanent' || errorCount >= 3) {
            // Permanent error or too many retries - fail enrollment
            updates.status = 'failed';
            console.log(`[SequenceExecutor] Marking enrollment as failed (error type: ${error.type}, count: ${errorCount})`);
        } else {
            // Transient error - retry in 1 hour
            updates.next_action_at = new Date(Date.now() + 60 * 60 * 1000).toISOString();
            console.log(`[SequenceExecutor] Transient error. Will retry at ${updates.next_action_at}`);
        }

        await supabase
            .from('sequence_enrollments')
            .update(updates)
            .eq('id', enrollment.id);
    }

    /**
     * Log step execution to audit trail
     */
    async logStepExecution(enrollmentId, step, status, result, error, duration_ms) {
        await supabase
            .from('sequence_step_executions')
            .insert({
                enrollment_id: enrollmentId,
                step_number: step.step_number,
                step_type: step.type,
                step_config: step.config,
                status,
                completed_at: status === 'completed' || status === 'failed' ? new Date().toISOString() : null,
                duration_ms,
                result_data: result || null,
                unipile_message_id: result?.unipile_message_id || null,
                unipile_chat_id: result?.unipile_chat_id || null,
                error_message: error?.message || null,
                error_type: error?.type || null
            });
    }

    /**
     * Update enrollment context (JSONB field)
     */
    async updateEnrollmentContext(enrollmentId, context) {
        await supabase
            .from('sequence_enrollments')
            .update({ context })
            .eq('id', enrollmentId);
    }

    /**
     * Render message template with variables
     */
    renderTemplate(template, context) {
        if (!template) return '';

        const variables = context.variables || {};
        let rendered = template;

        // Replace all {{variable}} placeholders
        for (const [key, value] of Object.entries(variables)) {
            const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
            rendered = rendered.replace(regex, value || '');
        }

        // Remove any unreplaced variables
        rendered = rendered.replace(/\{\{[^}]+\}\}/g, '');

        return rendered;
    }

    /**
     * Extract first name from full name
     */
    extractFirstName(fullName) {
        if (!fullName) return '';
        return fullName.split(' ')[0];
    }
}

// Export singleton instance
export const sequenceExecutor = new SequenceExecutor();
