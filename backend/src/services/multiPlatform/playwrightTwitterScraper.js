/**
 * PlaywrightTwitterScraper - Native Playwright implementation for Twitter profile scraping
 *
 * This scraper replaces Puppeteer with Playwright to solve:
 * - Frame management issues
 * - "GENERIC_ERROR" profile detection failures
 * - Context destruction errors
 *
 * Key improvements:
 * - Auto-waiting for elements (no manual frame stability checks)
 * - Direct DOM access via locators (no page.evaluate())
 * - Better navigation reliability
 * - Context-based isolation
 */

import { supabase } from '../../config/supabase.js';
import { PlaywrightSearchScraper } from './playwrightSearchScraper.js';
import path from 'path';
import fs from 'fs/promises';

class PlaywrightTwitterScraper {
    constructor(sessionManager) {
        this.sessionManager = sessionManager;
        // Initialize search scraper for delegation
        this.searchScraper = new PlaywrightSearchScraper(this, sessionManager);
        // Import humanBehavior for delays - initialize with fallback immediately
        this.humanBehavior = this._createFallbackBehavior();
        this.humanBehaviorInitialized = false;
        // Campaign context for better logging
        this.currentCampaignId = null;
        this.currentCampaignProgress = { current: 0, total: 0 };
        // Start async initialization (won't block constructor)
        this._initHumanBehavior().catch(err => {
            console.error('[PlaywrightScraper] HumanBehavior initialization failed:', err.message);
        });
    }

    _createFallbackBehavior() {
        // Create a safe fallback object that always works
        return {
            getScrapingDelay: async (platform) => {
                // Return 3-7 seconds with jitter
                const baseDelay = 3000 + Math.random() * 4000;
                const jitter = baseDelay * 0.3 * (Math.random() - 0.5);
                return Math.floor(baseDelay + jitter);
            },
            getTypingDelay: async () => 50 + Math.random() * 100,
            getScrollDelay: async () => 500 + Math.random() * 1000,
            simulateHumanDelay: async (min = 1000, max = 3000) => {
                const delay = min + Math.random() * (max - min);
                return new Promise(resolve => setTimeout(resolve, delay));
            }
        };
    }

    async _initHumanBehavior() {
        try {
            const module = await import('./humanBehaviorEngine.js');
            const loadedBehavior = module.humanBehavior || module.default;

            if (loadedBehavior && typeof loadedBehavior.getScrapingDelay === 'function') {
                this.humanBehavior = loadedBehavior;
                this.humanBehaviorInitialized = true;
                console.log('[PlaywrightScraper] HumanBehavior module loaded successfully');
            } else {
                console.warn('[PlaywrightScraper] HumanBehavior module loaded but missing methods, using fallback');
            }
        } catch (error) {
            console.error('[PlaywrightScraper] Failed to load humanBehaviorEngine:', error.message);
            console.log('[PlaywrightScraper] Using fallback behavior delays');
            // Keep the fallback behavior already set in constructor
        }
    }

    async _ensureHumanBehavior() {
        // Always return the behavior object (either real or fallback)
        // If initialization hasn't completed, fallback is already in place
        if (!this.humanBehavior || typeof this.humanBehavior.getScrapingDelay !== 'function') {
            console.warn('[PlaywrightScraper] HumanBehavior invalid, recreating fallback');
            this.humanBehavior = this._createFallbackBehavior();
        }
        return this.humanBehavior;
    }

    async takeScreenshot(page, name) {
        try {
            const screenshotDir = process.env.SCREENSHOT_DIR || './screenshots';
            await fs.mkdir(screenshotDir, { recursive: true });
            const timestamp = Date.now();
            const filename = `${name}_${timestamp}.png`;
            const filepath = path.join(screenshotDir, filename);
            await page.screenshot({ path: filepath, fullPage: true });
            console.log(`[PlaywrightScraper] Screenshot saved: ${filepath}`);
        } catch (error) {
            console.error('[PlaywrightScraper] Failed to take screenshot:', error.message);
        }
    }

    async randomDelay(min, max) {
        const delay = Math.floor(Math.random() * (max - min + 1)) + min;
        await new Promise(resolve => setTimeout(resolve, delay));
    }

    async navigateToProfile(page, username) {
        const maxRetries = 2;
        let lastError;

        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
                if (attempt > 1) {
                    console.log(`[PlaywrightScraper] Profile navigation retry attempt ${attempt}/${maxRetries} for ${username}`);

                    // Use natural scraping delay for retries with safety check
                    try {
                        const behavior = await this._ensureHumanBehavior();
                        if (behavior && typeof behavior.getScrapingDelay === 'function') {
                            const retryDelay = await behavior.getScrapingDelay('twitter');
                            await new Promise(resolve => setTimeout(resolve, retryDelay));
                        } else {
                            // Fallback to hardcoded delay if behavior is invalid
                            await new Promise(resolve => setTimeout(resolve, 3000 + Math.random() * 2000));
                        }
                    } catch (delayError) {
                        console.warn(`[PlaywrightScraper] Delay calculation failed, using 3s: ${delayError.message}`);
                        await new Promise(resolve => setTimeout(resolve, 3000));
                    }
                }

                const profileUrl = `https://x.com/${username}`;
                console.log(`[PlaywrightScraper] Navigating to: ${profileUrl}`);

                try {
                    // Playwright's navigation with reduced timeout for faster failure detection
                    await page.goto(profileUrl, {
                        waitUntil: 'load',
                        timeout: 25000  // Reduced from 45000ms to 25000ms
                    });
                } catch (navError) {
                    console.log(`[PlaywrightScraper] Load timeout for ${username}, continuing anyway`);
                }

                // Use natural scraping delay with jitter (3-7 seconds + jitter) with safety check
                try {
                    const behavior = await this._ensureHumanBehavior();
                    if (behavior && typeof behavior.getScrapingDelay === 'function') {
                        const scrapingDelay = await behavior.getScrapingDelay('twitter');
                        await new Promise(resolve => setTimeout(resolve, scrapingDelay));
                    } else {
                        // Fallback delay
                        await new Promise(resolve => setTimeout(resolve, 3000 + Math.random() * 2000));
                    }
                } catch (delayError) {
                    console.warn(`[PlaywrightScraper] Scraping delay calculation failed: ${delayError.message}`);
                    await new Promise(resolve => setTimeout(resolve, 3000));
                }

                // Wait for primary content to appear - Playwright auto-waits for visibility
                // Reduced timeout for faster failure detection
                try {
                    await page.waitForSelector('[data-testid="primaryColumn"], [role="main"]', {
                        timeout: 15000,  // Reduced from 30000ms to 15000ms
                        state: 'visible'
                    });
                } catch (selectorError) {
                    console.log(`[PlaywrightScraper] Primary content selector timeout for ${username}`);
                }

                // Check if profile exists and is accessible
                const debugInfo = await this.detectProfileExists(page);

                console.log('[PlaywrightScraper] Profile detection debug:', debugInfo);

                if (!debugInfo.profileExists) {
                    // Take screenshot to see what page is being shown
                    await this.takeScreenshot(page, `profile-access-failed-${username}`);

                    // Create specific error message based on error type
                    let errorMessage = 'Profile not found or not accessible';
                    switch (debugInfo.errorType) {
                        case 'SUSPENDED':
                            errorMessage = `Profile ${username} is suspended`;
                            break;
                        case 'NOT_EXISTS':
                            errorMessage = `Profile ${username} does not exist`;
                            break;
                        case 'RATE_LIMITED':
                            errorMessage = `Rate limited when accessing ${username}`;
                            break;
                        case 'NETWORK_ERROR':
                            errorMessage = `Network error accessing ${username}`;
                            break;
                        default:
                            errorMessage = `Unable to access profile ${username}`;
                    }

                    const error = new Error(errorMessage);
                    error.type = debugInfo.errorType;
                    error.retryable = debugInfo.retryable;

                    // Only retry if the error is retryable and we haven't exceeded max attempts
                    if (debugInfo.retryable && attempt < maxRetries) {
                        console.log(`[PlaywrightScraper] Profile access failed (${debugInfo.errorType}), will retry: ${errorMessage}`);
                        lastError = error;
                        continue;
                    }

                    throw error;
                }

                console.log(`[PlaywrightScraper] Successfully navigated to ${username} profile`);
                return true;

            } catch (error) {
                lastError = error;
                console.error(`[PlaywrightScraper] Failed to navigate to profile ${username} (attempt ${attempt}):`, error.message);

                // Don't retry on non-retryable errors
                if (error.type && !error.retryable) {
                    throw error;
                }

                if (attempt >= maxRetries) {
                    break;
                }
            }
        }

        throw lastError || new Error(`Failed to navigate to profile ${username} after ${maxRetries} attempts`);
    }

    async detectProfileExists(page) {
        try {
            // Better detection with Playwright's locator API
            const hasPrimaryColumn = await page.locator('[data-testid="primaryColumn"]').count() > 0;
            const hasUserName = await page.locator('[data-testid="UserName"]').count() > 0;
            const hasRoleMain = await page.locator('[role="main"]').count() > 0;
            const hasProfileHeader = await page.locator('[data-testid="UserAvatar"]').count() > 0;

            // Check for error messages
            const bodyText = (await page.locator('body').textContent()) || '';
            const bodyTextLower = bodyText.toLowerCase();

            // Categorize different error types
            const accountSuspended = bodyTextLower.includes('account suspended') ||
                                    bodyTextLower.includes('suspended account');
            const accountNotExists = bodyTextLower.includes('this account doesn\'t exist') ||
                                    bodyTextLower.includes('profile not found');
            const rateLimited = bodyTextLower.includes('rate limit') ||
                              bodyTextLower.includes('too many requests');
            const networkError = bodyTextLower.includes('network error') ||
                               bodyTextLower.includes('connection error');

            // Only flag as generic error if it's an actual profile access error (not timeline error)
            const hasGenericError = bodyTextLower.includes('something went wrong') && !hasUserName && !hasProfileHeader;

            const hasProfileContent = hasPrimaryColumn || hasUserName || hasRoleMain || hasProfileHeader;
            const hasErrorContent = accountSuspended || accountNotExists || hasGenericError;

            const errorType = accountSuspended ? 'SUSPENDED' :
                             accountNotExists ? 'NOT_EXISTS' :
                             rateLimited ? 'RATE_LIMITED' :
                             networkError ? 'NETWORK_ERROR' :
                             hasGenericError ? 'GENERIC_ERROR' : 'NONE';

            return {
                hasBody: true,
                bodyText: bodyText.substring(0, 200),
                hasPrimaryColumn,
                hasUserName,
                hasRoleMain,
                url: page.url(),
                profileExists: hasProfileContent && !hasErrorContent,
                errorType,
                errorDetails: {
                    accountSuspended,
                    accountNotExists,
                    rateLimited,
                    networkError,
                    hasGenericError
                },
                retryable: rateLimited || networkError || hasGenericError
            };
        } catch (error) {
            console.error('[PlaywrightScraper] Error detecting profile:', error.message);
            return {
                profileExists: false,
                errorType: 'DETECTION_ERROR',
                retryable: true
            };
        }
    }

    async extractProfileInfo(page) {
        try {
            console.log('[PlaywrightScraper] Extracting profile info...');

            // Helper to safely get text content
            const getTextSafe = async (selector) => {
                try {
                    const element = page.locator(selector).first();
                    const count = await element.count();
                    if (count === 0) return '';
                    return await element.textContent() || '';
                } catch (error) {
                    return '';
                }
            };

            // Helper to safely get attribute
            const getAttributeSafe = async (selector, attribute) => {
                try {
                    const element = page.locator(selector).first();
                    const count = await element.count();
                    if (count === 0) return '';
                    return await element.getAttribute(attribute) || '';
                } catch (error) {
                    return '';
                }
            };

            // Parse numbers with K, M, B suffixes
            const parseNumberWithSuffix = (str) => {
                if (!str) return 0;

                const cleanStr = str.toString().toLowerCase().trim();
                let multiplier = 1;

                if (cleanStr.includes('k')) multiplier = 1000;
                else if (cleanStr.includes('m')) multiplier = 1000000;
                else if (cleanStr.includes('b')) multiplier = 1000000000;

                const number = parseFloat(cleanStr.replace(/[kmb,]/g, ''));
                return Math.round(number * multiplier);
            };

            // Get username
            let username = '';
            const usernameText = await getTextSafe('[data-testid="UserName"] span');
            if (usernameText) {
                const match = usernameText.match(/@([^\s]+)/);
                username = match ? match[1] : '';
            }

            // Fallback: extract username from URL if DOM extraction failed
            if (!username) {
                const url = page.url();
                const urlMatch = url.match(/x\.com\/([^\/\?]+)/);
                username = urlMatch ? urlMatch[1] : 'unknown';
            }

            console.log('[PlaywrightScraper] Username extraction debug:', {
                usernameText,
                extractedUsername: username,
                url: page.url()
            });

            // Get display name
            const displayNameRaw = await getTextSafe('[data-testid="UserName"] span');
            const displayName = displayNameRaw.replace(/@[^\s]+/g, '').trim() || 'Unknown';

            // Get bio
            const bio = await getTextSafe('[data-testid="UserDescription"]');

            // Get follower/following counts
            let followersCount = 0;
            let followingCount = 0;

            try {
                // Get all follow stat links
                const followLinks = page.locator('a[href*="/followers"], a[href*="/following"]');
                const linkCount = await followLinks.count();

                console.log(`[PlaywrightScraper] DEBUG: Found ${linkCount} follow stat links`);

                for (let i = 0; i < linkCount; i++) {
                    const link = followLinks.nth(i);
                    const text = (await link.textContent() || '').toLowerCase();
                    const href = await link.getAttribute('href') || '';

                    console.log(`[PlaywrightScraper] DEBUG: Link ${i}: href="${href}", text="${text}"`);

                    if (href.includes('/followers') && !href.includes('/verified_followers')) {
                        const match = text.match(/(\d+(?:\.\d+)?[kmb]?)\s*followers?/i);
                        if (match) {
                            followersCount = parseNumberWithSuffix(match[1]);
                            console.log(`[PlaywrightScraper] DEBUG: Extracted followers: ${match[1]} -> ${followersCount}`);
                        }
                    } else if (href.includes('/following')) {
                        const match = text.match(/(\d+(?:\.\d+)?[kmb]?)\s*following/i);
                        if (match) {
                            followingCount = parseNumberWithSuffix(match[1]);
                            console.log(`[PlaywrightScraper] DEBUG: Extracted following: ${match[1]} -> ${followingCount}`);
                        }
                    }
                }

                // Fallback: Try alternate selectors if counts are still 0
                if (followersCount === 0 || followingCount === 0) {
                    console.log('[PlaywrightScraper] DEBUG: Trying fallback selectors for follow counts');

                    // Try getting all span elements that might contain follow counts
                    const allSpans = await page.locator('span').allTextContents();
                    for (let i = 0; i < allSpans.length; i++) {
                        const text = allSpans[i].toLowerCase();

                        if (followersCount === 0 && text.includes('follower')) {
                            const match = text.match(/(\d+(?:\.\d+)?[kmb]?)\s*followers?/i);
                            if (match) {
                                followersCount = parseNumberWithSuffix(match[1]);
                                console.log(`[PlaywrightScraper] DEBUG: Fallback extracted followers: ${match[1]} -> ${followersCount}`);
                            }
                        }

                        if (followingCount === 0 && text.includes('following')) {
                            const match = text.match(/(\d+(?:\.\d+)?[kmb]?)\s*following/i);
                            if (match) {
                                followingCount = parseNumberWithSuffix(match[1]);
                                console.log(`[PlaywrightScraper] DEBUG: Fallback extracted following: ${match[1]} -> ${followingCount}`);
                            }
                        }

                        if (followersCount > 0 && followingCount > 0) break;
                    }
                }
            } catch (error) {
                console.log('[PlaywrightScraper] Error parsing follow counts:', error.message);
            }

            // Check if verified
            const verifiedCount = await page.locator('[data-testid="icon-verified"], [aria-label*="Verified"]').count();
            const isVerified = verifiedCount > 0;

            // Get profile image
            const profileImage = await getAttributeSafe('[data-testid="UserAvatar"] img', 'src');

            // Get join date if available
            const joinDate = await getTextSafe('[data-testid="UserJoinDate"]');

            // Get location if available
            const location = await getTextSafe('[data-testid="UserLocation"]');

            // Get website if available
            const website = await getAttributeSafe('[data-testid="UserUrl"] a', 'href');

            // Check if private
            const privateLockCount = await page.locator('[data-testid="privateLockIcon"]').count();
            const isPrivate = privateLockCount > 0;

            const profileInfo = {
                username: username || 'unknown',
                displayName: displayName,
                bio: bio,
                followersCount: followersCount,
                followingCount: followingCount,
                isVerified: isVerified,
                profileImage: profileImage,
                joinDate: joinDate,
                location: location,
                website: website,
                isPrivate: isPrivate,
                scrapedAt: new Date().toISOString()
            };

            // Build log context with campaign info if available
            const logContext = {
                username: profileInfo.username,
                displayName: profileInfo.displayName,
                followersCount: profileInfo.followersCount,
                followingCount: profileInfo.followingCount
            };

            if (this.currentCampaignId) {
                logContext.campaignId = this.currentCampaignId;
            }

            if (this.currentCampaignProgress.total > 0) {
                logContext.progress = `${this.currentCampaignProgress.current}/${this.currentCampaignProgress.total}`;
            }

            console.log('[PlaywrightScraper] Extracted profile info:', logContext);

            return profileInfo;

        } catch (error) {
            console.error('[PlaywrightScraper] Error extracting profile info:', error.message);
            return {
                username: 'unknown',
                displayName: 'Unknown',
                bio: '',
                followersCount: 0,
                followingCount: 0,
                isVerified: false,
                profileImage: '',
                joinDate: '',
                location: '',
                website: '',
                isPrivate: false,
                scrapedAt: new Date().toISOString()
            };
        }
    }

    async updateCampaignProgress(campaignId, phase, current, total, message) {
        try {
            const progress = total > 0 ? Math.round((current / total) * 100) : 0;
            await supabase
                .from('campaigns')
                .update({
                    currentPhase: phase,
                    progress: progress,
                    statusMessage: message,
                    lastActivityAt: new Date().toISOString()
                })
                .eq('id', campaignId);
        } catch (error) {
            console.error('[PlaywrightScraper] Error updating campaign progress:', error.message);
        }
    }

    parseNumberWithSuffix(str) {
        if (!str) return 0;

        const cleanStr = str.toString().toLowerCase().trim();
        let multiplier = 1;

        if (cleanStr.includes('k')) multiplier = 1000;
        else if (cleanStr.includes('m')) multiplier = 1000000;
        else if (cleanStr.includes('b')) multiplier = 1000000000;

        const number = parseFloat(cleanStr.replace(/[kmb,]/g, ''));
        return Math.round(number * multiplier);
    }

    /**
     * High-level wrapper methods for compatibility with TwitterContainerScraper
     * These are simplified implementations focusing on profile scraping
     */

    async scrapeLeads(campaignId, accountId, targetUsername, leadSourceType, targetCount = 100, filters = {}, userDataDir = null) {
        // Set campaign context for logging
        this.currentCampaignId = campaignId;
        this.currentCampaignProgress = { current: 0, total: targetCount };

        console.log(`[PlaywrightScraper] scrapeLeads called - targetUsername: ${targetUsername}, type: ${leadSourceType}`);
        console.log(`[PlaywrightScraper] Note: Full follower/following scraping not yet implemented in Playwright version`);
        console.log(`[PlaywrightScraper] This will perform basic profile validation only`);

        const operationId = `scraping-${campaignId}-${Date.now()}`;
        let page = null;
        let session = null;

        try {
            // Get session from sessionManager
            const sessions = Array.from(this.sessionManager.sessions.values());
            session = sessions.find(s => s.accountId === accountId);

            if (!session) {
                throw new Error(`No session found for accountId: ${accountId}`);
            }

            // Acquire session for this operation
            await this.sessionManager.acquireSessionForOperation(session, operationId);

            // Get page for this session
            page = await this.sessionManager.getPageForSession(session);

            // Navigate to the target profile
            await this.navigateToProfile(page, targetUsername);

            // Extract profile info
            const profileInfo = await this.extractProfileInfo(page);

            // For now, return the target profile as a single lead
            // Full follower/following extraction to be implemented
            return {
                success: true,
                leadsCollected: 1,
                leads: [{
                    ...profileInfo,
                    source: leadSourceType,
                    sourceUsername: targetUsername
                }],
                error: null
            };

        } catch (error) {
            console.error(`[PlaywrightScraper] scrapeLeads error:`, error.message);
            return {
                success: false,
                leadsCollected: 0,
                leads: [],
                error: error.message
            };
        } finally {
            // Release session operation
            if (session) {
                try {
                    await this.sessionManager.releaseSessionForOperation(session, operationId);
                } catch (e) {
                    console.log(`[PlaywrightScraper] Failed to release session:`, e.message);
                }
            }

            // Clean up page created during this operation
            try {
                if (page && !page.isClosed()) {
                    await page.close();
                    console.log(`[PlaywrightScraper] Page closed for campaign ${campaignId}`);
                }
            } catch (e) {
                console.log(`[PlaywrightScraper] Failed to close page:`, e.message);
            }
        }
    }

    async scrapeLeadsBySearch(campaignId, accountId, searchConfig, targetCount = 100, filters = {}, userDataDir = null) {
        // Set campaign context for logging
        this.currentCampaignId = campaignId;
        this.currentCampaignProgress = { current: 0, total: targetCount };

        console.log(`[PlaywrightScraper] scrapeLeadsBySearch called - delegating to search scraper`);
        console.log(`[PlaywrightScraper] searchConfig:`, searchConfig);

        try {
            // Get session from sessionManager
            const sessions = Array.from(this.sessionManager.sessions.values());
            const session = sessions.find(s => s.accountId === accountId);

            if (!session) {
                throw new Error(`No session found for accountId: ${accountId}`);
            }

            // Delegate to search scraper
            return await this.searchScraper.scrapeLeadsBySearch(
                campaignId,
                accountId,
                searchConfig,
                targetCount,
                filters,
                session
            );

        } catch (error) {
            console.error(`[PlaywrightScraper] scrapeLeadsBySearch error:`, error.message);
            return {
                success: false,
                leadsCollected: 0,
                leads: [],
                error: error.message
            };
        }
    }
}

export { PlaywrightTwitterScraper };
