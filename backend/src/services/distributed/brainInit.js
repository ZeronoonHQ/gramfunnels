// src/services/distributed/brainInit.js - Brain EC2 initialization and registration

import workerRegistry from './workerRegistry.js';
import sessionManager from './sessionManager.js';

/**
 * Initialize Brain EC2 node
 * Registers itself in the worker registry and starts monitoring
 */
async function initializeBrain() {
    try {
        console.log('='.repeat(60));
        console.log('BRAIN EC2 INITIALIZATION');
        console.log('='.repeat(60));

        const workerId = process.env.WORKER_ID || 'brain-1';
        const nodeType = 'brain';

        // Register brain node
        console.log(`[BrainInit] Registering Brain node: ${workerId}`);

        await workerRegistry.registerWorker({
            workerId,
            nodeType,
            capabilities: {
                scraping: false, // Brain doesn't run Playwright
                dm: false,       // Brain doesn't run Playwright
                platforms: [],
                orchestration: true,
                api: true
            },
            maxConcurrentJobs: 0 // Brain doesn't process jobs directly
        });

        console.log(`[BrainInit] ✓ Brain ${workerId} registered successfully`);

        // Start offline worker monitoring
        startOfflineWorkerMonitoring();

        // Start stale lock cleanup
        startStaleLockCleanup();

        // Graceful shutdown handler
        setupShutdownHandlers(workerId);

        console.log('[BrainInit] ✓ Brain initialization complete');
        console.log('='.repeat(60));

    } catch (error) {
        console.error('[BrainInit] Failed to initialize Brain:', error);
        process.exit(1);
    }
}

/**
 * Monitor for offline workers and mark them
 */
function startOfflineWorkerMonitoring() {
    console.log('[BrainInit] Starting offline worker monitoring (every 60s)');

    setInterval(async () => {
        try {
            const offlineWorkers = await workerRegistry.checkOfflineWorkers();

            if (offlineWorkers.length > 0) {
                console.log(`[BrainInit] Marked ${offlineWorkers.length} workers as offline:`,
                    offlineWorkers.map(w => w.worker_id));

                // Redistribute sessions from offline workers
                for (const worker of offlineWorkers) {
                    const redistributed = await sessionManager.redistributeSessions(worker.worker_id);
                    console.log(`[BrainInit] Redistributed ${redistributed} sessions from ${worker.worker_id}`);
                }
            }

        } catch (error) {
            console.error('[BrainInit] Error checking offline workers:', error);
        }
    }, 60000); // Every 60 seconds
}

/**
 * Clean up stale session locks
 */
function startStaleLockCleanup() {
    console.log('[BrainInit] Starting stale lock cleanup (every 5 minutes)');

    setInterval(async () => {
        try {
            const cleanedCount = await sessionManager.cleanupStaleLocks();

            if (cleanedCount > 0) {
                console.log(`[BrainInit] Cleaned ${cleanedCount} stale session locks`);
            }

        } catch (error) {
            console.error('[BrainInit] Error cleaning stale locks:', error);
        }
    }, 5 * 60 * 1000); // Every 5 minutes
}

/**
 * Setup graceful shutdown handlers
 */
function setupShutdownHandlers(workerId) {
    const shutdown = async (signal) => {
        console.log(`\n[BrainInit] Received ${signal}, shutting down gracefully...`);

        try {
            // Unregister from worker registry
            await workerRegistry.unregisterWorker(workerId);
            console.log('[BrainInit] ✓ Unregistered from worker registry');

            process.exit(0);
        } catch (error) {
            console.error('[BrainInit] Error during shutdown:', error);
            process.exit(1);
        }
    };

    // Handle various shutdown signals
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGUSR2', () => shutdown('SIGUSR2')); // PM2 reload

    // Handle uncaught errors
    process.on('uncaughtException', async (error) => {
        console.error('[BrainInit] Uncaught exception:', error);
        await shutdown('UNCAUGHT_EXCEPTION');
    });

    process.on('unhandledRejection', async (reason, promise) => {
        console.error('[BrainInit] Unhandled rejection at:', promise, 'reason:', reason);
        // Don't exit on unhandled rejections, just log them
    });
}

// Start initialization
initializeBrain();
