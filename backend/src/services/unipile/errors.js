// src/services/unipile/errors.js - Error mapping for Unipile API responses

/**
 * Maps Unipile HTTP status codes to user-friendly error messages
 * @param {number} statusCode - HTTP status code
 * @param {object} errorData - Error response data from Unipile
 * @returns {string} User-friendly error message
 */
export function mapUnipileError(statusCode, errorData = {}) {
    const errorType = errorData.type || '';
    const detail = errorData.detail || '';

    switch (statusCode) {
        case 400:
            if (errorType === 'errors/invalid_parameters') {
                return 'Invalid parameters provided. Please check your input.';
            } else if (errorType === 'errors/missing_parameters') {
                return 'Required information is missing. Please fill all required fields.';
            } else if (errorType === 'errors/malformed_request') {
                return 'Request format is incorrect. Please check your credentials format.';
            } else if (errorType === 'errors/content_too_large') {
                return 'The provided data is too large. Please try with shorter content.';
            }
            return 'Invalid request. Please check your input and try again.';

        case 401:
            if (errorType === 'errors/invalid_credentials') {
                return 'Invalid username or password. Please check your credentials and try again.';
            }
            return 'Authentication failed. Please verify your credentials.';

        case 403:
            if (errorType === 'errors/account_restricted') {
                return 'This account is suspended or restricted. Please check the account status on the platform.';
            } else if (errorType === 'errors/insufficient_permissions') {
                return 'Insufficient permissions to perform this action.';
            } else if (errorType === 'errors/feature_not_subscribed') {
                return 'This feature requires a subscription upgrade.';
            } else if (errorType === 'errors/unknown_authentication_context') {
                return 'Authentication failed. Please add a User Agent (browser string) or try using cookie authentication instead.';
            }
            return 'Access denied. The account may be restricted or suspended.';

        case 407:
            if (errorType === 'errors/proxy_auth_error') {
                return 'Proxy authentication failed. Please check your proxy settings.';
            }
            return 'Proxy authentication error.';

        case 408:
            if (errorType === 'timeout_error') {
                return 'Authentication timeout. The process took longer than expected. Please try again or use cookie authentication for faster connection.';
            }
            return 'Request timeout. Please try again.';

        case 409:
            if (errorType === 'errors/already_exists') {
                return 'An account with these credentials already exists.';
            } else if (errorType === 'errors/operation_canceled') {
                return 'Operation was canceled by a subsequent request.';
            }
            return 'Conflict detected. The account may already be connected.';

        case 425:
            if (errorType === 'errors/auth_in_progress') {
                return 'Authentication is already in progress. Please wait for the current process to complete.';
            }
            return 'Please wait - authentication is still in progress.';

        case 500:
            if (errorType === 'errors/provider_error') {
                return 'The social media platform is experiencing issues. Please try again later.';
            } else if (errorType === 'errors/authentication_intent_error') {
                return 'Authentication session expired. Please start the process again.';
            }
            return 'An unexpected error occurred. Please try again.';

        case 501:
            if (errorType === 'errors/feature_not_implemented') {
                return 'This feature is not yet available for this platform.';
            }
            return 'Feature not available.';

        case 502:
            if (errorType === 'errors/proxy_error') {
                return 'Proxy connection failed. Please check your proxy settings or try without a proxy.';
            }
            return 'Gateway error. Please try again.';

        case 503:
            if (errorType === 'errors/no_client_session') {
                return 'No active session found. Please try again.';
            } else if (errorType === 'errors/service_unavailable') {
                return 'Service temporarily unavailable. Please try again in a few moments.';
            }
            return 'Service temporarily unavailable. Please try again later.';

        case 504:
            return 'Request timeout. Please try again.';

        default:
            return detail || 'An error occurred while connecting the account. Please try again.';
    }
}

/**
 * Gets a user-friendly message for a specific checkpoint type
 * @param {string} checkpointType - Type of checkpoint (2FA, OTP, etc.)
 * @returns {string} User-friendly message
 */
export function getCheckpointMessage(checkpointType) {
    switch (checkpointType) {
        case '2FA':
            return 'Two-factor authentication required. Please enter your 2FA code from your authenticator app.';
        case 'OTP':
            return 'A verification code has been sent. Please check your email or phone and enter the code.';
        case 'IN_APP_VALIDATION':
            return 'Please approve the login request in your mobile app, then click "I\'ve Approved".';
        case 'CAPTCHA':
            return 'CAPTCHA verification required. Please complete the challenge.';
        case 'PHONE_REGISTER':
            return 'Phone number registration required. Please provide your phone number to receive a verification code.';
        default:
            return 'Additional verification required. Please follow the instructions.';
    }
}

/**
 * Custom error class for Unipile operations
 */
export class UnipileError extends Error {
    constructor(message, statusCode, errorType) {
        super(message);
        this.name = 'UnipileError';
        this.statusCode = statusCode;
        this.errorType = errorType;
    }
}
