// src/services/twitter/queryBuilder.js - Twitter Advanced Search Query Builder

/**
 * Builds advanced Twitter search queries using search operators
 * Supports all major Twitter search operators for precise lead targeting
 */
export class TwitterQueryBuilder {
    constructor() {
        this.queryParts = [];
    }

    /**
     * Build query string from searchConfig
     * @param {Object} searchConfig - Configuration object
     * @returns {string} Encoded query string ready for Twitter search URL
     */
    static buildQuery(searchConfig) {
        const builder = new TwitterQueryBuilder();

        // Add keywords with logic
        if (searchConfig.keywords && searchConfig.keywords.length > 0) {
            builder.addKeywords(searchConfig.keywords, searchConfig.matchLogic || 'any');
        }

        // Add advanced filters
        if (searchConfig.advancedFilters) {
            const filters = searchConfig.advancedFilters;

            if (filters.lang) {
                builder.addLanguage(filters.lang);
            }

            if (filters.minFaves) {
                builder.addMinimumLikes(filters.minFaves);
            }

            if (filters.minRetweets) {
                builder.addMinimumRetweets(filters.minRetweets);
            }

            if (filters.minReplies) {
                builder.addMinimumReplies(filters.minReplies);
            }

            if (filters.verified) {
                builder.addVerifiedOnly();
            }

            if (filters.hasLinks) {
                builder.addLinksOnly();
            }

            if (filters.hasImages) {
                builder.addImagesOnly();
            }

            if (filters.hasVideos) {
                builder.addVideosOnly();
            }

            if (filters.noRetweets) {
                builder.excludeRetweets();
            }

            if (filters.noReplies) {
                builder.excludeReplies();
            }

            if (filters.since) {
                builder.addSinceDate(filters.since);
            }

            if (filters.until) {
                builder.addUntilDate(filters.until);
            }

            if (filters.fromAccounts && filters.fromAccounts.length > 0) {
                builder.addFromAccounts(filters.fromAccounts);
            }

            if (filters.toAccounts && filters.toAccounts.length > 0) {
                builder.addToAccounts(filters.toAccounts);
            }

            if (filters.mentioningAccounts && filters.mentioningAccounts.length > 0) {
                builder.addMentioningAccounts(filters.mentioningAccounts);
            }

            if (filters.excludeWords && filters.excludeWords.length > 0) {
                builder.excludeKeywords(filters.excludeWords);
            }
        }

        // Auto-include hashtags and mentions
        if (searchConfig.includeHashtags && searchConfig.keywords) {
            builder.addHashtagVariations(searchConfig.keywords);
        }

        if (searchConfig.includeMentions && searchConfig.keywords) {
            builder.addMentionVariations(searchConfig.keywords);
        }

        return builder.build();
    }

    /**
     * Add keywords with AND/OR logic
     */
    addKeywords(keywords, matchLogic = 'any') {
        if (!keywords || keywords.length === 0) return this;

        const processedKeywords = keywords.map(k => {
            const keyword = k.trim();
            // Don't auto-quote multi-word keywords - let Twitter's semantic search work
            // Users can manually add quotes if they want exact phrase matching
            return keyword;
        });

        if (matchLogic === 'all') {
            // AND logic - all keywords must be present
            this.queryParts.push(`(${processedKeywords.join(' ')})`);
        } else {
            // OR logic - any keyword can be present
            this.queryParts.push(`(${processedKeywords.join(' OR ')})`);
        }

        return this;
    }

    /**
     * Add hashtag variations of keywords
     */
    addHashtagVariations(keywords) {
        if (!keywords || keywords.length === 0) return this;

        const hashtags = keywords
            .filter(k => !k.includes(' ')) // Only single-word keywords can be hashtags
            .map(k => `#${k.trim().replace(/^#/, '')}`);

        if (hashtags.length > 0) {
            this.queryParts.push(`(${hashtags.join(' OR ')})`);
        }

        return this;
    }

    /**
     * Add mention variations of keywords
     */
    addMentionVariations(keywords) {
        if (!keywords || keywords.length === 0) return this;

        const mentions = keywords
            .filter(k => !k.includes(' ')) // Only single-word keywords can be mentions
            .map(k => `@${k.trim().replace(/^@/, '')}`);

        if (mentions.length > 0) {
            this.queryParts.push(`(${mentions.join(' OR ')})`);
        }

        return this;
    }

    /**
     * Add language filter
     */
    addLanguage(lang) {
        this.queryParts.push(`lang:${lang}`);
        return this;
    }

    /**
     * Add minimum likes filter
     */
    addMinimumLikes(count) {
        this.queryParts.push(`min_faves:${count}`);
        return this;
    }

    /**
     * Add minimum retweets filter
     */
    addMinimumRetweets(count) {
        this.queryParts.push(`min_retweets:${count}`);
        return this;
    }

    /**
     * Add minimum replies filter
     */
    addMinimumReplies(count) {
        this.queryParts.push(`min_replies:${count}`);
        return this;
    }

    /**
     * Add verified accounts only filter
     */
    addVerifiedOnly() {
        this.queryParts.push('filter:verified');
        return this;
    }

    /**
     * Add links filter - tweets must contain links
     */
    addLinksOnly() {
        this.queryParts.push('filter:links');
        return this;
    }

    /**
     * Add images filter - tweets must contain images
     */
    addImagesOnly() {
        this.queryParts.push('filter:images');
        return this;
    }

    /**
     * Add videos filter - tweets must contain videos
     */
    addVideosOnly() {
        this.queryParts.push('filter:videos');
        return this;
    }

    /**
     * Exclude retweets
     */
    excludeRetweets() {
        this.queryParts.push('-filter:retweets');
        return this;
    }

    /**
     * Exclude replies
     */
    excludeReplies() {
        this.queryParts.push('-filter:replies');
        return this;
    }

    /**
     * Add since date (YYYY-MM-DD)
     */
    addSinceDate(date) {
        this.queryParts.push(`since:${date}`);
        return this;
    }

    /**
     * Add until date (YYYY-MM-DD)
     */
    addUntilDate(date) {
        this.queryParts.push(`until:${date}`);
        return this;
    }

    /**
     * Filter tweets from specific accounts
     */
    addFromAccounts(accounts) {
        const formattedAccounts = accounts.map(acc => {
            const username = acc.replace(/^@/, '');
            return `from:${username}`;
        });
        this.queryParts.push(`(${formattedAccounts.join(' OR ')})`);
        return this;
    }

    /**
     * Filter tweets to specific accounts
     */
    addToAccounts(accounts) {
        const formattedAccounts = accounts.map(acc => {
            const username = acc.replace(/^@/, '');
            return `to:${username}`;
        });
        this.queryParts.push(`(${formattedAccounts.join(' OR ')})`);
        return this;
    }

    /**
     * Filter tweets mentioning specific accounts
     */
    addMentioningAccounts(accounts) {
        const formattedAccounts = accounts.map(acc => {
            const username = acc.replace(/^@/, '');
            return `@${username}`;
        });
        this.queryParts.push(`(${formattedAccounts.join(' OR ')})`);
        return this;
    }

    /**
     * Exclude specific keywords
     */
    excludeKeywords(keywords) {
        keywords.forEach(keyword => {
            // Don't auto-quote - let Twitter's semantic search work for exclusions too
            const processed = keyword.trim();
            this.queryParts.push(`-${processed}`);
        });
        return this;
    }

    /**
     * Build final query string
     */
    build() {
        const query = this.queryParts.join(' ');
        return encodeURIComponent(query);
    }

    /**
     * Get raw query (not URL encoded) for debugging
     */
    buildRaw() {
        return this.queryParts.join(' ');
    }
}

/**
 * Example usage:
 *
 * const searchConfig = {
 *   keywords: ['AI consultant', 'machine learning'],
 *   matchLogic: 'any',
 *   includeHashtags: true,
 *   includeMentions: false,
 *   advancedFilters: {
 *     lang: 'en',
 *     minFaves: 20,
 *     verified: false,
 *     hasLinks: true,
 *     noRetweets: true,
 *     since: '2024-01-01'
 *   }
 * };
 *
 * const query = TwitterQueryBuilder.buildQuery(searchConfig);
 * // Results in: (AI consultant OR machine learning) (#AI OR #machine OR #learning) lang:en min_faves:20 filter:links -filter:retweets since:2024-01-01
 * // Note: Multi-word keywords are NOT quoted to allow Twitter's semantic search to find related content
 * // Users can manually add quotes in their keyword if exact phrase matching is desired
 */
