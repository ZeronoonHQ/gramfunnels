// src/services/sequences/replyDetector.js
// Reply Monitoring Service - Detects replies and auto-stops sequences

import { supabase } from '../../config/supabase.js';
import { UnipileClient } from '../unipile/client.js';

/**
 * Reply Detector Service
 * Polls Unipile for new messages and detects replies from leads
 * Auto-stops sequences when a reply is received
 */
export class ReplyDetector {
    constructor() {
        this.unipileClient = new UnipileClient();
        this.isRunning = false;
        this.intervalId = null;
        this.pollInterval = 5 * 60 * 1000; // 5 minutes
        this.batchSize = 50; // Check up to 50 enrollments per cycle
        this.stats = {
            cyclesRun: 0,
            repliesDetected: 0,
            sequencesStopped: 0,
            errorsCount: 0,
            lastRunAt: null
        };
    }

    /**
     * Start the reply detector
     */
    start() {
        if (this.isRunning) {
            console.log('[ReplyDetector] Already running');
            return;
        }

        console.log(`[ReplyDetector] Starting reply detector (every ${this.pollInterval/1000}s, batch size: ${this.batchSize})`);
        this.isRunning = true;

        // Run immediately, then on interval
        this.checkForReplies();

        this.intervalId = setInterval(() => {
            this.checkForReplies();
        }, this.pollInterval);
    }

    /**
     * Stop the reply detector
     */
    stop() {
        if (!this.isRunning) {
            console.log('[ReplyDetector] Not running');
            return;
        }

        console.log('[ReplyDetector] Stopping reply detector');
        this.isRunning = false;

        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
    }

    /**
     * Check for replies in active sequences
     */
    async checkForReplies() {
        if (!this.isRunning) return;

        console.log(`\n[ReplyDetector] ===== CHECKING FOR REPLIES =====`);
        const cycleStartTime = Date.now();

        try {
            // Get active enrollments that have sent at least one message
            // (Only check enrollments that have context.last_chat_id)
            const { data: enrollments, error } = await supabase
                .from('sequence_enrollments')
                .select('id, account_id, lead_username, lead_platform_id, context, workflow_id')
                .eq('status', 'active')
                .not('context->last_chat_id', 'is', null)
                .limit(this.batchSize);

            if (error) {
                console.error('[ReplyDetector] Error fetching enrollments:', error);
                this.stats.errorsCount++;
                return;
            }

            if (!enrollments || enrollments.length === 0) {
                console.log('[ReplyDetector] No active enrollments with sent messages');
                this.stats.cyclesRun++;
                this.stats.lastRunAt = new Date();
                return;
            }

            console.log(`[ReplyDetector] Checking ${enrollments.length} enrollments for replies`);

            let repliesFound = 0;

            for (const enrollment of enrollments) {
                try {
                    const hasReply = await this.checkEnrollmentForReply(enrollment);
                    if (hasReply) {
                        repliesFound++;
                    }
                } catch (error) {
                    console.error(`[ReplyDetector] Error checking enrollment ${enrollment.id}:`, error.message);
                    this.stats.errorsCount++;
                }

                // Small delay to avoid overwhelming Unipile API
                if (this.isRunning) {
                    await this.delay(1000); // 1 second between checks
                }
            }

            const cycleDuration = Date.now() - cycleStartTime;
            console.log(`[ReplyDetector] Check complete: ${repliesFound} replies detected, ${cycleDuration}ms`);
            console.log(`[ReplyDetector] =====  CHECK COMPLETE =====\n`);

            this.stats.cyclesRun++;
            this.stats.lastRunAt = new Date();

        } catch (error) {
            console.error('[ReplyDetector] Unexpected error in check cycle:', error);
            this.stats.errorsCount++;
        }
    }

    /**
     * Check a specific enrollment for replies
     * @param {object} enrollment - Enrollment record
     * @returns {Promise<boolean>} - True if reply detected
     */
    async checkEnrollmentForReply(enrollment) {
        const chatId = enrollment.context?.last_chat_id;
        const accountId = enrollment.account_id;
        const lastMessageId = enrollment.context?.last_message_id;

        if (!chatId) {
            return false; // No messages sent yet
        }

        try {
            // Fetch recent messages from chat
            const response = await this.unipileClient.client.get(`/api/v1/chats/${chatId}/messages`, {
                params: {
                    account_id: accountId,
                    limit: 20 // Check last 20 messages
                }
            });

            const messages = response.data.items || [];

            if (messages.length === 0) {
                return false;
            }

            // Find messages from the lead (sender_id !== account_id)
            // and sent after our last message
            const replies = messages.filter(msg => {
                // Check if sender is not our account (it's the lead replying)
                const isFromLead = msg.sender_id !== accountId && msg.sender_id === enrollment.lead_platform_id;

                // Check if message is newer than our last sent message (if we have the ID)
                // Or just check if it's from the lead (simpler approach)
                return isFromLead;
            });

            if (replies.length > 0) {
                console.log(`[ReplyDetector] REPLY DETECTED for ${enrollment.lead_username}! (${replies.length} messages)`);

                // Get the most recent reply
                const latestReply = replies[0]; // Unipile returns newest first

                // Log reply to dm_logs
                await this.logReply(enrollment, latestReply);

                // Stop sequence (mark as 'replied')
                await this.stopSequence(enrollment.id);

                this.stats.repliesDetected++;
                this.stats.sequencesStopped++;

                return true;
            }

            return false;

        } catch (error) {
            // If chat doesn't exist or is inaccessible, that's okay
            if (error.response?.status === 404) {
                console.log(`[ReplyDetector] Chat ${chatId} not found for enrollment ${enrollment.id}`);
                return false;
            }

            throw error;
        }
    }

    /**
     * Log reply to dm_logs table
     */
    async logReply(enrollment, replyMessage) {
        await supabase
            .from('dm_logs')
            .insert({
                workflow_id: enrollment.workflow_id,
                enrollment_id: enrollment.id,
                account_id: enrollment.account_id,
                recipient_username: enrollment.lead_username,
                message_text: replyMessage.text || '',
                unipile_message_id: replyMessage.id,
                is_reply: true,
                reply_detected_at: new Date().toISOString(),
                sent_at: replyMessage.timestamp || new Date().toISOString(),
                status: 'received'
            });

        console.log(`[ReplyDetector] Logged reply from ${enrollment.lead_username} to dm_logs`);
    }

    /**
     * Stop sequence (mark enrollment as replied)
     */
    async stopSequence(enrollmentId) {
        await supabase
            .from('sequence_enrollments')
            .update({
                status: 'replied',
                completed_at: new Date().toISOString(),
                last_activity_at: new Date().toISOString()
            })
            .eq('id', enrollmentId);

        console.log(`[ReplyDetector] Stopped sequence for enrollment ${enrollmentId} (marked as replied)`);
    }

    /**
     * Delay helper
     */
    async delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Get detector statistics
     */
    getStats() {
        return {
            ...this.stats,
            isRunning: this.isRunning,
            batchSize: this.batchSize,
            pollInterval: this.pollInterval
        };
    }

    /**
     * Manually trigger a check cycle (useful for testing)
     */
    async triggerCheck() {
        console.log('[ReplyDetector] Manually triggering reply check');
        await this.checkForReplies();
    }
}

// Export singleton instance
export const replyDetector = new ReplyDetector();

// Auto-start detector if this module is run directly
if (import.meta.url === `file://${process.argv[1]}`) {
    console.log('[ReplyDetector] Starting as standalone service');
    replyDetector.start();

    // Graceful shutdown
    process.on('SIGINT', () => {
        console.log('\n[ReplyDetector] Received SIGINT, shutting down gracefully...');
        replyDetector.stop();
        process.exit(0);
    });

    process.on('SIGTERM', () => {
        console.log('\n[ReplyDetector] Received SIGTERM, shutting down gracefully...');
        replyDetector.stop();
        process.exit(0);
    });
}
