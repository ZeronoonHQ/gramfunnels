// src/services/apify/errors.js - Apify-specific error handling

/**
 * Custom error class for Apify-related errors
 */
export class ApifyError extends Error {
    constructor(message, code, details = null) {
        super(message);
        this.name = 'ApifyError';
        this.code = code;
        this.details = details;
    }
}

/**
 * Map Apify API errors to user-friendly messages
 * @param {Error} error - Axios error object
 * @returns {ApifyError} - Mapped error
 */
export function mapApifyError(error) {
    if (error.response) {
        const statusCode = error.response.status;
        const errorData = error.response.data || {};

        switch (statusCode) {
            case 400:
                return new ApifyError(
                    'Invalid request to Apify. Please check your configuration.',
                    'INVALID_REQUEST',
                    errorData
                );

            case 401:
                return new ApifyError(
                    'Apify authentication failed. Please check your API key.',
                    'AUTHENTICATION_FAILED',
                    errorData
                );

            case 404:
                return new ApifyError(
                    'Apify actor or resource not found.',
                    'NOT_FOUND',
                    errorData
                );

            case 429:
                return new ApifyError(
                    'Apify rate limit exceeded. Please try again later.',
                    'RATE_LIMIT_EXCEEDED',
                    errorData
                );

            case 500:
            case 502:
            case 503:
                return new ApifyError(
                    'Apify service error. Please try again later.',
                    'SERVICE_ERROR',
                    errorData
                );

            default:
                return new ApifyError(
                    `Apify API error: ${errorData.message || 'Unknown error'}`,
                    'API_ERROR',
                    errorData
                );
        }
    } else if (error.request) {
        return new ApifyError(
            'Network error connecting to Apify. Please check your internet connection.',
            'NETWORK_ERROR',
            null
        );
    } else {
        return new ApifyError(
            error.message || 'Unknown Apify error',
            'UNKNOWN_ERROR',
            null
        );
    }
}
