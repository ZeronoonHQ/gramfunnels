module.exports = {
    apps: [
        {
            name: 'orchestrator',
            script: 'orchestrator.js',
            exec_mode: 'fork',
            instances: 1,
            node_args: '--max-old-space-size=2048',
            env: {
                NODE_ENV: 'production',
                PORT: 3000
            },
            error_file: './logs/orchestrator-error.log',
            out_file: './logs/orchestrator-out.log',
            log_file: './logs/orchestrator-combined.log',
            time: true,
            autorestart: true,
            max_restarts: 10,
            min_uptime: '10s'
        },
        {
            name: 'containerWorker',
            script: 'src/services/multiPlatform/containerWorker.js',
            exec_mode: 'fork',
            instances: 1,
            node_args: '--max-old-space-size=4096',
            env: {
                NODE_ENV: 'production',
                WORKER_PORT: 3001,
                DM_CONCURRENCY: 1,
                MESSAGE_CONCURRENCY: 2,
                SCRAPING_CONCURRENCY: 1
            },
            error_file: './logs/containerWorker-error.log',
            out_file: './logs/containerWorker-out.log',
            log_file: './logs/containerWorker-combined.log',
            time: true,
            autorestart: true,
            max_restarts: 10,
            min_uptime: '10s'
        },
        {
            name: 'messageWorker',
            script: 'src/workers/index.js',
            exec_mode: 'fork',
            instances: 1,
            node_args: '--max-old-space-size=2048',
            env: {
                NODE_ENV: 'production',
                REDIS_URL: 'redis://localhost:6379'
            },
            error_file: './logs/messageWorker-error.log',
            out_file: './logs/messageWorker-out.log',
            log_file: './logs/messageWorker-combined.log',
            time: true,
            autorestart: true,
            max_restarts: 10,
            min_uptime: '10s'
        }
    ]
};

