// src/services/unipile/constants.js - Unipile API configuration constants

export const UNIPILE_CONFIG = {
    DNS: process.env.UNIPILE_DNS, // e.g. apiXX.unipile.com:PORT from your Unipile dashboard
    API_KEY: process.env.UNIPILE_API_KEY,
    TIMEOUT: 30000, // 30 seconds - default for most operations
    CONNECT_ACCOUNT_TIMEOUT: 180000, // 180 seconds (3 minutes) - for account connection with 2FA
    CHECKPOINT_TIMEOUT_MINUTES: 5, // Unipile enforces 5-minute timeout
    MAX_CHECKPOINT_ATTEMPTS: 3,
    POST_TIMEOUT_POLL_ATTEMPTS: 3, // Number of times to check if account was created after timeout
    POST_TIMEOUT_POLL_INTERVAL: 10000 // 10 seconds between polls
};

export const CHECKPOINT_TYPES = {
    TWO_FA: '2FA',
    OTP: 'OTP',
    IN_APP_VALIDATION: 'IN_APP_VALIDATION',
    CAPTCHA: 'CAPTCHA',
    PHONE_REGISTER: 'PHONE_REGISTER'
};

export const PROVIDERS = {
    INSTAGRAM: 'INSTAGRAM',
    LINKEDIN: 'LINKEDIN'
};

export const AUTH_TYPES = {
    CREDENTIALS: 'credentials',
    COOKIES: 'cookies'
};
