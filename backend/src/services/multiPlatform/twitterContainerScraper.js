import { twitterAuth } from '../twitter/auth.js';
import { PlaywrightTwitterScraper } from './playwrightTwitterScraper.js';
import fs from 'fs/promises';
import path from 'path';

export class TwitterContainerScraper {
    constructor(sessionManager) {
        // Playwright only - no conditional logic
        console.log('[TwitterContainerScraper] Using Playwright scraper');
        this.scraper = new PlaywrightTwitterScraper(sessionManager);
        this.sessionManager = sessionManager;
    }

    /**
     * Scrape leads using containerized browser with persistent sessions
     * @param {Object} session - The persistent browser session
     * @param {Object} scrapingParams - Scraping parameters
     * @param {string} scrapingCampaignId - Scraping campaign ID
     * @param {Function} progressCallback - Progress callback function
     * @returns {Promise<Object>} Scraping results
     */
    async scrapeLeadsInContainer(session, scrapingParams, scrapingCampaignId, progressCallback) {
        const { campaignId, targetValue, targetType, targetCount, filters, leadListId, searchConfig } = scrapingParams;

        console.log(`[TwitterContainerScraper] Starting containerized scraping for campaign ${campaignId}`);
        console.log(`[TwitterContainerScraper] Source type: ${targetType}`);
        console.log(`[TwitterContainerScraper] Using persistent userDataDir: ${session.userDataDir}`);

        try {
            if (progressCallback) progressCallback(5);

            // Clean up any existing Chrome lock files
            await this.cleanupChromeProfile(session.userDataDir);

            if (progressCallback) progressCallback(10);

            // DON'T override browserManager - use it properly!
            // The browser manager already handles proxy authentication correctly
            console.log(`[TwitterContainerScraper] Using properly configured browser manager with persistent sessions`);

            // Log proxy status before scraping
            if (session.proxyUrl) {
                // Mask proxy URL for logging
                const maskedProxy = session.proxyUrl.replace(/:([^:]+)@/, ':***@');
                console.log(`[TwitterContainerScraper] ✓ Proxy configured for scraping: ${maskedProxy}`);
            } else {
                console.log(`[TwitterContainerScraper] ⚠️  No proxy configured for scraping - using direct connection`);
            }

            let result;

            // Route to appropriate scraping method based on source type
            const isSearchType = targetType === 'keyword_search' || targetType === 'advanced_search';

            if (isSearchType) {
                // Keyword/Advanced Search - use search-based scraping
                console.log(`[TwitterContainerScraper] Using search-based scraping method`);

                // Build searchConfig if not provided
                let finalSearchConfig = searchConfig;
                if (!finalSearchConfig || !finalSearchConfig.keywords) {
                    // Parse keywords from targetValue (which is stringified JSON array)
                    let keywords = [];
                    try {
                        keywords = JSON.parse(targetValue);
                        if (!Array.isArray(keywords)) {
                            keywords = [targetValue];
                        }
                    } catch (e) {
                        // If parsing fails, treat targetValue as single keyword
                        keywords = [targetValue];
                    }

                    finalSearchConfig = {
                        keywords: keywords,
                        matchLogic: 'any',
                        includeHashtags: false,
                        includeMentions: false,
                        advancedFilters: {}
                    };
                    console.log(`[TwitterContainerScraper] Built searchConfig from targetValue:`, finalSearchConfig);
                } else {
                    console.log(`[TwitterContainerScraper] Using provided searchConfig:`, finalSearchConfig);
                }

                // Call search-based scraping method
                result = await this.scraper.scrapeLeadsBySearch(
                    scrapingCampaignId,
                    session.accountId,
                    finalSearchConfig,
                    targetCount,
                    filters,
                    session.userDataDir
                );
            } else {
                // Followers/Following/Hashtag - use profile-based scraping
                console.log(`[TwitterContainerScraper] Using profile-based scraping method`);
                console.log(`[TwitterContainerScraper] Target: ${targetValue}, Type: ${targetType}`);

                result = await this.scraper.scrapeLeads(
                    scrapingCampaignId,
                    session.accountId,
                    targetValue,
                    targetType,
                    targetCount,
                    filters,
                    session.userDataDir
                );
            }

            console.log(`[TwitterContainerScraper] Scraping completed with persistent sessions: ${result.leadsCollected || 0} leads`);

            if (progressCallback) progressCallback(100);

            return {
                success: result.success,
                leadsCollected: result.leadsCollected || 0,
                error: result.success ? null : result.error,
                leads: result.leads || []
            };

        } catch (error) {
            console.error(`[TwitterContainerScraper] Scraping error for campaign ${campaignId}:`, error);

            if (progressCallback) progressCallback(100);

            return {
                success: false,
                leadsCollected: 0,
                error: error.message,
                leads: []
            };
        }
    }

    async checkIfLoggedIn(page) {
        try {
            // Check for login indicators
            const loginIndicators = await page.$eval('body', (body) => ({
                hasLoginForm: !!body.querySelector('input[name="session[username_or_email]"]'),
                hasHomeTimeline: !!body.querySelector('[data-testid="primaryColumn"]'),
                hasUserMenu: !!body.querySelector('[data-testid="SideNav_AccountSwitcher_Button"]')
            }));
            
            return loginIndicators.hasHomeTimeline || loginIndicators.hasUserMenu;
        } catch (error) {
            console.error('[TwitterContainerScraper] Error checking login status:', error);
            return false;
        }
    }

    async extractLeadsFromPage(page, targetCount, progressCallback) {
        const leads = [];
        let scrollAttempts = 0;
        const maxScrollAttempts = 20;

        console.log(`[TwitterContainerScraper] Starting lead extraction (target: ${targetCount})`);

        while (leads.length < targetCount && scrollAttempts < maxScrollAttempts) {
            // Extract users from current page
            const newUsers = await page.evaluate(() => {
                const userElements = document.querySelectorAll('div[data-testid="cellInnerDiv"]');
                const users = [];
                
                userElements.forEach(element => {
                    const usernameLink = element.querySelector('a[href^="/"]');
                    const displayNameElement = element.querySelector('div[dir="ltr"] span');
                    
                    if (usernameLink && displayNameElement) {
                        const href = usernameLink.getAttribute('href');
                        const username = href.replace('/', '');
                        const displayName = displayNameElement.textContent;
                        
                        if (username && !username.includes('/') && username.length > 0) {
                            users.push({
                                username,
                                displayName,
                                profileUrl: `https://x.com${href}`
                            });
                        }
                    }
                });
                
                return users;
            });

            // Add new unique users
            newUsers.forEach(user => {
                if (!leads.find(lead => lead.username === user.username)) {
                    leads.push(user);
                }
            });

            console.log(`[TwitterContainerScraper] Extracted ${leads.length} leads so far...`);

            if (progressCallback) {
                const progress = 60 + ((leads.length / targetCount) * 20); // 60-80% range
                progressCallback(Math.min(progress, 80));
            }

            if (leads.length >= targetCount) break;

            // Scroll down to load more
            await page.evaluate(() => {
                window.scrollTo(0, document.body.scrollHeight);
            });

            // Wait for new content to load
            await page.waitForTimeout(2000 + Math.random() * 1000);
            scrollAttempts++;
        }

        console.log(`[TwitterContainerScraper] Lead extraction completed: ${leads.length} leads`);
        return leads.slice(0, targetCount);
    }

    async saveLeadsToDatabase(leads, scrapingCampaignId, sourceType, sourceValue) {
        if (!leads || leads.length === 0) {
            return 0;
        }

        try {
            const { supabase } = await import('../../config/supabase.js');
            
            const leadsToInsert = leads.map(lead => ({
                scraping_campaign_id: scrapingCampaignId,
                username: lead.username,
                source_type: sourceType,
                source_value: sourceValue,
                profile_data: {
                    displayName: lead.displayName,
                    profileUrl: lead.profileUrl,
                    scrapedAt: new Date().toISOString()
                },
                is_filtered: false,
                priority: Math.floor(Math.random() * 100),
                status: 'new',
                collected_at: new Date().toISOString(),
                created_at: new Date().toISOString()
            }));

            const { error } = await supabase
                .from('scraping_campaign_leads')
                .insert(leadsToInsert);

            if (error) {
                console.error('[TwitterContainerScraper] Error saving leads:', error);
                return 0;
            }

            console.log(`[TwitterContainerScraper] Saved ${leadsToInsert.length} leads to database`);
            return leadsToInsert.length;

        } catch (error) {
            console.error('[TwitterContainerScraper] Error in saveLeadsToDatabase:', error);
            return 0;
        }
    }

    /**
     * Clean up Chrome profile lock files that might prevent new instances
     */
    async cleanupChromeProfile(userDataDir) {
        try {
            // List of Chrome lock files that can prevent startup
            const lockFiles = [
                'SingletonLock',
                'SingletonSocket',
                'SingletonCookie',
                'lockfile'
            ];

            for (const lockFile of lockFiles) {
                const lockPath = path.join(userDataDir, lockFile);
                try {
                    await fs.unlink(lockPath);
                    console.log(`[TwitterContainerScraper] Removed Chrome lock file: ${lockFile}`);
                } catch (unlinkError) {
                    // File might not exist, which is fine
                    if (unlinkError.code !== 'ENOENT') {
                        console.warn(`[TwitterContainerScraper] Error removing ${lockFile}:`, unlinkError.message);
                    }
                }
            }
        } catch (error) {
            console.warn('[TwitterContainerScraper] Error during Chrome profile cleanup:', error.message);
        }
    }
}