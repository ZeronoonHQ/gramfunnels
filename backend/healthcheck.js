// Health check script for containerized workers
import http from 'http';
import { ContainerSessionManager } from './src/services/multiPlatform/containerSessionManager.js';

async function healthCheck() {
    try {
        // Check if worker service is running
        const options = {
            hostname: 'localhost',
            port: process.env.WORKER_PORT || 3001,
            path: '/health',
            method: 'GET',
            timeout: 5000
        };

        const response = await new Promise((resolve, reject) => {
            const req = http.request(options, (res) => {
                let data = '';
                
                res.on('data', (chunk) => {
                    data += chunk;
                });
                
                res.on('end', () => {
                    if (res.statusCode === 200) {
                        try {
                            const healthData = JSON.parse(data);
                            resolve(healthData);
                        } catch (parseError) {
                            reject(new Error(`Failed to parse health response: ${parseError.message}`));
                        }
                    } else {
                        reject(new Error(`Health check failed with status ${res.statusCode}: ${data}`));
                    }
                });
            });

            req.on('timeout', () => {
                req.destroy();
                reject(new Error('Health check timeout'));
            });

            req.on('error', (error) => {
                reject(error);
            });

            req.setTimeout(5000);
            req.end();
        });

        // Additional health checks
        const healthChecks = await performAdditionalChecks();

        // Combine results
        const overallHealth = {
            status: 'healthy',
            timestamp: new Date().toISOString(),
            worker: response,
            additionalChecks: healthChecks,
            uptime: process.uptime(),
            memory: process.memoryUsage()
        };

        // Check if any critical health checks failed
        const criticalFailures = healthChecks.filter(check => 
            check.critical && !check.healthy
        );

        if (criticalFailures.length > 0) {
            overallHealth.status = 'unhealthy';
            overallHealth.criticalFailures = criticalFailures;
        }

        console.log(`Health check result: ${overallHealth.status}`);
        
        if (overallHealth.status === 'healthy') {
            process.exit(0); // Success
        } else {
            console.error('Health check failed:', JSON.stringify(overallHealth, null, 2));
            process.exit(1); // Failure
        }

    } catch (error) {
        console.error('Health check error:', error.message);
        process.exit(1); // Failure
    }
}

async function performAdditionalChecks() {
    const checks = [];

    // Check Chrome executable
    checks.push(await checkChromeExecutable());

    // Check session directory access
    checks.push(await checkSessionDirectory());

    // Check memory usage
    checks.push(checkMemoryUsage());

    // Check disk space
    checks.push(await checkDiskSpace());

    return checks;
}

async function checkChromeExecutable() {
    const { spawn } = await import('child_process');
    
    return new Promise((resolve) => {
        const chromePath = process.env.PUPPETEER_EXECUTABLE_PATH || '/usr/bin/google-chrome-stable';
        
        const chrome = spawn(chromePath, ['--version'], { 
            timeout: 5000,
            stdio: 'pipe'
        });

        let output = '';
        chrome.stdout.on('data', (data) => {
            output += data.toString();
        });

        chrome.on('close', (code) => {
            const healthy = code === 0 && output.includes('Google Chrome');
            resolve({
                name: 'chrome_executable',
                healthy,
                critical: true,
                details: healthy ? { version: output.trim() } : { error: `Exit code: ${code}`, output }
            });
        });

        chrome.on('error', (error) => {
            resolve({
                name: 'chrome_executable',
                healthy: false,
                critical: true,
                details: { error: error.message }
            });
        });

        setTimeout(() => {
            chrome.kill();
            resolve({
                name: 'chrome_executable',
                healthy: false,
                critical: true,
                details: { error: 'Chrome version check timeout' }
            });
        }, 5000);
    });
}

async function checkSessionDirectory() {
    try {
        const fs = await import('fs/promises');
        const path = await import('path');
        
        const sessionPath = process.env.SHARED_SESSION_PATH || '/app/shared-sessions';
        
        // Check if directory exists and is writable
        await fs.access(sessionPath, fs.constants.F_OK | fs.constants.W_OK);
        
        // Try to create a test file
        const testFile = path.join(sessionPath, `health-check-${Date.now()}.tmp`);
        await fs.writeFile(testFile, 'test');
        await fs.unlink(testFile);

        return {
            name: 'session_directory',
            healthy: true,
            critical: true,
            details: { path: sessionPath, writable: true }
        };

    } catch (error) {
        return {
            name: 'session_directory',
            healthy: false,
            critical: true,
            details: { error: error.message }
        };
    }
}

function checkMemoryUsage() {
    const memUsage = process.memoryUsage();
    const totalMemMB = memUsage.rss / 1024 / 1024;
    const heapUsedMB = memUsage.heapUsed / 1024 / 1024;
    const heapTotalMB = memUsage.heapTotal / 1024 / 1024;

    // Consider unhealthy if using more than 2GB RSS or heap usage > 80% of total
    const memoryHealthy = totalMemMB < 2048 && (heapUsedMB / heapTotalMB) < 0.8;

    return {
        name: 'memory_usage',
        healthy: memoryHealthy,
        critical: false,
        details: {
            rss: `${totalMemMB.toFixed(2)}MB`,
            heapUsed: `${heapUsedMB.toFixed(2)}MB`,
            heapTotal: `${heapTotalMB.toFixed(2)}MB`,
            heapUsagePercent: `${((heapUsedMB / heapTotalMB) * 100).toFixed(1)}%`
        }
    };
}

async function checkDiskSpace() {
    try {
        const { spawn } = await import('child_process');

        return new Promise((resolve) => {
            const df = spawn('df', ['-h', process.env.SHARED_SESSION_PATH || '/app/shared-sessions']);
            
            let output = '';
            df.stdout.on('data', (data) => {
                output += data.toString();
            });

            df.on('close', (code) => {
                if (code === 0) {
                    const lines = output.trim().split('\n');
                    if (lines.length > 1) {
                        const usage = lines[1].split(/\s+/);
                        const usagePercent = usage[4] ? parseInt(usage[4].replace('%', '')) : 0;
                        const available = usage[3];

                        // Consider unhealthy if disk usage > 90%
                        const diskHealthy = usagePercent < 90;

                        resolve({
                            name: 'disk_space',
                            healthy: diskHealthy,
                            critical: false,
                            details: {
                                usagePercent: `${usagePercent}%`,
                                available: available,
                                path: process.env.SHARED_SESSION_PATH || '/app/shared-sessions'
                            }
                        });
                    } else {
                        resolve({
                            name: 'disk_space',
                            healthy: false,
                            critical: false,
                            details: { error: 'Could not parse df output', output }
                        });
                    }
                } else {
                    resolve({
                        name: 'disk_space',
                        healthy: false,
                        critical: false,
                        details: { error: `df command failed with code ${code}` }
                    });
                }
            });

            df.on('error', (error) => {
                resolve({
                    name: 'disk_space',
                    healthy: false,
                    critical: false,
                    details: { error: error.message }
                });
            });

            setTimeout(() => {
                df.kill();
                resolve({
                    name: 'disk_space',
                    healthy: false,
                    critical: false,
                    details: { error: 'df command timeout' }
                });
            }, 5000);
        });

    } catch (error) {
        return {
            name: 'disk_space',
            healthy: false,
            critical: false,
            details: { error: error.message }
        };
    }
}

// Run health check if this script is executed directly
if (process.argv[1].endsWith('healthcheck.js')) {
    healthCheck();
}

export { healthCheck, performAdditionalChecks };