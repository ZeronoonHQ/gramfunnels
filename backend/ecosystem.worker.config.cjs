// PM2 Configuration for Worker EC2
// Runs: Bull job processors, Playwright/Puppeteer browser automation
// Does NOT run: API server, Orchestrator

module.exports = {
    apps: [
        {
            name: 'containerWorker',
            script: 'src/services/multiPlatform/containerWorker.js',
            exec_mode: 'fork',
            instances: 1,
            node_args: '--max-old-space-size=8192', // Higher memory for browser automation
            env: {
                NODE_ENV: 'production',
                WORKER_PORT: 3001,

                // Worker configuration
                NODE_TYPE: 'worker',
                WORKER_ID: process.env.WORKER_ID || 'worker-1',
                DISTRIBUTED_MODE: 'true',

                // Brain EC2 connection
                BRAIN_API_URL: process.env.BRAIN_API_URL || 'http://localhost:3000',

                // Job concurrency limits
                DM_CONCURRENCY: process.env.DM_CONCURRENCY || 1,
                MESSAGE_CONCURRENCY: process.env.MESSAGE_CONCURRENCY || 2,
                SCRAPING_CONCURRENCY: process.env.SCRAPING_CONCURRENCY || 1,
                MAX_CONCURRENT_JOBS: process.env.MAX_CONCURRENT_JOBS || 3,

                // Browser settings
                MAX_BROWSERS: process.env.MAX_BROWSERS || 3,
                BROWSER_TIMEOUT: 300000, // 5 minutes

                // Redis connection
                REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379'
            },
            error_file: './logs/containerWorker-error.log',
            out_file: './logs/containerWorker-out.log',
            log_file: './logs/containerWorker-combined.log',
            time: true,
            autorestart: true,
            max_restarts: 10,
            min_uptime: '10s',
            kill_timeout: 30000, // 30s to allow browser cleanup
            restart_delay: 10000, // 10s delay before restart
            max_memory_restart: '8G' // Restart if memory exceeds 8GB
        },
        {
            name: 'worker-registry',
            script: 'src/services/distributed/workerInit.js',
            exec_mode: 'fork',
            instances: 1,
            node_args: '--max-old-space-size=512',
            env: {
                NODE_ENV: 'production',
                NODE_TYPE: 'worker',
                WORKER_ID: process.env.WORKER_ID || 'worker-1',
                BRAIN_API_URL: process.env.BRAIN_API_URL || 'http://localhost:3000',
                MAX_CONCURRENT_JOBS: process.env.MAX_CONCURRENT_JOBS || 3,
                DISTRIBUTED_MODE: 'true',
                REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379'
            },
            error_file: './logs/worker-registry-error.log',
            out_file: './logs/worker-registry-out.log',
            log_file: './logs/worker-registry-combined.log',
            time: true,
            autorestart: true,
            max_restarts: 10,
            min_uptime: '10s'
        }
    ]
};
