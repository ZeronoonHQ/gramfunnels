// src/services/workflows/rateLimiter.js - DM Rate Limiting Safety

import { supabase } from '../../config/supabase.js';

/**
 * WorkflowRateLimiter ensures accounts don't exceed their hourly/daily DM limits
 * Prevents account bans by respecting warmup settings and rate limits
 */
class WorkflowRateLimiter {
    constructor() {
        this.rateLimitCache = new Map(); // accountId -> { hourly, daily, cachedAt }
        this.cacheTimeout = 60000; // 1 minute cache
    }

    /**
     * Check if account can send DM (within rate limits)
     * @param {string} accountId - Social account UUID
     * @returns {Promise<Object>} Rate limit status
     */
    async checkDMRateLimit(accountId) {
        try {
            // Check cache first
            const cached = this.rateLimitCache.get(accountId);
            if (cached && (Date.now() - cached.cachedAt) < this.cacheTimeout) {
                return this.evaluateRateLimit(accountId, cached.hourlyCount, cached.dailyCount, cached.limits);
            }

            // Get hourly and daily counts from dm_logs
            const hourlyCount = await this.getHourlyCount(accountId);
            const dailyCount = await this.getDailyCount(accountId);

            // Get account limits from warmup settings
            const { data: account, error } = await supabase
                .from('social_accounts')
                .select('warmup_settings, status')
                .eq('id', accountId)
                .single();

            if (error) {
                throw new Error(`Failed to get account: ${error.message}`);
            }

            if (!account) {
                throw new Error('Account not found');
            }

            if (account.status !== 'active') {
                return {
                    canSend: false,
                    reason: `Account status is ${account.status}`,
                    hourlyCount: 0,
                    dailyCount: 0,
                    hourlyLimit: 0,
                    dailyLimit: 0
                };
            }

            // Extract limits from warmup settings
            const warmupSettings = account.warmup_settings || {};
            const currentLimits = warmupSettings.currentLimits || {};

            const hourlyLimit = currentLimits.hourlyMessages || currentLimits.messages_per_hour || 10;
            const dailyLimit = currentLimits.messages || currentLimits.messages_per_day || 100;

            // Cache the counts
            this.rateLimitCache.set(accountId, {
                hourlyCount,
                dailyCount,
                limits: { hourlyLimit, dailyLimit },
                cachedAt: Date.now()
            });

            return this.evaluateRateLimit(accountId, hourlyCount, dailyCount, { hourlyLimit, dailyLimit });

        } catch (error) {
            console.error('[RateLimiter] Error checking DM rate limit:', error);
            // Fail safe: if error, allow sending (better than blocking legitimate sends)
            return {
                canSend: true,
                reason: 'Error checking limits, allowing send',
                error: error.message
            };
        }
    }

    /**
     * Evaluate rate limit and determine if can send
     * @param {string} accountId - Account ID
     * @param {number} hourlyCount - Current hourly count
     * @param {number} dailyCount - Current daily count
     * @param {Object} limits - Hourly and daily limits
     * @returns {Object} Rate limit evaluation
     */
    evaluateRateLimit(accountId, hourlyCount, dailyCount, limits) {
        const { hourlyLimit, dailyLimit } = limits;

        // Check if limits exceeded
        const hourlyExceeded = hourlyCount >= hourlyLimit;
        const dailyExceeded = dailyCount >= dailyLimit;

        let canSend = !hourlyExceeded && !dailyExceeded;
        let reason = 'Within rate limits';
        let waitUntil = null;

        if (hourlyExceeded) {
            canSend = false;
            reason = `Hourly limit reached (${hourlyCount}/${hourlyLimit})`;
            waitUntil = new Date(Date.now() + 3600000); // Wait 1 hour
        } else if (dailyExceeded) {
            canSend = false;
            reason = `Daily limit reached (${dailyCount}/${dailyLimit})`;
            // Calculate time until midnight
            const now = new Date();
            const midnight = new Date(now);
            midnight.setHours(24, 0, 0, 0);
            waitUntil = midnight;
        }

        // Warning threshold (80% of limit)
        const hourlyWarning = hourlyCount >= (hourlyLimit * 0.8);
        const dailyWarning = dailyCount >= (dailyLimit * 0.8);

        return {
            canSend,
            reason,
            hourlyCount,
            dailyCount,
            hourlyLimit,
            dailyLimit,
            hourlyRemaining: Math.max(0, hourlyLimit - hourlyCount),
            dailyRemaining: Math.max(0, dailyLimit - dailyCount),
            hourlyPercentUsed: Math.round((hourlyCount / hourlyLimit) * 100),
            dailyPercentUsed: Math.round((dailyCount / dailyLimit) * 100),
            waitUntil: waitUntil ? waitUntil.toISOString() : null,
            warning: hourlyWarning || dailyWarning,
            warningMessage: hourlyWarning
                ? `Approaching hourly limit (${hourlyCount}/${hourlyLimit})`
                : dailyWarning
                    ? `Approaching daily limit (${dailyCount}/${dailyLimit})`
                    : null
        };
    }

    /**
     * Get hourly DM count for account
     * @param {string} accountId - Account UUID
     * @returns {Promise<number>} Hourly count
     */
    async getHourlyCount(accountId) {
        try {
            const oneHourAgo = new Date(Date.now() - 3600000);

            const { count, error } = await supabase
                .from('dm_logs')
                .select('*', { count: 'exact', head: true })
                .eq('account_id', accountId)
                .in('status', ['sent', 'delivered'])
                .gte('sent_at', oneHourAgo.toISOString());

            if (error) {
                console.error('[RateLimiter] Error getting hourly count:', error);
                return 0;
            }

            return count || 0;

        } catch (error) {
            console.error('[RateLimiter] Error in getHourlyCount:', error);
            return 0;
        }
    }

    /**
     * Get daily DM count for account
     * @param {string} accountId - Account UUID
     * @returns {Promise<number>} Daily count
     */
    async getDailyCount(accountId) {
        try {
            const oneDayAgo = new Date(Date.now() - 86400000);

            const { count, error } = await supabase
                .from('dm_logs')
                .select('*', { count: 'exact', head: true })
                .eq('account_id', accountId)
                .in('status', ['sent', 'delivered'])
                .gte('sent_at', oneDayAgo.toISOString());

            if (error) {
                console.error('[RateLimiter] Error getting daily count:', error);
                return 0;
            }

            return count || 0;

        } catch (error) {
            console.error('[RateLimiter] Error in getDailyCount:', error);
            return 0;
        }
    }

    /**
     * Get rate limit status for multiple accounts
     * @param {Array<string>} accountIds - Array of account UUIDs
     * @returns {Promise<Object>} Map of accountId -> rate limit status
     */
    async checkMultipleAccounts(accountIds) {
        const results = {};

        await Promise.all(
            accountIds.map(async (accountId) => {
                results[accountId] = await this.checkDMRateLimit(accountId);
            })
        );

        return results;
    }

    /**
     * Clear rate limit cache for account (force refresh)
     * @param {string} accountId - Account UUID
     */
    clearCache(accountId = null) {
        if (accountId) {
            this.rateLimitCache.delete(accountId);
            console.log(`[RateLimiter] Cleared cache for account ${accountId}`);
        } else {
            this.rateLimitCache.clear();
            console.log('[RateLimiter] Cleared all rate limit cache');
        }
    }

    /**
     * Get rate limit statistics
     * @returns {Object} Statistics
     */
    getCacheStats() {
        return {
            cachedAccounts: this.rateLimitCache.size,
            cacheTimeout: this.cacheTimeout
        };
    }

    /**
     * Calculate recommended delay before next DM send
     * Distributes sends evenly across the hour to avoid bursts
     * @param {string} accountId - Account UUID
     * @returns {Promise<number>} Delay in milliseconds
     */
    async calculateRecommendedDelay(accountId) {
        try {
            const rateLimit = await this.checkDMRateLimit(accountId);

            if (!rateLimit.canSend) {
                // If can't send, return time until next hour/day
                if (rateLimit.waitUntil) {
                    return new Date(rateLimit.waitUntil).getTime() - Date.now();
                }
                return 3600000; // Default 1 hour
            }

            // Calculate even distribution delay
            const { hourlyLimit, hourlyCount, hourlyRemaining } = rateLimit;

            if (hourlyRemaining === 0) {
                return 3600000; // Wait full hour if at limit
            }

            // Distribute remaining sends evenly across the hour
            const msPerSend = 3600000 / hourlyLimit;
            const recommendedDelay = Math.max(msPerSend, 30000); // Minimum 30s between sends

            console.log(`[RateLimiter] Recommended delay: ${Math.round(recommendedDelay / 1000)}s (${hourlyRemaining} sends remaining this hour)`);

            return recommendedDelay;

        } catch (error) {
            console.error('[RateLimiter] Error calculating recommended delay:', error);
            return 60000; // Default 1 minute on error
        }
    }

    /**
     * Increment DM count (called after successful send)
     * Updates cache to avoid stale data
     * @param {string} accountId - Account UUID
     */
    incrementCount(accountId) {
        const cached = this.rateLimitCache.get(accountId);
        if (cached) {
            cached.hourlyCount++;
            cached.dailyCount++;
            this.rateLimitCache.set(accountId, cached);
        }
    }

    /**
     * Get accounts approaching rate limits (>80%)
     * @param {Array<string>} accountIds - Array of account UUIDs
     * @returns {Promise<Array>} Accounts with warnings
     */
    async getAccountsWithWarnings(accountIds) {
        const warnings = [];

        for (const accountId of accountIds) {
            const rateLimit = await this.checkDMRateLimit(accountId);

            if (rateLimit.warning) {
                warnings.push({
                    accountId,
                    ...rateLimit
                });
            }
        }

        return warnings;
    }
}

// Export singleton instance
const rateLimiter = new WorkflowRateLimiter();
export default rateLimiter;
