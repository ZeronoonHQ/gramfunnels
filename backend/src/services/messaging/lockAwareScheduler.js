// Smart retry logic for locked accounts
// Adjusts retry timing based on lock age and type

export class LockAwareRetryStrategy {
    /**
     * Calculate next retry delay based on lock information
     * @param {number} lockAge - How long lock has been held (seconds)
     * @param {string} lockType - Type of task holding lock (scraping, dm, etc)
     * @param {number} currentAttempts - Number of retry attempts so far
     * @returns {number} - Delay in milliseconds before next retry
     */
    static getRetryDelay(lockAge, lockType = 'unknown', currentAttempts = 0) {
        // For fresh locks (< 2 minutes), retry quickly
        if (lockAge < 120) {
            return 30000; // 30 seconds
        }

        // For scraping tasks (typically 10-180 minutes), retry every 5 minutes
        if (lockType === 'scraping' || lockAge > 600) {
            return 300000; // 5 minutes
        }

        // For medium-length tasks (2-10 minutes), retry every 2 minutes
        if (lockAge < 600) {
            return 120000; // 2 minutes
        }

        // Default: 1 minute
        return 60000;
    }

    /**
     * Determine if schedule should be retried or failed
     * @param {number} lockAge - How long lock has been held (seconds)
     * @param {number} currentAttempts - Number of retry attempts
     * @param {number} scheduleAge - How long since schedule was created (minutes)
     * @returns {boolean} - True if should keep retrying
     */
    static shouldRetry(lockAge, currentAttempts, scheduleAge) {
        // Never give up on fresh schedules (< 1 hour old)
        if (scheduleAge < 60) {
            return true;
        }

        // For older schedules, give up after 4 hours
        if (scheduleAge > 240) {
            return false;
        }

        // Keep trying if attempts < 100 (smart backoff means this could be many hours)
        return currentAttempts < 100;
    }

    /**
     * Get human-readable status message
     * @param {number} lockAge - Lock age in seconds
     * @param {string} lockHolder - Task ID holding the lock
     * @returns {string} - User-friendly status message
     */
    static getStatusMessage(lockAge, lockHolder) {
        const minutes = Math.floor(lockAge / 60);
        const hours = Math.floor(minutes / 60);

        if (hours > 0) {
            return `Account in use by ${lockHolder.substring(0, 15)}... for ${hours}h ${minutes % 60}m. Your DM will be sent when available.`;
        } else if (minutes > 0) {
            return `Account in use by ${lockHolder.substring(0, 15)}... for ${minutes}m. Your DM will be sent soon.`;
        } else {
            return `Account in use. Your DM will be sent within a few minutes.`;
        }
    }

    /**
     * Estimate when lock might be released
     * @param {number} lockAge - Current lock age (seconds)
     * @param {string} lockType - Type of task
     * @returns {Object} - Estimated completion info
     */
    static estimateCompletion(lockAge, lockType) {
        // Average task durations (in seconds)
        const averageDurations = {
            dm: 30,           // DMs take ~30 seconds
            scraping: 1800,   // Scraping takes ~30 minutes average
            warmup: 600,      // Warmup takes ~10 minutes
            unknown: 300      // Default: 5 minutes
        };

        const expectedDuration = averageDurations[lockType] || averageDurations.unknown;
        const remainingTime = Math.max(0, expectedDuration - lockAge);

        return {
            expectedDuration,
            remainingTime,
            estimatedReleaseAt: new Date(Date.now() + (remainingTime * 1000))
        };
    }
}
