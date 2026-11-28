// src/services/proxy/manager.js - Proxy management service

class ProxyManager {
    constructor() {
        this.activeProxies = new Map();
    }

    /**
     * Get proxy configuration from URL string
     * @param {string} proxyUrl - Proxy URL in format http://user:pass@host:port
     * @returns {Promise<object>} Proxy configuration
     */
    async getProxyConfig(proxyUrl) {
        if (!proxyUrl) {
            throw new Error('Proxy URL is required');
        }

        try {
            const url = new URL(proxyUrl);
            
            const config = {
                server: `${url.protocol}//${url.host}`,
                protocol: url.protocol.replace(':', ''),
                host: url.hostname,
                port: parseInt(url.port) || (url.protocol === 'https:' ? 443 : 80),
                username: url.username || null,
                password: url.password || null
            };

            // Validate proxy format
            if (!config.host) {
                throw new Error('Invalid proxy URL: missing host');
            }

            return config;
        } catch (error) {
            throw new Error(`Failed to parse proxy URL: ${error.message}`);
        }
    }

    /**
     * Test proxy connectivity
     * @param {string} proxyUrl - Proxy URL to test
     * @returns {Promise<boolean>} Whether proxy is accessible
     */
    async testProxy(proxyUrl) {
        try {
            const config = await this.getProxyConfig(proxyUrl);
            // For now, just return true if we can parse the URL
            // In a full implementation, you'd actually test the connection
            return true;
        } catch (error) {
            console.error(`Proxy test failed for ${proxyUrl}:`, error);
            return false;
        }
    }

    /**
     * Get list of active proxies
     * @returns {Array} List of active proxy configurations
     */
    getActiveProxies() {
        return Array.from(this.activeProxies.values());
    }

    /**
     * Remove proxy from active list
     * @param {string} proxyUrl - Proxy URL to remove
     */
    removeProxy(proxyUrl) {
        this.activeProxies.delete(proxyUrl);
    }

    /**
     * Add proxy to active list
     * @param {string} proxyUrl - Proxy URL to add
     * @param {object} config - Proxy configuration
     */
    addProxy(proxyUrl, config) {
        this.activeProxies.set(proxyUrl, {
            url: proxyUrl,
            config,
            addedAt: new Date(),
            lastUsed: null
        });
    }
}

// Create singleton instance
export const proxyManager = new ProxyManager();