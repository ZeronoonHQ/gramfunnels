// src/services/twitter/auth.js - Twitter/X authentication using cookies
// MIGRATED TO PLAYWRIGHT - No longer uses browserManager

import { supabase } from '../../config/supabase.js';
import { proxyManager } from '../multiPlatform/proxyManager.js';
import { proxyRotation } from '../proxy/autoRotation.js';
import { chromium } from 'playwright';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'default-encryption-key-32-chars!!';

export class TwitterAuth {
    constructor() {
        // Create screenshots directory if it doesn't exist
        this.screenshotDir = path.join(process.cwd(), 'debug-screenshots');
        if (!fs.existsSync(this.screenshotDir)) {
            fs.mkdirSync(this.screenshotDir, { recursive: true });
        }
    }

    encrypt(text) {
        if (!text) return null;
        const iv = crypto.randomBytes(16);
        const cipher = crypto.createCipheriv(
            'aes-256-cbc',
            Buffer.from(ENCRYPTION_KEY.padEnd(32, '0').slice(0, 32), 'utf-8'),
            iv
        );
        let encrypted = cipher.update(text);
        encrypted = Buffer.concat([encrypted, cipher.final()]);
        return iv.toString('hex') + ':' + encrypted.toString('hex');
    }

    decrypt(text) {
        if (!text) return null;
        try {
            const parts = text.split(':');
            const iv = Buffer.from(parts.shift(), 'hex');
            const encryptedText = Buffer.from(parts.join(':'), 'hex');
            const decipher = crypto.createDecipheriv(
                'aes-256-cbc',
                Buffer.from(ENCRYPTION_KEY.padEnd(32, '0').slice(0, 32), 'utf-8'),
                iv
            );
            let decrypted = decipher.update(encryptedText);
            decrypted = Buffer.concat([decrypted, decipher.final()]);
            return decrypted.toString();
        } catch (error) {
            console.error('Decryption error:', error);
            return null;
        }
    }

    // Take screenshot for debugging
    async takeScreenshot(page, name) {
        try {
            const timestamp = Date.now();
            const filename = path.join(this.screenshotDir, `twitter-${name}-${timestamp}.png`);
            await page.screenshot({
                path: filename,
                fullPage: true
            });
            console.log(`Twitter screenshot saved: ${filename}`);
            return filename;
        } catch (error) {
            console.error('Failed to take screenshot:', error);
        }
    }

    // Human-like random delay
    async randomDelay(min, max) {
        const delay = Math.floor(Math.random() * (max - min + 1)) + min;
        return new Promise(resolve => setTimeout(resolve, delay));
    }

    // Mask sensitive proxy URL information for logging
    maskProxyUrl(proxyUrl) {
        if (!proxyUrl) return 'none';
        try {
            const url = new URL(proxyUrl);
            if (url.username) {
                return `${url.protocol}//${url.username}:***@${url.hostname}:${url.port}`;
            }
            return `${url.protocol}//${url.hostname}:${url.port}`;
        } catch {
            return 'invalid-url';
        }
    }

    // Validate cookie format for Twitter
    validateCookies(cookiesString) {
        try {
            let cookies;
            
            // Try to parse as JSON first
            if (cookiesString.trim().startsWith('[') || cookiesString.trim().startsWith('{')) {
                cookies = JSON.parse(cookiesString);
            } else {
                // Try to parse as cookie string format
                const cookieLines = cookiesString.split('\n').filter(line => line.trim());
                cookies = [];
                
                for (const line of cookieLines) {
                    if (line.includes('twitter.com') || line.includes('x.com')) {
                        const parts = line.split('\t');
                        if (parts.length >= 7) {
                            cookies.push({
                                name: parts[5],
                                value: parts[6],
                                domain: parts[0],
                                path: parts[2],
                                secure: parts[3] === 'TRUE',
                                httpOnly: parts[4] === 'TRUE',
                                expires: parts[4] !== '0' ? parseInt(parts[4]) * 1000 : undefined
                            });
                        }
                    }
                }
            }

            // Ensure it's an array
            if (!Array.isArray(cookies)) {
                if (typeof cookies === 'object' && cookies !== null) {
                    // Convert single cookie object to array
                    cookies = [cookies];
                } else {
                    throw new Error('Cookies must be an array or valid cookie string');
                }
            }

            // Validate required Twitter cookies
            const requiredCookies = ['auth_token', 'ct0']; // Essential Twitter cookies
            const cookieNames = cookies.map(c => c.name);
            const missingCookies = requiredCookies.filter(name => !cookieNames.includes(name));
            
            if (missingCookies.length > 0) {
                console.warn(`Warning: Missing important cookies: ${missingCookies.join(', ')}`);
            }

            // Ensure all cookies have required properties
            const validatedCookies = cookies.map(cookie => {
                // Normalize expiration timestamp (support both 'expires' and 'expirationDate')
                const expirationTime = cookie.expires || cookie.expirationDate;

                return {
                    name: cookie.name || '',
                    value: cookie.value || '',
                    domain: cookie.domain || '.x.com',
                    path: cookie.path || '/',
                    secure: cookie.secure !== undefined ? cookie.secure : true,
                    httpOnly: cookie.httpOnly !== undefined ? cookie.httpOnly : false,
                    expires: expirationTime,
                    expirationDate: expirationTime
                };
            }).filter(cookie => cookie.name && cookie.value);

            if (validatedCookies.length === 0) {
                throw new Error('No valid cookies found');
            }

            return {
                success: true,
                cookies: validatedCookies,
                count: validatedCookies.length
            };

        } catch (error) {
            return {
                success: false,
                error: `Cookie validation failed: ${error.message}`,
                details: 'Please ensure cookies are in JSON format or valid cookie export format'
            };
        }
    }

    // Check if logged in to Twitter (PLAYWRIGHT VERSION)
    async checkIfLoggedIn(page) {
        try {
            // Wait for page to fully load
            await page.waitForSelector('body', { timeout: 5000, state: 'visible' });
            await this.randomDelay(1000, 2000);

            // Check if we're on the login page first (immediate disqualifier)
            const url = page.url();
            if (url.includes('login') || url.includes('signin') || url.includes('oauth')) {
                console.log('On login page - not logged in');
                return false;
            }

            // Check for actual error pages (not just CSS containing error styles)
            const pageState = await page.evaluate(() => {
                const bodyText = document.body?.textContent?.trim() || '';
                const hasMinimalContent = bodyText.length < 100; // Very little content
                const hasOnlyXLogo = document.querySelector('svg') && bodyText.length < 50;

                // Look for visible error messages only (not in CSS or scripts)
                const visibleText = Array.from(document.querySelectorAll('body *'))
                    .filter(el => {
                        const style = window.getComputedStyle(el);
                        return style.display !== 'none' &&
                               style.visibility !== 'hidden' &&
                               el.tagName !== 'STYLE' &&
                               el.tagName !== 'SCRIPT';
                    })
                    .map(el => el.textContent)
                    .join(' ')
                    .toLowerCase();

                // Check for specific error types for better classification
                const hasRateLimitError = visibleText.includes('rate limit') ||
                                        visibleText.includes('too many requests') ||
                                        (visibleText.includes('please wait') && visibleText.length < 1000);

                const hasNetworkError = (visibleText.includes('network error') ||
                                      visibleText.includes('connection error') ||
                                      visibleText.includes('something went wrong')) &&
                                      visibleText.length < 1000; // Ensure it's an actual error page, not just content

                const hasAuthError = visibleText.includes('unauthorized') ||
                                   visibleText.includes('forbidden') ||
                                   (visibleText.includes('please log in') && visibleText.length < 1000);

                const hasSuspensionError = visibleText.includes('account suspended') ||
                                         visibleText.includes('suspended account');

                const hasGenericError = document.querySelector('[data-testid="error-detail"]') !== null ||
                                      (visibleText.includes('page not found') && visibleText.length < 1000);

                const hasActualError = hasRateLimitError || hasNetworkError || hasAuthError ||
                                     hasSuspensionError || hasGenericError;

                return {
                    bodyLength: bodyText.length,
                    hasMinimalContent,
                    hasOnlyXLogo,
                    hasActualError,
                    errorType: hasRateLimitError ? 'RATE_LIMIT' :
                              hasNetworkError ? 'NETWORK' :
                              hasAuthError ? 'AUTH' :
                              hasSuspensionError ? 'SUSPENSION' :
                              hasGenericError ? 'GENERIC' : 'NONE',
                    errorDetails: {
                        hasRateLimitError,
                        hasNetworkError,
                        hasAuthError,
                        hasSuspensionError,
                        hasGenericError
                    },
                    visibleTextLength: visibleText.length,
                    bodyText: bodyText.substring(0, 200)
                };
            });

            console.log('Page state analysis:', pageState);

            // Only reject if we have minimal content OR actual error messages
            if (pageState.hasMinimalContent || pageState.hasOnlyXLogo || pageState.hasActualError) {
                console.log('Page appears to be in loading/error state - not logged in');
                return false;
            }

            // Now check for actual logged-in indicators (ALL must be present for valid session)
            const authChecks = await page.evaluate(() => {
                const bodyText = document.body?.textContent || '';

                // Check for Twitter's main UI elements that only appear when logged in
                const hasNavigation = document.querySelector('[data-testid="SideNav_NewTweet_Button"]') !== null ||
                                    document.querySelector('[data-testid="primaryColumn"]') !== null ||
                                    document.querySelector('[aria-label="Home timeline"]') !== null ||
                                    document.querySelector('[data-testid="AppTabBar_Home_Link"]') !== null;

                // User profile menu is the most reliable logged-in indicator
                // Must be the actual account switcher button, not just any profile element
                const hasUserProfile = document.querySelector('[data-testid="SideNav_AccountSwitcher_Button"]') !== null;

                const hasMainContent = document.querySelector('[role="main"]') !== null;

                const hasRichContent = bodyText.length > 500; // Substantial content

                // Check for logged-out indicators (these should NOT be present)
                // Check for Apple/Google signup buttons (definitive logged-out indicators)
                const hasSignupButton = document.querySelector('[data-testid="apple_sign_in_button"]') !== null ||
                                       document.querySelector('[data-testid="google_sign_in_button"]') !== null ||
                                       document.querySelector('[data-testid="signup_button"]') !== null;

                // Check for login-related links or buttons
                const visibleText = bodyText.toLowerCase();
                const hasLoginPrompt = document.querySelector('[data-testid="login"]') !== null ||
                                      document.querySelector('[href="/i/flow/login"]') !== null ||
                                      document.querySelector('[href*="/login"]') !== null ||
                                      // Text-based checks as backup
                                      (visibleText.includes('sign up with apple')) ||
                                      (visibleText.includes('create account') && visibleText.includes('sign up'));

                return {
                    hasNavigation,
                    hasUserProfile,
                    hasMainContent,
                    hasRichContent,
                    hasSignupButton,
                    hasLoginPrompt,
                    bodyLength: bodyText.length
                };
            });

            console.log('Authentication validation checks:', authChecks);

            // Check for logout indicators first (immediate disqualifiers)
            if (authChecks.hasSignupButton || authChecks.hasLoginPrompt) {
                console.log('❌ Authentication validation failed - LOGGED OUT');
                console.log(`   Reasons: hasSignupButton=${authChecks.hasSignupButton}, hasLoginPrompt=${authChecks.hasLoginPrompt}`);
                return false;
            }

            // MUST have user profile indicator (account menu/switcher) - this is the most reliable indicator
            // Also require at least one navigation element and rich content
            const isLoggedIn = authChecks.hasUserProfile &&
                             authChecks.hasNavigation &&
                             authChecks.hasRichContent;

            if (!isLoggedIn) {
                console.log('❌ Authentication validation failed - missing required logged-in indicators');
                console.log(`   hasUserProfile: ${authChecks.hasUserProfile}, hasNavigation: ${authChecks.hasNavigation}, hasRichContent: ${authChecks.hasRichContent}`);
            } else {
                console.log('✅ Authentication validation passed - valid session detected');
            }

            return isLoggedIn;

        } catch (error) {
            console.error('Error checking Twitter login status:', error);
            return false;
        }
    }

    /**
     * Test login with cookies - creates its own browser for testing
     * This method is used for authentication testing in routes where no session manager exists
     * @param {string} accountId - Account ID
     * @param {string} username - Twitter username
     * @param {Array|string} cookies - Cookies array or string
     * @param {string} proxyUrl - Optional proxy URL
     * @param {string} userDataDir - User data directory (optional)
     * @param {string} userId - User ID for proxy assignment (optional)
     * @returns {Promise<Object>} Login result
     */
    async testLoginWithCookies(accountId, username, cookies, proxyUrl = null, userDataDir = null, userId = null) {
        console.log(`[Twitter Auth] Testing cookie login for account: ${username}`);

        let browser = null;
        let context = null;

        try {
            // Launch browser with proxy if provided
            const browserOptions = {
                headless: true,
                args: [
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                    '--disable-blink-features=AutomationControlled'
                ]
            };

            if (proxyUrl) {
                // Parse proxy URL to extract server
                const proxyMatch = proxyUrl.match(/^(?:http:\/\/)?(?:([^:]+):([^@]+)@)?([^:]+):(\d+)$/);
                if (proxyMatch) {
                    const [, username, password, host, port] = proxyMatch;
                    browserOptions.proxy = {
                        server: `http://${host}:${port}`,
                        username: username,
                        password: password
                    };
                    console.log(`[Twitter Auth] Using proxy: ${host}:${port}`);
                }
            }

            browser = await chromium.launch(browserOptions);

            // Create context with user data dir if provided
            const contextOptions = {
                viewport: { width: 1280, height: 720 },
                userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            };

            if (userDataDir) {
                // Ensure the directory exists
                if (!fs.existsSync(userDataDir)) {
                    fs.mkdirSync(userDataDir, { recursive: true });
                }
                contextOptions.storageState = path.join(userDataDir, 'state.json');
            }

            context = await browser.newContext(contextOptions);
            const page = await context.newPage();

            // Call the existing loginWithCookies method
            const result = await this.loginWithCookies(page, accountId, username, cookies, userDataDir);

            return result;

        } catch (error) {
            console.error(`[Twitter Auth] Test login error:`, error.message);
            return {
                success: false,
                error: error.message,
                message: `Cookie test login failed: ${error.message}`
            };
        } finally {
            // Cleanup
            try {
                if (context) await context.close();
                if (browser) await browser.close();
            } catch (cleanupError) {
                console.error('[Twitter Auth] Cleanup error:', cleanupError.message);
            }
        }
    }

    // Login using cookies with retry logic
    /**
     * Login with cookies - PLAYWRIGHT VERSION
     * Note: Browser/page must be created by containerSessionManager before calling
     * @param {Page} page - Playwright page instance
     * @param {string} accountId - Account ID
     * @param {string} username - Twitter username
     * @param {Array|string} cookies - Cookies array or string
     * @param {string} userDataDir - User data directory
     * @returns {Promise<Object>} Login result
     */
    async loginWithCookies(page, accountId, username, cookies, userDataDir = null) {
        console.log(`[Twitter Auth - Playwright] Starting cookie login for account: ${username}`);

        const maxRetries = 2;  // Reduced since browser management is external
        let lastError;

        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
                if (attempt > 1) {
                    console.log(`Cookie login retry attempt ${attempt}/${maxRetries}`);
                    await this.exponentialBackoff(attempt);
                }

                const result = await this.attemptCookieLogin(page, accountId, username, cookies, userDataDir);
                if (result.success) {
                    return result;
                }

                lastError = result.error;
                console.log(`Cookie login attempt ${attempt} failed:`, result.message);

            } catch (error) {
                lastError = error.message;
                console.error(`Cookie login attempt ${attempt} threw error:`, error);

                if (attempt >= maxRetries) {
                    break;
                }
            }
        }

        // Note: Proxy rotation is now handled by containerSessionManager, not here

        return {
            success: false,
            error: 'MAX_RETRIES_EXCEEDED',
            message: `Cookie login failed after ${maxRetries} attempts. Last error: ${lastError}`
        };
    }

    // Exponential backoff delay
    async exponentialBackoff(attempt) {
        const baseDelay = 1000; // 1 second
        const maxDelay = 30000; // 30 seconds
        const delay = Math.min(baseDelay * Math.pow(2, attempt - 1), maxDelay);
        const jitter = Math.random() * 0.3 * delay; // Add up to 30% jitter
        
        const finalDelay = delay + jitter;
        console.log(`Waiting ${Math.round(finalDelay/1000)}s before retry...`);
        await new Promise(resolve => setTimeout(resolve, finalDelay));
    }

    // Attempt single cookie login
    async attemptCookieLogin(page, accountId, username, cookies, userDataDir) {
        try {

            // Check if already logged in from persistent session
            if (userDataDir) {
                try {
                    await page.goto('https://x.com/home', {
                        waitUntil: 'domcontentloaded',
                        timeout: 15000
                    });
                    
                    await this.randomDelay(2000, 3000);
                    
                    const loginStatus = await this.checkIfLoggedIn(page);
                    if (loginStatus) {
                        console.log('Already logged in via persistent session - skipping cookie login');
                        
                        // Refresh session cookies to extend validity
                        await this.refreshSessionCookies(page, accountId);
                        
                        const profileInfo = await this.getProfileInfo(page);
                        return { 
                            success: true, 
                            page,
                            profileInfo,
                            sessionReused: true
                        };
                    }
                } catch (sessionCheckError) {
                    console.log('Session check failed, proceeding with cookie login:', sessionCheckError.message);
                }
            }

            // Note: User agent and viewport are set on context by containerSessionManager
            // No need to set them per-page in Playwright

            // Navigate to Twitter first to establish domain
            console.log('[Playwright Auth] Navigating to Twitter...');

            // Playwright navigation strategies with reduced timeouts for faster failure detection
            const navigationStrategies = [
                { strategy: 'networkidle', timeout: 15000 },  // Reduced from 30s to 15s
                { strategy: 'domcontentloaded', timeout: 10000 },  // Reduced from 20s to 10s
                { strategy: 'load', timeout: 8000 }  // Reduced from 15s to 8s
            ];

            for (const { strategy, timeout } of navigationStrategies) {
                try {
                    console.log(`[Playwright Auth] Attempting navigation with ${strategy} (${timeout}ms timeout)...`);
                    await page.goto('https://x.com/', {
                        waitUntil: strategy,
                        timeout: timeout
                    });
                    console.log(`[Playwright Auth] Navigation succeeded with ${strategy}`);
                    break;
                } catch (navigationError) {
                    console.warn(`[Playwright Auth] Navigation with ${strategy} failed:`, navigationError.message);
                    if (strategy === 'load') {
                        throw new Error(`All navigation strategies failed. Last error: ${navigationError.message}`);
                    }
                }
            }

            await this.randomDelay(2000, 4000);

            // Set cookies with validation - PLAYWRIGHT VERSION
            console.log('[Playwright Auth] Setting Twitter cookies via context.addCookies()...');
            const cookieErrors = [];
            const expiredCookies = [];
            const validCookies = [];

            for (const cookie of cookies) {
                try {
                    // Normalize expiration field (support both 'expires' and 'expirationDate')
                    const expirationTime = cookie.expires || cookie.expirationDate;

                    // Check if cookie is expired first
                    if (expirationTime && expirationTime < Date.now() / 1000) {
                        expiredCookies.push(cookie.name);
                        console.log(`Cookie ${cookie.name} is expired (expires: ${new Date(expirationTime * 1000).toISOString()})`);
                        continue;
                    }

                    // Validate cookie before setting
                    if (!this.validateSingleCookie(cookie)) {
                        console.warn(`[Playwright Auth] Cookie ${cookie.name} failed validation`);
                        cookieErrors.push(`Invalid cookie: ${cookie.name}`);
                        continue;
                    }

                    // Ensure cookie is for Twitter domain
                    let domain = cookie.domain;
                    if (!domain) {
                        domain = '.x.com';
                    }

                    // Support both twitter.com and x.com
                    if (!domain.includes('twitter.com') && !domain.includes('x.com')) {
                        domain = '.x.com';
                    }

                    // Format cookie for Playwright
                    validCookies.push({
                        name: cookie.name,
                        value: cookie.value,
                        domain: domain,
                        path: cookie.path || '/',
                        expires: expirationTime || -1,
                        httpOnly: cookie.httpOnly !== undefined ? cookie.httpOnly : false,
                        secure: cookie.secure !== undefined ? cookie.secure : true,
                        sameSite: cookie.sameSite || 'Lax'
                    });

                } catch (e) {
                    console.log(`Failed to validate cookie ${cookie.name}: ${e.message}`);
                    cookieErrors.push(cookie.name);
                }
            }

            // Set all valid cookies at once via context
            if (validCookies.length > 0) {
                await page.context().addCookies(validCookies);
                console.log(`[Playwright Auth] Set ${validCookies.length}/${cookies.length} cookies via context`);
            }

            if (expiredCookies.length > 0) {
                console.warn(`${expiredCookies.length} cookies are expired: ${expiredCookies.join(', ')}`);
            }

            if (validCookies.length === 0) {
                console.error(`[Playwright Auth] Cookie validation failed:`);
                console.error(`  - Total cookies: ${cookies.length}`);
                console.error(`  - Expired cookies: ${expiredCookies.length} (${expiredCookies.join(', ')})`);
                console.error(`  - Invalid cookies: ${cookieErrors.length} (${cookieErrors.join(', ')})`);

                if (expiredCookies.length === cookies.length) {
                    throw new Error('All cookies are expired - please provide fresh cookies');
                }
                throw new Error(`Failed to set any valid cookies. Expired: ${expiredCookies.length}, Invalid: ${cookieErrors.length}`);
            }

            // Check if critical cookies are present and valid
            const setCookieNames = cookies
                .filter(c => !expiredCookies.includes(c.name) && this.validateSingleCookie(c))
                .map(c => c.name);
            const hasCriticalCookies = setCookieNames.includes('auth_token') && setCookieNames.includes('ct0');

            if (!hasCriticalCookies) {
                throw new Error('Missing critical cookies (auth_token, ct0) - authentication will fail');
            }

            // Navigate to Twitter home to test login with better error handling
            console.log('Navigating to Twitter home...');
            try {
                await page.goto('https://x.com/home', {
                    waitUntil: 'domcontentloaded',
                    timeout: 30000
                });

                // Wait for either login redirect or content to load
                await Promise.race([
                    page.waitForSelector('[data-testid="SideNav_NewTweet_Button"]', { timeout: 10000 }).catch(() => null),
                    page.waitForSelector('[role="main"]', { timeout: 10000 }).catch(() => null),
                    page.waitForNavigation({ timeout: 10000, waitUntil: 'domcontentloaded' }).catch(() => null)
                ]);

            } catch (navigationError) {
                console.warn('Navigation to home failed:', navigationError.message);
                // Don't throw - we'll check the login status regardless
            }

            await this.randomDelay(2000, 3000);
            
            // Take screenshot with error handling
            try {
                await this.takeScreenshot(page, 'cookie-login-attempt');
            } catch (screenshotError) {
                console.warn('Failed to take screenshot during login attempt:', screenshotError.message);
            }

            // Check if logged in
            const loggedIn = await this.checkIfLoggedIn(page);
            
            if (loggedIn) {
                console.log('Successfully logged in to Twitter using cookies');
                
                // Save current cookies to maintain session for future logins
                try {
                    const currentCookies = await page.context().cookies();
                    const filteredCookies = currentCookies.filter(cookie => 
                        cookie.domain.includes('x.com') || cookie.domain.includes('twitter.com')
                    );
                    
                    if (filteredCookies.length > 0) {
                        await supabase
                            .from('social_accounts')
                            .update({
                                cookies: JSON.stringify(filteredCookies),
                                last_cookie_update: new Date().toISOString()
                            })
                            .eq('id', accountId);
                        
                        console.log(`Saved ${filteredCookies.length} cookies for future sessions`);
                    }
                } catch (cookieSaveError) {
                    console.warn('Failed to save cookies:', cookieSaveError.message);
                    // Don't fail the login just because cookie saving failed
                }
                
                // Get user profile info
                const profileInfo = await this.getProfileInfo(page);
                
                return { 
                    success: true, 
                    page,
                    profileInfo
                };
            } else {
                console.log('Cookie login failed - not logged in');
                try {
                    await this.takeScreenshot(page, 'cookie-login-failed');
                } catch (screenshotError) {
                    console.warn('Failed to take screenshot after login failure:', screenshotError.message);
                }
                
                // Check if we're on login page or suspended
                const currentUrl = await page.url();
                if (currentUrl.includes('login') || currentUrl.includes('signin')) {
                    return { success: false, error: 'INVALID_COOKIES', message: 'Cookies expired or invalid' };
                } else if (currentUrl.includes('suspended')) {
                    return { success: false, error: 'ACCOUNT_SUSPENDED', message: 'Account appears to be suspended' };
                } else {
                    return { success: false, error: 'COOKIE_LOGIN_FAILED', message: 'Could not verify login with provided cookies' };
                }
            }

        } catch (error) {
            console.error('Twitter cookie login error:', error);
            
            // Try to take error screenshot, but don't fail if it doesn't work
            if (page) {
                try {
                    await this.takeScreenshot(page, 'cookie-login-error');
                } catch (screenshotError) {
                    console.warn('Failed to take error screenshot:', screenshotError.message);
                }
            }
            
            return { 
                success: false, 
                error: 'LOGIN_ERROR', 
                message: error.message 
            };
        }
    }

    // Get basic profile information
    async getProfileInfo(page) {
        try {
            return await page.evaluate(() => {
                // Try to get profile info from various places on Twitter
                let username = '';
                let displayName = '';
                let followersCount = 0;
                let followingCount = 0;
                let tweetsCount = 0;
                let isVerified = false;

                // Try to get username from URL or profile elements
                const currentUrl = window.location.href;
                const urlMatch = currentUrl.match(/twitter\.com\/([^\/\?]+)/);
                if (urlMatch && urlMatch[1] !== 'home') {
                    username = urlMatch[1];
                }

                // Look for display name and username in navigation or profile sections
                const navElements = document.querySelectorAll('[data-testid*="UserName"], [data-testid*="userCell"]');
                for (const element of navElements) {
                    const text = element.textContent;
                    if (text && text.includes('@')) {
                        const usernameMatch = text.match(/@([^\s]+)/);
                        if (usernameMatch) {
                            username = usernameMatch[1];
                        }
                    }
                }

                // Look for verified badge
                isVerified = document.querySelector('[data-testid="icon-verified"], [aria-label*="Verified"]') !== null;

                return {
                    username: username || 'Unknown',
                    displayName: displayName || 'Unknown',
                    followersCount,
                    followingCount,
                    tweetsCount,
                    isVerified,
                    profilePicture: null,
                    bio: ''
                };
            });
        } catch (error) {
            console.error('Error getting Twitter profile info:', error);
            return {
                username: 'Unknown',
                displayName: 'Unknown',
                followersCount: 0,
                followingCount: 0,
                tweetsCount: 0,
                isVerified: false
            };
        }
    }

    // Test account connection
    async testAccount(accountId, username, cookies, proxyUrl = null, userId = null) {
        console.log(`Testing Twitter account: ${username}`);

        try {
            const loginResult = await this.loginWithCookies(accountId, username, cookies, proxyUrl, null, userId);
            
            if (loginResult.success) {
                // Update account status
                await supabase
                    .from('social_accounts')
                    .update({
                        status: 'active',
                        last_login: new Date().toISOString(),
                        error_message: null,
                        profile_data: loginResult.profileInfo || {}
                    })
                    .eq('id', accountId);

                return {
                    success: true,
                    message: 'Twitter account is working correctly',
                    profileInfo: loginResult.profileInfo
                };
            } else {
                // Update error status
                await supabase
                    .from('social_accounts')
                    .update({
                        status: 'error',
                        error_message: loginResult.error
                    })
                    .eq('id', accountId);

                return loginResult;
            }
        } catch (error) {
            console.error('Error testing Twitter account:', error);
            
            await supabase
                .from('social_accounts')
                .update({
                    status: 'error',
                    error_message: error.message
                })
                .eq('id', accountId);
                
            return {
                success: false,
                error: 'TEST_FAILED',
                message: error.message
            };
        }
    }

    // Validate single cookie
    validateSingleCookie(cookie) {
        if (!cookie || typeof cookie !== 'object') {
            return false;
        }

        // Must have name and value
        if (!cookie.name || !cookie.value) {
            return false;
        }

        // Check for expired cookies (support both 'expires' and 'expirationDate')
        const expirationTime = cookie.expires || cookie.expirationDate;
        if (expirationTime) {
            // Handle both seconds and milliseconds timestamps
            const expirationMs = expirationTime > 10000000000 ? expirationTime : expirationTime * 1000;
            if (expirationMs < Date.now()) {
                console.warn(`Cookie ${cookie.name} is expired`);
                return false;
            }
        }

        return true;
    }

    // Refresh session cookies to extend validity
    async refreshSessionCookies(page, accountId) {
        try {
            console.log('Refreshing session cookies...');

            // Get current cookies
            const currentCookies = await page.context().cookies();
            
            // Filter for important Twitter cookies
            const importantCookies = currentCookies.filter(cookie => 
                ['auth_token', 'ct0', 'sessionid', '_twitter_sess'].includes(cookie.name)
            );
            
            if (importantCookies.length === 0) {
                console.warn('No important cookies found to refresh');
                return;
            }
            
            // Navigate to a Twitter endpoint that updates session cookies
            await page.evaluate(() => {
                // Make a simple request to refresh session
                fetch('/i/api/1.1/account/verify_credentials.json', {
                    credentials: 'same-origin',
                    headers: {
                        'x-requested-with': 'XMLHttpRequest'
                    }
                }).catch(() => {
                    // Ignore errors, just trying to refresh session
                });
            });
            
            await this.randomDelay(1000, 2000);
            console.log('Session cookies refreshed');
            
        } catch (error) {
            console.warn('Failed to refresh session cookies:', error.message);
        }
    }

    // Logout from Twitter
    async logout(page) {
        try {
            // Navigate to logout or just close the session
            console.log('Logging out from Twitter...');
            
            // Clear cookies
            const cookies = await page.cookies();
            if (cookies.length > 0) {
                await page.deleteCookie(...cookies);
            }
            
            return { success: true };
        } catch (error) {
            console.error('Twitter logout error:', error);
            return { success: false, error: error.message };
        }
    }
}

export const twitterAuth = new TwitterAuth();
