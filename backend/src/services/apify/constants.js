// src/services/apify/constants.js - Apify API configuration and constants

export const APIFY_CONFIG = {
    API_KEY: process.env.APIFY_API_KEY,
    API_BASE_URL: 'https://api.apify.com/v2',
    TIMEOUT: 120000, // 120 seconds
    MAX_RETRIES: 3,
    ACTORS: {
        INSTAGRAM_SCRAPER: 'apify~instagram-hashtag-scraper'
    }
};

/**
 * Actor input configurations for different scraping types
 */
export const ACTOR_INPUTS = {
    /**
     * Hashtag search configuration
     * @param {string} hashtag - Hashtag to search (without #)
     * @param {number} maxResults - Maximum number of results
     * @returns {object} - Actor input
     */
    hashtag_search: (hashtag, maxResults = 1000) => {
        // Clean hashtag: remove #, spaces, and convert to single word
        // Instagram hashtags must be a single word without spaces
        const cleanedHashtag = hashtag
            .replace('#', '')           // Remove # symbol
            .replace(/\s+/g, '')        // Remove all spaces
            .toLowerCase();             // Convert to lowercase

        return {
            hashtags: [cleanedHashtag],
            resultsType: 'posts',       // Scrape posts (not reels or stories)
            resultsLimit: maxResults    // Max posts per hashtag
        };
    },

    /**
     * Profile search configuration
     * @param {string} searchTerm - Username or keyword to search
     * @param {number} maxResults - Maximum number of profiles/leads
     * @returns {object} - Actor input
     */
    profile_search: (searchTerm, maxResults = 1000) => ({
        search: searchTerm,
        searchType: 'user',
        searchLimit: maxResults,
        resultsLimit: 50, // Limit posts per profile to save resources
        addParentData: true,
        proxy: {
            useApifyProxy: true,
            apifyProxyGroups: ['RESIDENTIAL']
        }
    })
};

/**
 * Actor run timeout (1 hour max)
 */
export const ACTOR_RUN_TIMEOUT = 3600000;

/**
 * Poll interval for checking actor run status (5 seconds)
 */
export const ACTOR_STATUS_POLL_INTERVAL = 5000;

/**
 * Actor run statuses
 */
export const ACTOR_STATUS = {
    READY: 'READY',        // Running
    RUNNING: 'RUNNING',    // Running
    SUCCEEDED: 'SUCCEEDED', // Completed successfully
    FAILED: 'FAILED',      // Failed
    ABORTED: 'ABORTED',    // Manually aborted
    TIMED_OUT: 'TIMED_OUT' // Timeout
};
