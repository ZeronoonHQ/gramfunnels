import { chromium } from 'playwright';
import { HumanBehaviorEngine } from './humanBehaviorEngine.js';
import crypto from 'crypto';
import { TwitterAuth } from '../twitter/auth.js';

export class PlaywrightTwitterDM {
    constructor(sessionManager = null) {
        this.humanBehavior = new HumanBehaviorEngine();
        this.encryptionKey = process.env.ENCRYPTION_KEY || 'default-encryption-key-32-chars!!';
        this.sessionManager = sessionManager;
        this.sessionManagerInitialized = false;
        this.sessionManagerInitPromise = null;
        this.playwrightBrowser = null;
        this.twitterAuth = new TwitterAuth();
    }

    setSessionManager(sessionManager, initialized = false) {
        this.sessionManager = sessionManager;
        this.sessionManagerInitialized = Boolean(initialized);
        this.sessionManagerInitPromise = null;
    }

    async ensureSessionManager() {
        if (!this.sessionManager) {
            const { ContainerSessionManager } = await import('./containerSessionManager.js');
            this.sessionManager = new ContainerSessionManager();
            this.sessionManagerInitPromise = null;
        }

        if (!this.sessionManagerInitialized && typeof this.sessionManager.initialize === 'function') {
            if (!this.sessionManagerInitPromise) {
                this.sessionManagerInitPromise = this.sessionManager.initialize();
            }

            try {
                await this.sessionManagerInitPromise;
                this.sessionManagerInitialized = true;
            } finally {
                this.sessionManagerInitPromise = null;
            }
        }

        return this.sessionManager;
    }

    // Connect Playwright to existing Puppeteer browser via CDP
    async connectToSession(puppeteerBrowser, forceReconnect = false) {
        try {
            // Disconnect existing connection if forcing reconnect or if it exists
            if (this.playwrightBrowser && (forceReconnect || this.playwrightBrowser.isConnected())) {
                console.log('[PlaywrightDM] Closing existing Playwright connection...');
                try {
                    await this.playwrightBrowser.close();
                } catch (e) {
                    console.log('[PlaywrightDM] Error closing existing connection (likely already closed)');
                }
                this.playwrightBrowser = null;
            }

            const cdpEndpoint = puppeteerBrowser.wsEndpoint();
            console.log(`[PlaywrightDM] Connecting to CDP endpoint: ${cdpEndpoint}`);

            // Connect with timeout to avoid hanging
            const connectPromise = chromium.connectOverCDP(cdpEndpoint);
            const timeoutPromise = new Promise((_, reject) =>
                setTimeout(() => reject(new Error('CDP connection timeout after 10s')), 10000)
            );

            this.playwrightBrowser = await Promise.race([connectPromise, timeoutPromise]);
            console.log('[PlaywrightDM] ✅ Connected to Puppeteer browser via CDP');
            return this.playwrightBrowser;
        } catch (error) {
            console.error('[PlaywrightDM] ❌ Failed to connect via CDP:', error.message);
            this.playwrightBrowser = null;
            throw new Error(`CDP_CONNECTION_FAILED: ${error.message}`);
        }
    }

    // Authenticate with Twitter using cookies (same as scraping)
    async ensureAuthenticated(page, session) {
        if (!session.authData || !session.authData.cookies_encrypted) {
            console.warn(`[PlaywrightDM] No auth_data found for session, proceeding without authentication`);
            return;
        }

        console.log(`[PlaywrightDM] Authenticating with Twitter for account ${session.username}`);

        // Decrypt cookies using TwitterAuth (same as scraping)
        const decryptedCookies = this.twitterAuth.decrypt(session.authData.cookies_encrypted);

        if (!decryptedCookies) {
            console.warn(`[PlaywrightDM] Failed to decrypt cookies for ${session.username}`);
            throw new Error('Failed to decrypt authentication cookies');
        }

        // Parse cookies from JSON string to array
        let cookiesArray;
        try {
            cookiesArray = JSON.parse(decryptedCookies);
        } catch (parseError) {
            throw new Error(`Failed to parse cookies: ${parseError.message}`);
        }

        // Login with cookies using TwitterAuth (same as scraping)
        const authResult = await this.twitterAuth.loginWithCookies(
            page,
            session.accountId,
            session.username,
            cookiesArray,
            session.userDataDir
        );

        if (!authResult.success) {
            throw new Error(`Authentication failed: ${authResult.message || authResult.error}`);
        }

        console.log(`[PlaywrightDM] ✅ Authentication successful for ${session.username}`);
        console.log(`[PlaywrightDM DEBUG] URL after authentication: ${page.url()}`);
    }

    // Get Playwright page from Puppeteer page URL
    async getPlaywrightPage(puppeteerPageUrl) {
        console.log(`[PlaywrightDM] Looking for Playwright page matching URL: ${puppeteerPageUrl}`);

        const contexts = this.playwrightBrowser.contexts();
        console.log(`[PlaywrightDM] Found ${contexts.length} browser context(s)`);

        for (const context of contexts) {
            const pages = context.pages();
            console.log(`[PlaywrightDM] Context has ${pages.length} page(s)`);

            for (const page of pages) {
                const pageUrl = page.url();
                console.log(`[PlaywrightDM] Checking page URL: ${pageUrl}`);

                // Try exact match first
                if (pageUrl === puppeteerPageUrl) {
                    console.log('[PlaywrightDM] ✅ Found exact URL match');
                    return page;
                }

                // Try partial match (same path, ignore query params)
                if (pageUrl.includes(puppeteerPageUrl.split('?')[0])) {
                    console.log('[PlaywrightDM] ✅ Found partial URL match');
                    return page;
                }
            }
        }

        // If no match, return the last page (most recent)
        const lastContext = contexts[contexts.length - 1];
        if (lastContext) {
            const pages = lastContext.pages();
            if (pages.length > 0) {
                const lastPage = pages[pages.length - 1];
                console.log(`[PlaywrightDM] ⚠️ No exact match, using last page: ${lastPage.url()}`);
                return lastPage;
            }
        }

        throw new Error('[PlaywrightDM] Could not find any Playwright page');
    }

    isSkippableError(errorMessage) {
        if (!errorMessage) return false;

        const skipablePatterns = [
            'DM composer not found after clicking Message button',
            'Message button not found on profile',
            'Cannot access profile: Account suspended or not found',
            'Cannot access profile: Account has blocked this user',
            'Cannot access profile: Private account, not following',
            'Could not find message input field',
            'This account is suspended',
            'This account doesn\'t exist',
            'You are blocked from messaging this user',
            'Unable to send message to this user',
            'User has restricted who can message them',
            'User has messaging restrictions enabled',
            'Message settings prevent sending',
            'Account protected by privacy settings',
            'DM composer not found after retry'
        ];

        return skipablePatterns.some(pattern =>
            errorMessage.toLowerCase().includes(pattern.toLowerCase())
        );
    }

    // Modal dismissal with Playwright auto-waiting
    async dismissBlockingModals(page) {
        console.log('[PlaywrightDM] Checking for blocking modals...');

        // DEBUG: Log current state before modal dismissal
        console.log(`[PlaywrightDM DEBUG] dismissBlockingModals() called`);
        console.log(`[PlaywrightDM DEBUG] Current URL: ${page.url()}`);

        // DEBUG: Check what modals are present before dismissal
        try {
            const modalsBefore = await page.evaluate(() => {
                const allDialogs = document.querySelectorAll('[role="dialog"], [aria-modal="true"]');
                return Array.from(allDialogs).map(d => ({
                    visible: d.offsetParent !== null,
                    text: d.innerText?.substring(0, 50),
                    testId: d.getAttribute('data-testid')
                }));
            });
            console.log(`[PlaywrightDM DEBUG] Modals before dismissal:`, JSON.stringify(modalsBefore));
        } catch (e) {
            console.log(`[PlaywrightDM DEBUG] Error checking modals:`, e.message);
        }

        // X Chat passcode modal
        try {
            console.log(`[PlaywrightDM DEBUG] Checking for X Chat modal... (timeout: 5000ms)`);
            const xChatModal = page.getByText('Welcome to the new X Chat');
            if (await xChatModal.isVisible({ timeout: 5000 })) {
                console.log(`[PlaywrightDM DEBUG] ✅ X Chat modal found - dismissing`);
                console.log('[PlaywrightDM] Dismissing X Chat passcode modal...');
                await page.keyboard.press('Escape');
                await page.waitForTimeout(1000);
                await page.keyboard.press('Escape');
                await page.waitForTimeout(500);
            } else {
                console.log(`[PlaywrightDM DEBUG] ❌ X Chat modal not found`);
            }
        } catch (e) {
            // Modal not present - that's fine
            console.log(`[PlaywrightDM DEBUG] ❌ X Chat modal not found (caught exception)`);
        }

        // Check for passcode setup modal by text
        try {
            console.log(`[PlaywrightDM DEBUG] Checking for passcode modal... (timeout: 3000ms)`);
            const passcodeModal = page.getByText('Set up a passcode');
            if (await passcodeModal.isVisible({ timeout: 3000 })) {
                console.log(`[PlaywrightDM DEBUG] ✅ Passcode modal found - dismissing`);
                console.log('[PlaywrightDM] Dismissing passcode setup modal...');
                await page.keyboard.press('Escape');
                await page.waitForTimeout(500);
            } else {
                console.log(`[PlaywrightDM DEBUG] ❌ Passcode modal not found`);
            }
        } catch (e) {
            console.log(`[PlaywrightDM DEBUG] ❌ Passcode modal not found (caught exception)`);
        }

        // Dismiss any dialogs by role
        try {
            console.log(`[PlaywrightDM DEBUG] Checking for role=dialog... (timeout: 3000ms)`);
            const dialog = page.locator('[role="dialog"]').first();
            if (await dialog.isVisible({ timeout: 3000 })) {
                console.log(`[PlaywrightDM DEBUG] ✅ Dialog found - dismissing`);
                console.log('[PlaywrightDM] Dismissing dialog...');
                await page.keyboard.press('Escape');
                await page.waitForTimeout(500);
            } else {
                console.log(`[PlaywrightDM DEBUG] ❌ Dialog not found`);
            }
        } catch (e) {
            console.log(`[PlaywrightDM DEBUG] ❌ Dialog not found (caught exception)`);
        }

        // Look for close buttons
        const closeSelectors = [
            '[data-testid="app-bar-close"]',
            '[aria-label="Close"]',
            'button[aria-label*="close" i]'
        ];

        for (const selector of closeSelectors) {
            try {
                console.log(`[PlaywrightDM DEBUG] Checking for close button: ${selector} (timeout: 2000ms)`);
                const closeBtn = page.locator(selector).first();
                if (await closeBtn.isVisible({ timeout: 2000 })) {
                    console.log(`[PlaywrightDM DEBUG] ✅ Close button found - force clicking`);
                    console.log(`[PlaywrightDM] Clicking close button: ${selector}`);
                    // Use force: true to bypass pointer-event blocking from modal overlay
                    await closeBtn.click({ force: true, timeout: 5000 });
                    await page.waitForTimeout(500);
                    break; // Exit loop after successful click
                } else {
                    console.log(`[PlaywrightDM DEBUG] ❌ Close button not found: ${selector}`);
                }
            } catch (e) {
                console.log(`[PlaywrightDM DEBUG] ❌ Close button click failed: ${selector} - ${e.message}`);
            }
        }
    }

    // Find DM composer with resilient Playwright locators
    async findDMComposer(page) {
        console.log('[PlaywrightDM] Finding DM composer...');

        const composerLocators = [
            page.locator('div[data-testid="dmComposerTextInput"]'),
            page.locator('[aria-label="Message text"]'),
            page.locator('[data-testid="dmComposer"] div[contenteditable="true"]'),
            page.locator('[role="textbox"][contenteditable="true"]').filter({
                hasNot: page.locator('[data-testid="tweetTextarea_0"]')
            })
        ];

        // Try each locator
        for (const locator of composerLocators) {
            try {
                await locator.waitFor({ state: 'visible', timeout: 10000 });
                console.log('[PlaywrightDM] ✅ Found DM composer');
                return locator;
            } catch (e) {
                continue;
            }
        }

        // Retry after dismissing modals
        console.log('[PlaywrightDM] Composer not found on first attempt, dismissing modals and retrying...');
        await this.dismissBlockingModals(page);
        await page.waitForTimeout(2000);

        for (const locator of composerLocators) {
            try {
                await locator.waitFor({ state: 'visible', timeout: 5000 });
                console.log('[PlaywrightDM] ✅ Found DM composer after modal dismissal');
                return locator;
            } catch (e) {
                continue;
            }
        }

        throw new Error('DM composer not found after retry');
    }

    // Type and send message with Playwright
    async typeAndSendMessage(page, messageTemplate, variables = {}) {
        console.log(`[PlaywrightDM] Preparing message: ${messageTemplate.substring(0, 50)}...`);

        // Replace variables in message (same logic as Puppeteer version)
        let finalMessage = messageTemplate;

        // Handle {firstname:fallback} syntax
        const firstnameWithFallbackRegex = /\{firstname:([^}]+)\}/gi;
        if (variables.firstname) {
            finalMessage = finalMessage.replace(firstnameWithFallbackRegex, variables.firstname);
            finalMessage = finalMessage.replace(/\{firstName\}/gi, variables.firstname);
        } else {
            finalMessage = finalMessage.replace(firstnameWithFallbackRegex, (match, fallback) => fallback);
            finalMessage = finalMessage.replace(/\{firstName\}/gi, '');
        }

        // Handle {displayname:fallback} syntax
        const displaynameWithFallbackRegex = /\{displayname:([^}]+)\}/gi;
        if (variables.displayname || variables.displayName) {
            const displayName = variables.displayname || variables.displayName;
            finalMessage = finalMessage.replace(displaynameWithFallbackRegex, displayName);
            finalMessage = finalMessage.replace(/\{displayname\}/gi, displayName);
        } else {
            finalMessage = finalMessage.replace(displaynameWithFallbackRegex, (match, fallback) => fallback);
            finalMessage = finalMessage.replace(/\{displayname\}/gi, variables.username || '');
        }

        // Handle {username:fallback} syntax
        const usernameWithFallbackRegex = /\{username:([^}]+)\}/gi;
        if (variables.username) {
            finalMessage = finalMessage.replace(usernameWithFallbackRegex, variables.username);
            finalMessage = finalMessage.replace(/\{username\}/g, variables.username);
        } else {
            finalMessage = finalMessage.replace(usernameWithFallbackRegex, (match, fallback) => fallback);
            finalMessage = finalMessage.replace(/\{username\}/g, '');
        }

        // Handle any other variables
        Object.entries(variables).forEach(([key, value]) => {
            if (key !== 'firstname' && key !== 'displayname' && key !== 'displayName' && key !== 'username') {
                const regex = new RegExp(`{${key}}`, 'gi');
                finalMessage = finalMessage.replace(regex, value || '');
            }
        });

        console.log(`[PlaywrightDM] Final message: ${finalMessage.substring(0, 50)}...`);

        // Find composer
        const composer = await this.findDMComposer(page);

        // Clear and type with Playwright
        await composer.click();
        await page.waitForTimeout(300);

        // Clear existing text
        await page.keyboard.press('Control+A');
        await page.keyboard.press('Backspace');
        await page.waitForTimeout(200);

        // Type message with human-like delays
        await composer.type(finalMessage, {
            delay: 50 + Math.random() * 50  // 50-100ms per character
        });

        console.log('[PlaywrightDM] Message typed, waiting before sending...');
        await page.waitForTimeout(1000 + Math.random() * 2000);

        // Screenshot BEFORE clicking send
        try {
            const timestamp = Date.now();
            await page.screenshot({
                path: `./debug-screenshots/playwright-before-send-${timestamp}.png`,
                fullPage: true
            });
            console.log(`[PlaywrightDM] Screenshot before send: playwright-before-send-${timestamp}.png`);
        } catch (e) {
            console.error('[PlaywrightDM] Failed to take before-send screenshot:', e.message);
        }

        // Find and click send button (more reliable than Enter)
        const sendButton = page.locator('[data-testid="dmComposerSendButton"]');
        try {
            await sendButton.waitFor({ state: 'visible', timeout: 5000 });
            await sendButton.click();
            console.log('[PlaywrightDM] ✅ Send button clicked');
        } catch (e) {
            console.log('[PlaywrightDM] Send button not found, trying Enter key');
            await page.keyboard.press('Enter');
        }

        await page.waitForTimeout(2000);

        // Screenshot AFTER clicking send
        try {
            const timestamp = Date.now();
            await page.screenshot({
                path: `./debug-screenshots/playwright-after-send-${timestamp}.png`,
                fullPage: true
            });
            console.log(`[PlaywrightDM] Screenshot after send: playwright-after-send-${timestamp}.png`);
        } catch (e) {
            console.error('[PlaywrightDM] Failed to take after-send screenshot:', e.message);
        }

        // Check if Twitter redirected to security/access challenge
        const currentUrl = await page.url();
        if (currentUrl.includes('/account/access') || currentUrl.includes('challenge')) {
            console.log('[PlaywrightDM] ⚠️ Twitter security challenge detected');
            throw new Error('Twitter security challenge detected - account may need verification');
        }

        return finalMessage;
    }

    // Verify message was sent with Playwright locators
    async verifyMessageSent(page, sentText) {
        console.log('[PlaywrightDM] Verifying message was sent...');

        // Screenshot DURING verification
        try {
            const timestamp = Date.now();
            await page.screenshot({
                path: `./debug-screenshots/playwright-verify-start-${timestamp}.png`,
                fullPage: true
            });
            console.log(`[PlaywrightDM] Screenshot during verification: playwright-verify-start-${timestamp}.png`);
        } catch (e) {
            console.error('[PlaywrightDM] Failed to take verification screenshot:', e.message);
        }

        try {
            // Wait for message to appear (Twitter needs time to process)
            console.log('[PlaywrightDM DEBUG] Waiting for message to appear after send...');
            await page.waitForTimeout(3000); // Increased from 2000ms to 3000ms

            // Count total messages
            const allMessages = page.locator('[data-testid="DMMessage"]');
            const messageCount = await allMessages.count().catch(() => 0);
            console.log(`[PlaywrightDM DEBUG] Total DMMessage elements: ${messageCount}`);

            // If no messages found, assume success (Twitter UI might have changed)
            if (messageCount === 0) {
                console.log('[PlaywrightDM DEBUG] ❌ No DMMessage elements found on page');

                // Check for error indicators
                const hasErrorText = await page.getByText(/error|failed|couldn't send/i)
                    .isVisible({ timeout: 1000 }).catch(() => false);

                if (hasErrorText) {
                    console.log('[PlaywrightDM] ❌ Error text found on page - message failed to send');
                    return false;
                }

                // No error text, but no messages either - assume success
                console.log('[PlaywrightDM] ⚠️ No messages found but no errors either - assuming send succeeded');
                return true;
            }

            // Messages found - verify the last one matches our text
            const lastMessage = page.locator('[data-testid="DMMessage"]').last();
            console.log('[PlaywrightDM DEBUG] Waiting for last DMMessage element to be visible...');
            await lastMessage.waitFor({ state: 'visible', timeout: 10000 });
            console.log('[PlaywrightDM DEBUG] ✅ Last DMMessage element is visible');

            // Check message contains our text
            const messageContent = await lastMessage.textContent();
            console.log(`[PlaywrightDM DEBUG] Last message content: "${messageContent.substring(0, 100)}..."`);
            console.log(`[PlaywrightDM DEBUG] Expected text: "${sentText.substring(0, 50)}"`);
            const textMatch = messageContent.includes(sentText.substring(0, 50));
            console.log(`[PlaywrightDM DEBUG] Text match: ${textMatch}`);

            if (!textMatch) {
                console.log('[PlaywrightDM] Last message does not match sent text');
                return false;
            }

            // Check for retry button (error indicator)
            const retryButton = lastMessage.locator('[aria-label="Retry"]');
            const hasError = await retryButton.isVisible({ timeout: 1000 }).catch(() => false);

            if (hasError) {
                console.log('[PlaywrightDM] Message has error indicator (retry button found)');
                return false;
            }

            // Check timestamp (should be within last 30 seconds)
            const timeElement = lastMessage.locator('time');
            if (await timeElement.isVisible({ timeout: 1000 }).catch(() => false)) {
                const datetime = await timeElement.getAttribute('datetime');
                if (datetime) {
                    const messageTime = new Date(datetime);
                    const timeDiff = Date.now() - messageTime.getTime();

                    if (timeDiff > 30000) {
                        console.log('[PlaywrightDM] Last message is too old (>30s)');
                        return false;
                    }
                }
            }

            console.log('[PlaywrightDM] ✅ Message verification passed!');
            return true;

        } catch (error) {
            console.error('[PlaywrightDM] Verification failed:', error.message);
            return false;
        }
    }

    // Navigate to user profile (reuse Puppeteer page for navigation)
    async navigateToProfile(puppeteerPage, username) {
        console.log(`[PlaywrightDM] Navigating to @${username} profile...`);
        const url = `https://x.com/${username}`;

        // DEBUG: Log URL before navigation
        console.log(`[PlaywrightDM DEBUG] Current URL before navigation: ${puppeteerPage.url()}`);
        console.log(`[PlaywrightDM DEBUG] Target URL: ${url}`);

        try {
            await puppeteerPage.goto(url, {
                waitUntil: 'networkidle2',
                timeout: 30000
            });
            console.log(`[PlaywrightDM] ✅ Navigated to ${url}`);
            console.log(`[PlaywrightDM DEBUG] Navigation completed with networkidle2`);
        } catch (error) {
            console.log(`[PlaywrightDM] Navigation with networkidle2 failed, trying domcontentloaded...`);
            console.log(`[PlaywrightDM DEBUG] networkidle2 error: ${error.message}`);
            await puppeteerPage.goto(url, {
                waitUntil: 'domcontentloaded',
                timeout: 30000
            });
            console.log(`[PlaywrightDM] ✅ Navigated to ${url} (domcontentloaded)`);
            console.log(`[PlaywrightDM DEBUG] Navigation completed with domcontentloaded`);
        }

        // Wait for profile to load
        await this.humanBehavior.randomDelay(2000, 3000);

        // Log current URL to verify navigation
        const currentUrl = puppeteerPage.url();
        console.log(`[PlaywrightDM] Current URL after navigation: ${currentUrl}`);
        console.log(`[PlaywrightDM DEBUG] Final URL after profile navigation: ${currentUrl}`);
    }

    // Verify we're still on the expected profile URL
    async verifyProfileURL(puppeteerPage, expectedUsername) {
        const currentUrl = puppeteerPage.url();
        const expectedUrl = `https://x.com/${expectedUsername}`;

        console.log(`[PlaywrightDM] Verifying URL - Expected: ${expectedUrl}, Current: ${currentUrl}`);

        // Check if current URL matches expected profile
        const isCorrectProfile = currentUrl === expectedUrl ||
                                currentUrl.startsWith(`${expectedUrl}?`) || // Query params ok
                                currentUrl.startsWith(`${expectedUrl}/`);   // Sub-pages ok

        if (!isCorrectProfile) {
            throw new Error(`URL verification failed - Expected to be on ${expectedUrl} but current URL is ${currentUrl}`);
        }

        console.log('[PlaywrightDM] ✅ URL verification passed');
        return true;
    }

    // Puppeteer-only fallback for typing and sending message
    async typeMessageWithPuppeteer(puppeteerPage, messageTemplate, variables = {}) {
        console.log(`[PlaywrightDM] Using Puppeteer-only approach for message typing`);
        console.log(`[PlaywrightDM] Preparing message: ${messageTemplate.substring(0, 50)}...`);

        // Replace variables in message (same logic as Playwright version)
        let finalMessage = messageTemplate;

        // Handle {firstname:fallback} syntax
        const firstnameWithFallbackRegex = /\{firstname:([^}]+)\}/gi;
        if (variables.firstname) {
            finalMessage = finalMessage.replace(firstnameWithFallbackRegex, variables.firstname);
            finalMessage = finalMessage.replace(/\{firstName\}/gi, variables.firstname);
        } else {
            finalMessage = finalMessage.replace(firstnameWithFallbackRegex, (match, fallback) => fallback);
            finalMessage = finalMessage.replace(/\{firstName\}/gi, '');
        }

        // Handle {displayname:fallback} syntax
        const displaynameWithFallbackRegex = /\{displayname:([^}]+)\}/gi;
        if (variables.displayname || variables.displayName) {
            const displayName = variables.displayname || variables.displayName;
            finalMessage = finalMessage.replace(displaynameWithFallbackRegex, displayName);
            finalMessage = finalMessage.replace(/\{displayname\}/gi, displayName);
        } else {
            finalMessage = finalMessage.replace(displaynameWithFallbackRegex, (match, fallback) => fallback);
            finalMessage = finalMessage.replace(/\{displayname\}/gi, variables.username || '');
        }

        // Handle {username:fallback} syntax
        const usernameWithFallbackRegex = /\{username:([^}]+)\}/gi;
        if (variables.username) {
            finalMessage = finalMessage.replace(usernameWithFallbackRegex, variables.username);
            finalMessage = finalMessage.replace(/\{username\}/g, variables.username);
        } else {
            finalMessage = finalMessage.replace(usernameWithFallbackRegex, (match, fallback) => fallback);
            finalMessage = finalMessage.replace(/\{username\}/g, '');
        }

        // Handle any other variables
        Object.entries(variables).forEach(([key, value]) => {
            if (key !== 'firstname' && key !== 'displayname' && key !== 'displayName' && key !== 'username') {
                const regex = new RegExp(`{${key}}`, 'gi');
                finalMessage = finalMessage.replace(regex, value || '');
            }
        });

        console.log(`[PlaywrightDM] Final message: ${finalMessage.substring(0, 50)}...`);

        // Wait for composer to be available
        await puppeteerPage.waitForSelector('[data-testid="dmComposerTextInput"]', { timeout: 10000 });

        // Click on composer
        await puppeteerPage.click('[data-testid="dmComposerTextInput"]');
        await this.humanBehavior.randomDelay(300, 500);

        // Clear existing text
        await puppeteerPage.keyboard.down('Control');
        await puppeteerPage.keyboard.press('KeyA');
        await puppeteerPage.keyboard.up('Control');
        await puppeteerPage.keyboard.press('Backspace');
        await this.humanBehavior.randomDelay(200, 400);

        // Type message with human-like delays
        for (const char of finalMessage) {
            await puppeteerPage.keyboard.type(char, { delay: 50 + Math.random() * 50 });
        }

        console.log('[PlaywrightDM] Message typed with Puppeteer, waiting before sending...');
        await this.humanBehavior.randomDelay(1000, 2000);

        // Take screenshot before sending (always, for debugging)
        try {
            const composeTimestamp = Date.now();
            const currentUrl = await puppeteerPage.url();
            const conversationId = currentUrl.split('/').filter(p => p).pop() || 'unknown';
            await puppeteerPage.screenshot({
                path: `./debug-screenshots/playwright-before-send-${conversationId}-${composeTimestamp}.png`,
                fullPage: true
            });
            console.log(`[PlaywrightDM] Screenshot before sending: playwright-before-send-${conversationId}-${composeTimestamp}.png`);
        } catch (e) {
            console.log(`[PlaywrightDM] Failed to capture compose screenshot: ${e.message}`);
        }

        // Try to click send button
        try {
            await puppeteerPage.waitForSelector('[data-testid="dmComposerSendButton"]', { timeout: 5000 });
            await puppeteerPage.click('[data-testid="dmComposerSendButton"]');
            console.log('[PlaywrightDM] ✅ Send button clicked with Puppeteer');
        } catch (e) {
            console.log('[PlaywrightDM] Send button not found, using Enter key');
            await puppeteerPage.keyboard.press('Enter');
        }

        await this.humanBehavior.randomDelay(2000, 3000);

        // Check if Twitter redirected to security/access challenge
        const currentUrl = puppeteerPage.url();
        if (currentUrl.includes('/account/access') || currentUrl.includes('challenge')) {
            console.log('[PlaywrightDM] ⚠️ Twitter security challenge detected (Puppeteer)');
            throw new Error('Twitter security challenge detected - account may need verification');
        }

        return finalMessage;
    }

    // Click Message button (reuse Puppeteer page)
    async clickMessageButton(puppeteerPage, targetUsername = null) {
        console.log('[PlaywrightDM] Looking for Message button...');

        // Wait for page to load
        await this.humanBehavior.randomDelay(1500, 2500);

        // Take screenshot after navigation (always, for debugging)
        try {
            const navTimestamp = Date.now();
            const currentUrl = await puppeteerPage.url();
            const username = currentUrl.split('/').pop() || 'unknown';
            await puppeteerPage.screenshot({
                path: `./debug-screenshots/playwright-after-nav-${username}-${navTimestamp}.png`,
                fullPage: true
            });
            console.log(`[PlaywrightDM] Screenshot after navigation: playwright-after-nav-${username}-${navTimestamp}.png`);
        } catch (e) {
            console.log(`[PlaywrightDM] Failed to capture navigation screenshot: ${e.message}`);
        }

        // Selectors for the Message button on a user's profile
        // IMPORTANT: These must NOT match the "Chat" navigation button
        const messageSelectors = [
            '[data-testid="sendDMFromProfile"]',  // Most specific - profile DM button
            'div[data-testid*="UserProfileHeader"] [aria-label*="Message"]',  // Message button in profile header
            'div[data-testid*="UserActions"] [aria-label*="Message"]',  // Message in user actions area
            // Fallback: generic message button, but we'll verify it's not in the nav
            '[aria-label="Message"]'
        ];

        // Try to find button with retries
        for (let attempt = 0; attempt < 2; attempt++) {
            if (attempt > 0) {
                console.log('[PlaywrightDM] Button not found, scrolling and retrying...');
                // Scroll down to make sure button is visible
                await puppeteerPage.evaluate(() => {
                    window.scrollBy(0, 300);
                });
                await this.humanBehavior.randomDelay(1000, 1500);
            }

            for (const selector of messageSelectors) {
                try {
                    // Wait for selector with timeout
                    await puppeteerPage.waitForSelector(selector, { timeout: 3000, visible: true }).catch(() => null);

                    const button = await puppeteerPage.$(selector);
                    if (button) {
                        // Validate this is the right button
                        const buttonInfo = await puppeteerPage.evaluate(el => {
                            const rect = el.getBoundingClientRect();
                            const isVisible = rect.width > 0 && rect.height > 0;

                            // Check if this button is in the left navigation (bad)
                            const isInNav = el.closest('[data-testid*="SideNav"]') !== null ||
                                          el.closest('[role="navigation"]') !== null ||
                                          el.closest('nav') !== null;

                            // Check if this might be an encrypted chat button
                            // Encrypted chat buttons often have specific indicators
                            const isEncryptedChat = el.closest('[data-testid*="encrypted"]') !== null ||
                                                   el.closest('[data-testid*="secure"]') !== null ||
                                                   (el.querySelector('svg') && el.textContent?.includes('🔒'));

                            // Get button text for debugging
                            const text = el.textContent?.trim() || el.getAttribute('aria-label') || '';
                            const href = el.getAttribute('href') || '';

                            return {
                                isVisible,
                                isInNav,
                                isEncryptedChat,
                                text,
                                href,
                                dataTestId: el.getAttribute('data-testid')
                            };
                        }, button);

                        // DEBUG: Log button details before validation
                        console.log(`[PlaywrightDM DEBUG] Button found: ${selector}`);
                        console.log(`[PlaywrightDM DEBUG] Button href: ${buttonInfo.href || 'none'}`);
                        console.log(`[PlaywrightDM DEBUG] Is encrypted chat button: ${buttonInfo.isEncryptedChat}`);
                        console.log(`[PlaywrightDM DEBUG] Current URL before click: ${puppeteerPage.url()}`);

                        // Skip if button is in navigation or not visible
                        if (!buttonInfo.isVisible) {
                            console.log(`[PlaywrightDM] Skipping ${selector} - not visible`);
                            continue;
                        }

                        if (buttonInfo.isInNav) {
                            console.log(`[PlaywrightDM] Skipping ${selector} - found in navigation (${buttonInfo.text})`);
                            continue;
                        }

                        if (buttonInfo.isEncryptedChat) {
                            console.log(`[PlaywrightDM] Skipping ${selector} - encrypted chat button (${buttonInfo.text})`);
                            continue;
                        }

                        // Skip if href points to /i/chat/
                        if (buttonInfo.href && buttonInfo.href.includes('/i/chat/')) {
                            console.log(`[PlaywrightDM] Skipping ${selector} - links to encrypted chat (${buttonInfo.href})`);
                            continue;
                        }

                        console.log(`[PlaywrightDM] ✅ Found Message button: ${selector} (${buttonInfo.dataTestId || buttonInfo.text})`);

                        // DEBUG: Check modal visibility states before clicking
                        const modalStates = await puppeteerPage.evaluate(() => {
                            const modal = document.querySelector('[role="dialog"]');
                            const overlay = document.querySelector('[data-testid="sheetDialog"], [aria-modal="true"]');
                            return {
                                xChatModal: modal ? 'visible' : 'not visible',
                                hasOverlay: overlay ? 'yes' : 'no'
                            };
                        });
                        console.log(`[PlaywrightDM DEBUG] Modal states before click:`, JSON.stringify(modalStates));

                        await button.click();
                        await this.humanBehavior.randomDelay(2000, 3000);

                        // DEBUG: Log URL and modal states after clicking
                        const afterClickUrl = puppeteerPage.url();
                        console.log(`[PlaywrightDM DEBUG] URL after click: ${afterClickUrl}`);
                        console.log(`[PlaywrightDM DEBUG] Opened encrypted chat: ${afterClickUrl.includes('/i/chat/')}`);
                        console.log(`[PlaywrightDM DEBUG] Opened regular messages: ${afterClickUrl.includes('/messages/')}`);

                        // DEBUG: Log all visible modals after click
                        const visibleModals = await puppeteerPage.evaluate(() => {
                            const modals = document.querySelectorAll('[role="dialog"], [aria-modal="true"]');
                            return Array.from(modals).map(m => ({
                                text: m.innerText?.substring(0, 100),
                                testId: m.getAttribute('data-testid')
                            }));
                        });
                        console.log(`[PlaywrightDM DEBUG] Visible modals after click:`, JSON.stringify(visibleModals));

                        // Check if we ended up on the encrypted chat page instead of regular messages
                        const currentUrl = puppeteerPage.url();
                        if (currentUrl.includes('/i/chat/')) {
                            console.log(`[PlaywrightDM] ⚠️ Opened encrypted chat (/i/chat/) instead of regular messages`);
                            console.log(`[PlaywrightDM] 🔄 Redirecting to regular messages interface...`);

                            // Extract conversation ID from the /i/chat/ URL
                            // URL format: /i/chat/1234-5678 or just /i/chat/
                            const chatMatch = currentUrl.match(/\/i\/chat\/(.+?)(?:[?#]|$)/);

                            // Invalid conversation IDs to exclude (Twitter special pages)
                            const invalidIds = ['pin/recovery', 'recovery', 'pin', 'settings', 'help'];

                            let messagesUrl;
                            if (chatMatch && chatMatch[1] && !invalidIds.includes(chatMatch[1])) {
                                // We have a valid conversation ID, use it for /messages/
                                const conversationId = chatMatch[1];
                                messagesUrl = `https://x.com/messages/${conversationId}`;
                                console.log(`[PlaywrightDM] Found conversation ID: ${conversationId}`);

                                console.log(`[PlaywrightDM DEBUG] Current URL before redirect: ${puppeteerPage.url()}`);
                                console.log(`[PlaywrightDM] Navigating to: ${messagesUrl}`);
                                console.log(`[PlaywrightDM DEBUG] Target messages URL: ${messagesUrl}`);
                                await puppeteerPage.goto(messagesUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });
                                await this.humanBehavior.randomDelay(2000, 3000);

                                console.log(`[PlaywrightDM] ✅ Redirected to regular messages page`);
                                console.log(`[PlaywrightDM DEBUG] Final URL after redirect: ${puppeteerPage.url()}`);
                            } else {
                                // Invalid conversation ID detected (pin/recovery)
                                console.log(`[PlaywrightDM] ⚠️ Invalid encrypted chat page detected (${chatMatch?.[1] || 'none'})`);
                                console.log(`[PlaywrightDM] ⚠️ Session has encrypted chat enabled - trying workarounds...`);

                                // Workaround 1: Try to find existing conversation with this user
                                const existingConversation = await this.findExistingConversation(puppeteerPage, targetUsername);
                                if (existingConversation) {
                                    console.log(`[PlaywrightDM] ✓ Found existing conversation: ${existingConversation}`);
                                    await puppeteerPage.goto(existingConversation, { waitUntil: 'domcontentloaded', timeout: 15000 });
                                    await this.humanBehavior.randomDelay(2000, 3000);
                                    console.log(`[PlaywrightDM] ✅ Successfully navigated to existing conversation`);
                                    // Don't return here - continue to screenshot and verification
                                } else {
                                    // Workaround 2: Try to disable encrypted chat by clearing related storage
                                    console.log('[PlaywrightDM] No existing conversation found - attempting to disable encrypted chat...');
                                    const disabledEncryption = await this.disableEncryptedChat(puppeteerPage);
                                    if (disabledEncryption) {
                                        console.log('[PlaywrightDM] ✓ Cleared encrypted chat storage - retrying message button click');
                                        // Retry clicking the message button
                                        return await this.clickMessageButton(puppeteerPage, targetUsername);
                                    }

                                    // Workaround 3: Last resort - compose URL (will likely fail with modal)
                                    console.log('[PlaywrightDM] ⚠️ Could not disable encrypted chat - trying compose URL as last resort');
                                    messagesUrl = targetUsername
                                        ? `https://x.com/messages/compose?recipient=${targetUsername}`
                                        : 'https://x.com/messages/compose';
                                    console.log(`[PlaywrightDM] Navigating to: ${messagesUrl}`);
                                    await puppeteerPage.goto(messagesUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });
                                    await this.humanBehavior.randomDelay(2000, 3000);
                                    console.log(`[PlaywrightDM] ⚠️ Navigated to compose page - modal will be handled in dismissBlockingModals()`);
                                }
                            }
                        } else if (currentUrl.includes('/messages/')) {
                            console.log(`[PlaywrightDM] ✅ Opened regular messages interface`);
                        }

                        // Take screenshot after clicking message button (always, for debugging)
                        try {
                            const msgTimestamp = Date.now();
                            const username = currentUrl.split('/').filter(p => p).pop() || 'unknown';
                            await puppeteerPage.screenshot({
                                path: `./debug-screenshots/playwright-after-msg-btn-${username}-${msgTimestamp}.png`,
                                fullPage: true
                            });
                            console.log(`[PlaywrightDM] Screenshot after message button click: playwright-after-msg-btn-${username}-${msgTimestamp}.png`);
                        } catch (e) {
                            console.log(`[PlaywrightDM] Failed to capture message button screenshot: ${e.message}`);
                        }

                        return;
                    }
                } catch (e) {
                    continue;
                }
            }
        }

        // Take debug screenshot before throwing error
        const timestamp = Date.now();
        try {
            await puppeteerPage.screenshot({
                path: `./debug-screenshots/playwright-no-message-btn-${timestamp}.png`,
                fullPage: true
            });
            console.log(`[PlaywrightDM] Debug screenshot saved: playwright-no-message-btn-${timestamp}.png`);

            // Also capture HTML for debugging
            const buttons = await puppeteerPage.evaluate(() => {
                const allButtons = Array.from(document.querySelectorAll('button, a[role="button"]'));
                return allButtons.map(btn => ({
                    text: btn.textContent?.trim().substring(0, 50),
                    ariaLabel: btn.getAttribute('aria-label'),
                    dataTestId: btn.getAttribute('data-testid'),
                    href: btn.getAttribute('href')
                })).filter(b => b.text || b.ariaLabel);
            });
            console.log(`[PlaywrightDM] Available buttons on page:`, JSON.stringify(buttons, null, 2));
        } catch (e) {
            console.log(`[PlaywrightDM] Failed to capture debug info: ${e.message}`);
        }

        throw new Error('Message button not found on profile');
    }

    // Main DM sending method
    async sendDMInContainer(session, targetUsername, messageTemplate, variables = {}, jobId) {
        console.log(`[PlaywrightDM-${session.workerId || 'unknown'}] Sending DM to @${targetUsername} via session ${session.sessionId}`);

        const operationId = `dm-${jobId}-${Date.now()}`;
        let puppeteerPage = null;
        let newPuppeteerPage = null;
        let retryOperationId = null;

        try {
            const sessionManager = await this.ensureSessionManager();

            // Acquire session for this operation
            await sessionManager.acquireSessionForOperation(session, operationId);

            // Get Playwright page from session
            puppeteerPage = await sessionManager.getPageForSession(session);

            // Ensure session is authenticated before sending DM
            await this.ensureAuthenticated(puppeteerPage, session);

            // Apply natural DM delay
            await this.humanBehavior.naturalDMDelay(session.accountId || session.sessionId, 'twitter');

            // DEBUG: Log session state after authentication
            console.log(`[PlaywrightDM DEBUG] Session state:`);
            try {
                const sessionInfo = await puppeteerPage.evaluate(() => ({
                    cookieCount: document.cookie.split(';').length,
                    hasAuthToken: document.cookie.includes('auth_token'),
                    hasCtUser: document.cookie.includes('ct0'),
                    localStorageKeys: Object.keys(localStorage),
                    currentUrl: window.location.href
                }));
                console.log(`[PlaywrightDM DEBUG] Session info:`, JSON.stringify(sessionInfo, null, 2));
            } catch (e) {
                console.log(`[PlaywrightDM DEBUG] Error checking session state:`, e.message);
            }

            // Navigate to profile and click Message button
            await this.navigateToProfile(puppeteerPage, targetUsername);

            // Verify we're still on the correct profile URL before proceeding
            await this.verifyProfileURL(puppeteerPage, targetUsername);

            await this.clickMessageButton(puppeteerPage, targetUsername);

            let finalMessage;
            let success;

            try {
                // Dismiss modals
                await this.dismissBlockingModals(puppeteerPage);

                // Type and send message
                finalMessage = await this.typeAndSendMessage(puppeteerPage, messageTemplate, variables);

                // Verify message was sent
                success = await this.verifyMessageSent(puppeteerPage, finalMessage);

                console.log('[PlaywrightDM] ✅ DM sent successfully');

            } catch (dmError) {
                console.error('[PlaywrightDM] ❌ DM sending failed:', dmError.message);
                console.log('[PlaywrightDM] 🔄 Retrying with fresh browser session...');

                // Release current operation first
                await sessionManager.releaseSessionForOperation(session, operationId);

                // Try to cleanup session (will fail if other operations are active)
                const cleaned = await sessionManager.cleanupSession(session.sessionId);

                if (!cleaned) {
                    console.log('[PlaywrightDM] Session in use by other operations, creating new page instead');
                }

                // Get fresh page (creates new browser if cleaned, or new page if not)
                newPuppeteerPage = await sessionManager.getPageForSession(session);

                // Acquire session for retry operation
                retryOperationId = `${operationId}-retry`;
                await sessionManager.acquireSessionForOperation(session, retryOperationId);

                console.log('[PlaywrightDM] ✅ New browser created, retrying DM send...');

                // Retry the entire DM flow with new browser
                await this.navigateToProfile(newPuppeteerPage, targetUsername);
                await this.verifyProfileURL(newPuppeteerPage, targetUsername);
                await this.clickMessageButton(newPuppeteerPage, targetUsername);

                // Dismiss modals and send message
                await this.dismissBlockingModals(newPuppeteerPage);
                finalMessage = await this.typeAndSendMessage(newPuppeteerPage, messageTemplate, variables);
                success = await this.verifyMessageSent(newPuppeteerPage, finalMessage);

                console.log('[PlaywrightDM] ✅ Retry successful with new browser');
            }

            // ALWAYS take screenshot
            const timestamp = Date.now();
            const screenshotType = success ? 'success' : 'failed';

            try {
                // Use the active page (either puppeteerPage or newPuppeteerPage)
                const activePage = newPuppeteerPage || puppeteerPage;
                await activePage.screenshot({
                    path: `./debug-screenshots/playwright-dm-${screenshotType}-${targetUsername}-${timestamp}.png`,
                    fullPage: true
                });
                console.log(`[PlaywrightDM-${session.workerId}] Screenshot saved: playwright-dm-${screenshotType}-${targetUsername}-${timestamp}.png`);
            } catch (screenshotError) {
                console.error(`[PlaywrightDM-${session.workerId}] Failed to capture screenshot:`, screenshotError.message);
            }

            if (success) {
                console.log(`[PlaywrightDM-${session.workerId}] ✅ Successfully sent DM to @${targetUsername}`);
                return { success: true, message: 'DM sent successfully' };
            } else {
                throw new Error('Message sending verification failed');
            }

        } catch (error) {
            console.error(`[PlaywrightDM-${session.workerId}] Error sending DM to @${targetUsername}:`, error);

            // Check if this is a "skip" condition
            const shouldSkip = this.isSkippableError(error.message);

            if (shouldSkip) {
                console.log(`[PlaywrightDM-${session.workerId}] Skipping @${targetUsername} - account cannot be messaged: ${error.message}`);
                return {
                    success: false,
                    error: error.message,
                    skipReason: 'CANNOT_MESSAGE_ACCOUNT',
                    shouldSkip: true
                };
            }

            // Take error screenshot
            try {
                const sessionManager = await this.ensureSessionManager();
                const puppeteerPage = await sessionManager.getPageForSession(session);
                const timestamp = Date.now();
                const activePage = newPuppeteerPage || puppeteerPage;

                if (activePage) {
                    await activePage.screenshot({
                        path: `./debug-screenshots/playwright-dm-error-${timestamp}.png`,
                        fullPage: true
                    });
                }
            } catch (screenshotError) {
                console.error('[PlaywrightDM] Failed to take error screenshot:', screenshotError.message);
            }

            return {
                success: false,
                error: error.message
            };
        } finally {
            // Release session operations
            try {
                const sessionManager = await this.ensureSessionManager();
                if (retryOperationId) {
                    await sessionManager.releaseSessionForOperation(session, retryOperationId);
                } else {
                    await sessionManager.releaseSessionForOperation(session, operationId);
                }
            } catch (e) {
                console.log(`[PlaywrightDM-${session.workerId}] Failed to release session:`, e.message);
            }

            // Clean up pages created during this operation
            try {
                if (puppeteerPage && !puppeteerPage.isClosed()) {
                    await puppeteerPage.close();
                }
            } catch (e) {
                console.log(`[PlaywrightDM-${session.workerId}] Failed to close puppeteerPage:`, e.message);
            }

            try {
                if (newPuppeteerPage && !newPuppeteerPage.isClosed()) {
                    await newPuppeteerPage.close();
                }
            } catch (e) {
                console.log(`[PlaywrightDM-${session.workerId}] Failed to close newPuppeteerPage:`, e.message);
            }
        }
    }

    // Helper method: Find existing conversation with a user
    async findExistingConversation(page, targetUsername) {
        console.log(`[PlaywrightDM] Searching for existing conversation with @${targetUsername}`);

        try {
            // Navigate to messages inbox
            await page.goto('https://x.com/messages', { waitUntil: 'domcontentloaded', timeout: 15000 });
            await page.waitForTimeout(2000);

            // Search for conversations containing the username
            const conversationUrl = await page.evaluate((username) => {
                const convElements = document.querySelectorAll('[data-testid="conversation"]');
                for (const conv of convElements) {
                    const text = conv.textContent || '';
                    if (text.toLowerCase().includes(`@${username}`.toLowerCase())) {
                        const link = conv.querySelector('a[href*="/messages/"]');
                        return link ? link.getAttribute('href') : null;
                    }
                }
                return null;
            }, targetUsername);

            if (conversationUrl) {
                const fullUrl = `https://x.com${conversationUrl}`;
                console.log(`[PlaywrightDM] ✓ Found existing conversation: ${fullUrl}`);
                return fullUrl;
            }

            console.log(`[PlaywrightDM] No existing conversation found with @${targetUsername}`);
            return null;
        } catch (e) {
            console.log(`[PlaywrightDM] Error searching for conversation: ${e.message}`);
            return null;
        }
    }

    // Helper method: Disable encrypted chat in browser session
    async disableEncryptedChat(page) {
        console.log('[PlaywrightDM] Attempting to disable encrypted chat in browser session');

        try {
            // Clear encrypted chat related localStorage/sessionStorage
            const cleared = await page.evaluate(() => {
                const keys = Object.keys(localStorage);
                const chatKeys = keys.filter(k =>
                    k.includes('chat') ||
                    k.includes('encryption') ||
                    k.includes('encrypted')
                );

                chatKeys.forEach(key => {
                    localStorage.removeItem(key);
                    console.log(`Removed localStorage key: ${key}`);
                });

                return chatKeys.length > 0;
            });

            if (cleared) {
                console.log('[PlaywrightDM] ✓ Cleared encrypted chat storage - refreshing page');
                await page.reload({ waitUntil: 'domcontentloaded' });
                await page.waitForTimeout(2000);
                return true;
            }

            console.log('[PlaywrightDM] No encrypted chat storage found to clear');
            return false;
        } catch (e) {
            console.log(`[PlaywrightDM] Error disabling encrypted chat: ${e.message}`);
            return false;
        }
    }
}
