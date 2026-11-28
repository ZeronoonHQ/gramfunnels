export class HumanBehaviorEngine {
    constructor() {
        // Human behavior patterns and timings
        this.behaviorPatterns = {
            typing: {
                baseSpeed: 150, // Base milliseconds per character
                variance: 100, // +/- variance in speed
                pauseProbability: 0.15, // 15% chance of pause during typing
                pauseLength: { min: 300, max: 1200 }, // Pause length range
                backspaceProbability: 0.05, // 5% chance of backspace/correction
            },
            navigation: {
                clickDelay: { min: 100, max: 300 }, // Delay after click
                scrollDelay: { min: 200, max: 800 }, // Delay during scroll
                pageLoadWait: { min: 2000, max: 5000 } // Wait after page load
            },
            actions: {
                preActionDelay: { min: 1000, max: 3000 }, // Delay before major actions
                postActionDelay: { min: 500, max: 2000 }, // Delay after major actions
                retryDelay: { min: 5000, max: 15000 }, // Delay between retries
                sessionBreak: { min: 300000, max: 900000 } // 5-15 min breaks after prolonged use
            },
            dailyLimits: {
                twitter: {
                    dms: { new: 50, aged: 450 }, // Updated: 450 DMs per day for aged accounts
                    follows: { new: 50, aged: 100 },
                    likes: { new: 100, aged: 300 },
                    actions: { new: 200, aged: 850 } // Total actions per day
                },
                instagram: {
                    dms: { new: 30, aged: 100 },
                    follows: { new: 20, aged: 60 },
                    likes: { new: 50, aged: 200 },
                    actions: { new: 100, aged: 360 }
                }
            },
            // Natural timing patterns for ban avoidance
            naturalTiming: {
                twitter: {
                    dmIntervals: { min: 60000, max: 180000 }, // 60-180 seconds between DMs
                    burstControl: {
                        maxPerHour: 10, // Max 5-10 DMs per hour
                        minPerHour: 5,
                        burstDelay: { min: 300000, max: 900000 } // 5-15 min breaks between bursts
                    },
                    scraping: {
                        profileDelay: { min: 3000, max: 7000 }, // 3-7 seconds between profile requests
                        jitterMultiplier: 0.3 // ±30% random jitter
                    }
                },
                instagram: {
                    dmIntervals: { min: 90000, max: 240000 }, // 90-240 seconds between DMs
                    burstControl: {
                        maxPerHour: 8,
                        minPerHour: 3,
                        burstDelay: { min: 600000, max: 1200000 } // 10-20 min breaks
                    },
                    scraping: {
                        profileDelay: { min: 4000, max: 8000 }, // 4-8 seconds between profile requests
                        jitterMultiplier: 0.4 // ±40% random jitter
                    }
                }
            }
        };

        // Track activity patterns
        this.activityLog = new Map(); // accountId -> activity data
    }

    /**
     * Generate random delay within specified range
     */
    async randomDelay(min, max) {
        const delay = Math.floor(Math.random() * (max - min + 1)) + min;
        return new Promise(resolve => setTimeout(resolve, delay));
    }

    /**
     * Human-like pre-action delay with variance
     */
    async preActionDelay(actionType = 'default') {
        const { preActionDelay } = this.behaviorPatterns.actions;
        
        // Add variance based on action type
        let delayRange = preActionDelay;
        if (actionType === 'dm') {
            delayRange = { min: 2000, max: 5000 }; // Longer delay for DMs
        } else if (actionType === 'follow') {
            delayRange = { min: 1500, max: 4000 };
        } else if (actionType === 'like') {
            delayRange = { min: 500, max: 2000 };
        }

        await this.randomDelay(delayRange.min, delayRange.max);
    }

    /**
     * Human-like post-action delay
     */
    async postActionDelay(actionType = 'default') {
        const { postActionDelay } = this.behaviorPatterns.actions;
        
        let delayRange = postActionDelay;
        if (actionType === 'dm') {
            delayRange = { min: 1000, max: 3000 };
        } else if (actionType === 'navigation') {
            delayRange = { min: 2000, max: 4000 };
        }

        await this.randomDelay(delayRange.min, delayRange.max);
    }

    /**
     * Human-like typing simulation
     */
    async typeMessage(page, text, selector = null) {
        const { typing } = this.behaviorPatterns;

        // Focus on element if selector provided
        if (selector) {
            await page.click(selector);
            await this.randomDelay(200, 500);
        }

        let currentText = '';

        // Split by newlines first to handle line breaks properly
        const lines = text.split('\n');

        for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
            const line = lines[lineIndex];
            const words = line.split(' ');

            for (let i = 0; i < words.length; i++) {
                const word = words[i];

                // Type each character in the word
                for (const char of word) {
                    // Random chance to make a typo and correct it
                    if (Math.random() < typing.backspaceProbability && currentText.length > 0) {
                        // Type wrong character
                        const wrongChar = String.fromCharCode(char.charCodeAt(0) + Math.floor(Math.random() * 3) - 1);
                        await page.keyboard.type(wrongChar);
                        currentText += wrongChar;

                        // Pause to "notice" the error
                        await this.randomDelay(200, 800);

                        // Backspace to correct
                        await page.keyboard.press('Backspace');
                        currentText = currentText.slice(0, -1);

                        await this.randomDelay(100, 300);
                    }

                    // Type the correct character
                    await page.keyboard.type(char);
                    currentText += char;

                    // Random typing speed with variance
                    const charDelay = typing.baseSpeed + (Math.random() * typing.variance * 2 - typing.variance);
                    await this.randomDelay(charDelay * 0.5, charDelay * 1.5);

                    // Random pause during typing (thinking)
                    if (Math.random() < typing.pauseProbability) {
                        await this.randomDelay(typing.pauseLength.min, typing.pauseLength.max);
                    }
                }

                // Add space after word (except last word)
                if (i < words.length - 1) {
                    await page.keyboard.type(' ');
                    currentText += ' ';

                    // Longer pause between words
                    await this.randomDelay(100, 400);
                }
            }

            // Add newline after each line (except the last line)
            if (lineIndex < lines.length - 1) {
                await page.keyboard.press('Enter');
                currentText += '\n';

                // Pause after pressing Enter
                await this.randomDelay(200, 500);
            }
        }

        // Final pause after typing complete
        await this.randomDelay(500, 1500);
    }

    /**
     * Human-like scrolling behavior
     */
    async humanScroll(page, direction = 'down', distance = 300) {
        const scrollSteps = Math.floor(distance / 50); // Scroll in small increments
        
        for (let i = 0; i < scrollSteps; i++) {
            const scrollAmount = direction === 'down' ? 50 : -50;
            await page.evaluate((amount) => {
                window.scrollBy(0, amount);
            }, scrollAmount);
            
            // Random delay between scroll steps
            await this.randomDelay(50, 200);
        }

        // Final delay after scrolling
        await this.randomDelay(
            this.behaviorPatterns.navigation.scrollDelay.min,
            this.behaviorPatterns.navigation.scrollDelay.max
        );
    }

    /**
     * Check if account should take a break based on activity
     */
    async shouldTakeBreak(accountId, platform) {
        const activity = this.getActivityForAccount(accountId);
        const now = new Date();
        const hoursSinceLastBreak = activity.lastBreak ? 
            (now - activity.lastBreak) / (1000 * 60 * 60) : 24;

        // Take break if:
        // - Haven't taken break in 3+ hours and have done 20+ actions
        // - Haven't taken break in 6+ hours
        // - Recent action rate is very high
        if ((hoursSinceLastBreak >= 3 && activity.actionsToday >= 20) ||
            hoursSinceLastBreak >= 6 ||
            activity.recentActionRate > 10) { // 10+ actions in last hour
            
            return true;
        }

        return false;
    }

    /**
     * Take a human-like break
     */
    async takeBreak(accountId) {
        const { sessionBreak } = this.behaviorPatterns.actions;
        const breakDuration = Math.floor(Math.random() * (sessionBreak.max - sessionBreak.min + 1)) + sessionBreak.min;
        
        console.log(`[HumanBehavior] Account ${accountId} taking ${Math.floor(breakDuration / 60000)} minute break`);
        
        // Update activity log
        const activity = this.getActivityForAccount(accountId);
        activity.lastBreak = new Date();
        activity.totalBreaks++;
        
        await new Promise(resolve => setTimeout(resolve, breakDuration));
    }

    /**
     * Check daily limits for account
     */
    checkDailyLimits(accountId, platform, actionType, accountAge = 'new') {
        const activity = this.getActivityForAccount(accountId);
        const limits = this.behaviorPatterns.dailyLimits[platform];
        
        if (!limits) return { allowed: true, remaining: Infinity };

        const todayCount = activity.actionsByType[actionType] || 0;
        const limit = limits[actionType] ? limits[actionType][accountAge] : Infinity;
        const remaining = Math.max(0, limit - todayCount);
        
        return {
            allowed: todayCount < limit,
            remaining: remaining,
            limit: limit,
            current: todayCount
        };
    }

    /**
     * Record action for account
     */
    recordAction(accountId, actionType, platform) {
        const activity = this.getActivityForAccount(accountId);
        const now = new Date();
        
        // Record action by type
        if (!activity.actionsByType[actionType]) {
            activity.actionsByType[actionType] = 0;
        }
        activity.actionsByType[actionType]++;
        
        // Record total actions today
        activity.actionsToday++;
        
        // Record timestamp
        activity.actionTimestamps.push(now);
        
        // Keep only last 100 timestamps to prevent memory bloat
        if (activity.actionTimestamps.length > 100) {
            activity.actionTimestamps = activity.actionTimestamps.slice(-100);
        }
        
        // Update recent action rate (actions in last hour)
        const oneHourAgo = new Date(now - 60 * 60 * 1000);
        activity.recentActionRate = activity.actionTimestamps.filter(
            timestamp => timestamp > oneHourAgo
        ).length;
        
        activity.lastAction = now;
        
        console.log(`[HumanBehavior] Recorded ${actionType} for account ${accountId}. Today: ${activity.actionsToday}`);
    }

    /**
     * Get activity data for account
     */
    getActivityForAccount(accountId) {
        if (!this.activityLog.has(accountId)) {
            const today = new Date().toDateString();
            this.activityLog.set(accountId, {
                accountId,
                date: today,
                actionsToday: 0,
                actionsByType: {},
                actionTimestamps: [],
                recentActionRate: 0,
                lastAction: null,
                lastBreak: null,
                totalBreaks: 0
            });
        }

        const activity = this.activityLog.get(accountId);
        const today = new Date().toDateString();
        
        // Reset daily counters if date changed
        if (activity.date !== today) {
            activity.date = today;
            activity.actionsToday = 0;
            activity.actionsByType = {};
            activity.actionTimestamps = [];
            activity.recentActionRate = 0;
        }

        return activity;
    }

    /**
     * Get optimal delay before next action for account - UPDATED FOR NATURAL TIMING
     */
    getOptimalActionDelay(accountId, actionType, platform = 'twitter') {
        const activity = this.getActivityForAccount(accountId);
        const naturalTiming = this.behaviorPatterns.naturalTiming[platform];
        
        if (!naturalTiming) {
            // Fallback to old logic for unknown platforms
            let baseDelay = 30000;
            if (activity.recentActionRate > 5) baseDelay *= 2;
            else if (activity.recentActionRate > 2) baseDelay *= 1.5;
            const variance = baseDelay * 0.5;
            return Math.max(15000, baseDelay + (Math.random() * variance * 2 - variance));
        }

        let delayRange;
        
        if (actionType === 'dm') {
            delayRange = naturalTiming.dmIntervals;
        } else if (actionType === 'scraping') {
            delayRange = naturalTiming.scraping.profileDelay;
        } else {
            delayRange = { min: 30000, max: 90000 }; // Default for other actions
        }
        
        // Base delay within natural range
        let delay = Math.floor(Math.random() * (delayRange.max - delayRange.min + 1)) + delayRange.min;
        
        // Add burst control adjustment for DMs
        if (actionType === 'dm') {
            const burstStatus = this.checkBurstStatus(accountId, platform);
            if (burstStatus.shouldDelay) {
                delay += burstStatus.additionalDelay;
                console.log(`[HumanBehavior] Adding burst control delay: ${burstStatus.additionalDelay}ms for account ${accountId}`);
            }
        }
        
        // Add jitter for scraping
        if (actionType === 'scraping') {
            const jitter = delay * naturalTiming.scraping.jitterMultiplier;
            delay += (Math.random() * jitter * 2 - jitter);
        }
        
        // Increase delay based on recent activity rate
        if (activity.recentActionRate > 8) {
            delay *= 2; // Double delay if very active
        } else if (activity.recentActionRate > 4) {
            delay *= 1.5; // 1.5x delay if moderately active
        }
        
        return Math.floor(delay);
    }

    /**
     * Check burst control status for DM sending
     */
    checkBurstStatus(accountId, platform = 'twitter') {
        const activity = this.getActivityForAccount(accountId);
        const naturalTiming = this.behaviorPatterns.naturalTiming[platform];
        const now = new Date();
        const oneHourAgo = new Date(now - 60 * 60 * 1000);
        
        // Count DMs in the last hour
        const recentDMs = activity.actionTimestamps.filter(timestamp => 
            timestamp > oneHourAgo && activity.actionsByType['dm']
        ).length;
        
        const burstConfig = naturalTiming.burstControl;
        
        // Check if we've hit the hourly limit
        if (recentDMs >= burstConfig.maxPerHour) {
            // Need to wait until next hour window
            const nextHourStart = new Date(now);
            nextHourStart.setHours(nextHourStart.getHours() + 1, 0, 0, 0);
            const waitTime = nextHourStart - now;
            
            return {
                shouldDelay: true,
                additionalDelay: waitTime,
                reason: 'Hourly limit reached',
                currentHourlyCount: recentDMs
            };
        }
        
        // Check if we should take a burst break (after sending 5-8 messages quickly)
        if (recentDMs >= burstConfig.minPerHour && recentDMs < burstConfig.maxPerHour) {
            const lastActionTime = activity.lastAction;
            const timeSinceLastAction = lastActionTime ? now - lastActionTime : Infinity;
            
            // If less than 5 minutes since last action, add burst delay
            if (timeSinceLastAction < 300000) { // 5 minutes
                const burstDelay = Math.floor(
                    Math.random() * (burstConfig.burstDelay.max - burstConfig.burstDelay.min + 1)
                ) + burstConfig.burstDelay.min;
                
                return {
                    shouldDelay: true,
                    additionalDelay: burstDelay,
                    reason: 'Burst control break',
                    currentHourlyCount: recentDMs
                };
            }
        }
        
        return {
            shouldDelay: false,
            additionalDelay: 0,
            reason: 'Within burst limits',
            currentHourlyCount: recentDMs
        };
    }

    /**
     * Get natural scraping delay with jitter
     */
    async getScrapingDelay(platform = 'twitter') {
        const naturalTiming = this.behaviorPatterns.naturalTiming[platform];
        if (!naturalTiming) {
            // Fallback delay
            return this.randomDelay(3000, 7000);
        }
        
        const scraping = naturalTiming.scraping;
        const baseDelay = Math.floor(
            Math.random() * (scraping.profileDelay.max - scraping.profileDelay.min + 1)
        ) + scraping.profileDelay.min;
        
        // Add jitter
        const jitter = baseDelay * scraping.jitterMultiplier;
        const finalDelay = baseDelay + (Math.random() * jitter * 2 - jitter);
        
        return Math.floor(Math.max(1000, finalDelay)); // Minimum 1 second
    }

    /**
     * Improved human-like delay for DMs with natural patterns
     */
    async naturalDMDelay(accountId, platform = 'twitter') {
        const delay = this.getOptimalActionDelay(accountId, 'dm', platform);
        
        console.log(`[HumanBehavior] Natural DM delay for account ${accountId}: ${Math.floor(delay / 1000)}s`);
        
        await new Promise(resolve => setTimeout(resolve, delay));
        
        // Record this as an action timing
        this.recordAction(accountId, 'dm', platform);
    }

    /**
     * Simulate mouse movement before click
     */
    async moveMouseToElement(page, selector) {
        try {
            const element = await page.$(selector);
            if (!element) return;

            const box = await element.boundingBox();
            if (!box) return;

            // Move mouse to random point within element
            const x = box.x + Math.random() * box.width;
            const y = box.y + Math.random() * box.height;
            
            await page.mouse.move(x, y, { steps: Math.floor(Math.random() * 5) + 3 });
            await this.randomDelay(100, 300);
            
        } catch (error) {
            // Ignore mouse movement errors
        }
    }

    /**
     * Human-like click with mouse movement
     */
    async humanClick(page, selector) {
        await this.moveMouseToElement(page, selector);
        await page.click(selector);
        await this.randomDelay(
            this.behaviorPatterns.navigation.clickDelay.min,
            this.behaviorPatterns.navigation.clickDelay.max
        );
    }

    /**
     * Clean up old activity data to prevent memory leaks
     */
    cleanupActivityLog() {
        const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toDateString();
        
        for (const [accountId, activity] of this.activityLog.entries()) {
            if (activity.date < twoDaysAgo) {
                this.activityLog.delete(accountId);
            }
        }
        
        console.log(`[HumanBehavior] Cleaned up activity log. Current size: ${this.activityLog.size}`);
    }
}