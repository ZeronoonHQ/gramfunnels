// src/services/distributed/workerRegistry.js - Worker node registration and health tracking

import { supabase } from '../../config/supabase.js';
import os from 'os';

/**
 * WorkerRegistry manages worker node registration, heartbeat monitoring, and health tracking
 * Supports distributed architecture with Brain EC2 (orchestration) and Worker EC2s (Playwright execution)
 */
class WorkerRegistry {
    constructor() {
        this.localWorkerId = null;
        this.heartbeatInterval = null;
        this.heartbeatIntervalMs = 30000; // 30 seconds
        this.offlineThresholdMs = 90000; // 90 seconds (3 missed heartbeats)
    }

    /**
     * Register a worker node in the database and start heartbeat
     * @param {Object} workerInfo - Worker configuration
     * @param {string} workerInfo.workerId - Unique worker ID (e.g., 'brain-1', 'worker-1')
     * @param {string} workerInfo.nodeType - 'brain' or 'worker'
     * @param {Object} workerInfo.capabilities - Worker capabilities
     * @param {number} workerInfo.maxConcurrentJobs - Max concurrent jobs
     * @returns {Promise<Object>} Registered worker data
     */
    async registerWorker(workerInfo) {
        try {
            const {
                workerId,
                nodeType,
                capabilities = { scraping: true, dm: true, platforms: ['twitter'] },
                maxConcurrentJobs = 3
            } = workerInfo;

            console.log(`[WorkerRegistry] Registering worker: ${workerId} (${nodeType})`);

            const hostname = os.hostname();
            const networkInterfaces = os.networkInterfaces();

            // Get first non-internal IPv4 address
            let ipAddress = null;
            for (const interfaceName in networkInterfaces) {
                const addresses = networkInterfaces[interfaceName];
                for (const addr of addresses) {
                    if (addr.family === 'IPv4' && !addr.internal) {
                        ipAddress = addr.address;
                        break;
                    }
                }
                if (ipAddress) break;
            }

            // Upsert worker (update if exists, insert if not)
            const { data: worker, error } = await supabase
                .from('worker_nodes')
                .upsert({
                    worker_id: workerId,
                    node_type: nodeType,
                    hostname: hostname,
                    ip_address: ipAddress,
                    capabilities: capabilities,
                    max_concurrent_jobs: maxConcurrentJobs,
                    status: 'active',
                    last_heartbeat_at: new Date().toISOString(),
                    cpu_usage: this.getCpuUsage(),
                    memory_usage_mb: this.getMemoryUsageMB(),
                    active_jobs: 0
                }, {
                    onConflict: 'worker_id'
                })
                .select()
                .single();

            if (error) {
                throw new Error(`Failed to register worker: ${error.message}`);
            }

            this.localWorkerId = workerId;

            // Start heartbeat
            await this.startHeartbeat();

            console.log(`[WorkerRegistry] Worker ${workerId} registered successfully`);
            return worker;

        } catch (error) {
            console.error('[WorkerRegistry] Registration failed:', error);
            throw error;
        }
    }

    /**
     * Start heartbeat interval to update worker health
     * @returns {Promise<void>}
     */
    async startHeartbeat() {
        if (this.heartbeatInterval) {
            clearInterval(this.heartbeatInterval);
        }

        console.log(`[WorkerRegistry] Starting heartbeat for ${this.localWorkerId} (every ${this.heartbeatIntervalMs}ms)`);

        this.heartbeatInterval = setInterval(async () => {
            try {
                await this.updateHeartbeat(this.localWorkerId, {
                    cpu_usage: this.getCpuUsage(),
                    memory_usage_mb: this.getMemoryUsageMB()
                });
            } catch (error) {
                console.error('[WorkerRegistry] Heartbeat failed:', error);
            }
        }, this.heartbeatIntervalMs);

        // Send initial heartbeat immediately
        await this.updateHeartbeat(this.localWorkerId, {
            cpu_usage: this.getCpuUsage(),
            memory_usage_mb: this.getMemoryUsageMB()
        });
    }

    /**
     * Update worker heartbeat and health metrics
     * @param {string} workerId - Worker ID
     * @param {Object} metrics - Health metrics
     * @param {number} metrics.cpu_usage - CPU usage percentage
     * @param {number} metrics.memory_usage_mb - Memory usage in MB
     * @param {number} metrics.active_jobs - Current active jobs count
     * @returns {Promise<Object>} Updated worker data
     */
    async updateHeartbeat(workerId, metrics = {}) {
        try {
            const updateData = {
                last_heartbeat_at: new Date().toISOString(),
                cpu_usage: metrics.cpu_usage,
                memory_usage_mb: metrics.memory_usage_mb
            };

            // Only update active_jobs if provided
            if (metrics.active_jobs !== undefined) {
                updateData.active_jobs = metrics.active_jobs;
            }

            // Determine status based on metrics
            if (metrics.cpu_usage > 90 || metrics.memory_usage_mb > 7000) {
                updateData.status = 'degraded';
            } else {
                updateData.status = 'active';
            }

            const { data: worker, error } = await supabase
                .from('worker_nodes')
                .update(updateData)
                .eq('worker_id', workerId)
                .select()
                .single();

            if (error) {
                throw new Error(`Failed to update heartbeat: ${error.message}`);
            }

            return worker;

        } catch (error) {
            console.error(`[WorkerRegistry] Failed to update heartbeat for ${workerId}:`, error);
            throw error;
        }
    }

    /**
     * Get available worker with required capabilities
     * Finds least-loaded active worker
     * @param {Object} requiredCapabilities - Required capabilities (e.g., {scraping: true, platforms: ['twitter']})
     * @returns {Promise<Object|null>} Available worker or null
     */
    async getAvailableWorker(requiredCapabilities = {}) {
        try {
            // Get all active workers
            const { data: workers, error } = await supabase
                .from('worker_nodes')
                .select('*')
                .eq('status', 'active')
                .eq('node_type', 'worker') // Only get worker nodes, not brain
                .order('active_jobs', { ascending: true }); // Least loaded first

            if (error) {
                throw new Error(`Failed to get available workers: ${error.message}`);
            }

            if (!workers || workers.length === 0) {
                console.warn('[WorkerRegistry] No active workers available');
                return null;
            }

            // Filter by capabilities if specified
            let availableWorkers = workers;
            if (Object.keys(requiredCapabilities).length > 0) {
                availableWorkers = workers.filter(worker => {
                    const caps = worker.capabilities || {};

                    // Check each required capability
                    for (const [key, value] of Object.entries(requiredCapabilities)) {
                        if (key === 'platforms') {
                            // Check if worker supports required platform
                            const workerPlatforms = caps.platforms || [];
                            if (!value.some(p => workerPlatforms.includes(p))) {
                                return false;
                            }
                        } else if (caps[key] !== value) {
                            return false;
                        }
                    }

                    return true;
                });
            }

            if (availableWorkers.length === 0) {
                console.warn('[WorkerRegistry] No workers with required capabilities:', requiredCapabilities);
                return null;
            }

            // Return least-loaded worker that's not at max capacity
            const worker = availableWorkers.find(w => w.active_jobs < w.max_concurrent_jobs);

            if (!worker) {
                console.warn('[WorkerRegistry] All workers at max capacity');
                return availableWorkers[0]; // Return least loaded even if at capacity
            }

            return worker;

        } catch (error) {
            console.error('[WorkerRegistry] Failed to get available worker:', error);
            throw error;
        }
    }

    /**
     * Get worker by ID
     * @param {string} workerId - Worker ID
     * @returns {Promise<Object|null>} Worker data or null
     */
    async getWorker(workerId) {
        try {
            const { data: worker, error } = await supabase
                .from('worker_nodes')
                .select('*')
                .eq('worker_id', workerId)
                .single();

            if (error && error.code !== 'PGRST116') { // PGRST116 = not found
                throw new Error(`Failed to get worker: ${error.message}`);
            }

            return worker || null;

        } catch (error) {
            console.error(`[WorkerRegistry] Failed to get worker ${workerId}:`, error);
            throw error;
        }
    }

    /**
     * Mark worker as offline and handle job reassignment
     * @param {string} workerId - Worker ID to mark offline
     * @returns {Promise<void>}
     */
    async markWorkerOffline(workerId) {
        try {
            console.log(`[WorkerRegistry] Marking worker ${workerId} as offline`);

            // Update worker status
            await supabase
                .from('worker_nodes')
                .update({
                    status: 'offline',
                    last_heartbeat_at: new Date().toISOString()
                })
                .eq('worker_id', workerId);

            // Mark all sessions from this worker as inactive
            await supabase
                .from('worker_sessions')
                .update({
                    is_active: false,
                    locked_by_job_id: null,
                    locked_at: null
                })
                .eq('worker_id', workerId);

            console.log(`[WorkerRegistry] Worker ${workerId} marked offline, sessions deactivated`);

        } catch (error) {
            console.error(`[WorkerRegistry] Failed to mark worker ${workerId} offline:`, error);
            throw error;
        }
    }

    /**
     * Check for offline workers (missed heartbeats) and mark them
     * Should be run periodically by Brain EC2
     * @returns {Promise<Array>} Array of workers marked offline
     */
    async checkOfflineWorkers() {
        try {
            const offlineThreshold = new Date(Date.now() - this.offlineThresholdMs);

            const { data: staleWorkers, error } = await supabase
                .from('worker_nodes')
                .select('*')
                .eq('status', 'active')
                .lt('last_heartbeat_at', offlineThreshold.toISOString());

            if (error) {
                throw new Error(`Failed to check offline workers: ${error.message}`);
            }

            if (!staleWorkers || staleWorkers.length === 0) {
                return [];
            }

            console.log(`[WorkerRegistry] Found ${staleWorkers.length} workers with stale heartbeats`);

            // Mark each as offline
            const offlineWorkers = [];
            for (const worker of staleWorkers) {
                await this.markWorkerOffline(worker.worker_id);
                offlineWorkers.push(worker);
            }

            return offlineWorkers;

        } catch (error) {
            console.error('[WorkerRegistry] Failed to check offline workers:', error);
            throw error;
        }
    }

    /**
     * Increment active jobs count for a worker
     * @param {string} workerId - Worker ID
     * @returns {Promise<void>}
     */
    async incrementActiveJobs(workerId) {
        try {
            await supabase.rpc('increment_worker_active_jobs', {
                p_worker_id: workerId
            });
        } catch (error) {
            // If RPC doesn't exist, fall back to manual increment
            const worker = await this.getWorker(workerId);
            if (worker) {
                await supabase
                    .from('worker_nodes')
                    .update({ active_jobs: (worker.active_jobs || 0) + 1 })
                    .eq('worker_id', workerId);
            }
        }
    }

    /**
     * Decrement active jobs count for a worker
     * @param {string} workerId - Worker ID
     * @returns {Promise<void>}
     */
    async decrementActiveJobs(workerId) {
        try {
            await supabase.rpc('decrement_worker_active_jobs', {
                p_worker_id: workerId
            });
        } catch (error) {
            // If RPC doesn't exist, fall back to manual decrement
            const worker = await this.getWorker(workerId);
            if (worker) {
                await supabase
                    .from('worker_nodes')
                    .update({ active_jobs: Math.max(0, (worker.active_jobs || 0) - 1) })
                    .eq('worker_id', workerId);
            }
        }
    }

    /**
     * Stop heartbeat interval (cleanup on shutdown)
     * @returns {void}
     */
    stopHeartbeat() {
        if (this.heartbeatInterval) {
            console.log(`[WorkerRegistry] Stopping heartbeat for ${this.localWorkerId}`);
            clearInterval(this.heartbeatInterval);
            this.heartbeatInterval = null;
        }
    }

    /**
     * Unregister worker and cleanup
     * @param {string} workerId - Worker ID (optional, uses local if not provided)
     * @returns {Promise<void>}
     */
    async unregisterWorker(workerId = null) {
        const targetWorkerId = workerId || this.localWorkerId;

        if (!targetWorkerId) {
            console.warn('[WorkerRegistry] No worker ID to unregister');
            return;
        }

        try {
            console.log(`[WorkerRegistry] Unregistering worker ${targetWorkerId}`);

            this.stopHeartbeat();
            await this.markWorkerOffline(targetWorkerId);

            console.log(`[WorkerRegistry] Worker ${targetWorkerId} unregistered`);

        } catch (error) {
            console.error(`[WorkerRegistry] Failed to unregister worker ${targetWorkerId}:`, error);
            throw error;
        }
    }

    /**
     * Get current CPU usage percentage
     * @returns {number} CPU usage (0-100)
     */
    getCpuUsage() {
        const cpus = os.cpus();
        let totalIdle = 0;
        let totalTick = 0;

        cpus.forEach(cpu => {
            for (const type in cpu.times) {
                totalTick += cpu.times[type];
            }
            totalIdle += cpu.times.idle;
        });

        const idle = totalIdle / cpus.length;
        const total = totalTick / cpus.length;
        const usage = 100 - ~~(100 * idle / total);

        return usage;
    }

    /**
     * Get current memory usage in MB
     * @returns {number} Memory usage in MB
     */
    getMemoryUsageMB() {
        const totalMem = os.totalmem();
        const freeMem = os.freemem();
        const usedMem = totalMem - freeMem;
        const usedMemMB = Math.round(usedMem / 1024 / 1024);

        return usedMemMB;
    }

    /**
     * Get all workers with their status
     * @returns {Promise<Array>} All workers
     */
    async getAllWorkers() {
        try {
            const { data: workers, error } = await supabase
                .from('worker_nodes')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) {
                throw new Error(`Failed to get all workers: ${error.message}`);
            }

            return workers || [];

        } catch (error) {
            console.error('[WorkerRegistry] Failed to get all workers:', error);
            throw error;
        }
    }
}

// Export singleton instance
const workerRegistry = new WorkerRegistry();
export default workerRegistry;
