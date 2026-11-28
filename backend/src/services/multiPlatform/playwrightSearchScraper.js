/**
 * PlaywrightSearchScraper - Complete Twitter search scraping implementation
 *
 * Features:
 * - Sequential and combined keyword search strategies
 * - Smart scrolling with exponential backoff
 * - Profile batch processing with natural delays
 * - Comprehensive filter application
 * - Incremental saves and progress tracking
 * - Graceful error handling
 */

import { supabase } from '../../config/supabase.js';
import { TwitterQueryBuilder } from '../twitter/queryBuilder.js';
import { twitterAuth } from '../twitter/auth.js';
import path from 'path';
import fs from 'fs/promises';

class PlaywrightSearchScraper {
    constructor(profileScraper, sessionManager) {
        this.profileScraper = profileScraper;
        this.sessionManager = sessionManager;
        // Import humanBehavior for delays - initialize with fallback immediately
        this.humanBehavior = this._createFallbackBehavior();
        this.humanBehaviorInitialized = false;
        // Start async initialization (won't block constructor)
        this._initHumanBehavior().catch(err => {
            console.error('[PlaywrightSearchScraper] HumanBehavior initialization failed:', err.message);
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
                console.log('[PlaywrightSearchScraper] HumanBehavior module loaded successfully');
            } else {
                console.warn('[PlaywrightSearchScraper] HumanBehavior module loaded but missing methods, using fallback');
            }
        } catch (error) {
            console.error('[PlaywrightSearchScraper] Failed to load humanBehaviorEngine:', error.message);
            console.log('[PlaywrightSearchScraper] Using fallback behavior delays');
            // Keep the fallback behavior already set in constructor
        }
    }

    async _ensureHumanBehavior() {
        // Always return the behavior object (either real or fallback)
        // If initialization hasn't completed, fallback is already in place
        if (!this.humanBehavior || typeof this.humanBehavior.getScrapingDelay !== 'function') {
            console.warn('[PlaywrightSearchScraper] HumanBehavior invalid, recreating fallback');
            this.humanBehavior = this._createFallbackBehavior();
        }
        return this.humanBehavior;
    }

    /**
     * Main entry point for search-based lead scraping
     */
    async scrapeLeadsBySearch(campaignId, accountId, searchConfig, targetCount, filters, session) {
        console.log(`[PlaywrightSearchScraper] Starting search scraping for campaign ${campaignId}`);
        console.log(`[PlaywrightSearchScraper] Target count: ${targetCount}, Keywords: ${searchConfig.keywords}`);

        const operationId = `scraping-${campaignId}-${Date.now()}`;
        let page = null;

        try {
            // Acquire session for this operation
            await this.sessionManager.acquireSessionForOperation(session, operationId);

            page = await this.sessionManager.getPageForSession(session);

            // Authenticate with Twitter using cookies from auth_data
            if (session.authData && session.authData.cookies_encrypted) {
                console.log(`[PlaywrightSearchScraper] Authenticating with Twitter for account ${session.username}`);

                // Decrypt cookies
                const encryptedCookies = session.authData.cookies_encrypted;
                const decryptedCookies = twitterAuth.decrypt(encryptedCookies);

                if (decryptedCookies) {
                    // Parse cookies from JSON string to array
                    let cookiesArray;
                    try {
                        cookiesArray = JSON.parse(decryptedCookies);
                    } catch (parseError) {
                        throw new Error(`Failed to parse cookies: ${parseError.message}`);
                    }

                    // Login with cookies
                    const authResult = await twitterAuth.loginWithCookies(
                        page,
                        session.accountId,
                        session.username,
                        cookiesArray,
                        session.userDataDir
                    );

                    if (!authResult.success) {
                        throw new Error(`Authentication failed: ${authResult.message || authResult.error}`);
                    }

                    console.log(`[PlaywrightSearchScraper] ✅ Authentication successful for ${session.username}`);
                } else {
                    console.warn(`[PlaywrightSearchScraper] Failed to decrypt cookies for ${session.username}`);
                }
            } else {
                console.warn(`[PlaywrightSearchScraper] No auth_data found for account ${session.username}, proceeding without authentication`);
            }

            let users = [];
            const seenUsernames = new Set();

            // Determine search strategy based on keyword configuration
            const shouldSearchSequentially = searchConfig.keywords?.length > 1 &&
                                            searchConfig.matchLogic === 'any';

            if (shouldSearchSequentially) {
                console.log(`[PlaywrightSearchScraper] Using sequential keyword search for ${searchConfig.keywords.length} keywords`);
                users = await this.searchSequentially(page, searchConfig, targetCount, seenUsernames, campaignId);
            } else {
                console.log(`[PlaywrightSearchScraper] Using combined query search`);
                users = await this.searchCombined(page, searchConfig, targetCount, campaignId);
            }

            console.log(`[PlaywrightSearchScraper] Collected ${users.length} unique users from search`);

            // Process users in batches to get full profile details
            const collectedLeads = await this.processUserBatches(page, users, targetCount, campaignId);

            console.log(`[PlaywrightSearchScraper] Collected ${collectedLeads.length} profile details`);

            // Apply filters
            const filteredLeads = await this.applyFilters(collectedLeads, filters);

            console.log(`[PlaywrightSearchScraper] After filtering: ${filteredLeads.length} leads`);

            // Final save to database
            await this.saveLeadsBatch(filteredLeads, campaignId);

            await this.updateCampaignProgress(
                campaignId,
                'finalizing',
                filteredLeads.length,
                targetCount,
                `Completed: ${filteredLeads.length} leads collected and saved`
            );

            return {
                success: true,
                leadsCollected: filteredLeads.length,
                leads: filteredLeads,
                error: null
            };

        } catch (error) {
            console.error(`[PlaywrightSearchScraper] Error in scrapeLeadsBySearch:`, error);
            return {
                success: false,
                leadsCollected: 0,
                leads: [],
                error: error.message
            };
        } finally {
            // Release session operation
            try {
                await this.sessionManager.releaseSessionForOperation(session, operationId);
            } catch (e) {
                console.log(`[PlaywrightSearchScraper] Failed to release session:`, e.message);
            }

            // Clean up page created during this operation
            try {
                if (page && !page.isClosed()) {
                    await page.close();
                    console.log(`[PlaywrightSearchScraper] Page closed for campaign ${campaignId}`);
                }
            } catch (e) {
                console.log(`[PlaywrightSearchScraper] Failed to close page:`, e.message);
            }
        }
    }

    /**
     * Sequential keyword search - searches each keyword individually
     */
    async searchSequentially(page, searchConfig, targetCount, seenUsernames, campaignId) {
        const users = [];

        for (let i = 0; i < searchConfig.keywords.length && users.length < targetCount; i++) {
            const keyword = searchConfig.keywords[i];
            console.log(`[PlaywrightSearchScraper] Searching keyword ${i + 1}/${searchConfig.keywords.length}: "${keyword}"`);

            const singleKeywordConfig = {
                ...searchConfig,
                keywords: [keyword]
            };

            // Try with &f=live (Latest tweets) first
            await this.navigateToSearch(page, singleKeywordConfig, true);
            let keywordUsers = await this.extractUsersFromSearchResults(
                page,
                targetCount - users.length
            );

            // Retry without filter if insufficient results (< 50% of target)
            if (keywordUsers.length < (targetCount - users.length) * 0.5 && keywordUsers.length < targetCount) {
                console.log(`[PlaywrightSearchScraper] Insufficient results with live filter (${keywordUsers.length}), retrying with top results`);
                await page.waitForTimeout(2000);
                await this.navigateToSearch(page, singleKeywordConfig, false);
                const topUsers = await this.extractUsersFromSearchResults(page, targetCount - users.length);

                // Merge and deduplicate
                const mergedUsers = [...keywordUsers, ...topUsers];
                const uniqueUsers = [];
                const localSeen = new Set();

                for (const user of mergedUsers) {
                    if (!localSeen.has(user.username)) {
                        localSeen.add(user.username);
                        uniqueUsers.push(user);
                    }
                }

                keywordUsers = uniqueUsers;
            }

            // Deduplicate against global set and tag with source keyword
            for (const user of keywordUsers) {
                if (!seenUsernames.has(user.username)) {
                    seenUsernames.add(user.username);
                    users.push({ ...user, sourceKeyword: keyword });
                }
            }

            await this.updateCampaignProgress(
                campaignId,
                'collecting_leads',
                users.length,
                targetCount,
                `Collected ${users.length}/${targetCount} from keyword: ${keyword}`
            );

            // Delay between keywords (3-5 seconds)
            await page.waitForTimeout(3000 + Math.random() * 2000);
        }

        return users;
    }

    /**
     * Combined query search - single query with all keywords
     */
    async searchCombined(page, searchConfig, targetCount, campaignId) {
        // Try with &f=live first
        await this.navigateToSearch(page, searchConfig, true);
        let users = await this.extractUsersFromSearchResults(page, targetCount);

        // Retry without filter if insufficient results
        if (users.length < targetCount * 0.5 && users.length < targetCount) {
            console.log(`[PlaywrightSearchScraper] Insufficient results with live filter (${users.length}), retrying with top results`);
            await page.waitForTimeout(2000);
            await this.navigateToSearch(page, searchConfig, false);
            const topUsers = await this.extractUsersFromSearchResults(page, targetCount);

            // Merge and deduplicate
            const allUsers = [...users, ...topUsers];
            users = allUsers.filter((user, index, arr) =>
                arr.findIndex(u => u.username === user.username) === index
            );
        }

        await this.updateCampaignProgress(
            campaignId,
            'collecting_leads',
            users.length,
            targetCount,
            `Collected ${users.length} users from search`
        );

        return users;
    }

    /**
     * Navigate to Twitter search page with query
     */
    async navigateToSearch(page, searchConfig, useLiveFilter = true) {
        try {
            const query = TwitterQueryBuilder.buildQuery(searchConfig);
            const encodedQuery = encodeURIComponent(query);
            const liveFilter = useLiveFilter ? '&f=live' : '';
            const searchUrl = `https://x.com/search?q=${encodedQuery}&src=typed_query${liveFilter}`;

            console.log(`[PlaywrightSearchScraper] Navigating to search: ${query.substring(0, 100)}...`);

            await page.goto(searchUrl, { waitUntil: 'load', timeout: 45000 });

            // Wait for search results to load
            try {
                await page.waitForSelector('[data-testid="tweet"], [role="main"]', {
                    timeout: 30000,
                    state: 'visible'
                });
            } catch (selectorError) {
                console.log(`[PlaywrightSearchScraper] Search results selector timeout, continuing anyway`);
            }

            // Small delay after navigation
            await page.waitForTimeout(2000 + Math.random() * 1000);

        } catch (error) {
            console.error(`[PlaywrightSearchScraper] Navigation to search failed:`, error.message);
            throw error;
        }
    }

    /**
     * Extract users from search results with scrolling
     */
    async extractUsersFromSearchResults(page, maxUsers) {
        console.log(`[PlaywrightSearchScraper] Extracting up to ${maxUsers} users from search results`);

        const users = [];
        const seenUsernames = new Set();
        let scrollsWithoutNewUsers = 0;
        let totalScrolls = 0;
        const maxScrolls = Math.min(Math.ceil(maxUsers / 10) + 30, 500);

        while (users.length < maxUsers && totalScrolls < maxScrolls) {
            // Extract users from current viewport
            const tweets = await page.locator('[data-testid="tweet"]').all();
            let foundNewUsers = false;

            for (const tweet of tweets) {
                if (users.length >= maxUsers) break;

                try {
                    // Extract username from profile link
                    const usernameLink = tweet.locator('a[href^="/"]').first();
                    const href = await usernameLink.getAttribute('href').catch(() => null);

                    if (!href || href.includes('/status/') || href.includes('/search') || href.includes('/i/')) {
                        continue;
                    }

                    const username = href.replace('/', '').split('/')[0];

                    if (seenUsernames.has(username)) continue;

                    seenUsernames.add(username);
                    foundNewUsers = true;

                    // Extract metadata from tweet
                    const displayName = await tweet.locator('[data-testid="User-Name"] span')
                        .first().textContent().catch(() => '');

                    const isVerified = await tweet.locator('[data-testid="icon-verified"]').count() > 0;

                    const profileImage = await tweet.locator('img[src*="profile_images"]')
                        .getAttribute('src').catch(() => '');

                    users.push({
                        username,
                        displayName: displayName.replace(/@.+$/, '').trim(),
                        isVerified,
                        profileImage
                    });

                } catch (error) {
                    // Skip this tweet on error
                    continue;
                }
            }

            if (!foundNewUsers) {
                scrollsWithoutNewUsers++;
                if (scrollsWithoutNewUsers >= 20) {
                    console.log(`[PlaywrightSearchScraper] No new users found in 20 scrolls, stopping`);
                    break;
                }
            } else {
                scrollsWithoutNewUsers = 0;
            }

            // Log progress
            if (totalScrolls % 10 === 0) {
                console.log(`[PlaywrightSearchScraper] Progress: ${users.length}/${maxUsers} users, ${totalScrolls} scrolls`);
            }

            // Scroll to load more results
            await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

            // Wait with exponential backoff if not finding users
            let delay = 3000 + Math.random() * 2000; // Base 3-5s
            if (scrollsWithoutNewUsers > 5) delay = 4000 + Math.random() * 3000; // 4-7s
            if (scrollsWithoutNewUsers > 10) delay = 6000 + Math.random() * 4000; // 6-10s

            await page.waitForTimeout(delay);

            // Human-like scroll jitter
            await page.evaluate(() => window.scrollBy(0, 100));
            await page.waitForTimeout(500);
            await page.evaluate(() => window.scrollBy(0, -50));
            await page.waitForTimeout(800);

            totalScrolls++;
        }

        console.log(`[PlaywrightSearchScraper] Extracted ${users.length} unique users after ${totalScrolls} scrolls`);
        return users;
    }

    /**
     * Process users in batches to get full profile details
     */
    async processUserBatches(page, users, targetCount, campaignId) {
        console.log(`[PlaywrightSearchScraper] Processing ${users.length} users to extract full profile details`);

        const collectedLeads = [];
        const batchSize = 5;

        for (let i = 0; i < users.length && collectedLeads.length < targetCount; i += batchSize) {
            const batch = users.slice(i, Math.min(i + batchSize, users.length));

            for (const user of batch) {
                if (collectedLeads.length >= targetCount) break;

                try {
                    // Navigate to profile
                    await this.profileScraper.navigateToProfile(page, user.username);

                    // Update progress counter before extracting
                    this.profileScraper.currentCampaignProgress.current = collectedLeads.length + 1;

                    // Extract full profile info
                    const profileInfo = await this.profileScraper.extractProfileInfo(page);

                    // Combine search metadata with profile data
                    collectedLeads.push({
                        ...profileInfo,
                        source: 'keyword_search',
                        sourceKeyword: user.sourceKeyword || null,
                        displayNameFromSearch: user.displayName,
                        verifiedFromSearch: user.isVerified
                    });

                    // Update progress and save every 50 leads
                    if (collectedLeads.length % 50 === 0) {
                        await this.updateCampaignProgress(
                            campaignId,
                            'collecting_profiles',
                            collectedLeads.length,
                            targetCount,
                            `Collected ${collectedLeads.length}/${targetCount} profile details`
                        );
                        await this.saveLeadsBatch(collectedLeads.slice(-50), campaignId);
                    }

                    // Natural delay between profiles
                    const behavior = await this._ensureHumanBehavior();
                    const delay = await behavior.getScrapingDelay('twitter');
                    await page.waitForTimeout(delay);

                } catch (error) {
                    console.error(`[PlaywrightSearchScraper] Failed to scrape profile ${user.username}:`, error.message);

                    // Include user with minimal data + error flag (unless suspended/not exists)
                    if (!error.type || !['SUSPENDED', 'NOT_EXISTS'].includes(error.type)) {
                        collectedLeads.push({
                            username: user.username,
                            displayName: user.displayName,
                            bio: '',
                            followersCount: 0,
                            followingCount: 0,
                            error: error.message,
                            source: 'keyword_search',
                            sourceKeyword: user.sourceKeyword || null
                        });
                    }
                }
            }

            // Delay between batches (10-20 seconds)
            if (i + batchSize < users.length && collectedLeads.length < targetCount) {
                await page.waitForTimeout(10000 + Math.random() * 10000);
            }
        }

        return collectedLeads;
    }

    /**
     * Apply filters to collected leads
     */
    async applyFilters(leads, filters) {
        if (!filters || Object.keys(filters).length === 0) {
            console.log(`[PlaywrightSearchScraper] No filters to apply`);
            return leads;
        }

        console.log(`[PlaywrightSearchScraper] Applying filters:`, filters);

        const filtered = leads.filter(lead => {
            // Follower count filter
            if (filters.follower_count) {
                const { min, max } = filters.follower_count;
                if (min && lead.followersCount < min) return false;
                if (max && lead.followersCount > max) return false;
            }

            // Following count filter
            if (filters.following_count) {
                const { min, max } = filters.following_count;
                if (min && lead.followingCount < min) return false;
                if (max && lead.followingCount > max) return false;
            }

            // Bio keyword filter (comma-separated, case-insensitive)
            if (filters.bio_keyword) {
                const keywords = filters.bio_keyword.split(',').map(k => k.trim().toLowerCase());
                const bio = (lead.bio || '').toLowerCase();
                const hasKeyword = keywords.some(keyword => bio.includes(keyword));
                if (!hasKeyword) return false;
            }

            // Verification filter
            if (filters.is_verified !== undefined) {
                if (lead.isVerified !== filters.is_verified) return false;
            }

            return true;
        });

        console.log(`[PlaywrightSearchScraper] Filtered ${leads.length} leads down to ${filtered.length}`);
        return filtered;
    }

    /**
     * Save leads batch to database
     */
    async saveLeadsBatch(leads, campaignId) {
        if (!leads || leads.length === 0) return;

        try {
            const leadsToSave = leads.map(lead => ({
                scraping_campaign_id: campaignId,
                username: lead.username,
                source_type: lead.source || 'keyword_search',
                source_value: lead.sourceKeyword || null,
                profile_data: {
                    displayName: lead.displayName,
                    bio: lead.bio,
                    followersCount: lead.followersCount,
                    followingCount: lead.followingCount,
                    isVerified: lead.isVerified,
                    profileImage: lead.profileImage,
                    joinDate: lead.joinDate,
                    location: lead.location,
                    website: lead.website,
                    isPrivate: lead.isPrivate
                },
                is_filtered: false,
                collected_at: new Date().toISOString()
            }));

            const { error } = await supabase
                .from('scraping_campaign_leads')
                .upsert(leadsToSave, {
                    onConflict: 'scraping_campaign_id,username',
                    ignoreDuplicates: false
                });

            if (error) {
                console.error(`[PlaywrightSearchScraper] Error saving leads batch:`, error);
            } else {
                console.log(`[PlaywrightSearchScraper] Saved ${leads.length} leads to database`);
            }

        } catch (error) {
            console.error(`[PlaywrightSearchScraper] Exception saving leads:`, error);
        }
    }

    /**
     * Update campaign progress in database
     */
    async updateCampaignProgress(campaignId, phase, current, total, message) {
        try {
            const progress = total > 0 ? Math.round((current / total) * 100) : 0;

            await supabase
                .from('scraping_campaigns')
                .update({
                    current_phase: phase,
                    progress: progress,
                    status_message: message,
                    last_activity_at: new Date().toISOString()
                })
                .eq('id', campaignId);

            console.log(`[PlaywrightSearchScraper] Updated progress: ${message} (${progress}%)`);

        } catch (error) {
            console.error(`[PlaywrightSearchScraper] Error updating campaign progress:`, error);
        }
    }

    /**
     * Parse numbers with K, M, B suffixes
     */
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
}

export { PlaywrightSearchScraper };
