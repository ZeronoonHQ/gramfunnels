// PM2 Configuration for Brain EC2
// Runs: API server, Orchestrator, Job routing
// Does NOT run: Browser automation (Playwright/Puppeteer)

module.exports = {
    apps: [
        {
            name: 'api-server',
            script: 'server.js',
            exec_mode: 'fork',
            instances: 1,
            node_args: '--max-old-space-size=4096',
            env: {
                NODE_ENV: 'production',
                PORT: 3000,
                NODE_TYPE: 'brain',
                WORKER_REGISTRY_ENABLED: 'true',
                DISTRIBUTED_MODE: 'true'
            },
            error_file: './logs/api-server-error.log',
            out_file: './logs/api-server-out.log',
            log_file: './logs/api-server-combined.log',
            time: true,
            autorestart: true,
            max_restarts: 10,
            min_uptime: '10s',
            kill_timeout: 5000,
            restart_delay: 4000
        },
        {
            name: 'orchestrator',
            script: 'orchestrator.js',
            exec_mode: 'fork',
            instances: 1,
            node_args: '--max-old-space-size=2048',
            env: {
                NODE_ENV: 'production',
                PORT: 3002,
                NODE_TYPE: 'brain',
                WORKER_REGISTRY_ENABLED: 'true',
                DISTRIBUTED_MODE: 'true'
            },
            error_file: './logs/orchestrator-error.log',
            out_file: './logs/orchestrator-out.log',
            log_file: './logs/orchestrator-combined.log',
            time: true,
            autorestart: true,
            max_restarts: 10,
            min_uptime: '10s',
            kill_timeout: 5000,
            restart_delay: 4000
        },
        {
            name: 'messageWorker',
            script: 'src/workers/index.js',
            exec_mode: 'fork',
            instances: 1,
            node_args: '--max-old-space-size=2048',
            env: {
                NODE_ENV: 'production',
                REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379',
                NODE_TYPE: 'brain',
                DISTRIBUTED_MODE: 'true'
            },
            error_file: './logs/messageWorker-error.log',
            out_file: './logs/messageWorker-out.log',
            log_file: './logs/messageWorker-combined.log',
            time: true,
            autorestart: true,
            max_restarts: 10,
            min_uptime: '10s',
            kill_timeout: 5000,
            restart_delay: 4000
        },
        {
            name: 'brain-registry',
            script: 'src/services/distributed/brainInit.js',
            exec_mode: 'fork',
            instances: 1,
            node_args: '--max-old-space-size=1024',
            env: {
                NODE_ENV: 'production',
                NODE_TYPE: 'brain',
                WORKER_ID: process.env.WORKER_ID || 'brain-1',
                WORKER_REGISTRY_ENABLED: 'true',
                DISTRIBUTED_MODE: 'true'
            },
            error_file: './logs/brain-registry-error.log',
            out_file: './logs/brain-registry-out.log',
            log_file: './logs/brain-registry-combined.log',
            time: true,
            autorestart: true,
            max_restarts: 10,
            min_uptime: '10s'
        }
    ]
};
