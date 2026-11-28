import { supabase } from '../../config/supabase.js';
import crypto from 'crypto';
import { brightDataProxy } from '../proxy/brightdataBuilder.js';
import { webShareProxy } from '../proxy/webshareBuilder.js';

export class ProxyManager {
    constructor() {
        this.proxyAssignments = new Map(); // accountId -> proxy assignment
        this.proxyHealth = new Map(); // proxyUrl -> health status
        this.proxyRotation = new Map(); // userId -> rotation settings
        this.proxyProvider = process.env.PROXY_PROVIDER || 'webshare'; // 'webshare' or 'brightdata'

        // Start health check interval
        this.startHealthChecking();
    }

    /**
     * WEBSHARE: Assign WebShare proxy to account with atomic DB update
     * Prioritizes WebShare proxies over BrightData
     */
    async assignWebShareProxy(userId, accountId, options = {}) {
        const {
            type = null, // webshare_residential, datacenter, isp, mobile
            region = null,
            forceNew = false
        } = options;

        console.log(`[ProxyManager] Assigning WebShare proxy to account ${accountId} (type: ${type || 'any'}, region: ${region || 'any'})`);

        try {
            // Build query for available WebShare proxies
            let query = supabase
                .from('proxies')
                .select('*')
                .eq('status', 'active')
                .or(`user_id.eq.${userId},user_id.is.null`) // User's proxies or unassigned
                .like('type', 'webshare%'); // Only WebShare proxies

            // Filter by type if specified
            if (type) {
                query = query.eq('type', `webshare_${type}`);
            }

            // Filter by region if specified
            if (region) {
                query = query.eq('region', region);
            }

            // Filter unassigned or old assignments (over 1 hour old)
            const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
            query = query.or(`assigned_at.is.null,assigned_at.lt.${oneHourAgo}`);

            // Order by success rate (best first), then least recently used
            query = query.order('success_rate', { ascending: false })
                         .order('last_used', { ascending: true })
                         .limit(10);

            const { data: availableProxies, error } = await query;

            if (error) {
                console.error('[ProxyManager] Error fetching WebShare proxies:', error);
                return null;
            }

            if (!availableProxies || availableProxies.length === 0) {
                console.warn(`[ProxyManager] No available WebShare proxies for user ${userId}`);
                return null;
            }

            // Filter healthy proxies
            const healthyProxies = availableProxies.filter(proxy =>
                this.isProxyHealthy(proxy.url) && (proxy.success_rate || 1.0) >= 0.5
            );

            const proxiesToUse = healthyProxies.length > 0 ? healthyProxies : availableProxies;

            // Select best proxy (highest success rate + least used)
            const selectedProxy = proxiesToUse[0];

            // Atomically assign proxy to this account
            const { data: updatedProxy, error: updateError } = await supabase
                .from('proxies')
                .update({
                    user_id: userId,
                    assigned_at: new Date().toISOString(),
                    last_used: new Date().toISOString()
                })
                .eq('id', selectedProxy.id)
                .select()
                .single();

            if (updateError) {
                console.error('[ProxyManager] Error updating proxy assignment:', updateError);
                return null;
            }

            console.log(`[ProxyManager] Assigned WebShare proxy to account ${accountId}: ${this.maskProxyUrl(selectedProxy.url)}`);
            console.log(`[ProxyManager] Proxy details: Type=${selectedProxy.type}, Region=${selectedProxy.region || 'N/A'}, Success=${(selectedProxy.success_rate || 1.0) * 100}%`);

            return this.createProxyAssignment(accountId, updatedProxy);

        } catch (error) {
            console.error('[ProxyManager] Error assigning WebShare proxy:', error);
            return null;
        }
    }

    /**
     * WEBSHARE: Release proxy assignment (mark as available)
     */
    async releaseProxy(proxyId, accountId, success = true) {
        console.log(`[ProxyManager] Releasing proxy ${proxyId} from account ${accountId} (success: ${success})`);

        try {
            // Get current proxy data
            const { data: proxy, error: fetchError } = await supabase
                .from('proxies')
                .select('*')
                .eq('id', proxyId)
                .single();

            if (fetchError || !proxy) {
                console.warn('[ProxyManager] Proxy not found for release:', proxyId);
                return false;
            }

            // Calculate new success rate (exponential moving average)
            const currentRate = proxy.success_rate || 1.0;
            const newRate = success
                ? Math.min(1.0, currentRate * 0.9 + 0.1) // Increase on success
                : Math.max(0.0, currentRate * 0.9); // Decrease on failure

            // Update proxy: clear assignment, update success rate
            const { error: updateError } = await supabase
                .from('proxies')
                .update({
                    assigned_at: null,
                    last_used: new Date().toISOString(),
                    success_rate: newRate,
                    // If success rate drops too low, mark as inactive
                    status: newRate < 0.3 ? 'inactive' : 'active'
                })
                .eq('id', proxyId);

            if (updateError) {
                console.error('[ProxyManager] Error releasing proxy:', updateError);
                return false;
            }

            // Remove from in-memory assignments
            this.proxyAssignments.delete(accountId);

            if (newRate < 0.3) {
                console.warn(`[ProxyManager] Proxy ${proxyId} marked as inactive due to low success rate: ${(newRate * 100).toFixed(1)}%`);
            } else {
                console.log(`[ProxyManager] Proxy ${proxyId} released. New success rate: ${(newRate * 100).toFixed(1)}%`);
            }

            return true;

        } catch (error) {
            console.error('[ProxyManager] Error in releaseProxy:', error);
            return false;
        }
    }

    /**
     * WEBSHARE: Track proxy operation result
     */
    async trackProxyResult(proxyId, success, errorMessage = null) {
        try {
            const { data: proxy } = await supabase
                .from('proxies')
                .select('success_rate')
                .eq('id', proxyId)
                .single();

            if (!proxy) return;

            // Update success rate with exponential moving average
            const currentRate = proxy.success_rate || 1.0;
            const newRate = success
                ? Math.min(1.0, currentRate * 0.95 + 0.05)
                : Math.max(0.0, currentRate * 0.95);

            await supabase
                .from('proxies')
                .update({
                    success_rate: newRate,
                    last_used: new Date().toISOString(),
                    status: newRate < 0.3 ? 'inactive' : 'active'
                })
                .eq('id', proxyId);

            if (!success && errorMessage) {
                console.log(`[ProxyManager] Proxy ${proxyId} error: ${errorMessage}. Success rate: ${(newRate * 100).toFixed(1)}%`);
            }

        } catch (error) {
            console.error('[ProxyManager] Error tracking proxy result:', error);
        }
    }

    /**
     * Get or assign a sticky proxy for an account
     * UPDATED: Prioritizes WebShare over BrightData
     */
    async getProxyForAccount(accountId, userId) {
        // Check if account already has a proxy assignment
        if (this.proxyAssignments.has(accountId)) {
            const assignment = this.proxyAssignments.get(accountId);
            
            // Verify proxy is still healthy
            if (this.isProxyHealthy(assignment.proxyUrl)) {
                console.log(`[ProxyManager] Using existing proxy for account ${accountId}: ${this.maskProxyUrl(assignment.proxyUrl)}`);
                return assignment;
            } else {
                console.log(`[ProxyManager] Existing proxy unhealthy for account ${accountId}, reassigning`);
                this.proxyAssignments.delete(accountId);
            }
        }

        // Get or assign new proxy
        const proxyAssignment = await this.assignProxyToAccount(accountId, userId);
        
        if (proxyAssignment) {
            this.proxyAssignments.set(accountId, proxyAssignment);
            
            // Update account in database
            await this.updateAccountProxy(accountId, proxyAssignment.proxyUrl);
        }

        return proxyAssignment;
    }

    async assignProxyToAccount(accountId, userId) {
        console.log(`[ProxyManager] Assigning proxy to account ${accountId} (provider: ${this.proxyProvider})`);

        try {
            // PRIORITY 1: Try WebShare proxies first (if configured)
            if (this.proxyProvider === 'webshare' || this.proxyProvider === 'auto') {
                console.log(`[ProxyManager] Attempting WebShare proxy assignment...`);
                const webShareAssignment = await this.assignWebShareProxy(userId, accountId);
                if (webShareAssignment) {
                    return webShareAssignment;
                }
                console.log(`[ProxyManager] No WebShare proxies available, trying other options...`);
            }

            // PRIORITY 2: Check for any active user proxies (non-WebShare)
            const { data: userProxies, error } = await supabase
                .from('proxies')
                .select('*')
                .eq('user_id', userId)
                .eq('status', 'active')
                .order('last_used', { ascending: true }); // Prefer least recently used

            if (error) {
                console.error('[ProxyManager] Error fetching user proxies:', error);
                return null;
            }

            // Filter out WebShare proxies (already tried) and get other types
            const nonWebShareProxies = userProxies?.filter(p =>
                !p.type?.startsWith('webshare')
            ) || [];

            if (nonWebShareProxies.length > 0) {
                // Filter healthy proxies
                const healthyProxies = nonWebShareProxies.filter(proxy =>
                    this.isProxyHealthy(proxy.url)
                );

                if (healthyProxies.length > 0) {
                    // Select proxy using round-robin or least-used strategy
                    const selectedProxy = this.selectOptimalProxy(healthyProxies, accountId);

                    // Update last used timestamp
                    await supabase
                        .from('proxies')
                        .update({
                            last_used: new Date().toISOString()
                        })
                        .eq('id', selectedProxy.id);

                    console.log(`[ProxyManager] Assigned non-WebShare proxy to account ${accountId}: ${this.maskProxyUrl(selectedProxy.url)}`);

                    return this.createProxyAssignment(accountId, selectedProxy);
                } else {
                    console.warn(`[ProxyManager] No healthy non-WebShare proxies available, using fallback`);
                    const fallbackProxy = nonWebShareProxies[0];
                    return this.createProxyAssignment(accountId, fallbackProxy);
                }
            }

            // PRIORITY 3: DISABLED - BrightData auto-provisioning removed for WebShare migration
            // NOTE: If you need BrightData fallback, change PROXY_PROVIDER to 'auto' or 'brightdata' in .env
            if (this.proxyProvider === 'brightdata') {
                console.log(`[ProxyManager] No proxies available for user ${userId}, attempting BrightData auto-provision`);
                const autoProvisioned = await this.autoProvisionBrightDataProxy(accountId, userId);
                if (autoProvisioned) {
                    return autoProvisioned;
                }
            }

            console.warn(`[ProxyManager] Could not assign any proxy for account ${accountId}. Please import WebShare proxies.`);
            return null;

        } catch (error) {
            console.error('[ProxyManager] Error assigning proxy:', error);
            return null;
        }
    }

    /**
     * Auto-provision Bright Data proxy for an account
     * Creates a ROTATING proxy URL for shared pool (no sticky session)
     */
    async autoProvisionBrightDataProxy(accountId, userId, country = 'us') {
        try {
            console.log(`[ProxyManager] Auto-provisioning Bright Data proxy for account ${accountId}`);

            // Validate Bright Data config
            const validation = brightDataProxy.validateConfig();
            if (!validation.valid) {
                console.error('[ProxyManager] Bright Data not configured:', validation.message);
                return null;
            }

            // Generate ROTATING proxy URL for this account (better for shared pool)
            const proxyUrl = brightDataProxy.buildRotatingProxyForAccount(accountId, country);

            // Test the proxy
            console.log(`[ProxyManager] Testing auto-provisioned proxy...`);
            const testResult = await brightDataProxy.testProxy(proxyUrl);

            if (!testResult.success) {
                console.error('[ProxyManager] Auto-provisioned proxy test failed:', testResult.error);
                return null;
            }

            console.log(`[ProxyManager] Proxy test successful (${testResult.responseTime}ms) - IP: ${testResult.ip}`);

            // Store proxy in database
            const { data: proxyRecord, error: insertError } = await supabase
                .from('proxies')
                .insert({
                    user_id: userId,
                    url: proxyUrl,
                    type: 'brightdata_shared',  // Changed from brightdata_isp to brightdata_shared
                    status: 'active',
                    last_used: new Date().toISOString()
                })
                .select()
                .single();

            if (insertError) {
                console.error('[ProxyManager] Error saving auto-provisioned proxy:', insertError);
                return null;
            }

            console.log(`[ProxyManager] Auto-provisioned Bright Data ROTATING proxy for account ${accountId}`);

            return this.createProxyAssignment(accountId, proxyRecord);

        } catch (error) {
            console.error('[ProxyManager] Error auto-provisioning proxy:', error);
            return null;
        }
    }

    /**
     * Provision Bright Data proxy manually (via API)
     * Supports both rotating (default for shared pool) and sticky sessions
     */
    async provisionBrightDataProxyForAccount(accountId, userId, options = {}) {
        const {
            country = 'us',
            testProxy: shouldTest = true,
            sticky = false,  // Use rotating by default for shared pool
            operationType = 'rotating'  // Can be 'auth', 'dm', 'scraping', etc.
        } = options;

        try {
            // Check if Bright Data is configured
            const validation = brightDataProxy.validateConfig();
            if (!validation.valid) {
                return {
                    success: false,
                    error: 'BRIGHTDATA_NOT_CONFIGURED',
                    message: validation.message
                };
            }

            let proxyUrl;
            let proxyType;

            // Choose proxy strategy based on options
            if (sticky) {
                // Explicit sticky request
                proxyUrl = brightDataProxy.buildStickyProxyForAccount(accountId, country);
                proxyType = 'brightdata_sticky';
                console.log(`[ProxyManager] Building STICKY proxy for account ${accountId}`);
            } else if (operationType === 'auth' || operationType === 'login') {
                // Smart strategy: sticky for auth
                proxyUrl = brightDataProxy.buildProxyForOperation(accountId, operationType, country);
                proxyType = 'brightdata_sticky';
                console.log(`[ProxyManager] Building STICKY proxy for ${operationType} operation`);
            } else {
                // Default: rotating for shared pool
                proxyUrl = brightDataProxy.buildRotatingProxyForAccount(accountId, country);
                proxyType = 'brightdata_shared';
                console.log(`[ProxyManager] Building ROTATING proxy for account ${accountId}`);
            }

            // Test proxy if requested
            if (shouldTest) {
                console.log(`[ProxyManager] Testing Bright Data proxy for account ${accountId}...`);
                const testResult = await brightDataProxy.testProxy(proxyUrl);

                if (!testResult.success) {
                    return {
                        success: false,
                        error: 'PROXY_TEST_FAILED',
                        message: `Proxy test failed: ${testResult.error}`,
                        details: testResult
                    };
                }

                console.log(`[ProxyManager] Proxy test passed (${testResult.responseTime}ms) - IP: ${testResult.ip}`);
            }

            // Check if proxy already exists for this user
            const { data: existingProxy } = await supabase
                .from('proxies')
                .select('id')
                .eq('user_id', userId)
                .eq('url', proxyUrl)
                .single();

            let proxyRecord;

            if (existingProxy) {
                // Update existing proxy
                const { data: updated, error: updateError } = await supabase
                    .from('proxies')
                    .update({
                        status: 'active',
                        last_used: new Date().toISOString()
                    })
                    .eq('id', existingProxy.id)
                    .select()
                    .single();

                if (updateError) {
                    throw updateError;
                }

                proxyRecord = updated;
                console.log(`[ProxyManager] Updated existing proxy for account ${accountId}`);
            } else {
                // Insert new proxy
                const { data: inserted, error: insertError } = await supabase
                    .from('proxies')
                    .insert({
                        user_id: userId,
                        url: proxyUrl,
                        type: proxyType,
                        status: 'active',
                        last_used: new Date().toISOString()
                    })
                    .select()
                    .single();

                if (insertError) {
                    throw insertError;
                }

                proxyRecord = inserted;
                console.log(`[ProxyManager] Created new ${proxyType} proxy for account ${accountId}`);
            }

            // Update account with proxy URL
            await this.updateAccountProxy(accountId, proxyUrl);

            // Create assignment
            const assignment = this.createProxyAssignment(accountId, proxyRecord);
            this.proxyAssignments.set(accountId, assignment);

            return {
                success: true,
                proxy: {
                    id: proxyRecord.id,
                    url: this.maskProxyUrl(proxyUrl),
                    type: proxyRecord.type,
                    country,
                    strategy: sticky ? 'sticky' : 'rotating'
                },
                assignment
            };

        } catch (error) {
            console.error('[ProxyManager] Error provisioning Bright Data proxy:', error);
            return {
                success: false,
                error: 'PROVISIONING_ERROR',
                message: error.message
            };
        }
    }

    createProxyAssignment(accountId, proxy) {
        return {
            accountId,
            proxyId: proxy.id,
            proxyUrl: proxy.url,
            proxyType: proxy.type || 'http',
            assignedAt: new Date(),
            lastUsed: new Date(),
            usageCount: 0,
            isSticky: true
        };
    }

    selectOptimalProxy(proxies, accountId) {
        // Use account ID to create deterministic selection for stickiness
        const hash = crypto.createHash('md5').update(accountId).digest('hex');
        const index = parseInt(hash.substring(0, 8), 16) % proxies.length;
        
        // But also consider least recently used
        const sortedProxies = [...proxies].sort((a, b) => {
            const aLastUsed = a.last_used ? new Date(a.last_used) : new Date(0);
            const bLastUsed = b.last_used ? new Date(b.last_used) : new Date(0);
            return aLastUsed - bLastUsed;
        });

        // Balance between stickiness and load distribution
        const stickyChoice = proxies[index];
        const loadBalanceChoice = sortedProxies[0];
        
        // Use sticky choice unless load balance choice is significantly less used
        const stickyLastUsed = stickyChoice.last_used ? new Date(stickyChoice.last_used) : new Date(0);
        const loadBalanceLastUsed = loadBalanceChoice.last_used ? new Date(loadBalanceChoice.last_used) : new Date(0);
        
        const timeDiff = stickyLastUsed - loadBalanceLastUsed;
        
        // If sticky proxy was used more than 2 hours after load balance proxy, use load balance
        if (timeDiff > 2 * 60 * 60 * 1000) {
            return loadBalanceChoice;
        }
        
        return stickyChoice;
    }

    async updateAccountProxy(accountId, proxyUrl) {
        try {
            await supabase
                .from('social_accounts')
                .update({ 
                    proxy_url: proxyUrl,
                    updated_at: new Date().toISOString()
                })
                .eq('id', accountId);
        } catch (error) {
            console.error('[ProxyManager] Error updating account proxy:', error);
        }
    }

    /**
     * Parse proxy URL and extract configuration
     */
    parseProxyUrl(proxyUrl) {
        if (!proxyUrl) return null;

        try {
            const url = new URL(proxyUrl);
            
            return {
                protocol: url.protocol.replace(':', ''),
                host: url.hostname,
                port: parseInt(url.port) || (url.protocol === 'https:' ? 443 : 80),
                username: url.username || null,
                password: url.password || null,
                server: `${url.hostname}:${url.port}`,
                auth: url.username ? `${url.username}:${url.password}` : null
            };
        } catch (error) {
            console.error('[ProxyManager] Error parsing proxy URL:', error);
            return null;
        }
    }

    /**
     * Get proxy configuration for Puppeteer
     */
    async getProxyConfig(proxyUrl) {
        const parsed = this.parseProxyUrl(proxyUrl);
        if (!parsed) {
            throw new Error('Invalid proxy URL format');
        }

        return {
            server: `${parsed.protocol}://${parsed.server}`,
            username: parsed.username,
            password: parsed.password
        };
    }

    /**
     * Test proxy health
     * UPDATED: Supports WebShare, BrightData, and generic proxies
     */
    async testProxy(proxyUrl) {
        const testStartTime = Date.now();

        try {
            console.log(`[ProxyManager] Testing proxy: ${this.maskProxyUrl(proxyUrl)}`);

            // Detect proxy type
            const isBrightData = proxyUrl.includes('brd.superproxy.io') ||
                                proxyUrl.includes('brightdata') ||
                                proxyUrl.includes('brd-customer');

            let testResult;

            if (isBrightData) {
                // Use Bright Data's official test endpoint
                testResult = await brightDataProxy.testProxy(proxyUrl);
            } else {
                // Use WebShare proxy builder test (works for all proxy types)
                testResult = await webShareProxy.testProxy(proxyUrl);
            }

            const isHealthy = testResult.success;
            const testDuration = testResult.responseTime || (Date.now() - testStartTime);

            this.proxyHealth.set(proxyUrl, {
                isHealthy,
                lastChecked: new Date(),
                responseTime: testDuration,
                errorCount: isHealthy ? 0 : (this.proxyHealth.get(proxyUrl)?.errorCount || 0) + 1
            });

            console.log(`[ProxyManager] Proxy test result: ${this.maskProxyUrl(proxyUrl)} - ${isHealthy ? 'HEALTHY' : 'UNHEALTHY'} (${testDuration}ms)`);

            return isHealthy;

        } catch (error) {
            console.error(`[ProxyManager] Proxy test failed: ${this.maskProxyUrl(proxyUrl)}`, error.message);

            this.proxyHealth.set(proxyUrl, {
                isHealthy: false,
                lastChecked: new Date(),
                responseTime: Date.now() - testStartTime,
                errorCount: (this.proxyHealth.get(proxyUrl)?.errorCount || 0) + 1,
                lastError: error.message
            });

            return false;
        }
    }

    /**
     * Check if proxy is healthy based on cached health status
     */
    isProxyHealthy(proxyUrl) {
        const health = this.proxyHealth.get(proxyUrl);
        
        if (!health) {
            return true; // Unknown health, assume healthy
        }

        // Consider unhealthy if last check was over 30 minutes ago
        const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
        if (health.lastChecked < thirtyMinutesAgo) {
            return true; // Stale data, assume healthy and will be re-tested
        }

        // Consider unhealthy if error count is high
        if (health.errorCount > 3) {
            return false;
        }

        return health.isHealthy;
    }

    /**
     * Start periodic health checking of proxies
     */
    startHealthChecking() {
        // Check proxy health every 15 minutes
        setInterval(async () => {
            await this.performHealthChecks();
        }, 15 * 60 * 1000);

        console.log('[ProxyManager] Started proxy health checking');
    }

    async performHealthChecks() {
        console.log('[ProxyManager] Starting proxy health checks');

        try {
            // Get all active proxies
            const { data: proxies, error } = await supabase
                .from('proxies')
                .select('url')
                .eq('status', 'active');

            if (error) {
                console.error('[ProxyManager] Error fetching proxies for health check:', error);
                return;
            }

            // Test each proxy (limit concurrent tests)
            const batchSize = 5;
            for (let i = 0; i < proxies.length; i += batchSize) {
                const batch = proxies.slice(i, i + batchSize);
                const testPromises = batch.map(proxy => this.testProxy(proxy.url));
                await Promise.allSettled(testPromises);
                
                // Small delay between batches
                await new Promise(resolve => setTimeout(resolve, 2000));
            }

            console.log(`[ProxyManager] Completed health checks for ${proxies.length} proxies`);

        } catch (error) {
            console.error('[ProxyManager] Error during health checks:', error);
        }
    }

    /**
     * Mask proxy URL for logging (hide credentials)
     */
    maskProxyUrl(proxyUrl) {
        if (!proxyUrl) return 'null';
        
        try {
            const url = new URL(proxyUrl);
            const masked = `${url.protocol}//${url.hostname}:${url.port}`;
            return url.username ? `${url.protocol}//${url.username}:***@${url.hostname}:${url.port}` : masked;
        } catch {
            return 'invalid-url';
        }
    }

    /**
     * Get proxy statistics
     */
    getProxyStats() {
        const totalAssignments = this.proxyAssignments.size;
        const totalHealthEntries = this.proxyHealth.size;
        
        const healthyCount = Array.from(this.proxyHealth.values()).filter(h => h.isHealthy).length;
        const unhealthyCount = totalHealthEntries - healthyCount;

        return {
            totalAssignments,
            totalProxiesTracked: totalHealthEntries,
            healthyProxies: healthyCount,
            unhealthyProxies: unhealthyCount,
            assignments: Array.from(this.proxyAssignments.entries()).map(([accountId, assignment]) => ({
                accountId,
                proxyUrl: this.maskProxyUrl(assignment.proxyUrl),
                assignedAt: assignment.assignedAt,
                usageCount: assignment.usageCount
            }))
        };
    }

    /**
     * Force reassign proxy for account
     */
    async reassignProxy(accountId, userId) {
        console.log(`[ProxyManager] Force reassigning proxy for account ${accountId}`);

        // Remove existing assignment
        this.proxyAssignments.delete(accountId);

        // Assign new proxy
        return await this.getProxyForAccount(accountId, userId);
    }

    /**
     * Rotate failed proxy by fetching fresh proxies from Webshare API
     * Only rotates proxies that are not currently assigned to other accounts
     */
    async rotateFailedProxy(accountId, userId, errorDetails = {}) {
        try {
            console.log(`[ProxyManager] Starting proxy rotation for account ${accountId} due to: ${errorDetails.error || 'proxy failure'}`);

            // Get current proxy for the account
            const { data: currentAccount, error: accountError } = await supabase
                .from('social_accounts')
                .select('proxy_url')
                .eq('id', accountId)
                .single();

            if (accountError || !currentAccount) {
                console.error('[ProxyManager] Error fetching account for proxy rotation:', accountError);
                return { success: false, error: 'ACCOUNT_NOT_FOUND' };
            }

            const currentProxyUrl = currentAccount.proxy_url;

            // Mark current proxy as failed if it exists
            if (currentProxyUrl) {
                console.log(`[ProxyManager] Marking current proxy as failed: ${this.maskProxyUrl(currentProxyUrl)}`);

                const { error: updateError } = await supabase
                    .from('proxies')
                    .update({
                        status: 'inactive',
                        last_used: new Date().toISOString(),
                        success_rate: 0.1  // Mark as failed
                    })
                    .eq('url', currentProxyUrl)
                    .eq('user_id', userId);

                if (updateError) {
                    console.error('[ProxyManager] Error marking proxy as failed:', updateError);
                }

                // Update health tracking
                this.proxyHealth.set(currentProxyUrl, {
                    isHealthy: false,
                    lastChecked: new Date(),
                    errorCount: (this.proxyHealth.get(currentProxyUrl)?.errorCount || 0) + 1,
                    lastError: errorDetails.error || 'proxy_timeout'
                });
            }

            // Check if we have any unassigned active proxies first
            const { data: unassignedProxies, error: proxyError } = await supabase
                .from('proxies')
                .select('*')
                .eq('user_id', userId)
                .eq('status', 'active')
                .is('assigned_at', null)
                .gte('success_rate', 0.5)
                .order('last_used', { ascending: true, nullsFirst: true })
                .limit(5);

            if (proxyError) {
                console.error('[ProxyManager] Error fetching unassigned proxies:', proxyError);
            }

            // If we have unassigned proxies, use one of them
            if (unassignedProxies && unassignedProxies.length > 0) {
                console.log(`[ProxyManager] Found ${unassignedProxies.length} unassigned proxies, using existing proxy instead of fetching new ones`);

                const newProxy = unassignedProxies[0];

                // Assign to account
                await this.updateAccountProxy(accountId, newProxy.url);

                // Update proxy assigned_at
                await supabase
                    .from('proxies')
                    .update({
                        assigned_at: new Date().toISOString(),
                        last_used: new Date().toISOString()
                    })
                    .eq('id', newProxy.id);

                // Create assignment
                const assignment = this.createProxyAssignment(accountId, newProxy);
                this.proxyAssignments.set(accountId, assignment);

                console.log(`[ProxyManager] ✅ Successfully rotated to existing unassigned proxy for account ${accountId}`);

                return {
                    success: true,
                    proxyUrl: newProxy.url,
                    source: 'existing_unassigned',
                    message: 'Rotated to existing unassigned proxy'
                };
            }

            // No unassigned proxies available, fetch fresh ones from Webshare API
            console.log('[ProxyManager] No unassigned proxies available, fetching fresh proxies from Webshare API...');

            // Fetch proxies from Webshare API
            const fetchResult = await webShareProxy.fetchProxies(25);  // Fetch 25 proxies at a time

            if (!fetchResult.success) {
                console.error('[ProxyManager] Failed to fetch proxies from Webshare API:', fetchResult.error);
                return {
                    success: false,
                    error: 'WEBSHARE_FETCH_FAILED',
                    message: fetchResult.error || 'Failed to fetch proxies from Webshare API'
                };
            }

            console.log(`[ProxyManager] Fetched ${fetchResult.count} proxies from Webshare API`);

            // Sync fetched proxies to database
            const syncResult = await webShareProxy.syncToDatabase(userId);

            if (!syncResult.success) {
                console.error('[ProxyManager] Failed to sync proxies to database:', syncResult.error);
                return {
                    success: false,
                    error: 'PROXY_SYNC_FAILED',
                    message: syncResult.error || 'Failed to sync proxies to database'
                };
            }

            console.log(`[ProxyManager] Synced ${syncResult.added} new proxies to database`);

            // Now fetch an unassigned proxy from the newly synced proxies
            const { data: freshProxies, error: freshError } = await supabase
                .from('proxies')
                .select('*')
                .eq('user_id', userId)
                .eq('status', 'active')
                .is('assigned_at', null)
                .order('created_at', { ascending: false })  // Get newest proxies first
                .limit(1);

            if (freshError || !freshProxies || freshProxies.length === 0) {
                console.error('[ProxyManager] No fresh proxies available after sync:', freshError);
                return {
                    success: false,
                    error: 'NO_FRESH_PROXIES',
                    message: 'No fresh proxies available after fetching from Webshare API'
                };
            }

            const newProxy = freshProxies[0];

            // Test the new proxy before assigning
            console.log(`[ProxyManager] Testing fresh proxy before assignment: ${this.maskProxyUrl(newProxy.url)}`);
            const isHealthy = await this.testProxy(newProxy.url);

            if (!isHealthy) {
                console.warn(`[ProxyManager] Fresh proxy failed health check, marking as inactive`);
                await supabase
                    .from('proxies')
                    .update({ status: 'inactive' })
                    .eq('id', newProxy.id);

                // Try to get another proxy recursively (but limit recursion)
                if (!errorDetails.retryCount || errorDetails.retryCount < 3) {
                    console.log('[ProxyManager] Retrying proxy rotation with next proxy...');
                    return await this.rotateFailedProxy(accountId, userId, {
                        ...errorDetails,
                        retryCount: (errorDetails.retryCount || 0) + 1
                    });
                }

                return {
                    success: false,
                    error: 'PROXY_TEST_FAILED',
                    message: 'Fresh proxy failed health check'
                };
            }

            // Assign the tested proxy to account
            await this.updateAccountProxy(accountId, newProxy.url);

            // Update proxy assigned_at
            await supabase
                .from('proxies')
                .update({
                    assigned_at: new Date().toISOString(),
                    last_used: new Date().toISOString()
                })
                .eq('id', newProxy.id);

            // Create assignment
            const assignment = this.createProxyAssignment(accountId, newProxy);
            this.proxyAssignments.set(accountId, assignment);

            console.log(`[ProxyManager] ✅ Successfully rotated to fresh Webshare proxy for account ${accountId}`);

            return {
                success: true,
                proxyUrl: newProxy.url,
                source: 'webshare_api',
                message: `Rotated to fresh proxy from Webshare API`,
                syncedCount: syncResult.added
            };

        } catch (error) {
            console.error('[ProxyManager] Error during proxy rotation:', error);
            return {
                success: false,
                error: 'ROTATION_ERROR',
                message: error.message
            };
        }
    }

    /**
     * Check if error is proxy-related and should trigger rotation
     */
    isProxyError(error) {
        if (!error) return false;

        // Check main error message
        const errorString = (error.message || error.toString()).toLowerCase();

        // Also check error stack for underlying errors
        const errorStack = (error.stack || '').toLowerCase();

        // Also check if error has a cause property
        const causeString = error.cause ? (error.cause.message || error.cause.toString()).toLowerCase() : '';

        const proxyErrorPatterns = [
            'err_timed_out',
            'err_proxy_connection_failed',
            'err_connection_refused',
            'err_connection_reset',
            'err_connection_closed',
            'err_tunnel_connection_failed',
            'net::err_',
            'timeout',
            'proxy',
            'econnrefused',
            'econnreset',
            'etimedout',
            'navigation strategies failed' // Also catch authentication failures caused by proxy issues
        ];

        // Check error message, stack, and cause for any proxy error patterns
        const fullErrorText = `${errorString} ${errorStack} ${causeString}`;
        return proxyErrorPatterns.some(pattern => fullErrorText.includes(pattern));
    }

    /**
     * Clean up old assignments and health data
     */
    cleanup() {
        const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
        
        // Clean up old proxy assignments
        for (const [accountId, assignment] of this.proxyAssignments.entries()) {
            if (assignment.assignedAt < twoDaysAgo) {
                this.proxyAssignments.delete(accountId);
            }
        }

        // Clean up old health data
        for (const [proxyUrl, health] of this.proxyHealth.entries()) {
            if (health.lastChecked < twoDaysAgo) {
                this.proxyHealth.delete(proxyUrl);
            }
        }

        console.log(`[ProxyManager] Cleanup completed. Assignments: ${this.proxyAssignments.size}, Health entries: ${this.proxyHealth.size}`);
    }

    /**
     * Shutdown proxy manager
     */
    async shutdown() {
        console.log('[ProxyManager] Shutting down...');
        this.cleanup();
        console.log('[ProxyManager] Shutdown complete');
    }
}

// Create and export singleton instance
export const proxyManager = new ProxyManager();