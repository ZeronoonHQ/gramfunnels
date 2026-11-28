// Admin Configuration
// This file contains admin-specific settings and configurations

export const ADMIN_CONFIG = {
    // Default admin emails - add your admin emails here
    // Admins come from the ADMIN_EMAILS env var (comma-separated).
    DEFAULT_ADMIN_EMAILS: [],

    // Admin permissions (future feature)
    PERMISSIONS: {
        FULL_ACCESS: 'full_access',
        READ_ONLY: 'read_only',
        USER_MANAGEMENT: 'user_management',
        SYSTEM_MANAGEMENT: 'system_management'
    },

    // Admin activity types for logging
    ACTIVITY_TYPES: {
        LOGIN: 'admin_login',
        DASHBOARD_ACCESS: 'dashboard_access',
        USER_VIEW: 'user_view',
        USER_MANAGE: 'user_manage',
        CAMPAIGN_VIEW: 'campaign_view',
        CAMPAIGN_MANAGE: 'campaign_manage',
        SYSTEM_MANAGE: 'system_manage',
        QUEUE_MANAGE: 'queue_manage',
        LOGS_ACCESS: 'logs_access',
        PROCESS_MANAGE: 'process_manage'
    },

    // Rate limiting for admin endpoints
    RATE_LIMITS: {
        STATS_ENDPOINT: {
            windowMs: 60 * 1000, // 1 minute
            max: 60 // 60 requests per minute
        },
        LOGS_ENDPOINT: {
            windowMs: 60 * 1000,
            max: 120 // 120 requests per minute (for real-time monitoring)
        },
        MANAGEMENT_ENDPOINTS: {
            windowMs: 60 * 1000,
            max: 30 // 30 requests per minute for management actions
        }
    },

    // Security settings
    SECURITY: {
        // Log all admin actions
        LOG_ALL_ACTIONS: true,
        
        // Require additional confirmation for destructive actions
        REQUIRE_CONFIRMATION: ['user_delete', 'campaign_delete', 'system_reset'],
        
        // Session timeout for admin users (in milliseconds)
        SESSION_TIMEOUT: 2 * 60 * 60 * 1000, // 2 hours
        
        // Failed login attempt limits
        MAX_FAILED_ATTEMPTS: 5,
        LOCKOUT_DURATION: 15 * 60 * 1000 // 15 minutes
    }
};

// Get admin emails from config and environment
export const getAdminEmails = () => {
    const envAdmins = process.env.ADMIN_EMAILS;
    const additionalEmails = envAdmins ? 
        envAdmins.split(',').map(email => email.trim().toLowerCase()) : 
        [];
    
    return [
        ...ADMIN_CONFIG.DEFAULT_ADMIN_EMAILS.map(email => email.toLowerCase()),
        ...additionalEmails
    ].filter((email, index, arr) => arr.indexOf(email) === index); // Remove duplicates
};

// Check if email is admin
export const isAdminEmail = (email) => {
    if (!email) return false;
    const adminEmails = getAdminEmails();
    return adminEmails.includes(email.toLowerCase());
};

export default ADMIN_CONFIG;