// src/services/proxy/autoRotation.js - Automatic Proxy Rotation on Failure
// Detects proxy failures and automatically replaces with fresh proxy

import { supabase } from '../../config/supabase.js';
import { webshareService } from './webshare.js';

/**
 * Automatic Proxy Rotation Service
 * Monitors proxy failures and auto-replaces dead proxies
 */
class ProxyAutoRotationService {
    constructor() {
        this.failureThreshold = 3; // Mark proxy as dead after 3 failures
        this.autoRotateEnabled = true;
    }

    /**
     * Detect if error is proxy-related
     * @param {Error|string} error - Error object or message
     * @returns {boolean} True if proxy-related error
     */
    isProxyError(error) {
        const errorString = typeof error === 'string' ? error : error.message || error.toString();

        const proxyErrorPatterns = [
            'ERR_PROXY_CONNECTION_FAILED',
            'ERR_TUNNEL_CONNECTION_FAILED',
            'ERR_TIMED_OUT',
            'ERR_FAILED',
            'ETIMEDOUT',
            'ECONNREFUSED',
            'ENOTFOUND',
            'ERR_CONNECTION_RESET',
            'ERR_CONNECTION_CLOSED',
            'net::ERR_FAILED',
            'net::ERR_TIMED_OUT',
            'net::ERR_PROXY',
            'Proxy.*failed',
            'Navigation.*failed',
            'All navigation strategies failed'
        ];

        return proxyErrorPatterns.some(pattern => {
            if (pattern.includes('*')) {
                // Convert to regex for wildcard patterns
                const regex = new RegExp(pattern.replace(/\*/g, '.*'), 'i');
                return regex.test(errorString);
            }
            return errorString.includes(pattern);
        });
    }

    /**
     * Handle proxy failure for an account
     * @param {string} accountId - Social account ID
     * @param {string} userId - User ID
     * @param {Error|string} error - Error that occurred
     * @returns {Promise<Object>} Result with new proxy if rotated
     */
    async handleProxyFailure(accountId, userId, error) {
        if (!this.isProxyError(error)) {
            console.log('[ProxyRotation] Error is not proxy-related, skipping rotation');
            return { rotated: false, reason: 'not_proxy_error' };
        }

        console.log(`[ProxyRotation] Proxy error detected for account ${accountId}`);

        try {
            // Get account info
            const { data: account, error: accountError } = await supabase
                .from('social_accounts')
                .select('id, username, proxy, proxy_id')
                .eq('id', accountId)
                .single();

            if (accountError || !account) {
                console.error('[ProxyRotation] Account not found:', accountError);
                return { rotated: false, reason: 'account_not_found' };
            }

            if (!account.proxy_id) {
                console.log('[ProxyRotation] Account has no assigned proxy');
                return { rotated: false, reason: 'no_proxy_assigned' };
            }

            // Mark old proxy as failed
            await this._markProxyAsFailed(account.proxy_id);

            // Try to get a new unassigned proxy
            const newProxy = await webshareService.getUnassignedProxy(userId, {
                excludeIds: [account.proxy_id] // Don't assign the same failed proxy
            });

            if (!newProxy) {
                console.log('[ProxyRotation] No unassigned proxies available, attempting sync...');

                // Try syncing from Webshare
                try {
                    await webshareService.syncToDatabase(userId, {
                        markInactive: true,
                        removeOld: false
                    });

                    // Try again after sync
                    const newProxyAfterSync = await webshareService.getUnassignedProxy(userId, {
                        excludeIds: [account.proxy_id]
                    });

                    if (!newProxyAfterSync) {
                        console.error('[ProxyRotation] Still no proxies available after sync');
                        return { rotated: false, reason: 'no_proxies_available' };
                    }

                    // Assign new proxy after sync
                    const assigned = await webshareService.assignProxyToAccount(newProxyAfterSync.id, accountId);
                    if (assigned) {
                        console.log(`[ProxyRotation] ✓ Auto-rotated proxy after sync for account ${account.username}`);
                        return {
                            rotated: true,
                            reason: 'rotated_after_sync',
                            oldProxy: account.proxy_id,
                            newProxy: {
                                id: newProxyAfterSync.id,
                                ip: newProxyAfterSync.ip,
                                port: newProxyAfterSync.port,
                                region: newProxyAfterSync.region
                            }
                        };
                    }
                } catch (syncError) {
                    console.error('[ProxyRotation] Sync failed:', syncError.message);
                    return { rotated: false, reason: 'sync_failed', error: syncError.message };
                }
            }

            // Assign new proxy
            const assigned = await webshareService.assignProxyToAccount(newProxy.id, accountId);

            if (assigned) {
                console.log(`[ProxyRotation] ✓ Auto-rotated proxy for account ${account.username}`);
                return {
                    rotated: true,
                    reason: 'rotated_successfully',
                    oldProxy: account.proxy_id,
                    newProxy: {
                        id: newProxy.id,
                        ip: newProxy.ip,
                        port: newProxy.port,
                        region: newProxy.region
                    }
                };
            } else {
                console.error('[ProxyRotation] Failed to assign new proxy');
                return { rotated: false, reason: 'assignment_failed' };
            }

        } catch (error) {
            console.error('[ProxyRotation] Error in handleProxyFailure:', error);
            return { rotated: false, reason: 'exception', error: error.message };
        }
    }

    /**
     * Mark proxy as failed in database
     * @param {string} proxyId - Proxy ID
     * @returns {Promise<void>}
     */
    async _markProxyAsFailed(proxyId) {
        try {
            // Get current failure count
            const { data: proxy } = await supabase
                .from('proxies')
                .select('success_rate, label')
                .eq('id', proxyId)
                .single();

            if (!proxy) return;

            // Calculate new success rate (reduce by 20% per failure)
            const newSuccessRate = Math.max(0, (proxy.success_rate || 1.0) - 0.2);

            // Mark as inactive if too many failures
            const shouldDeactivate = newSuccessRate <= 0.2;

            const updateData = {
                success_rate: newSuccessRate,
                last_used: new Date().toISOString()
            };

            if (shouldDeactivate) {
                updateData.status = 'inactive';
                console.log(`[ProxyRotation] Marking proxy ${proxyId} as inactive (success rate: ${newSuccessRate})`);
            }

            await supabase
                .from('proxies')
                .update(updateData)
                .eq('id', proxyId);

            // Unassign from account if deactivated
            if (shouldDeactivate) {
                await supabase
                    .from('proxies')
                    .update({ assigned_at: null })
                    .eq('id', proxyId);
            }

        } catch (error) {
            console.error('[ProxyRotation] Error marking proxy as failed:', error);
        }
    }

    /**
     * Get rotation stats for monitoring
     * @param {string} userId - User ID
     * @returns {Promise<Object>} Rotation statistics
     */
    async getRotationStats(userId) {
        try {
            const { data: proxies } = await supabase
                .from('proxies')
                .select('id, status, success_rate, type')
                .eq('user_id', userId)
                .eq('type', 'webshare_residential');

            if (!proxies) return null;

            const stats = {
                total: proxies.length,
                active: proxies.filter(p => p.status === 'active').length,
                inactive: proxies.filter(p => p.status === 'inactive').length,
                degraded: proxies.filter(p => p.success_rate < 0.5).length,
                healthy: proxies.filter(p => p.success_rate >= 0.8).length
            };

            return stats;

        } catch (error) {
            console.error('[ProxyRotation] Error getting rotation stats:', error);
            return null;
        }
    }
}

// Create singleton instance
export const proxyRotation = new ProxyAutoRotationService();
export default proxyRotation;
