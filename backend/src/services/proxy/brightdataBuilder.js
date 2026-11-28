// src/services/proxy/brightdataBuilder.js - BrightData proxy URL builder
import crypto from 'crypto';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

/**
 * BrightData Proxy Builder
 * Builds proxy URLs with dynamic parameters for country targeting, sticky sessions, etc.
 */
export class BrightDataProxyBuilder {
    constructor() {
        this.host = process.env.BRIGHTDATA_PROXY_HOST || 'brd.superproxy.io';
        this.port = process.env.BRIGHTDATA_PROXY_PORT || '33335';
        this.customerId = process.env.BRIGHTDATA_CUSTOMER_ID;
        this.zone = process.env.BRIGHTDATA_ZONE || 'isp_proxy1';
        this.password = process.env.BRIGHTDATA_PASSWORD || '';

        if (!this.password) {
            console.warn('[BrightData] No password configured. Proxy will not work.');
        }
    }

    /**
     * Build a proxy URL with custom parameters
     * @param {Object} options - Proxy configuration options
     * @param {string} options.country - Country code (us, uk, ca, etc.)
     * @param {string} options.sessionId - Session ID for sticky IP
     * @param {string} options.ip - Specific IP address (for dedicated pools)
     * @param {string} options.customZone - Override default zone
     * @returns {string} Complete proxy URL
     */
    buildProxyUrl(options = {}) {
        const {
            country = null,
            sessionId = null,
            ip = null,
            customZone = null
        } = options;

        // Build username with parameters
        let username = `${this.customerId}-zone-${customZone || this.zone}`;

        // Add country targeting
        if (country) {
            username += `-country-${country.toLowerCase()}`;
        }

        // Add session for sticky IP
        if (sessionId) {
            username += `-session-${sessionId}`;
        }

        // Add specific IP (for dedicated pools)
        if (ip) {
            username += `-ip-${ip}`;
        }

        // Build complete proxy URL
        const proxyUrl = `http://${username}:${this.password}@${this.host}:${this.port}`;

        return proxyUrl;
    }

    /**
     * Generate a sticky session ID from account ID
     * This ensures each account gets the same IP consistently
     * @param {string} accountId - Account UUID
     * @returns {string} Short session ID
     */
    generateSessionId(accountId) {
        if (!accountId) {
            return crypto.randomBytes(8).toString('hex');
        }

        // Create deterministic session ID from account ID
        const hash = crypto.createHash('md5').update(accountId).digest('hex');
        return hash.substring(0, 16); // Use first 16 chars for session ID
    }

    /**
     * Build a rotating proxy for account (RECOMMENDED for shared pool)
     * No session parameter = random IP from pool on each request
     * @param {string} accountId - Account UUID (not used for rotating, but kept for API consistency)
     * @param {string} country - Country code (optional)
     * @returns {string} Proxy URL without session (rotating)
     */
    buildRotatingProxyForAccount(accountId, country = 'us') {
        // For shared rotating pool, don't use session parameter
        // This ensures maximum rotation and best use of the 10k IP pool
        return this.buildProxyUrl({
            country
        });
    }

    /**
     * Build a sticky proxy for a specific account
     * USE ONLY for authentication flows where IP consistency is critical
     * For shared rotating pools, this reduces rotation benefits
     * @param {string} accountId - Account UUID
     * @param {string} country - Country code (optional)
     * @param {number} sessionDurationMinutes - How long to keep same IP (default: 5 minutes)
     * @returns {string} Proxy URL with sticky session
     */
    buildStickyProxyForAccount(accountId, country = 'us', sessionDurationMinutes = 5) {
        const sessionId = this.generateSessionId(accountId);

        console.log(`[BrightData] Creating sticky session for account (${sessionDurationMinutes}min max duration)`);

        return this.buildProxyUrl({
            country,
            sessionId
        });
    }

    /**
     * Build a rotating proxy (new IP on each request)
     * @param {string} country - Country code (optional)
     * @returns {string} Proxy URL without session
     */
    buildRotatingProxy(country = 'us') {
        return this.buildProxyUrl({
            country
        });
    }

    /**
     * Build proxy with smart strategy based on operation type (RECOMMENDED)
     * @param {string} accountId - Account UUID
     * @param {string} operationType - 'auth', 'dm', 'scraping', 'posting'
     * @param {string} country - Country code (optional)
     * @returns {string} Proxy URL optimized for operation type
     */
    buildProxyForOperation(accountId, operationType = 'rotating', country = 'us') {
        switch (operationType) {
            case 'auth':
            case 'login':
                // Use sticky session for authentication to avoid triggering security
                console.log(`[BrightData] Using STICKY proxy for ${operationType} operation`);
                return this.buildStickyProxyForAccount(accountId, country, 5);

            case 'dm':
            case 'message':
            case 'scraping':
            case 'posting':
            case 'like':
            case 'follow':
            default:
                // Use rotating for all other operations to maximize pool benefits
                console.log(`[BrightData] Using ROTATING proxy for ${operationType} operation`);
                return this.buildRotatingProxyForAccount(accountId, country);
        }
    }

    /**
     * Parse proxy URL to extract configuration
     * @param {string} proxyUrl - Full proxy URL
     * @returns {Object} Parsed proxy configuration
     */
    parseProxyUrl(proxyUrl) {
        try {
            const url = new URL(proxyUrl);

            // Extract parameters from username
            const username = url.username;
            const params = {};

            // Parse username parameters
            const parts = username.split('-');
            for (let i = 0; i < parts.length; i++) {
                if (parts[i] === 'country' && parts[i + 1]) {
                    params.country = parts[i + 1];
                } else if (parts[i] === 'session' && parts[i + 1]) {
                    params.sessionId = parts[i + 1];
                } else if (parts[i] === 'ip' && parts[i + 1]) {
                    params.ip = parts[i + 1];
                } else if (parts[i] === 'zone' && parts[i + 1]) {
                    params.zone = parts[i + 1];
                }
            }

            return {
                protocol: url.protocol.replace(':', ''),
                host: url.hostname,
                port: parseInt(url.port) || 33335,
                username: url.username,
                password: url.password,
                server: `${url.hostname}:${url.port}`,
                params,
                fullUrl: proxyUrl
            };
        } catch (error) {
            console.error('[BrightData] Error parsing proxy URL:', error);
            return null;
        }
    }

    /**
     * Get proxy configuration for Puppeteer
     * @param {string} proxyUrl - Full proxy URL
     * @returns {Object} Puppeteer-compatible proxy config
     */
    getPuppeteerConfig(proxyUrl) {
        const parsed = this.parseProxyUrl(proxyUrl);
        if (!parsed) {
            throw new Error('Invalid proxy URL');
        }

        return {
            server: `${parsed.protocol}://${parsed.server}`,
            username: parsed.username,
            password: parsed.password
        };
    }

    /**
     * Test proxy connectivity using BrightData's test endpoint
     * @param {string} proxyUrl - Proxy URL to test
     * @returns {Promise<Object>} Test result with IP info
     */
    async testProxy(proxyUrl) {
        try {
            const { default: axios } = await import('axios');
            const { HttpsProxyAgent } = await import('https-proxy-agent');

            // Temporarily disable TLS certificate validation for BrightData
            const originalRejectUnauthorized = process.env.NODE_TLS_REJECT_UNAUTHORIZED;
            process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

            // Use generic test endpoint (works for all Bright Data proxy types)
            const testUrl = 'https://geo.brdtest.com/mygeo.json';
            const agent = new HttpsProxyAgent(proxyUrl);

            const startTime = Date.now();
            const response = await axios.get(testUrl, {
                httpsAgent: agent,
                timeout: 15000
            });
            const responseTime = Date.now() - startTime;

            // Restore TLS setting
            if (originalRejectUnauthorized !== undefined) {
                process.env.NODE_TLS_REJECT_UNAUTHORIZED = originalRejectUnauthorized;
            } else {
                delete process.env.NODE_TLS_REJECT_UNAUTHORIZED;
            }

            // Parse response - geo endpoint returns JSON with IP and location info
            const data = typeof response.data === 'object' ? response.data : JSON.parse(response.data);

            return {
                success: true,
                responseTime,
                data,
                statusCode: response.status,
                ip: data.ip || 'N/A',
                country: data.country || 'Unknown',
                city: data.geo?.city || data.city || 'Unknown',
                region: data.geo?.region_name || data.geo?.region || null,
                asn: data.asn?.org_name || null
            };

        } catch (error) {
            // Restore TLS setting on error
            delete process.env.NODE_TLS_REJECT_UNAUTHORIZED;

            return {
                success: false,
                error: error.message,
                code: error.code
            };
        }
    }

    /**
     * Get available countries for proxy targeting
     * @returns {Array} List of country codes with names
     */
    getAvailableCountries() {
        return [
            { code: 'us', name: 'United States' },
            { code: 'uk', name: 'United Kingdom' },
            { code: 'ca', name: 'Canada' },
            { code: 'au', name: 'Australia' },
            { code: 'de', name: 'Germany' },
            { code: 'fr', name: 'France' },
            { code: 'es', name: 'Spain' },
            { code: 'it', name: 'Italy' },
            { code: 'nl', name: 'Netherlands' },
            { code: 'br', name: 'Brazil' },
            { code: 'in', name: 'India' },
            { code: 'jp', name: 'Japan' },
            // Add more countries as needed
        ];
    }

    /**
     * Mask proxy URL for logging (hide password)
     * @param {string} proxyUrl - Full proxy URL
     * @returns {string} Masked URL
     */
    maskProxyUrl(proxyUrl) {
        if (!proxyUrl) return 'null';

        try {
            const url = new URL(proxyUrl);
            return `${url.protocol}//${url.username}:***@${url.hostname}:${url.port}`;
        } catch {
            return 'invalid-url';
        }
    }

    /**
     * Validate BrightData configuration
     * @returns {Object} Validation result
     */
    validateConfig() {
        const missing = [];

        if (!this.host) missing.push('BRIGHTDATA_PROXY_HOST');
        if (!this.port) missing.push('BRIGHTDATA_PROXY_PORT');
        if (!this.customerId) missing.push('BRIGHTDATA_CUSTOMER_ID');
        if (!this.zone) missing.push('BRIGHTDATA_ZONE');
        if (!this.password) missing.push('BRIGHTDATA_PASSWORD');

        if (missing.length > 0) {
            return {
                valid: false,
                missing,
                message: `Missing required environment variables: ${missing.join(', ')}`
            };
        }

        return {
            valid: true,
            config: {
                host: this.host,
                port: this.port,
                customerId: this.customerId,
                zone: this.zone,
                hasPassword: !!this.password
            }
        };
    }
}

// Create singleton instance
export const brightDataProxy = new BrightDataProxyBuilder();
