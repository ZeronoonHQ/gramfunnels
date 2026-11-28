// src/services/proxy/webshare.js - Webshare Proxy Fetcher & Sync Service
// Modular service for fetching and managing Webshare proxies

import { supabase } from '../../config/supabase.js';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Webshare Proxy Service
 * Fetches proxies from Webshare API and syncs to database
 * Handles automatic proxy replacement and rotation
 */
class WebshareProxyService {
    constructor() {
        this.apiKey = process.env.WEBSHARE_API_KEY;
        this.apiBaseUrl = 'https://proxy.webshare.io/api/v2';

        if (!this.apiKey) {
            console.warn('[Webshare] API key not configured - proxy fetching disabled');
        }
    }

    /**
     * Fetch all proxies from Webshare API
     * @param {Object} options - Fetch options
     * @returns {Promise<Array>} List of proxies
     */
    async fetchProxies(options = {}) {
        if (!this.apiKey) {
            throw new Error('WEBSHARE_API_KEY not configured');
        }

        const {
            mode = 'direct',
            page = 1,
            pageSize = 100
        } = options;

        try {
            const url = new URL(`${this.apiBaseUrl}/proxy/list/`);
            url.searchParams.append('mode', mode);
            url.searchParams.append('page', page.toString());
            url.searchParams.append('page_size', pageSize.toString());

            console.log(`[Webshare] Fetching proxies from API (page ${page}, size ${pageSize})...`);

            const response = await fetch(url.href, {
                method: 'GET',
                headers: {
                    'Authorization': `Token ${this.apiKey}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                throw new Error(`Webshare API error: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();

            console.log(`[Webshare] Fetched ${data.results.length} proxies (total: ${data.count})`);

            return {
                count: data.count,
                next: data.next,
                previous: data.previous,
                proxies: data.results.map(proxy => this._normalizeProxy(proxy))
            };

        } catch (error) {
            console.error('[Webshare] Error fetching proxies:', error.message);
            throw error;
        }
    }

    /**
     * Fetch all proxies with pagination
     * @returns {Promise<Array>} All proxies from all pages
     */
    async fetchAllProxies() {
        const allProxies = [];
        let currentPage = 1;
        let hasMore = true;

        while (hasMore) {
            const result = await this.fetchProxies({ page: currentPage, pageSize: 100 });
            allProxies.push(...result.proxies);

            hasMore = !!result.next;
            currentPage++;

            // Safety limit to prevent infinite loops
            if (currentPage > 100) {
                console.warn('[Webshare] Reached page limit (100), stopping pagination');
                break;
            }
        }

        console.log(`[Webshare] Fetched total of ${allProxies.length} proxies`);
        return allProxies;
    }

    /**
     * Normalize Webshare API proxy data to internal format
     * @param {Object} apiProxy - Proxy data from Webshare API
     * @returns {Object} Normalized proxy object
     */
    _normalizeProxy(apiProxy) {
        return {
            // Webshare fields
            webshare_id: apiProxy.id,
            ip: apiProxy.proxy_address,
            port: apiProxy.port,
            username: apiProxy.username,
            password: apiProxy.password,

            // Status & validation
            valid: apiProxy.valid,
            last_verification: apiProxy.last_verification,

            // Location
            country_code: apiProxy.country_code,
            city_name: apiProxy.city_name,

            // Metadata
            created_at: apiProxy.created_at,

            // Build full URL
            url: `http://${apiProxy.username}:${apiProxy.password}@${apiProxy.proxy_address}:${apiProxy.port}`
        };
    }

    /**
     * Sync proxies to database
     * @param {string} userId - User ID to assign proxies to
     * @param {Object} options - Sync options
     * @returns {Promise<Object>} Sync result
     */
    async syncToDatabase(userId, options = {}) {
        const {
            removeOld = false,
            markInactive = true
        } = options;

        try {
            console.log(`[Webshare] Syncing proxies to database for user ${userId}...`);

            // Fetch proxies from Webshare
            const proxies = await this.fetchAllProxies();

            if (proxies.length === 0) {
                return {
                    success: true,
                    added: 0,
                    updated: 0,
                    removed: 0,
                    message: 'No proxies to sync'
                };
            }

            // Get existing proxies from database (Webshare proxies only)
            const { data: existingProxies } = await supabase
                .from('proxies')
                .select('id, ip, port, username')
                .eq('user_id', userId)
                .eq('type', 'webshare_residential');

            const existingMap = new Map(
                (existingProxies || []).map(p => [`${p.ip}:${p.port}`, p])
            );

            const currentProxyKeys = new Set(proxies.map(p => `${p.ip}:${p.port}`));

            let added = 0;
            let updated = 0;
            let removed = 0;

            // Add or update proxies
            for (const proxy of proxies) {
                const key = `${proxy.ip}:${proxy.port}`;
                const existing = existingMap.get(key);

                const proxyData = {
                    user_id: userId,
                    url: proxy.url,
                    ip: proxy.ip,
                    port: proxy.port,
                    username: proxy.username,
                    password: proxy.password,
                    type: 'webshare_residential',
                    status: proxy.valid ? 'active' : 'inactive',
                    region: `${proxy.country_code}${proxy.city_name ? `, ${proxy.city_name}` : ''}`,
                    label: `Webshare ${proxy.country_code} - ${proxy.ip}`,
                    success_rate: 1.0
                };

                if (existing) {
                    // Update existing proxy
                    const { error } = await supabase
                        .from('proxies')
                        .update({
                            ...proxyData,
                            last_used: existing.last_used, // Preserve last_used
                            updated_at: new Date().toISOString()
                        })
                        .eq('id', existing.id);

                    if (!error) {
                        updated++;
                    } else {
                        console.error(`[Webshare] Error updating proxy ${key}:`, error);
                    }
                } else {
                    // Insert new proxy
                    const { error } = await supabase
                        .from('proxies')
                        .insert(proxyData);

                    if (!error) {
                        added++;
                    } else {
                        console.error(`[Webshare] Error inserting proxy ${key}:`, error);
                    }
                }
            }

            // Handle proxies that no longer exist in Webshare (auto-replaced)
            const removedProxies = [];
            for (const [key, existing] of existingMap.entries()) {
                if (!currentProxyKeys.has(key)) {
                    removedProxies.push(existing);
                }
            }

            if (removedProxies.length > 0) {
                console.log(`[Webshare] Found ${removedProxies.length} proxies removed/replaced by Webshare`);

                if (removeOld) {
                    // Permanently delete old proxies
                    const { error } = await supabase
                        .from('proxies')
                        .delete()
                        .in('id', removedProxies.map(p => p.id));

                    if (!error) {
                        removed = removedProxies.length;
                    }
                } else if (markInactive) {
                    // Mark as inactive instead of deleting
                    const { error } = await supabase
                        .from('proxies')
                        .update({ status: 'inactive' })
                        .in('id', removedProxies.map(p => p.id));

                    if (!error) {
                        removed = removedProxies.length;
                    }
                }
            }

            const result = {
                success: true,
                added,
                updated,
                removed,
                total: proxies.length,
                message: `Synced ${proxies.length} proxies: +${added} added, ~${updated} updated, -${removed} removed/inactive`
            };

            console.log(`[Webshare] Sync complete:`, result.message);

            return result;

        } catch (error) {
            console.error('[Webshare] Error syncing to database:', error);
            throw error;
        }
    }

    /**
     * Get an unassigned proxy from database
     * @param {string} userId - User ID
     * @param {Object} filters - Filter options
     * @returns {Promise<Object|null>} Unassigned proxy or null
     */
    async getUnassignedProxy(userId, filters = {}) {
        try {
            const {
                countryCode = null,
                excludeIds = []
            } = filters;

            let query = supabase
                .from('proxies')
                .select('*')
                .eq('user_id', userId)
                .eq('type', 'webshare_residential')
                .eq('status', 'active')
                .is('assigned_at', null); // Not assigned to any account

            if (countryCode) {
                query = query.ilike('region', `${countryCode}%`);
            }

            if (excludeIds.length > 0) {
                query = query.not('id', 'in', `(${excludeIds.join(',')})`);
            }

            // Order by success rate and last used (prefer less used, higher success rate)
            query = query
                .order('success_rate', { ascending: false })
                .order('last_used', { ascending: true, nullsFirst: true })
                .limit(1);

            const { data, error } = await query;

            if (error) {
                console.error('[Webshare] Error fetching unassigned proxy:', error);
                return null;
            }

            return data && data.length > 0 ? data[0] : null;

        } catch (error) {
            console.error('[Webshare] Error in getUnassignedProxy:', error);
            return null;
        }
    }

    /**
     * Assign proxy to a social account
     * @param {string} proxyId - Proxy ID
     * @param {string} accountId - Social account ID
     * @returns {Promise<boolean>} Success status
     */
    async assignProxyToAccount(proxyId, accountId) {
        try {
            // Update proxy
            const { error: proxyError } = await supabase
                .from('proxies')
                .update({
                    assigned_at: new Date().toISOString(),
                    last_used: new Date().toISOString()
                })
                .eq('id', proxyId);

            if (proxyError) {
                console.error('[Webshare] Error updating proxy assignment:', proxyError);
                return false;
            }

            // Get proxy data to update social account
            const { data: proxy } = await supabase
                .from('proxies')
                .select('url')
                .eq('id', proxyId)
                .single();

            if (!proxy) {
                console.error('[Webshare] Proxy not found:', proxyId);
                return false;
            }

            // Update social account with proxy
            const { error: accountError } = await supabase
                .from('social_accounts')
                .update({
                    proxy: proxy.url,
                    proxy_id: proxyId,
                    updated_at: new Date().toISOString()
                })
                .eq('id', accountId);

            if (accountError) {
                console.error('[Webshare] Error updating social account:', accountError);
                return false;
            }

            console.log(`[Webshare] Assigned proxy ${proxyId} to account ${accountId}`);
            return true;

        } catch (error) {
            console.error('[Webshare] Error in assignProxyToAccount:', error);
            return false;
        }
    }

    /**
     * Auto-assign unassigned proxy to account (convenience method)
     * @param {string} userId - User ID
     * @param {string} accountId - Social account ID
     * @param {Object} filters - Proxy filters
     * @returns {Promise<Object|null>} Assigned proxy or null
     */
    async autoAssignProxy(userId, accountId, filters = {}) {
        try {
            console.log(`[Webshare] Auto-assigning proxy to account ${accountId}...`);

            // Get unassigned proxy
            const proxy = await this.getUnassignedProxy(userId, filters);

            if (!proxy) {
                console.log('[Webshare] No unassigned proxies available');
                return null;
            }

            // Assign it
            const assigned = await this.assignProxyToAccount(proxy.id, accountId);

            if (assigned) {
                return proxy;
            }

            return null;

        } catch (error) {
            console.error('[Webshare] Error in autoAssignProxy:', error);
            return null;
        }
    }

    /**
     * Test if API key is configured and working
     * @returns {Promise<Object>} Test result
     */
    async testConnection() {
        if (!this.apiKey) {
            return {
                success: false,
                configured: false,
                message: 'WEBSHARE_API_KEY not configured'
            };
        }

        try {
            const result = await this.fetchProxies({ pageSize: 1 });

            return {
                success: true,
                configured: true,
                count: result.count,
                message: `Connected successfully. ${result.count} proxies available.`
            };

        } catch (error) {
            return {
                success: false,
                configured: true,
                error: error.message,
                message: `Connection failed: ${error.message}`
            };
        }
    }
}

// Create singleton instance
export const webshareService = new WebshareProxyService();
export default webshareService;
