import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { chromium } from 'playwright';
import { spawn } from 'child_process';
import { promisify } from 'util';
import { supabase } from '../../config/supabase.js';

export class ContainerSessionManager {
    constructor() {
        // Use local sessions path when running outside of containers
        this.sharedSessionPath = process.env.SHARED_SESSION_PATH || path.join(process.cwd(), 'sessions');
        this.localSessionPath = path.join(process.cwd(), 'sessions');
        this.sessions = new Map(); // sessionId -> session info
        this.browsers = new Map(); // sessionId -> browser instance
        this.browserCreationLocks = new Map(); // sessionId -> Promise (prevents concurrent browser creation)
        this.workerId = process.env.WORKER_ID || 'unknown';

        // Session configuration
        this.sessionConfig = {
            maxAge: 24 * 60 * 60 * 1000, // 24 hours
            cleanupInterval: 60 * 60 * 1000, // 1 hour
            maxSessions: 50
        };
    }

    async initialize() {
        console.log(`[SessionManager-${this.workerId}] Initializing container session manager`);
        
        // Ensure session directories exist
        await this.ensureDirectories();
        
        // Start cleanup scheduler
        this.startCleanupScheduler();
        
        console.log(`[SessionManager-${this.workerId}] Session manager initialized`);
    }

    async ensureDirectories() {
        try {
            console.log(`[SessionManager-${this.workerId}] Creating directories:`);
            console.log(`[SessionManager-${this.workerId}] - sharedSessionPath: ${this.sharedSessionPath}`);
            console.log(`[SessionManager-${this.workerId}] - localSessionPath: ${this.localSessionPath}`);
            await fs.mkdir(this.sharedSessionPath, { recursive: true });
            await fs.mkdir(this.localSessionPath, { recursive: true });
            
            console.log(`[SessionManager-${this.workerId}] Session directories ready`);
        } catch (error) {
            console.error(`[SessionManager-${this.workerId}] Failed to create session directories:`, error);
            throw error;
        }
    }

    generateSessionId(accountId, userId) {
        // Create deterministic session ID based on account and user
        const hash = crypto.createHash('sha256');
        hash.update(`${userId}-${accountId}-${process.env.ENCRYPTION_KEY || 'default'}`);
        return hash.digest('hex').substring(0, 32);
    }

    getSessionPath(sessionId) {
        return path.join(this.sharedSessionPath, `session-${sessionId}`);
    }

    async getOrCreateSession(account, userId) {
        const sessionId = this.generateSessionId(account.id, userId);

        // Check if session already exists in memory
        if (this.sessions.has(sessionId)) {
            const session = this.sessions.get(sessionId);
            session.lastAccessed = new Date();
            return session;
        }

        console.log(`[SessionManager-${this.workerId}] Creating/loading session for account ${account.username}`);

        const sessionPath = this.getSessionPath(sessionId);

        // Create session directory if it doesn't exist
        try {
            await fs.mkdir(sessionPath, { recursive: true });
        } catch (error) {
            console.error(`Failed to create session directory ${sessionPath}:`, error);
        }

        // WEBSHARE INTEGRATION: Assign proxy for this session
        let proxyAssignment = null;
        let proxyUrl = account.proxy_url; // Fallback to account's proxy

        if (!proxyUrl) {
            // Try to get a WebShare proxy assignment
            const { proxyManager } = await import('./proxyManager.js');
            proxyAssignment = await proxyManager.getProxyForAccount(account.id, userId);

            if (proxyAssignment) {
                proxyUrl = proxyAssignment.proxyUrl;
                console.log(`[SessionManager-${this.workerId}] Assigned proxy to session: ${proxyManager.maskProxyUrl(proxyUrl)}`);
            } else {
                console.warn(`[SessionManager-${this.workerId}] No proxy available for session`);
            }
        }

        // Create session object
        const session = {
            sessionId,
            accountId: account.id,
            userId,
            username: account.username,
            platform: account.platforms?.name || 'twitter',
            sessionPath,
            userDataDir: path.join(sessionPath, 'chrome-profile'),
            proxyUrl,
            proxyAssignment, // WEBSHARE: Store proxy assignment for lifecycle management
            authData: account.auth_data,
            createdAt: new Date(),
            lastAccessed: new Date(),
            workerId: this.workerId,
            isActive: true,
            activeOperations: new Set() // Track operation IDs using this session
        };

        // Ensure Chrome profile directory exists (don't clean existing profiles!)
        await fs.mkdir(session.userDataDir, { recursive: true });

        // Store in memory
        this.sessions.set(sessionId, session);

        // Update database with session info
        await this.updateSessionInDatabase(account.id, sessionId, sessionPath);

        console.log(`[SessionManager-${this.workerId}] Session created for ${account.username}: ${sessionId}`);

        return session;
    }

    // Reference counting methods to track active operations per session
    async acquireSessionForOperation(session, operationId) {
        if (!session.activeOperations) {
            session.activeOperations = new Set();
        }
        session.activeOperations.add(operationId);
        session.lastAccessed = new Date();
        console.log(`[SessionManager-${this.workerId}] Operation ${operationId} acquired session ${session.sessionId} (${session.activeOperations.size} active)`);
    }

    async releaseSessionForOperation(session, operationId) {
        if (session.activeOperations) {
            session.activeOperations.delete(operationId);
            console.log(`[SessionManager-${this.workerId}] Operation ${operationId} released session ${session.sessionId} (${session.activeOperations.size} remaining)`);
        }
    }

    isSessionInUse(sessionId) {
        const session = this.sessions.get(sessionId);
        return session && session.activeOperations && session.activeOperations.size > 0;
    }

    async getBrowserForSession(session) {
        if (this.browsers.has(session.sessionId)) {
            const browser = this.browsers.get(session.sessionId);
            try {
                // Test if browser is still alive
                await browser.version();
                console.log(`[SessionManager-${this.workerId}] Reusing existing browser for session ${session.sessionId}`);
                return browser;
            } catch (error) {
                console.log(`[SessionManager-${this.workerId}] Browser for session ${session.sessionId} appears dead, checking for active operations...`);

                // Safety check - don't close if operations are active
                if (this.isSessionInUse(session.sessionId)) {
                    const activeCount = session.activeOperations ? session.activeOperations.size : 0;
                    console.log(`[SessionManager-${this.workerId}] Cannot close dead browser for session ${session.sessionId} - ${activeCount} operation(s) still active. Returning browser anyway.`);
                    return browser;
                }

                console.log(`[SessionManager-${this.workerId}] No active operations, safe to cleanup dead browser for session ${session.sessionId}`);

                // Properly close the dead browser before removing from map
                try {
                    await browser.close();
                } catch (closeError) {
                    console.log(`[SessionManager-${this.workerId}] Failed to close dead browser (expected): ${closeError.message}`);
                }

                this.browsers.delete(session.sessionId);
                this.browserCreationLocks.delete(session.sessionId);
            }
        }

        // Check if browser creation is already in progress for this session
        if (this.browserCreationLocks.has(session.sessionId)) {
            console.log(`[SessionManager-${this.workerId}] Browser creation already in progress for session ${session.sessionId}, waiting...`);
            const existingBrowser = await this.browserCreationLocks.get(session.sessionId);
            console.log(`[SessionManager-${this.workerId}] Browser creation completed, reusing for session ${session.sessionId}`);
            return existingBrowser;
        }

        console.log(`[SessionManager-${this.workerId}] Creating browser for session ${session.sessionId}`);

        // Create a promise for browser creation and store it to prevent concurrent attempts
        const browserCreationPromise = this.launchBrowserWithRetry(session)
            .then(browser => {
                // Store browser and clean up lock
                this.browsers.set(session.sessionId, browser);
                this.browserCreationLocks.delete(session.sessionId);
                return browser;
            })
            .catch(error => {
                // Clean up lock on failure
                this.browserCreationLocks.delete(session.sessionId);
                throw error;
            });

        this.browserCreationLocks.set(session.sessionId, browserCreationPromise);

        return await browserCreationPromise;
    }

    async launchBrowserWithRetry(session, maxRetries = 3) {
        // Playwright only - no conditional logic
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
                console.log(`[SessionManager-${this.workerId}] [Playwright] Browser launch attempt ${attempt}/${maxRetries} for session ${session.sessionId}`);

                // Clean chrome profile before each attempt (except first)
                if (attempt > 1) {
                    // Close and remove any existing browser reference before retry
                    if (this.browsers.has(session.sessionId)) {
                        const existingBrowser = this.browsers.get(session.sessionId);
                        try {
                            console.log(`[SessionManager-${this.workerId}] Closing existing browser before retry attempt ${attempt}`);
                            await existingBrowser.close();
                        } catch (closeError) {
                            console.log(`[SessionManager-${this.workerId}] Failed to close existing browser (expected): ${closeError.message}`);
                        }
                        this.browsers.delete(session.sessionId);
                    }

                    await this.cleanupChromeProfile(session.userDataDir);
                    await fs.mkdir(session.userDataDir, { recursive: true });
                }

                // Launch Playwright browser
                return await this._launchPlaywrightBrowser(session);
            } catch (error) {
                console.error(`[SessionManager-${this.workerId}] Browser launch attempt ${attempt} failed:`, error.message);

                if (error.message.includes('SingletonLock') || error.message.includes('Failed to create a ProcessSingleton')) {
                    console.log(`[SessionManager-${this.workerId}] Detected SingletonLock issue, cleaning up Chrome processes and profile`);

                    // Close any existing browser reference first
                    if (this.browsers.has(session.sessionId)) {
                        const existingBrowser = this.browsers.get(session.sessionId);
                        try {
                            await existingBrowser.close();
                        } catch (closeError) {
                            // Ignore close errors
                        }
                        this.browsers.delete(session.sessionId);
                    }

                    await this.killChromeProcessesForProfile(session.userDataDir);
                    await this.cleanupChromeProfile(session.userDataDir);
                }

                if (attempt === maxRetries) {
                    // Final cleanup before giving up
                    if (this.browsers.has(session.sessionId)) {
                        this.browsers.delete(session.sessionId);
                    }
                    throw new Error(`Failed to launch browser after ${maxRetries} attempts: ${error.message}`);
                }

                // Wait before retry (exponential backoff)
                await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
            }
        }
    }

    async launchBrowser(session) {
        // Chrome launch options for containerized environment
        const chromeOptions = {
            headless: 'new',  // Use new headless mode
            userDataDir: session.userDataDir,
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-accelerated-2d-canvas',
                '--no-first-run',
                '--disable-gpu',
                '--disable-web-security',
                '--disable-features=VizDisplayCompositor',
                '--disable-background-networking',
                '--disable-background-timer-throttling',
                '--disable-renderer-backgrounding',
                '--disable-backgrounding-occluded-windows',
                '--disable-client-side-phishing-detection',
                '--disable-component-extensions-with-background-pages',
                '--disable-default-apps',
                '--disable-extensions',
                '--disable-features=TranslateUI',
                '--disable-hang-monitor',
                '--disable-popup-blocking',
                '--disable-prompt-on-repost',
                '--disable-sync',
                '--metrics-recording-only',
                '--no-default-browser-check',
                '--safebrowsing-disable-auto-update',
                '--password-store=basic',
                '--use-mock-keychain',
                '--disable-blink-features=AutomationControlled',
                '--disable-crash-reporter',
                '--disable-in-process-stack-traces',
                '--disable-logging',
                '--disable-dev-profile',
                '--disable-plugins-discovery',
                '--window-size=1920,1080'
            ]
        };

        // Add proxy configuration if available
        if (session.proxyUrl) {
            try {
                // Import proxy manager to parse proxy URL
                const { proxyManager } = await import('./proxyManager.js');
                const proxyConfig = await proxyManager.getProxyConfig(session.proxyUrl);

                // Use server only in --proxy-server arg (Chrome doesn't support auth in proxy URL)
                chromeOptions.args.push(`--proxy-server=${proxyConfig.server}`);

                // Store auth credentials on session for later use with page.authenticate()
                session.proxyAuth = {
                    username: proxyConfig.username,
                    password: proxyConfig.password
                };

                console.log(`[SessionManager-${this.workerId}] Using proxy for session ${session.sessionId}: ${proxyConfig.server}`);
            } catch (proxyError) {
                console.error(`[SessionManager-${this.workerId}] Failed to configure proxy for session ${session.sessionId}:`, proxyError);
            }
        }

        // Set Chrome executable path in container
        if (process.env.PUPPETEER_EXECUTABLE_PATH) {
            chromeOptions.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
        }

        const browser = await puppeteer.launch(chromeOptions);
        
        // Store browser reference
        this.browsers.set(session.sessionId, browser);

        // Handle browser disconnection
        browser.on('disconnected', () => {
            console.log(`[SessionManager-${this.workerId}] Browser disconnected for session ${session.sessionId}`);
            this.browsers.delete(session.sessionId);
            if (this.sessions.has(session.sessionId)) {
                this.sessions.get(session.sessionId).isActive = false;
            }
        });

        return browser;
    }

    async _launchPlaywrightBrowser(session) {
        // Chrome launch options for Playwright (native)
        // NOTE: We use launchPersistentContext for persistent sessions with userDataDir
        const chromeOptions = {
            // Only set executablePath if explicitly configured (otherwise use Playwright's bundled browser)
            headless: true,  // Playwright uses boolean instead of 'new'
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-accelerated-2d-canvas',
                '--no-first-run',
                '--disable-gpu',
                '--disable-web-security',
                '--disable-features=VizDisplayCompositor',
                '--disable-background-networking',
                '--disable-background-timer-throttling',
                '--disable-renderer-backgrounding',
                '--disable-backgrounding-occluded-windows',
                '--disable-client-side-phishing-detection',
                '--disable-component-extensions-with-background-pages',
                '--disable-default-apps',
                '--disable-extensions',
                '--disable-features=TranslateUI',
                '--disable-hang-monitor',
                '--disable-popup-blocking',
                '--disable-prompt-on-repost',
                '--disable-sync',
                '--metrics-recording-only',
                '--no-default-browser-check',
                '--safebrowsing-disable-auto-update',
                '--password-store=basic',
                '--use-mock-keychain',
                '--disable-blink-features=AutomationControlled',
                '--disable-crash-reporter',
                '--disable-in-process-stack-traces',
                '--disable-logging',
                '--disable-dev-profile',
                '--disable-plugins-discovery',
                '--window-size=1920,1080'
                // NOTE: Do NOT add --user-data-dir here, pass it to launchPersistentContext instead
            ]
        };

        // Add proxy configuration if available
        if (session.proxyUrl) {
            try {
                // Import proxy manager to parse proxy URL
                const { proxyManager } = await import('./proxyManager.js');
                const proxyConfig = await proxyManager.getProxyConfig(session.proxyUrl);

                // Playwright proxy configuration
                chromeOptions.proxy = {
                    server: proxyConfig.server,
                    username: proxyConfig.username,
                    password: proxyConfig.password
                };

                console.log(`[SessionManager-${this.workerId}] [Playwright] Using proxy for session ${session.sessionId}: ${proxyConfig.server}`);
            } catch (proxyError) {
                console.error(`[SessionManager-${this.workerId}] [Playwright] Failed to configure proxy for session ${session.sessionId}:`, proxyError);
            }
        }

        // Only set executablePath if explicitly configured
        // On production (Ubuntu), this should be set to '/usr/bin/google-chrome'
        // On dev (macOS), let Playwright use its bundled Chromium
        if (process.env.PUPPETEER_EXECUTABLE_PATH) {
            chromeOptions.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
            console.log(`[SessionManager-${this.workerId}] [Playwright] Using custom executable: ${chromeOptions.executablePath}`);
        }

        console.log(`[SessionManager-${this.workerId}] [Playwright] Launching persistent context for session ${session.sessionId}`);
        // Use launchPersistentContext instead of launch for persistent sessions
        const context = await chromium.launchPersistentContext(session.userDataDir, chromeOptions);

        // Store context reference (Playwright persistent context acts like a browser)
        this.browsers.set(session.sessionId, context);

        // Store the context on the session for page management
        session._playwrightContext = context;

        // Handle context close
        context.on('close', () => {
            console.log(`[SessionManager-${this.workerId}] [Playwright] Context closed for session ${session.sessionId}`);
            this.browsers.delete(session.sessionId);
            if (this.sessions.has(session.sessionId)) {
                this.sessions.get(session.sessionId).isActive = false;
            }
        });

        return context;
    }

    async _getPlaywrightPage(context, session) {
        // For persistent contexts, we already have a context with pages
        // launchPersistentContext automatically creates a context and a default page

        // Always create a new page to avoid conflicts when multiple operations
        // (e.g., scraping and DM sending) use the same session simultaneously
        const page = await context.newPage();

        return page;
    }

    async getPageForSession(session) {
        const context = await this.getBrowserForSession(session);

        // Playwright persistent context - already has pages
        console.log(`[SessionManager-${this.workerId}] [Playwright] Getting page for session ${session.sessionId}`);
        return await this._getPlaywrightPage(context, session);
    }

    async updateSessionInDatabase(accountId, sessionId, sessionPath) {
        try {
            await supabase
                .from('social_accounts')
                .update({
                    session_id: sessionId,
                    session_path: sessionPath,
                    updated_at: new Date().toISOString()
                })
                .eq('id', accountId);
        } catch (error) {
            console.error(`[SessionManager-${this.workerId}] Failed to update session in database:`, error);
        }
    }

    startCleanupScheduler() {
        setInterval(async () => {
            await this.cleanupInactiveSessions();
        }, this.sessionConfig.cleanupInterval);
    }

    async cleanupInactiveSessions() {
        console.log(`[SessionManager-${this.workerId}] Starting session cleanup`);
        const now = new Date();
        const sessionsToCleanup = [];

        for (const [sessionId, session] of this.sessions.entries()) {
            const age = now - session.lastAccessed;
            if (age > this.sessionConfig.maxAge || !session.isActive) {
                sessionsToCleanup.push(sessionId);
            }
        }

        for (const sessionId of sessionsToCleanup) {
            await this.cleanupSession(sessionId);
        }

        console.log(`[SessionManager-${this.workerId}] Cleaned up ${sessionsToCleanup.length} sessions`);
    }

    async cleanupSession(sessionId) {
        try {
            // Safety check - don't cleanup if operations are active
            if (this.isSessionInUse(sessionId)) {
                const session = this.sessions.get(sessionId);
                const activeCount = session.activeOperations ? session.activeOperations.size : 0;
                console.log(`[SessionManager-${this.workerId}] Cannot cleanup session ${sessionId} - ${activeCount} operation(s) still active`);
                return false;
            }

            console.log(`[SessionManager-${this.workerId}] Cleaning up session ${sessionId}`);

            // Close browser if it exists
            if (this.browsers.has(sessionId)) {
                const browser = this.browsers.get(sessionId);
                try {
                    await browser.close();
                } catch (error) {
                    console.error(`Error closing browser for session ${sessionId}:`, error);
                }
                this.browsers.delete(sessionId);
            }

            // Remove from memory
            this.sessions.delete(sessionId);

            console.log(`[SessionManager-${this.workerId}] Session ${sessionId} cleaned up successfully`);
            return true;
        } catch (error) {
            console.error(`[SessionManager-${this.workerId}] Error cleaning up session ${sessionId}:`, error);
            return false;
        }
    }

    async getSessionSize(sessionPath) {
        try {
            const stats = await fs.stat(sessionPath);
            return stats.size;
        } catch (error) {
            return 0;
        }
    }

    getStats() {
        const sessions = Array.from(this.sessions.values());
        return {
            totalSessions: sessions.length,
            activeSessions: sessions.filter(s => s.isActive).length,
            inactiveSessions: sessions.filter(s => !s.isActive).length,
            activeBrowsers: this.browsers.size,
            workerId: this.workerId,
            sessions: sessions.map(s => ({
                sessionId: s.sessionId,
                accountId: s.accountId,
                username: s.username,
                platform: s.platform,
                lastAccessed: s.lastAccessed,
                isActive: s.isActive,
                createdAt: s.createdAt,
                // Frame health metrics
                frameTracking: s._frameTracker ? {
                    lastFrameCount: s._frameTracker.lastFrameCount,
                    navigationsSinceLastCheck: s._frameTracker.navigationsSinceLastCheck,
                    maxFramesObserved: s._frameTracker.maxFramesObserved
                } : null
            }))
        };
    }

    async cleanup() {
        console.log(`[SessionManager-${this.workerId}] Cleaning up all sessions`);
        
        // Close all browsers
        const closePromises = Array.from(this.browsers.values()).map(async (browser) => {
            try {
                await browser.close();
            } catch (error) {
                console.error('Error closing browser during cleanup:', error);
            }
        });

        await Promise.all(closePromises);

        // Clear maps
        this.browsers.clear();
        this.sessions.clear();

        console.log(`[SessionManager-${this.workerId}] All sessions cleaned up`);
    }

    async cleanupChromeProfile(userDataDir) {
        try {
            console.log(`[SessionManager-${this.workerId}] Cleaning Chrome profile: ${userDataDir}`);
            
            // Kill any Chrome processes using this profile
            await this.killChromeProcessesForProfile(userDataDir);
            
            // Remove lock files and problematic directories
            const lockFiles = [
                path.join(userDataDir, 'SingletonLock'),
                path.join(userDataDir, 'SingletonSocket'),
                path.join(userDataDir, 'SingletonCookie'),
                path.join(userDataDir, 'lockfile')
            ];
            
            for (const lockFile of lockFiles) {
                try {
                    await fs.unlink(lockFile);
                    console.log(`[SessionManager-${this.workerId}] Removed lock file: ${lockFile}`);
                } catch (error) {
                    // Lock file might not exist, which is fine
                }
            }
            
            // Clean up temporary directories that might cause issues
            const problematicDirs = [
                path.join(userDataDir, 'BrowserMetrics'),
                path.join(userDataDir, 'BrowserMetrics-spare.pma'),
                path.join(userDataDir, 'Crashpad'),
                path.join(userDataDir, 'ShaderCache')
            ];
            
            for (const dir of problematicDirs) {
                try {
                    await fs.rm(dir, { recursive: true, force: true });
                    console.log(`[SessionManager-${this.workerId}] Removed problematic directory: ${dir}`);
                } catch (error) {
                    // Directory might not exist, which is fine
                }
            }
            
        } catch (error) {
            console.error(`[SessionManager-${this.workerId}] Error cleaning Chrome profile ${userDataDir}:`, error);
        }
    }

    async killChromeProcessesForProfile(userDataDir) {
        return new Promise((resolve) => {
            try {
                console.log(`[SessionManager-${this.workerId}] Killing Chrome processes for profile: ${userDataDir}`);
                
                // Use pgrep to find Chrome processes with this profile
                const pgrep = spawn('pgrep', ['-f', userDataDir]);
                let pids = '';
                
                pgrep.stdout.on('data', (data) => {
                    pids += data.toString();
                });
                
                pgrep.on('close', async (code) => {
                    if (pids.trim()) {
                        const pidList = pids.trim().split('\n').filter(pid => pid.trim());
                        console.log(`[SessionManager-${this.workerId}] Found Chrome PIDs to kill: ${pidList.join(', ')}`);
                        
                        // Kill each process
                        for (const pid of pidList) {
                            try {
                                process.kill(parseInt(pid), 'SIGTERM');
                                console.log(`[SessionManager-${this.workerId}] Killed Chrome process: ${pid}`);
                            } catch (error) {
                                console.log(`[SessionManager-${this.workerId}] Process ${pid} already terminated`);
                            }
                        }
                        
                        // Wait a bit for processes to terminate gracefully
                        setTimeout(() => {
                            // Force kill any remaining processes
                            for (const pid of pidList) {
                                try {
                                    process.kill(parseInt(pid), 'SIGKILL');
                                } catch (error) {
                                    // Process already terminated, which is what we want
                                }
                            }
                            resolve();
                        }, 2000);
                    } else {
                        console.log(`[SessionManager-${this.workerId}] No Chrome processes found for profile: ${userDataDir}`);
                        resolve();
                    }
                });
                
                pgrep.on('error', (error) => {
                    console.error(`[SessionManager-${this.workerId}] Error finding Chrome processes:`, error);
                    resolve(); // Continue even if pgrep fails
                });
                
            } catch (error) {
                console.error(`[SessionManager-${this.workerId}] Error in killChromeProcessesForProfile:`, error);
                resolve();
            }
        });
    }
}
