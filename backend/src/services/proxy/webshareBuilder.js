// src/services/proxy/webshareBuilder.js - WebShare proxy URL builder and manager
import dotenv from 'dotenv';
import axios from 'axios';
import { HttpsProxyAgent } from 'https-proxy-agent';

// Load environment variables
dotenv.config();

/**
 * WebShare Proxy Builder
 * Manages WebShare fixed proxies with proper authentication and testing
 */
export class WebShareProxyBuilder {
    constructor() {
        // WebShare API credentials (optional - for future auto-provisioning)
        this.apiKey = process.env.WEBSHARE_API_KEY || '';
        this.apiUrl = 'https://proxy.webshare.io/api/v2';

        // Default configuration
        this.config = {
            defaultTimeout: 15000,
            testEndpoint: 'http://ipv4.webshare.io/', // WebShare's official test endpoint
            testEndpointFallback: 'https://api.ipify.org?format=json',
            retryAttempts: 2
        };
    }

    /**
     * Build a proxy URL from WebShare proxy components
     * @param {Object} proxyData - Proxy data from database
     * @param {string} proxyData.ip - Proxy IP address
     * @param {number} proxyData.port - Proxy port
     * @param {string} proxyData.username - Proxy username
     * @param {string} proxyData.password - Proxy password
     * @returns {string} Complete proxy URL
     */
    buildProxyUrl(proxyData) {
        const { ip, port, username, password, url } = proxyData;

        // If url is already provided, use it directly
        if (url && url.startsWith('http')) {
            return url;
        }

        // Otherwise build from components
        if (!ip || !port) {
            throw new Error('Proxy IP and port are required');
        }

        // Build proxy URL with or without authentication
        if (username && password) {
            return `http://${username}:${password}@${ip}:${port}`;
        } else {
            return `http://${ip}:${port}`;
        }
    }

    /**
     * Parse proxy URL to extract components
     * @param {string} proxyUrl - Full proxy URL
     * @returns {Object} Parsed proxy configuration
     */
    parseProxyUrl(proxyUrl) {
        if (!proxyUrl) {
            throw new Error('Proxy URL is required');
        }

        try {
            const url = new URL(proxyUrl);

            return {
                protocol: url.protocol.replace(':', ''),
                host: url.hostname,
                ip: url.hostname,
                port: parseInt(url.port) || (url.protocol === 'https:' ? 443 : 80),
                username: url.username || null,
                password: url.password || null,
                server: `${url.hostname}:${url.port}`,
                auth: url.username && url.password ? `${url.username}:${url.password}` : null,
                fullUrl: proxyUrl
            };
        } catch (error) {
            console.error('[WebShare] Error parsing proxy URL:', error);
            throw new Error(`Invalid proxy URL format: ${error.message}`);
        }
    }

    /**
     * Get proxy configuration for Puppeteer
     * @param {string} proxyUrl - Full proxy URL
     * @returns {Object} Puppeteer-compatible proxy config
     */
    getPuppeteerConfig(proxyUrl) {
        const parsed = this.parseProxyUrl(proxyUrl);

        return {
            server: `${parsed.protocol}://${parsed.server}`,
            username: parsed.username,
            password: parsed.password
        };
    }

    /**
     * Test proxy connectivity and performance using WebShare's official endpoint
     * @param {string} proxyUrl - Proxy URL to test
     * @param {Object} options - Test options
     * @returns {Promise<Object>} Test result with timing and IP info
     */
    async testProxy(proxyUrl, options = {}) {
        const {
            timeout = this.config.defaultTimeout,
            testUrl = this.config.testEndpoint,
            retries = this.config.retryAttempts
        } = options;

        let lastError;

        // Retry logic
        for (let attempt = 1; attempt <= retries; attempt++) {
            try {
                const startTime = Date.now();

                // Create proxy agent (http for WebShare's test endpoint)
                const { HttpProxyAgent } = await import('http-proxy-agent');
                const agent = new HttpProxyAgent(proxyUrl);

                // Make test request to WebShare's official endpoint
                const response = await axios.get(testUrl, {
                    httpAgent: agent,
                    timeout,
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                    }
                });

                const responseTime = Date.now() - startTime;

                // WebShare returns plain text with IP address
                const data = response.data;
                const ipAddress = typeof data === 'string' ? data.trim() : data;

                return {
                    success: true,
                    responseTime,
                    statusCode: response.status,
                    ip: ipAddress,
                    data: { ip: ipAddress },
                    timestamp: new Date().toISOString(),
                    attempt,
                    endpoint: 'webshare_official'
                };

            } catch (error) {
                lastError = error;

                console.error(`[WebShare] Proxy test attempt ${attempt}/${retries} failed:`, error.message);

                // If not the last attempt, wait before retrying
                if (attempt < retries) {
                    await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
                }
            }
        }

        // All attempts failed - try fallback endpoint
        try {
            console.log('[WebShare] Trying fallback test endpoint...');
            const startTime = Date.now();
            const agent = new HttpsProxyAgent(proxyUrl);

            const response = await axios.get(this.config.testEndpointFallback, {
                httpsAgent: agent,
                timeout,
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                }
            });

            const responseTime = Date.now() - startTime;
            const data = typeof response.data === 'object' ? response.data : JSON.parse(response.data);

            return {
                success: true,
                responseTime,
                statusCode: response.status,
                ip: data.ip || 'N/A',
                data,
                timestamp: new Date().toISOString(),
                endpoint: 'fallback'
            };

        } catch (fallbackError) {
            // Both attempts failed
            return {
                success: false,
                error: lastError.message,
                code: lastError.code,
                timestamp: new Date().toISOString(),
                attempts: retries + 1,
                fallbackError: fallbackError.message
            };
        }
    }

    /**
     * Test proxy with detailed geo information (if available)
     * @param {string} proxyUrl - Proxy URL to test
     * @returns {Promise<Object>} Test result with geo data
     */
    async testProxyWithGeo(proxyUrl) {
        try {
            const startTime = Date.now();
            const agent = new HttpsProxyAgent(proxyUrl);

            // Use ipapi for geo information
            const response = await axios.get('http://ip-api.com/json/', {
                httpsAgent: agent,
                timeout: this.config.defaultTimeout,
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                }
            });

            const responseTime = Date.now() - startTime;
            const data = response.data;

            return {
                success: true,
                responseTime,
                ip: data.query || 'N/A',
                country: data.country || 'Unknown',
                countryCode: data.countryCode || '',
                region: data.regionName || '',
                city: data.city || '',
                isp: data.isp || '',
                timezone: data.timezone || '',
                data
            };

        } catch (error) {
            return {
                success: false,
                error: error.message,
                code: error.code
            };
        }
    }

    /**
     * Validate WebShare API configuration
     * @returns {Object} Validation result
     */
    validateConfig() {
        const hasApiKey = !!this.apiKey;

        return {
            valid: true, // WebShare doesn't require API for using proxies
            hasApiKey,
            message: hasApiKey
                ? 'WebShare API configured'
                : 'WebShare API key not configured (optional for manual proxy management)',
            features: {
                manualProxies: true,
                autoProvisioning: hasApiKey
            }
        };
    }

    /**
     * Fetch proxy list from WebShare API (if API key configured)
     * @returns {Promise<Array>} List of available proxies
     */
    async fetchProxiesFromAPI() {
        if (!this.apiKey) {
            throw new Error('WebShare API key not configured');
        }

        try {
            const response = await axios.get(`${this.apiUrl}/proxy/list/`, {
                headers: {
                    'Authorization': `Token ${this.apiKey}`
                },
                params: {
                    mode: 'direct',
                    page: 1,
                    page_size: 100
                }
            });

            return response.data.results.map(proxy => ({
                ip: proxy.proxy_address,
                port: proxy.port,
                username: proxy.username,
                password: proxy.password,
                protocol: 'http',
                country: proxy.country_code,
                type: proxy.proxy_type || 'webshare_residential',
                valid: proxy.valid,
                lastVerified: proxy.last_verification
            }));

        } catch (error) {
            console.error('[WebShare] Error fetching proxies from API:', error.message);
            throw new Error(`Failed to fetch WebShare proxies: ${error.message}`);
        }
    }

    /**
     * Get available proxy types
     * @returns {Array} List of supported proxy types
     */
    getProxyTypes() {
        return [
            { code: 'webshare_residential', name: 'Residential', description: 'Residential IP proxies' },
            { code: 'datacenter', name: 'Datacenter', description: 'High-speed datacenter proxies' },
            { code: 'isp', name: 'ISP', description: 'ISP-hosted residential proxies' },
            { code: 'mobile', name: 'Mobile', description: 'Mobile carrier IP proxies' }
        ];
    }

    /**
     * Mask proxy URL for logging (hide credentials)
     * @param {string} proxyUrl - Full proxy URL
     * @returns {string} Masked URL
     */
    maskProxyUrl(proxyUrl) {
        if (!proxyUrl) return 'null';

        try {
            const url = new URL(proxyUrl);
            if (url.username) {
                return `${url.protocol}//${url.username}:***@${url.hostname}:${url.port}`;
            }
            return `${url.protocol}//${url.hostname}:${url.port}`;
        } catch {
            return 'invalid-url';
        }
    }

    /**
     * Parse CSV proxy list (for bulk import)
     * Expected format: ip:port:username:password or ip,port,username,password
     * @param {string} csvContent - CSV content
     * @returns {Array} Parsed proxy objects
     */
    parseProxyCSV(csvContent) {
        const lines = csvContent.trim().split('\n');
        const proxies = [];

        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith('#')) continue; // Skip empty lines and comments

            // Support both : and , as delimiters
            const parts = trimmed.includes(',')
                ? trimmed.split(',').map(p => p.trim())
                : trimmed.split(':').map(p => p.trim());

            if (parts.length >= 2) {
                const proxy = {
                    ip: parts[0],
                    port: parseInt(parts[1]),
                    username: parts[2] || null,
                    password: parts[3] || null,
                    region: parts[4] || null,
                    type: parts[5] || 'webshare_residential'
                };

                // Validate IP and port
                if (proxy.ip && !isNaN(proxy.port) && proxy.port > 0 && proxy.port < 65536) {
                    proxies.push(proxy);
                } else {
                    console.warn(`[WebShare] Invalid proxy line: ${trimmed}`);
                }
            }
        }

        return proxies;
    }

    /**
     * Format proxy for database insertion
     * @param {Object} proxyData - Proxy data
     * @param {string} userId - User ID to assign proxy to
     * @returns {Object} Database-ready proxy object
     */
    formatForDatabase(proxyData, userId = null) {
        const url = this.buildProxyUrl(proxyData);

        return {
            user_id: userId,
            url: url,
            ip: proxyData.ip,
            port: proxyData.port,
            username: proxyData.username || null,
            password: proxyData.password || null,
            type: proxyData.type || 'webshare_residential',
            status: 'active',
            region: proxyData.region || proxyData.country || null,
            label: proxyData.label || `${proxyData.ip}:${proxyData.port}`,
            success_rate: 1.0,
            created_at: new Date().toISOString()
        };
    }
}

// Create singleton instance
export const webShareProxy = new WebShareProxyBuilder();
