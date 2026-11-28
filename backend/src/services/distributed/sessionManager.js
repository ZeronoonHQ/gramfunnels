// src/services/distributed/sessionManager.js - Session distribution and affinity management

import { supabase } from '../../config/supabase.js';
import workerRegistry from './workerRegistry.js';

/**
 * SessionManager handles session affinity and distribution across workers
 * Ensures same account always routes to same worker for faster session reuse
 */
class SessionManager {
    constructor() {
        this.sessionLockTimeout = 300000; // 5 minutes
    }

    /**
     * Assign session to worker (or get existing assignment)
     * Implements session affinity: same account = same worker
     * @param {string} accountId - Social account UUID
     * @param {string} platformId - Platform identifier (e.g., 'twitter')
     * @param {string} sessionDir - Session directory path
     * @returns {Promise<Object>} Worker session assignment
     */
    async assignSessionToWorker(accountId, platformId, sessionDir) {
        try {
            console.log(`[SessionManager] Assigning session for account ${accountId} (${platformId})`);

            // Check if session already assigned to a worker
            const { data: existingSession, error: fetchError } = await supabase
                .from('worker_sessions')
                .select('*, worker_nodes(*)')
                .eq('account_id', accountId)
                .eq('platform_id', platformId)
                .eq('is_active', true)
                .maybeSingle();

            if (fetchError && fetchError.code !== 'PGRST116') { // PGRST116 = not found
                throw new Error(`Failed to check existing session: ${fetchError.message}`);
            }

            // If session exists and worker is still active, return it
            if (existingSession && existingSession.worker_nodes?.status === 'active') {
                console.log(`[SessionManager] Session already assigned to worker ${existingSession.worker_id}`);

                // Update last_used_at
                await supabase
                    .from('worker_sessions')
                    .update({ last_used_at: new Date().toISOString() })
                    .eq('id', existingSession.id);

                return existingSession;
            }

            // If session exists but worker is offline, mark session inactive
            if (existingSession && existingSession.worker_nodes?.status !== 'active') {
                console.log(`[SessionManager] Existing session's worker is offline, reassigning...`);
                await supabase
                    .from('worker_sessions')
                    .update({ is_active: false })
                    .eq('id', existingSession.id);
            }

            // Find available worker
            const worker = await workerRegistry.getAvailableWorker({
                platforms: [platformId]
            });

            if (!worker) {
                throw new Error('No available workers found');
            }

            console.log(`[SessionManager] Assigning new session to worker ${worker.worker_id}`);

            // Create new session assignment
            const { data: newSession, error: insertError } = await supabase
                .from('worker_sessions')
                .insert({
                    worker_id: worker.worker_id,
                    account_id: accountId,
                    platform_id: platformId,
                    session_dir: sessionDir,
                    is_active: true,
                    last_used_at: new Date().toISOString()
                })
                .select('*, worker_nodes(*)')
                .single();

            if (insertError) {
                throw new Error(`Failed to create session assignment: ${insertError.message}`);
            }

            return newSession;

        } catch (error) {
            console.error('[SessionManager] Failed to assign session:', error);
            throw error;
        }
    }

    /**
     * Get worker assigned to an account's session
     * @param {string} accountId - Social account UUID
     * @param {string} platformId - Platform identifier
     * @returns {Promise<Object|null>} Worker assignment or null
     */
    async getSessionWorker(accountId, platformId) {
        try {
            const { data: session, error } = await supabase
                .from('worker_sessions')
                .select('*, worker_nodes(*)')
                .eq('account_id', accountId)
                .eq('platform_id', platformId)
                .eq('is_active', true)
                .maybeSingle();

            if (error && error.code !== 'PGRST116') {
                throw new Error(`Failed to get session worker: ${error.message}`);
            }

            // Return null if no session or worker is offline
            if (!session || session.worker_nodes?.status !== 'active') {
                return null;
            }

            return session;

        } catch (error) {
            console.error('[SessionManager] Failed to get session worker:', error);
            throw error;
        }
    }

    /**
     * Lock a session for exclusive use by a job
     * Prevents concurrent access to the same browser session
     * @param {string} accountId - Social account UUID
     * @param {string} platformId - Platform identifier
     * @param {string} jobId - Job ID acquiring the lock
     * @returns {Promise<boolean>} True if lock acquired, false if already locked
     */
    async lockSession(accountId, platformId, jobId) {
        try {
            console.log(`[SessionManager] Acquiring lock for account ${accountId} by job ${jobId}`);

            // Check if session exists
            const { data: session, error: fetchError } = await supabase
                .from('worker_sessions')
                .select('*')
                .eq('account_id', accountId)
                .eq('platform_id', platformId)
                .eq('is_active', true)
                .maybeSingle();

            if (fetchError && fetchError.code !== 'PGRST116') {
                throw new Error(`Failed to check session lock: ${fetchError.message}`);
            }

            if (!session) {
                console.warn(`[SessionManager] No active session found for account ${accountId}`);
                return false;
            }

            // Check if already locked
            if (session.locked_by_job_id) {
                const lockAge = Date.now() - new Date(session.locked_at).getTime();

                // If lock is stale (older than timeout), break it
                if (lockAge > this.sessionLockTimeout) {
                    console.log(`[SessionManager] Breaking stale lock (${lockAge}ms old)`);
                } else {
                    console.log(`[SessionManager] Session already locked by job ${session.locked_by_job_id}`);
                    return false;
                }
            }

            // Acquire lock
            const { error: updateError } = await supabase
                .from('worker_sessions')
                .update({
                    locked_by_job_id: jobId,
                    locked_at: new Date().toISOString()
                })
                .eq('id', session.id)
                .is('locked_by_job_id', null); // Only lock if not already locked (race condition protection)

            if (updateError) {
                throw new Error(`Failed to acquire session lock: ${updateError.message}`);
            }

            console.log(`[SessionManager] Lock acquired for account ${accountId}`);
            return true;

        } catch (error) {
            console.error('[SessionManager] Failed to lock session:', error);
            throw error;
        }
    }

    /**
     * Unlock a session after job completion
     * @param {string} accountId - Social account UUID
     * @param {string} platformId - Platform identifier
     * @param {string} jobId - Job ID releasing the lock
     * @returns {Promise<void>}
     */
    async unlockSession(accountId, platformId, jobId) {
        try {
            console.log(`[SessionManager] Releasing lock for account ${accountId} by job ${jobId}`);

            const { error } = await supabase
                .from('worker_sessions')
                .update({
                    locked_by_job_id: null,
                    locked_at: null,
                    last_used_at: new Date().toISOString()
                })
                .eq('account_id', accountId)
                .eq('platform_id', platformId)
                .eq('locked_by_job_id', jobId); // Only unlock if locked by this job

            if (error) {
                throw new Error(`Failed to unlock session: ${error.message}`);
            }

            console.log(`[SessionManager] Lock released for account ${accountId}`);

        } catch (error) {
            console.error('[SessionManager] Failed to unlock session:', error);
            throw error;
        }
    }

    /**
     * Force unlock a session (admin operation)
     * @param {string} accountId - Social account UUID
     * @param {string} platformId - Platform identifier
     * @returns {Promise<void>}
     */
    async forceUnlockSession(accountId, platformId) {
        try {
            console.log(`[SessionManager] Force unlocking session for account ${accountId}`);

            const { error } = await supabase
                .from('worker_sessions')
                .update({
                    locked_by_job_id: null,
                    locked_at: null
                })
                .eq('account_id', accountId)
                .eq('platform_id', platformId);

            if (error) {
                throw new Error(`Failed to force unlock session: ${error.message}`);
            }

            console.log(`[SessionManager] Session force unlocked for account ${accountId}`);

        } catch (error) {
            console.error('[SessionManager] Failed to force unlock session:', error);
            throw error;
        }
    }

    /**
     * Redistribute sessions from one worker to another
     * Used when a worker goes offline
     * @param {string} fromWorkerId - Worker ID to move sessions from
     * @param {string} toWorkerId - Worker ID to move sessions to (optional - will find best worker)
     * @returns {Promise<number>} Number of sessions redistributed
     */
    async redistributeSessions(fromWorkerId, toWorkerId = null) {
        try {
            console.log(`[SessionManager] Redistributing sessions from worker ${fromWorkerId}`);

            // Get all sessions from source worker
            const { data: sessions, error: fetchError } = await supabase
                .from('worker_sessions')
                .select('*')
                .eq('worker_id', fromWorkerId)
                .eq('is_active', true);

            if (fetchError) {
                throw new Error(`Failed to fetch sessions: ${fetchError.message}`);
            }

            if (!sessions || sessions.length === 0) {
                console.log(`[SessionManager] No sessions to redistribute from worker ${fromWorkerId}`);
                return 0;
            }

            console.log(`[SessionManager] Found ${sessions.length} sessions to redistribute`);

            let redistributedCount = 0;

            for (const session of sessions) {
                try {
                    // Find target worker
                    let targetWorker;
                    if (toWorkerId) {
                        targetWorker = await workerRegistry.getWorker(toWorkerId);
                    } else {
                        targetWorker = await workerRegistry.getAvailableWorker({
                            platforms: [session.platform_id]
                        });
                    }

                    if (!targetWorker) {
                        console.warn(`[SessionManager] No target worker available for session ${session.id}`);
                        // Mark session as inactive instead
                        await supabase
                            .from('worker_sessions')
                            .update({ is_active: false })
                            .eq('id', session.id);
                        continue;
                    }

                    // Update session to new worker
                    const { error: updateError } = await supabase
                        .from('worker_sessions')
                        .update({
                            worker_id: targetWorker.worker_id,
                            locked_by_job_id: null,
                            locked_at: null,
                            last_used_at: new Date().toISOString()
                        })
                        .eq('id', session.id);

                    if (updateError) {
                        console.error(`[SessionManager] Failed to redistribute session ${session.id}:`, updateError);
                        continue;
                    }

                    redistributedCount++;
                    console.log(`[SessionManager] Redistributed session ${session.id} to worker ${targetWorker.worker_id}`);

                } catch (error) {
                    console.error(`[SessionManager] Error redistributing session ${session.id}:`, error);
                }
            }

            console.log(`[SessionManager] Redistributed ${redistributedCount}/${sessions.length} sessions`);
            return redistributedCount;

        } catch (error) {
            console.error('[SessionManager] Failed to redistribute sessions:', error);
            throw error;
        }
    }

    /**
     * Deactivate session (mark as inactive)
     * @param {string} accountId - Social account UUID
     * @param {string} platformId - Platform identifier
     * @returns {Promise<void>}
     */
    async deactivateSession(accountId, platformId) {
        try {
            console.log(`[SessionManager] Deactivating session for account ${accountId}`);

            const { error } = await supabase
                .from('worker_sessions')
                .update({
                    is_active: false,
                    locked_by_job_id: null,
                    locked_at: null
                })
                .eq('account_id', accountId)
                .eq('platform_id', platformId);

            if (error) {
                throw new Error(`Failed to deactivate session: ${error.message}`);
            }

            console.log(`[SessionManager] Session deactivated for account ${accountId}`);

        } catch (error) {
            console.error('[SessionManager] Failed to deactivate session:', error);
            throw error;
        }
    }

    /**
     * Get all sessions for a worker
     * @param {string} workerId - Worker ID
     * @returns {Promise<Array>} Worker sessions
     */
    async getWorkerSessions(workerId) {
        try {
            const { data: sessions, error } = await supabase
                .from('worker_sessions')
                .select('*, social_accounts(username, platform)')
                .eq('worker_id', workerId)
                .eq('is_active', true)
                .order('last_used_at', { ascending: false });

            if (error) {
                throw new Error(`Failed to get worker sessions: ${error.message}`);
            }

            return sessions || [];

        } catch (error) {
            console.error(`[SessionManager] Failed to get sessions for worker ${workerId}:`, error);
            throw error;
        }
    }

    /**
     * Clean up stale locks (older than timeout)
     * Should be run periodically
     * @returns {Promise<number>} Number of stale locks cleaned
     */
    async cleanupStaleLocks() {
        try {
            const staleThreshold = new Date(Date.now() - this.sessionLockTimeout);

            const { data: staleLocks, error: fetchError } = await supabase
                .from('worker_sessions')
                .select('*')
                .not('locked_by_job_id', 'is', null)
                .lt('locked_at', staleThreshold.toISOString());

            if (fetchError) {
                throw new Error(`Failed to fetch stale locks: ${fetchError.message}`);
            }

            if (!staleLocks || staleLocks.length === 0) {
                return 0;
            }

            console.log(`[SessionManager] Found ${staleLocks.length} stale locks to clean`);

            const { error: updateError } = await supabase
                .from('worker_sessions')
                .update({
                    locked_by_job_id: null,
                    locked_at: null
                })
                .not('locked_by_job_id', 'is', null)
                .lt('locked_at', staleThreshold.toISOString());

            if (updateError) {
                throw new Error(`Failed to clean stale locks: ${updateError.message}`);
            }

            console.log(`[SessionManager] Cleaned ${staleLocks.length} stale locks`);
            return staleLocks.length;

        } catch (error) {
            console.error('[SessionManager] Failed to clean stale locks:', error);
            throw error;
        }
    }

    /**
     * Get session statistics
     * @returns {Promise<Object>} Session statistics
     */
    async getSessionStats() {
        try {
            const { data: stats, error } = await supabase
                .from('worker_sessions')
                .select('worker_id, is_active, locked_by_job_id');

            if (error) {
                throw new Error(`Failed to get session stats: ${error.message}`);
            }

            const totalSessions = stats.length;
            const activeSessions = stats.filter(s => s.is_active).length;
            const lockedSessions = stats.filter(s => s.locked_by_job_id !== null).length;
            const inactiveSessions = stats.filter(s => !s.is_active).length;

            // Count sessions per worker
            const sessionsByWorker = {};
            stats.forEach(s => {
                if (!sessionsByWorker[s.worker_id]) {
                    sessionsByWorker[s.worker_id] = 0;
                }
                if (s.is_active) {
                    sessionsByWorker[s.worker_id]++;
                }
            });

            return {
                total: totalSessions,
                active: activeSessions,
                locked: lockedSessions,
                inactive: inactiveSessions,
                by_worker: sessionsByWorker
            };

        } catch (error) {
            console.error('[SessionManager] Failed to get session stats:', error);
            throw error;
        }
    }
}

// Export singleton instance
const sessionManager = new SessionManager();
export default sessionManager;
