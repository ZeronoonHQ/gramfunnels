/**
 * LinkedIn Intent Tracking System - Configuration
 *
 * Central configuration file for all constants and default values
 */

export const CONFIG = {
    // Cron schedules
    TASK_GENERATOR_CRON: '*/5 * * * *', // Every 5 minutes
    INTENT_SCORING_CRON: '*/10 * * * *', // Every 10 minutes
    WATCHER_MAINTENANCE_CRON: '0 * * * *', // Every hour

    // Default limits for campaigns
    DEFAULT_CHECK_FREQUENCY_MINUTES: 60,
    MIN_CHECK_FREQUENCY_MINUTES: 15,
    MAX_CHECK_FREQUENCY_MINUTES: 240,
    DEFAULT_MAX_POST_AGE_DAYS: 7,

    // Engagement check frequency (fixed)
    ENGAGEMENT_CHECK_FREQUENCY_MINUTES: 15,

    // Per-source, per-run limits
    DEFAULT_MAX_POSTS_PER_SOURCE_PER_RUN: 50,
    DEFAULT_MAX_COMMENTS_PER_POST: 100,
    DEFAULT_MAX_REACTIONS_PER_POST: 100,

    // Default scoring configuration
    DEFAULT_SCORING_THRESHOLD: 50,
    DEFAULT_SCORING_WEIGHTS: {
        comment: 10,
        reaction_like: 2,
        reaction_celebrate: 3,
        reaction_support: 3,
        reaction_love: 4,
        reaction_insightful: 5,
        reaction_funny: 2,
        long_comment_bonus: 5, // Bonus for comments > 100 chars
        frequency_multiplier: 1.5, // Multiply base score when 3+ engagements
        recency_decay_rate: 0.9 // Decay per day since last engagement
    },
    LONG_COMMENT_THRESHOLD: 100, // Characters
    FREQUENCY_BOOST_THRESHOLD: 3, // Minimum engagements for frequency boost
    MAX_INTENT_SCORE: 100,

    // Watcher account defaults
    DEFAULT_DAILY_SEARCH_LIMIT: 50,
    DEFAULT_DAILY_PROFILE_VIEW_LIMIT: 100,
    DEFAULT_DAILY_POST_FETCH_LIMIT: 200,
    WATCHER_HEALTH_THRESHOLD: 70, // Minimum health score to be selected
    WATCHER_MAX_CONSECUTIVE_ERRORS: 5,
    WATCHER_COOLDOWN_DURATION_MINUTES: 60,

    // Rate limiting
    API_RATE_LIMIT_DELAY_MS: 500, // Delay between API calls
    API_REQUEST_TIMEOUT_MS: 30000, // 30 seconds

    // Pagination
    MAX_ITEMS_PER_PAGE: 100,
    DEFAULT_PAGE_SIZE: 50,

    // Job execution
    MAX_JOB_RETRIES: 3,
    JOB_RETRY_DELAY_MS: 5000,
    JOB_TIMEOUT_MS: 300000, // 5 minutes

    // Processing batch sizes
    INTENT_SCORING_BATCH_SIZE: 100, // Events to process per run
    POST_DISCOVERY_BATCH_SIZE: 50, // Posts to discover per source

    // Bull queue configuration
    QUEUE_NAME: 'linkedin-intent-queue',
    QUEUE_CONCURRENCY: 5, // Number of concurrent jobs

    // Event types
    EVENT_TYPES: {
        COMMENT: 'comment',
        REACTION: 'reaction'
    },

    // Reaction types
    REACTION_TYPES: {
        LIKE: 'like',
        CELEBRATE: 'celebrate',
        SUPPORT: 'support',
        LOVE: 'love',
        INSIGHTFUL: 'insightful',
        FUNNY: 'funny'
    },

    // Source types
    SOURCE_TYPES: {
        KEYWORD: 'keyword',
        INFLUENCER_PROFILE: 'influencer_profile',
        COMPANY_PAGE: 'company_page'
    },

    // Campaign statuses
    CAMPAIGN_STATUS: {
        DRAFT: 'draft',
        ACTIVE: 'active',
        PAUSED: 'paused',
        COMPLETED: 'completed'
    },

    // Lead statuses
    LEAD_STATUS: {
        NEW: 'new',
        QUALIFIED: 'qualified',
        CONTACTED: 'contacted',
        CONVERTED: 'converted',
        DISQUALIFIED: 'disqualified'
    },

    // Job statuses
    JOB_STATUS: {
        PENDING: 'pending',
        PROCESSING: 'processing',
        COMPLETED: 'completed',
        FAILED: 'failed'
    },

    // Watcher account statuses
    WATCHER_STATUS: {
        ACTIVE: 'active',
        PAUSED: 'paused',
        SUSPENDED: 'suspended',
        ERROR: 'error'
    },

    // Task types
    TASK_TYPES: {
        POST_DISCOVERY: 'post_discovery',
        ENGAGEMENT_COLLECTION: 'engagement_collection',
        INTENT_SCORING: 'intent_scoring'
    },

    // =========================================================================
    // OUTREACH CONFIGURATION
    // =========================================================================

    // Sender account defaults
    DEFAULT_DAILY_CONNECTION_LIMIT: 20,
    DEFAULT_DAILY_MESSAGE_LIMIT: 50,
    MIN_SENDER_HEALTH_SCORE: 70,
    MAX_SENDER_HEALTH_SCORE: 100,

    // Timing controls
    DEFAULT_SEND_WINDOW_START: '09:00:00',
    DEFAULT_SEND_WINDOW_END: '18:00:00',
    DEFAULT_TIMEZONE: 'UTC',
    MIN_DELAY_BETWEEN_ACTIONS_MS: 120000,  // 2 minutes
    MAX_DELAY_BETWEEN_ACTIONS_MS: 300000,  // 5 minutes
    ERROR_COOLDOWN_MINUTES: 60,

    // Batching and rate limiting
    MAX_CONNECTIONS_PER_BATCH: 5,
    BATCH_COOLDOWN_MINUTES: 30,
    MAX_CONNECTIONS_PER_HOUR: 10,

    // Retry logic
    MAX_OUTREACH_RETRIES: 3,
    RETRY_DELAY_MINUTES: 5,
    RETRY_BACKOFF_TYPE: 'exponential',

    // Template limits
    MAX_MESSAGE_LENGTH: 200,  // LinkedIn connection request message limit (enforced by LinkedIn)

    // Queue configuration
    OUTREACH_QUEUE_NAME: 'linkedin-outreach-queue',
    OUTREACH_QUEUE_CONCURRENCY: 1,  // Sequential execution for safety

    // Cron schedules
    OUTREACH_SCHEDULER_CRON: '*/5 * * * *',       // Every 5 minutes
    SENDER_MAINTENANCE_CRON: '0 * * * *',         // Every hour
    PERSONALIZATION_PREP_CRON: '*/10 * * * *',    // Every 10 minutes

    // Safety limits
    MAX_PENDING_INVITES_PER_CAMPAIGN: 100,
    CONNECTION_REQUEST_EXPIRY_DAYS: 90,  // LinkedIn expires invites after 90 days

    // Health score adjustments
    HEALTH_PENALTY_RATE_LIMIT: -10,
    HEALTH_PENALTY_ACCOUNT_RESTRICTED: -5,
    HEALTH_PENALTY_CONNECTION_REJECTED: -3,
    HEALTH_PENALTY_GENERIC_ERROR: -3,
    HEALTH_RECOVERY_ERROR_FREE_DAY: 5,
    HEALTH_RECOVERY_CONNECTION_ACCEPTED: 10,

    // Sender account statuses
    SENDER_STATUS: {
        ACTIVE: 'active',
        PAUSED: 'paused',
        SUSPENDED: 'suspended',
        ERROR: 'error'
    },

    // Outreach status values
    OUTREACH_STATUS: {
        NOT_CONTACTED: 'not_contacted',
        INVITE_PENDING: 'invite_pending',
        CONNECTED: 'connected',
        MESSAGED: 'messaged',
        REPLIED: 'replied',
        BOUNCED: 'bounced',
        OPTED_OUT: 'opted_out'
    },

    // Activity types
    ACTIVITY_TYPES: {
        CONNECTION_REQUEST_SENT: 'connection_request_sent',
        CONNECTION_ACCEPTED: 'connection_accepted',
        CONNECTION_REJECTED: 'connection_rejected',
        MESSAGE_SENT: 'message_sent',
        MESSAGE_REPLIED: 'message_replied',
        PROFILE_VIEWED: 'profile_viewed'
    },

    // Activity statuses
    ACTIVITY_STATUS: {
        PENDING: 'pending',
        COMPLETED: 'completed',
        FAILED: 'failed',
        WITHDRAWN: 'withdrawn',
        EXPIRED: 'expired'
    },

    // Error categories for outreach
    ERROR_CATEGORIES: {
        RATE_LIMIT: 'rate_limit',
        ACCOUNT_RESTRICTED: 'account_restricted',
        INVALID_PROFILE: 'invalid_profile',
        ALREADY_CONNECTED: 'already_connected',
        ALREADY_INVITED: 'already_invited',
        NETWORK_ERROR: 'network_error',
        MALFORMED_REQUEST: 'malformed_request',
        UNKNOWN: 'unknown'
    },

    // Weekend mode (pause outreach on weekends for safety)
    PAUSE_ON_WEEKENDS: true,

    // =========================================================================
    // DAILY LIMITS CONFIGURATION
    // =========================================================================

    DAILY_LIMITS: {
        DEFAULT_DAILY_MAX_POSTS_CHECKED: 200,
        DEFAULT_DAILY_MAX_EVENTS_CHECKED: 2000,
        HARD_MAX_POSTS_PER_DAY: 500,        // system ceiling, non-configurable
        HARD_MAX_EVENTS_PER_DAY: 10000,     // system ceiling, non-configurable
        DEFAULT_DAILY_AI_QUALIFICATION_LIMIT: 100,
        DEFAULT_AI_QUALIFICATION_BATCH_SIZE: 15,
        SUCCESS_LIMIT_BUFFER_MULTIPLIER: 1.5  // target = sender.daily_connection_limit × 1.5 (auto, not user-configurable)
    },

    // =========================================================================
    // AI QUALIFICATION CONFIGURATION
    // =========================================================================

    AI_QUALIFICATION: {
        MODEL: 'claude-haiku-4-5-20251001',
        MAX_TOKENS: 1024,
    },

    // =========================================================================
    // AI PERSONALIZATION CONFIGURATION
    // =========================================================================

    // AI Personalization defaults
    AI_PERSONALIZATION: {
        ENABLED: true,
        MODEL: 'claude-sonnet-4-5-20250929',
        MAX_TOKENS: 1024,
        PROFILE_SECTIONS: ['experience_preview', 'skills_preview', 'education_preview'],
        CACHE_DURATION_HOURS: 24,
        PROFILE_FETCH_DELAY_MS: 50,
        MAX_MESSAGE_LENGTH: 200,
        // Batch prep settings
        BATCH_SIZE: 10,             // Leads per Claude call (keep low — long prompts = more latency)
        PROFILE_FETCH_CONCURRENCY: 5, // Parallel Unipile fetches per batch
        DEFAULT_PROMPT: `You are a LinkedIn outreach specialist. Your job is to write a short, personalized LinkedIn connection request message.

Rules:
1. Keep the message under 200 characters (LinkedIn limit).
2. Start with the person's first name.
3. Be professional but warm - not salesy or generic.
4. Reference something specific from the person's profile (role, company, skills, recent work).
5. Don't mention you saw their engagement or that you're using AI.
6. End with a clear, low-friction reason to connect.
7. Never use filler phrases like "I came across your profile" or "I'd love to connect".
8. Write only the message - no subject line, no greeting prefix, no signature.
9. Use only plain ASCII characters - no em dashes, curly quotes, or special unicode punctuation.`
    }
};

export default CONFIG;
