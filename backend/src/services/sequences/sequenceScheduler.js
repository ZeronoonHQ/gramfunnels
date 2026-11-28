// src/services/sequences/sequenceScheduler.js
// Cron-like Scheduler for Sequence Step Execution

import { supabase } from '../../config/supabase.js';
import { sequenceExecutor } from './sequenceExecutor.js';

/**
 * Sequence Scheduler Service
 * Polls for enrollments ready for execution and processes them
 * Runs every 60 seconds as a cron job
 */
export class SequenceScheduler {
    constructor() {
        this.isRunning = false;
        this.intervalId = null;
        this.batchSize = 50; // Process up to 50 enrollments per cycle
        this.pollInterval = 60000; // 60 seconds
        this.stats = {
            cyclesRun: 0,
            enrollmentsProcessed: 0,
            errorsCount: 0,
            lastRunAt: null
        };
    }

    /**
     * Start the scheduler
     */
    start() {
        if (this.isRunning) {
            console.log('[SequenceScheduler] Already running');
            return;
        }

        console.log(`[SequenceScheduler] Starting scheduler (every ${this.pollInterval/1000}s, batch size: ${this.batchSize})`);
        this.isRunning = true;

        // Run immediately, then on interval
        this.pollAndExecute();

        this.intervalId = setInterval(() => {
            this.pollAndExecute();
        }, this.pollInterval);
    }

    /**
     * Stop the scheduler
     */
    stop() {
        if (!this.isRunning) {
            console.log('[SequenceScheduler] Not running');
            return;
        }

        console.log('[SequenceScheduler] Stopping scheduler');
        this.isRunning = false;

        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
    }

    /**
     * Poll for due enrollments and execute them
     */
    async pollAndExecute() {
        if (!this.isRunning) return;

        const cycleStartTime = Date.now();
        console.log(`\n[SequenceScheduler] ===== CYCLE ${this.stats.cyclesRun + 1} START =====`);

        try {
            // Query enrollments ready for execution
            // WHERE status = 'active' AND (next_action_at IS NULL OR next_action_at <= NOW())
            const { data: enrollments, error } = await supabase
                .from('sequence_enrollments')
                .select('id, lead_username, current_step, status, next_action_at')
                .eq('status', 'active')
                .or('next_action_at.is.null,next_action_at.lte.' + new Date().toISOString())
                .limit(this.batchSize);

            if (error) {
                console.error('[SequenceScheduler] Error fetching enrollments:', error);
                this.stats.errorsCount++;
                return;
            }

            if (!enrollments || enrollments.length === 0) {
                console.log('[SequenceScheduler] No enrollments ready for execution');
                this.stats.cyclesRun++;
                this.stats.lastRunAt = new Date();
                return;
            }

            console.log(`[SequenceScheduler] Found ${enrollments.length} enrollments ready for execution`);

            // Process each enrollment
            let successCount = 0;
            let errorCount = 0;

            for (const enrollment of enrollments) {
                try {
                    console.log(`[SequenceScheduler] Processing enrollment ${enrollment.id} (${enrollment.lead_username}, step ${enrollment.current_step})`);

                    await sequenceExecutor.executeNextStep(enrollment.id);

                    successCount++;
                    this.stats.enrollmentsProcessed++;

                } catch (error) {
                    console.error(`[SequenceScheduler] Error processing enrollment ${enrollment.id}:`, error.message);
                    errorCount++;
                    this.stats.errorsCount++;
                }

                // Add small delay between executions to appear human (3-5 seconds)
                if (this.isRunning) {
                    await this.randomDelay(3000, 5000);
                }
            }

            const cycleDuration = Date.now() - cycleStartTime;
            console.log(`[SequenceScheduler] Cycle complete: ${successCount} success, ${errorCount} errors, ${cycleDuration}ms`);
            console.log(`[SequenceScheduler] ===== CYCLE ${this.stats.cyclesRun + 1} END =====\n`);

            this.stats.cyclesRun++;
            this.stats.lastRunAt = new Date();

        } catch (error) {
            console.error('[SequenceScheduler] Unexpected error in poll cycle:', error);
            this.stats.errorsCount++;
        }
    }

    /**
     * Check rate limits for account before allowing execution
     * (Placeholder - actual rate limit checking happens in LinkedInActions)
     */
    async checkRateLimits(accountId, platform) {
        // Rate limits are enforced at the action level (LinkedInActions)
        // This method can be used for pre-flight checks if needed
        return true;
    }

    /**
     * Random delay to appear human
     * @param {number} min - Minimum delay in ms
     * @param {number} max - Maximum delay in ms
     */
    async randomDelay(min, max) {
        const delay = Math.floor(Math.random() * (max - min + 1)) + min;
        return new Promise(resolve => setTimeout(resolve, delay));
    }

    /**
     * Get scheduler statistics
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
     * Manually trigger a poll cycle (useful for testing)
     */
    async triggerCycle() {
        console.log('[SequenceScheduler] Manually triggering poll cycle');
        await this.pollAndExecute();
    }
}

// Export singleton instance
export const sequenceScheduler = new SequenceScheduler();

// Auto-start scheduler if this module is run directly
// (In production, this should be started by the main server or a dedicated worker)
if (import.meta.url === `file://${process.argv[1]}`) {
    console.log('[SequenceScheduler] Starting as standalone service');
    sequenceScheduler.start();

    // Graceful shutdown
    process.on('SIGINT', () => {
        console.log('\n[SequenceScheduler] Received SIGINT, shutting down gracefully...');
        sequenceScheduler.stop();
        process.exit(0);
    });

    process.on('SIGTERM', () => {
        console.log('\n[SequenceScheduler] Received SIGTERM, shutting down gracefully...');
        sequenceScheduler.stop();
        process.exit(0);
    });
}
