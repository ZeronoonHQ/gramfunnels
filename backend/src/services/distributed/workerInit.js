// src/services/distributed/workerInit.js - Worker EC2 initialization and registration

import workerRegistry from './workerRegistry.js';
import os from 'os';

/**
 * Initialize Worker EC2 node
 * Registers itself in the worker registry and starts heartbeat
 */
async function initializeWorker() {
    try {
        console.log('='.repeat(60));
        console.log('WORKER EC2 INITIALIZATION');
        console.log('='.repeat(60));

        const workerId = process.env.WORKER_ID || `worker-${os.hostname()}`;
        const nodeType = 'worker';
        const maxConcurrentJobs = parseInt(process.env.MAX_CONCURRENT_JOBS) || 3;

        // Determine worker capabilities
        const capabilities = {
            scraping: true,
            dm: true,
            platforms: ['twitter'], // Can be extended to support Instagram, etc.
            browserAutomation: true,
            playwright: true,
            puppeteer: true
        };

        console.log(`[WorkerInit] Registering Worker node: ${workerId}`);
        console.log(`[WorkerInit] Max concurrent jobs: ${maxConcurrentJobs}`);
        console.log(`[WorkerInit] Capabilities:`, JSON.stringify(capabilities, null, 2));

        // Register worker node
        await workerRegistry.registerWorker({
            workerId,
            nodeType,
            capabilities,
            maxConcurrentJobs
        });

        console.log(`[WorkerInit] ✓ Worker ${workerId} registered successfully`);
        console.log(`[WorkerInit] ✓ Heartbeat started`);

        // Display system info
        displaySystemInfo();

        // Setup graceful shutdown handlers
        setupShutdownHandlers(workerId);

        // Health check endpoint (optional)
        startHealthCheckServer();

        console.log('[WorkerInit] ✓ Worker initialization complete');
        console.log('='.repeat(60));

    } catch (error) {
        console.error('[WorkerInit] Failed to initialize Worker:', error);
        process.exit(1);
    }
}

/**
 * Display system information
 */
function displaySystemInfo() {
    const totalMemMB = Math.round(os.totalmem() / 1024 / 1024);
    const freeMemMB = Math.round(os.freemem() / 1024 / 1024);
    const usedMemMB = totalMemMB - freeMemMB;
    const cpuCount = os.cpus().length;

    console.log('\n[WorkerInit] System Information:');
    console.log(`  Hostname: ${os.hostname()}`);
    console.log(`  Platform: ${os.platform()} ${os.arch()}`);
    console.log(`  CPUs: ${cpuCount} cores`);
    console.log(`  Total Memory: ${totalMemMB} MB`);
    console.log(`  Used Memory: ${usedMemMB} MB (${Math.round((usedMemMB / totalMemMB) * 100)}%)`);
    console.log(`  Free Memory: ${freeMemMB} MB`);
    console.log('');
}

/**
 * Start simple health check server
 */
function startHealthCheckServer() {
    const http = require('http');
    const port = process.env.HEALTH_CHECK_PORT || 3003;

    const server = http.createServer(async (req, res) => {
        if (req.url === '/health') {
            try {
                // Get worker status from registry
                const workerId = process.env.WORKER_ID || `worker-${os.hostname()}`;
                const worker = await workerRegistry.getWorker(workerId);

                const health = {
                    status: 'healthy',
                    workerId,
                    uptime: process.uptime(),
                    memoryUsage: process.memoryUsage(),
                    systemInfo: {
                        cpuUsage: workerRegistry.getCpuUsage(),
                        memoryUsageMB: workerRegistry.getMemoryUsageMB(),
                        hostname: os.hostname()
                    },
                    workerInfo: worker || null,
                    timestamp: new Date().toISOString()
                };

                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify(health, null, 2));

            } catch (error) {
                res.writeHead(500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ status: 'unhealthy', error: error.message }));
            }
        } else {
            res.writeHead(404);
            res.end('Not Found');
        }
    });

    server.listen(port, () => {
        console.log(`[WorkerInit] Health check server listening on port ${port}`);
    });
}

/**
 * Setup graceful shutdown handlers
 */
function setupShutdownHandlers(workerId) {
    const shutdown = async (signal) => {
        console.log(`\n[WorkerInit] Received ${signal}, shutting down gracefully...`);

        try {
            // Stop heartbeat
            workerRegistry.stopHeartbeat();
            console.log('[WorkerInit] ✓ Heartbeat stopped');

            // Unregister from worker registry (marks as offline)
            await workerRegistry.unregisterWorker(workerId);
            console.log('[WorkerInit] ✓ Unregistered from worker registry');

            // Give containerWorker time to finish current jobs
            console.log('[WorkerInit] Waiting 10s for active jobs to complete...');
            await new Promise(resolve => setTimeout(resolve, 10000));

            process.exit(0);
        } catch (error) {
            console.error('[WorkerInit] Error during shutdown:', error);
            process.exit(1);
        }
    };

    // Handle various shutdown signals
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGUSR2', () => shutdown('SIGUSR2')); // PM2 reload

    // Handle uncaught errors
    process.on('uncaughtException', async (error) => {
        console.error('[WorkerInit] Uncaught exception:', error);
        await shutdown('UNCAUGHT_EXCEPTION');
    });

    process.on('unhandledRejection', async (reason, promise) => {
        console.error('[WorkerInit] Unhandled rejection at:', promise, 'reason:', reason);
        // Don't exit on unhandled rejections, just log them
    });
}

/**
 * Update active jobs count periodically
 */
async function startJobCountUpdater(workerId) {
    setInterval(async () => {
        try {
            // This will be called by containerWorker when jobs start/complete
            // For now, just ensure heartbeat is updating
        } catch (error) {
            console.error('[WorkerInit] Error updating job count:', error);
        }
    }, 30000); // Every 30 seconds
}

// Start initialization
initializeWorker();
