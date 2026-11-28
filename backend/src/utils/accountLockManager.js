import Redis from 'ioredis';

export class AccountLockManager {
    constructor(redisClient = null, options = {}) {
        this.redis = redisClient || new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
        this.ownsRedisInstance = !redisClient;
        this.lockTimeout = options.lockTimeout || parseInt(process.env.ACCOUNT_LOCK_TIMEOUT || '180', 10);
        this.workerId = options.workerId || process.env.WORKER_ID || `worker-${process.pid}`;
    }

    getLockKey(accountId) {
        return `account-lock:${accountId}`;
    }

    async acquireLock(accountId) {
        const lockKey = this.getLockKey(accountId);
        const lockValue = `${this.workerId}-${Date.now()}`;

        try {
            const result = await this.redis.set(lockKey, lockValue, 'EX', this.lockTimeout, 'NX');

            if (result === 'OK') {
                console.log(`[${this.workerId}] Acquired lock for account ${accountId}`);
                return { success: true, lockValue };
            }

            const existingLock = await this.redis.get(lockKey);
            console.log(`[${this.workerId}] Account ${accountId} is locked by: ${existingLock}`);
            return { success: false, lockedBy: existingLock };

        } catch (error) {
            console.error(`[${this.workerId}] Error acquiring lock for account ${accountId}:`, error);
            return { success: false, error: error.message };
        }
    }

    async releaseLock(accountId, lockValue) {
        const lockKey = this.getLockKey(accountId);

        try {
            const currentLock = await this.redis.get(lockKey);

            if (currentLock === lockValue) {
                await this.redis.del(lockKey);
                console.log(`[${this.workerId}] Released lock for account ${accountId}`);
                return true;
            }

            console.warn(`[${this.workerId}] Cannot release lock for account ${accountId} - not owned by this worker`);
            return false;

        } catch (error) {
            console.error(`[${this.workerId}] Error releasing lock for account ${accountId}:`, error);
            return false;
        }
    }

    async extendLock(accountId, lockValue, additionalSeconds = 60) {
        const lockKey = this.getLockKey(accountId);

        try {
            const currentLock = await this.redis.get(lockKey);

            if (currentLock === lockValue) {
                const ttl = this.lockTimeout + additionalSeconds;
                await this.redis.expire(lockKey, ttl);
                console.log(`[${this.workerId}] Extended lock for account ${accountId} by ${additionalSeconds}s`);
                return true;
            }

            console.warn(`[${this.workerId}] Cannot extend lock for account ${accountId} - not owned by this worker`);
            return false;

        } catch (error) {
            console.error(`[${this.workerId}] Error extending lock for account ${accountId}:`, error);
            return false;
        }
    }

    async disconnect() {
        if (this.ownsRedisInstance && this.redis.status !== 'end') {
            await this.redis.quit();
        }
    }
}
