import { supabase } from '../../config/supabase.js';
import { HumanBehaviorEngine } from './humanBehaviorEngine.js';
import crypto from 'crypto';

export class TwitterContainerDM {
    constructor(sessionManager = null) {
        this.humanBehavior = new HumanBehaviorEngine();
        this.encryptionKey = process.env.ENCRYPTION_KEY || 'default-encryption-key-32-chars!!';
        this.sessionManager = sessionManager;
        this.sessionManagerInitialized = false;
        this.sessionManagerInitPromise = null;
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

    decrypt(encryptedText) {
        if (!encryptedText) return null;
        try {
            const parts = encryptedText.split(':');
            const iv = Buffer.from(parts.shift(), 'hex');
            const encrypted = Buffer.from(parts.join(':'), 'hex');
            const decipher = crypto.createDecipheriv(
                'aes-256-cbc',
                Buffer.from(this.encryptionKey.padEnd(32, '0').slice(0, 32), 'utf-8'),
                iv
            );
            let decrypted = decipher.update(encrypted);
            decrypted = Buffer.concat([decrypted, decipher.final()]);
            return decrypted.toString();
        } catch (error) {
            console.error('Decryption error:', error);
            return null;
        }
    }

    isSkippableError(errorMessage) {
        if (!errorMessage) return false;

        const skipablePatterns = [
            // Account cannot be messaged patterns
            'DM composer not found after clicking Message button',
            'Message button not found on profile',
            'Cannot access profile: Account suspended or not found',
            'Cannot access profile: Account has blocked this user',
            'Cannot access profile: Private account, not following',
            'Could not find message input field',
            // Additional patterns that indicate unmessageable accounts
            'This account is suspended',
            'This account doesn\'t exist',
            'You are blocked from messaging this user',
            'Unable to send message to this user',
            'User has restricted who can message them',
            'User has messaging restrictions enabled',
            'Message settings prevent sending',
            'Account protected by privacy settings'
        ];

        return skipablePatterns.some(pattern =>
            errorMessage.toLowerCase().includes(pattern.toLowerCase())
        );
    }

    // Dismiss blocking modals (settings, privacy dialogs, etc.)
    async dismissBlockingModals(page) {
        try {
            console.log('[TwitterDM] Checking for blocking modals...');

            // Common modal close button selectors
            const closeSelectors = [
                '[data-testid="app-bar-close"]',  // Twitter modal close button
                '[aria-label="Close"]',
                '[aria-label*="close" i]',
                'button[aria-label*="dismiss" i]',
                '[data-testid="xMigrationBottomBar"] button',
                '[role="button"][aria-label*="Close" i]',
                '.css-1dbjc4n [aria-label="Close"]',
                'div[role="dialog"] button[aria-label="Close"]'
            ];

            for (const selector of closeSelectors) {
                try {
                    const closeButton = await page.$(selector);
                    if (closeButton) {
                        const isVisible = await page.evaluate(el => {
                            const rect = el.getBoundingClientRect();
                            return rect.width > 0 && rect.height > 0 && el.offsetParent !== null;
                        }, closeButton);

                        if (isVisible) {
                            const timestamp = Date.now();
                            const screenshotPath = `./debug-screenshots/twitter-modal-${timestamp}.png`;
                            try {
                                await page.screenshot({
                                    path: screenshotPath,
                                    fullPage: true
                                });
                                console.log(`[TwitterDM] Modal screenshot saved: ${screenshotPath}`);
                            } catch (screenshotError) {
                                console.warn('[TwitterDM] Failed to capture modal screenshot:', screenshotError.message);
                            }
                            console.log(`[TwitterDM] Found modal close button: ${selector}, clicking...`);
                            await closeButton.click();
                            await this.humanBehavior.randomDelay(1000, 2000);
                            console.log('[TwitterDM] Modal dismissed');
                            return true;
                        }
                    }
                } catch (e) {
                    continue;
                }
            }

            // Check for overlay/backdrop and try pressing Escape
            const hasOverlay = await page.evaluate(() => {
                const overlays = document.querySelectorAll('[role="dialog"], .modal, [data-testid="sheetDialog"]');
                return overlays.length > 0;
            });

            if (hasOverlay) {
                console.log('[TwitterDM] Found modal overlay, pressing Escape key...');
                await page.keyboard.press('Escape');
                await this.humanBehavior.randomDelay(1000, 2000);
            }

            console.log('[TwitterDM] No blocking modals found');
            return false;

        } catch (error) {
            console.error('[TwitterDM] Error dismissing modals:', error);
            return false;
        }
    }

    async sendDMInContainer(session, targetUsername, messageTemplate, variables = {}, jobId) {
        console.log(`[TwitterDM-${session.workerId || 'unknown'}] Sending DM to @${targetUsername} via session ${session.sessionId}`);
        
        try {
            const sessionManager = await this.ensureSessionManager();
            
            // Get page from session manager
            const page = await sessionManager.getPageForSession(session);

            // Authenticate if needed
            await this.ensureAuthenticated(page, session);

            // Apply natural DM delay with burst control
            await this.humanBehavior.naturalDMDelay(session.accountId || session.sessionId, 'twitter');

            // Navigate to user's profile
            await this.navigateToUserProfile(page, targetUsername);

            // Start DM conversation
            await this.initiateDMConversation(page, targetUsername);

            // Type and send the message
            await this.typeAndSendMessage(page, messageTemplate, variables);

            // Verify message was sent
            const success = await this.verifyMessageSent(page);

            // ALWAYS take screenshot after send attempt (success or failure)
            const timestamp = Date.now();
            const screenshotType = success ? 'success' : 'failed';
            try {
                await page.screenshot({
                    path: `./debug-screenshots/twitter-dm-${screenshotType}-${targetUsername}-${timestamp}.png`,
                    fullPage: true
                });
                console.log(`[TwitterDM-${session.workerId}] Screenshot saved: twitter-dm-${screenshotType}-${targetUsername}-${timestamp}.png`);
            } catch (screenshotError) {
                console.error(`[TwitterDM-${session.workerId}] Failed to capture ${screenshotType} screenshot:`, screenshotError);
            }

            if (success) {
                console.log(`[TwitterDM-${session.workerId}] Successfully sent DM to @${targetUsername}`);
                return { success: true, message: 'DM sent successfully' };
            } else {
                throw new Error('Message sending verification failed');
            }

        } catch (error) {
            console.error(`[TwitterDM-${session.workerId}] Error sending DM to @${targetUsername}:`, error);
            
            // Check if this is a "skip" condition (account can't be messaged) vs actual error
            const shouldSkip = this.isSkippableError(error.message);
            
            if (shouldSkip) {
                console.log(`[TwitterDM-${session.workerId}] Skipping @${targetUsername} - account cannot be messaged: ${error.message}`);
                return {
                    success: false,
                    error: error.message,
                    skipReason: 'CANNOT_MESSAGE_ACCOUNT',
                    shouldSkip: true
                };
            }
            
            // Take error screenshot for debugging only for actual errors (not skips)
            try {
                const sessionManager = await this.ensureSessionManager();
                const page = await sessionManager.getPageForSession(session);
                if (page) {
                    const timestamp = Date.now();
                    await page.screenshot({
                        path: `./debug-screenshots/twitter-dm-error-${timestamp}.png`,
                        fullPage: true
                    });
                }
            } catch (screenshotError) {
                console.error('Failed to take error screenshot:', screenshotError);
            }

            return {
                success: false,
                error: error.message
            };
        }
    }

    async ensureAuthenticated(page, session) {
        try {
            const currentUrl = page.url();
            
            // Check if already on Twitter and authenticated
            if (currentUrl.includes('x.com') && !currentUrl.includes('login')) {
                const isLoggedIn = await this.checkIfLoggedIn(page);
                if (isLoggedIn) {
                    return true;
                }
            }

            console.log(`[TwitterDM-${session.workerId}] Authenticating session ${session.sessionId}`);

            // Navigate to Twitter
            await page.goto('https://x.com/', {
                waitUntil: 'domcontentloaded',
                timeout: 30000
            });

            await this.humanBehavior.randomDelay(2000, 4000);

            // Set cookies from auth data
            if (session.authData && session.authData.cookies_encrypted) {
                const cookiesString = this.decrypt(session.authData.cookies_encrypted);
                if (cookiesString) {
                    const cookies = JSON.parse(cookiesString);
                    
                    for (const cookie of cookies) {
                        try {
                            await page.setCookie({
                                name: cookie.name,
                                value: cookie.value,
                                domain: cookie.domain || '.x.com',
                                path: cookie.path || '/',
                                secure: cookie.secure !== undefined ? cookie.secure : true,
                                httpOnly: cookie.httpOnly !== undefined ? cookie.httpOnly : false
                            });
                        } catch (cookieError) {
                            console.warn(`Failed to set cookie ${cookie.name}:`, cookieError.message);
                        }
                    }

                    // Navigate to home to test authentication
                    await page.goto('https://x.com/home', {
                        waitUntil: 'domcontentloaded',
                        timeout: 30000
                    });

                    await this.humanBehavior.randomDelay(3000, 5000);

                    const isAuthenticated = await this.checkIfLoggedIn(page);
                    if (!isAuthenticated) {
                        throw new Error('Authentication failed with cookies');
                    }

                    console.log(`[TwitterDM-${session.workerId}] Successfully authenticated session`);
                    return true;
                }
            }

            throw new Error('No valid authentication data found');

        } catch (error) {
            console.error(`[TwitterDM-${session.workerId}] Authentication error:`, error);
            throw error;
        }
    }

    async checkIfLoggedIn(page) {
        try {
            return await page.evaluate(() => {
                // Check for various indicators of being logged in
                const indicators = [
                    document.querySelector('[data-testid="SideNav_NewTweet_Button"]') !== null,
                    document.querySelector('[data-testid="primaryColumn"]') !== null,
                    document.querySelector('[aria-label="Home timeline"]') !== null,
                    document.querySelector('[data-testid="AppTabBar_Home_Link"]') !== null,
                    document.querySelector('[data-testid="SideNav_AccountSwitcher_Button"]') !== null
                ];
                
                return indicators.some(indicator => indicator);
            });
        } catch (error) {
            return false;
        }
    }

    async navigateToUserProfile(page, username) {
        const profileUrl = `https://x.com/${username}`;
        console.log(`[TwitterDM] Navigating to profile: ${profileUrl}`);
        
        await page.goto(profileUrl, {
            waitUntil: 'domcontentloaded',
            timeout: 30000
        });

        await this.humanBehavior.randomDelay(3000, 5000);

        // Check if profile exists and is accessible
        const profileStatus = await page.evaluate(() => {
            const pageText = document.body.textContent?.toLowerCase() || '';
            
            if (pageText.includes('account suspended') ||
                pageText.includes('account doesn\'t exist') ||
                pageText.includes('user not found')) {
                return { accessible: false, reason: 'Account suspended or not found' };
            }

            if (pageText.includes('blocked you') || pageText.includes('you are blocked')) {
                return { accessible: false, reason: 'Account has blocked this user' };
            }

            // Check if account is private and we don't follow
            const isPrivate = document.querySelector('[data-testid="privateLockIcon"]') !== null;
            const followButton = document.querySelector('[data-testid="follow"]');
            
            if (isPrivate && followButton) {
                return { accessible: false, reason: 'Private account, not following' };
            }

            return { accessible: true, reason: 'Profile accessible' };
        });

        if (!profileStatus.accessible) {
            throw new Error(`Cannot access profile: ${profileStatus.reason}`);
        }
    }

    async initiateDMConversation(page, username) {
        console.log(`[TwitterDM] Initiating DM conversation with @${username}`);

        // Look for Message button on profile
        const messageButtonSelectors = [
            '[data-testid="sendDMFromProfile"]',
            '[aria-label="Message"]',
            '[aria-label*="Message"]',
            'a[href*="/messages/compose"]',
            'button[aria-label="Message"]'
        ];

        let messageButton = null;
        
        for (const selector of messageButtonSelectors) {
            try {
                await page.waitForSelector(selector, {
                    timeout: 5000,
                    visible: true
                });
                
                messageButton = await page.$(selector);
                if (messageButton) {
                    const isVisible = await page.evaluate(el => {
                        const rect = el.getBoundingClientRect();
                        return rect.width > 0 && rect.height > 0 && el.offsetParent !== null;
                    }, messageButton);
                    
                    if (isVisible) {
                        console.log(`[TwitterDM] Found Message button with selector: ${selector}`);
                        break;
                    }
                    messageButton = null;
                }
            } catch (e) {
                continue;
            }
        }

        if (!messageButton) {
            // Take debug screenshot
            const timestamp = Date.now();
            await page.screenshot({
                path: `./debug-screenshots/twitter-no-message-button-${timestamp}.png`,
                fullPage: true
            });
            throw new Error('Message button not found on profile');
        }

        // Click the Message button
        console.log('[TwitterDM] Clicking Message button...');
        await messageButton.click();
        await this.humanBehavior.randomDelay(3000, 5000);

        // Dismiss any modals that might be blocking the DM composer (with retry logic)
        let modalDismissed = await this.dismissBlockingModals(page);

        // If modal was dismissed, wait a bit longer and try again
        if (modalDismissed) {
            console.log('[TwitterDM] Modal was dismissed, waiting and checking for additional modals...');
            await this.humanBehavior.randomDelay(2000, 3000);
            await this.dismissBlockingModals(page);  // Try one more time
        }

        // Wait for DM composer to appear (increased timeout from 10s to 15s)
        console.log('[TwitterDM] Waiting for DM composer to appear...');
        const composerSelectors = [
            'div[data-testid="dmComposerTextInput"]',
            '[aria-label="Message text"]',
            '[placeholder*="Start a conversation"]',
            'div[contenteditable="true"]'
        ];

        let composer = null;
        for (const selector of composerSelectors) {
            try {
                await page.waitForSelector(selector, {
                    timeout: 15000,  // Increased from 10s to 15s
                    visible: true
                });

                composer = await page.$(selector);
                if (composer) {
                    const isVisible = await page.evaluate(el => {
                        const rect = el.getBoundingClientRect();
                        return rect.width > 0 && rect.height > 0 && el.offsetParent !== null;
                    }, composer);

                    if (isVisible) {
                        console.log(`[TwitterDM] Found DM composer with selector: ${selector}`);
                        break;
                    }
                    composer = null;
                }
            } catch (e) {
                continue;
            }
        }

        // If composer still not found, try dismissing modals one more time and retry
        if (!composer) {
            console.log('[TwitterDM] DM composer not found, trying to dismiss modals again...');
            await this.dismissBlockingModals(page);
            await this.humanBehavior.randomDelay(2000, 3000);

            // Final attempt to find composer
            for (const selector of composerSelectors) {
                try {
                    composer = await page.$(selector);
                    if (composer) {
                        const isVisible = await page.evaluate(el => {
                            const rect = el.getBoundingClientRect();
                            return rect.width > 0 && rect.height > 0 && el.offsetParent !== null;
                        }, composer);

                        if (isVisible) {
                            console.log(`[TwitterDM] Found DM composer with selector on final attempt: ${selector}`);
                            break;
                        }
                        composer = null;
                    }
                } catch (e) {
                    continue;
                }
            }
        }

        if (!composer) {
            const restrictionMessage = await page.evaluate(() => {
                const bodyText = (document.body?.innerText || '').toLowerCase();
                const restrictionChecks = [
                    { match: "can't be messaged", message: 'User has restricted who can message them' },
                    { match: 'doesn\'t allow messages', message: 'User has messaging restrictions enabled' },
                    { match: 'cannot receive direct messages', message: 'User has messaging restrictions enabled' },
                    { match: 'only accepts messages from people they follow', message: 'User has restricted who can message them' },
                    { match: 'protect their tweets', message: 'Account protected by privacy settings' }
                ];

                for (const restriction of restrictionChecks) {
                    if (restriction.match && bodyText.includes(restriction.match)) {
                        return restriction.message;
                    }
                }

                return null;
            });

            if (restrictionMessage) {
                throw new Error(restrictionMessage);
            }

            const timestamp = Date.now();
            await page.screenshot({
                path: `./debug-screenshots/twitter-no-composer-${timestamp}.png`,
                fullPage: true
            });
            throw new Error('DM composer not found after clicking Message button');
        }

        console.log('[TwitterDM] DM composer ready');
    }

    async typeAndSendMessage(page, message, variables = {}) {
        console.log(`[TwitterDM] Typing message: ${message.substring(0, 50)}...`);

        // Replace variables in message with fallback support
        let finalMessage = message;

        // Handle {firstname:fallback} syntax
        const firstnameWithFallbackRegex = /\{firstname:([^}]+)\}/gi;
        if (variables.firstname) {
            finalMessage = finalMessage.replace(firstnameWithFallbackRegex, variables.firstname);
            finalMessage = finalMessage.replace(/\{firstName\}/gi, variables.firstname);
        } else {
            // Replace with fallback value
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
            // Replace with fallback value
            finalMessage = finalMessage.replace(displaynameWithFallbackRegex, (match, fallback) => fallback);
            finalMessage = finalMessage.replace(/\{displayname\}/gi, variables.username || '');
        }

        // Handle {username:fallback} syntax
        const usernameWithFallbackRegex = /\{username:([^}]+)\}/gi;
        if (variables.username) {
            finalMessage = finalMessage.replace(usernameWithFallbackRegex, variables.username);
            finalMessage = finalMessage.replace(/\{username\}/g, variables.username);
        } else {
            // Replace with fallback value
            finalMessage = finalMessage.replace(usernameWithFallbackRegex, (match, fallback) => fallback);
            finalMessage = finalMessage.replace(/\{username\}/g, '');
        }

        // Handle any other variables (legacy support)
        Object.entries(variables).forEach(([key, value]) => {
            if (key !== 'firstname' && key !== 'displayname' && key !== 'displayName' && key !== 'username') {
                const regex = new RegExp(`{${key}}`, 'gi');
                finalMessage = finalMessage.replace(regex, value || '');
            }
        });

        // Find message input
        const inputSelectors = [
            'div[data-testid="dmComposerTextInput"]',
            '[aria-label="Message text"]',
            '[placeholder*="Start a conversation"]',
            'div[contenteditable="true"]'
        ];

        let messageInput = null;
        let inputSelector = null;

        for (const selector of inputSelectors) {
            try {
                messageInput = await page.$(selector);
                if (messageInput) {
                    const isVisible = await page.evaluate(el => {
                        const rect = el.getBoundingClientRect();
                        return rect.width > 0 && rect.height > 0 && el.offsetParent !== null;
                    }, messageInput);
                    
                    if (isVisible) {
                        inputSelector = selector;
                        break;
                    }
                    messageInput = null;
                }
            } catch (e) {
                continue;
            }
        }

        if (!messageInput) {
            throw new Error('Could not find message input field');
        }

        // Click input field
        await messageInput.click();
        await this.humanBehavior.randomDelay(500, 1000);

        // Clear any existing text
        await page.keyboard.down('Control');
        await page.keyboard.press('a');
        await page.keyboard.up('Control');
        await page.keyboard.press('Backspace');

        // Type message with human-like behavior
        await this.humanBehavior.typeMessage(page, finalMessage);

        await this.humanBehavior.randomDelay(1000, 3000);

        // Find and click send button
        const sendSelectors = [
            '[data-testid="dmComposerSendButton"]',
            '[aria-label="Send"]',
            'button[type="submit"]',
            '[data-testid="SendButton"]'
        ];

        let sendButton = null;
        for (const selector of sendSelectors) {
            try {
                sendButton = await page.$(selector);
                if (sendButton) {
                    const isVisible = await page.evaluate(el => {
                        const rect = el.getBoundingClientRect();
                        return rect.width > 0 && rect.height > 0 && el.offsetParent !== null;
                    }, sendButton);
                    
                    if (isVisible) {
                        const isEnabled = await page.evaluate(el => !el.disabled, sendButton);
                        if (isEnabled) break;
                    }
                    sendButton = null;
                }
            } catch (e) {
                continue;
            }
        }

        if (!sendButton) {
            console.log('[TwitterDM] Send button not found, trying Enter key');
            await page.keyboard.press('Enter');
        } else {
            await sendButton.click();
        }

        await this.humanBehavior.randomDelay(2000, 4000);
    }

    async verifyMessageSent(page) {
        try {
            // Wait a moment for the message to appear in the conversation
            await this.humanBehavior.randomDelay(2000, 3000);

            return await page.evaluate(() => {
                // Look for indicators that message was sent successfully
                const indicators = [
                    document.querySelector('[data-testid="DMMessage"]') !== null,
                    document.querySelector('.dm-sent') !== null,
                    document.querySelector('[aria-label="Retry"]') === null // No retry button means success
                ];
                
                return indicators.some(indicator => indicator);
            });
        } catch (error) {
            console.error('Error verifying message sent:', error);
            return false;
        }
    }
}
