// src/api/routes/proxies.js - Proxy management routes

import express from 'express';
import { supabase } from '../../config/supabase.js';
import { proxyManager } from '../../services/multiPlatform/proxyManager.js';
import { brightDataProxy } from '../../services/proxy/brightdataBuilder.js';
import { webShareProxy } from '../../services/proxy/webshareBuilder.js';
import { webshareService } from '../../services/proxy/webshare.js';
import { ProxyImporter } from '../../utils/proxyImporter.js';
import { authMiddleware } from '../middleware/auth.js';
import multer from 'multer';
import path from 'path';
import fs from 'fs/promises';

const router = express.Router();

// Configure multer for file uploads
const upload = multer({
    dest: '/tmp/proxy-uploads/',
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        if (ext === '.csv' || ext === '.json') {
            cb(null, true);
        } else {
            cb(new Error('Only CSV and JSON files are allowed'));
        }
    }
});

// Get all proxies for user
router.get('/', authMiddleware, async (req, res) => {
    try {
        const { data: proxies, error } = await supabase
            .from('proxies')
            .select('id, type, status, last_used, created_at')
            .eq('user_id', req.user.id)
            .order('created_at', { ascending: false });

        if (error) {
            return res.status(500).json({ error: error.message });
        }

        // Mask proxy URLs for security
        const maskedProxies = proxies.map(proxy => ({
            ...proxy,
            url: proxyManager.maskProxyUrl(proxy.url)
        }));

        res.json({ proxies: maskedProxies });
    } catch (error) {
        console.error('Error fetching proxies:', error);
        res.status(500).json({ error: 'Failed to fetch proxies' });
    }
});

// Get single proxy
router.get('/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const { data: proxy, error } = await supabase
            .from('proxies')
            .select('*')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (error || !proxy) {
            return res.status(404).json({ error: 'Proxy not found' });
        }

        res.json({
            ...proxy,
            url: proxyManager.maskProxyUrl(proxy.url)
        });
    } catch (error) {
        console.error('Error fetching proxy:', error);
        res.status(500).json({ error: 'Failed to fetch proxy' });
    }
});

// Add custom proxy
router.post('/', authMiddleware, async (req, res) => {
    try {
        const { url, type = 'http' } = req.body;

        if (!url) {
            return res.status(400).json({ error: 'Proxy URL is required' });
        }

        // Validate proxy URL format
        try {
            new URL(url);
        } catch {
            return res.status(400).json({ error: 'Invalid proxy URL format' });
        }

        // Check if proxy already exists for this user
        const { data: existing } = await supabase
            .from('proxies')
            .select('id')
            .eq('user_id', req.user.id)
            .eq('url', url)
            .single();

        if (existing) {
            return res.status(400).json({ error: 'Proxy already exists' });
        }

        // Insert new proxy
        const { data: proxy, error: insertError } = await supabase
            .from('proxies')
            .insert({
                user_id: req.user.id,
                url,
                type,
                status: 'active'
            })
            .select()
            .single();

        if (insertError) {
            return res.status(500).json({ error: insertError.message });
        }

        res.json({
            success: true,
            proxy: {
                ...proxy,
                url: proxyManager.maskProxyUrl(proxy.url)
            }
        });
    } catch (error) {
        console.error('Error adding proxy:', error);
        res.status(500).json({ error: 'Failed to add proxy' });
    }
});

// Test proxy connectivity
router.post('/:id/test', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const { data: proxy, error } = await supabase
            .from('proxies')
            .select('*')
            .eq('id', id)
            .eq('user_id', req.user.id)
            .single();

        if (error || !proxy) {
            return res.status(404).json({ error: 'Proxy not found' });
        }

        console.log(`Testing proxy ${id} for user ${req.user.id}...`);

        // Test the proxy
        const isHealthy = await proxyManager.testProxy(proxy.url);

        // Get detailed health info
        const healthInfo = proxyManager.proxyHealth.get(proxy.url);

        res.json({
            success: isHealthy,
            proxy: {
                id: proxy.id,
                url: proxyManager.maskProxyUrl(proxy.url),
                type: proxy.type
            },
            test: {
                isHealthy,
                responseTime: healthInfo?.responseTime,
                lastChecked: healthInfo?.lastChecked,
                errorCount: healthInfo?.errorCount,
                lastError: healthInfo?.lastError
            }
        });
    } catch (error) {
        console.error('Error testing proxy:', error);
        res.status(500).json({ error: 'Failed to test proxy', details: error.message });
    }
});

// Delete proxy
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const { error } = await supabase
            .from('proxies')
            .delete()
            .eq('id', id)
            .eq('user_id', req.user.id);

        if (error) {
            return res.status(500).json({ error: error.message });
        }

        res.json({ success: true, message: 'Proxy deleted successfully' });
    } catch (error) {
        console.error('Error deleting proxy:', error);
        res.status(500).json({ error: 'Failed to delete proxy' });
    }
});

// Get Bright Data configuration status
router.get('/brightdata/status', authMiddleware, async (req, res) => {
    try {
        const validation = brightDataProxy.validateConfig();

        res.json({
            configured: validation.valid,
            config: validation.valid ? {
                host: validation.config.host,
                zone: validation.config.zone,
                hasPassword: validation.config.hasPassword
            } : null,
            availableCountries: brightDataProxy.getAvailableCountries()
        });
    } catch (error) {
        console.error('Error checking Bright Data status:', error);
        res.status(500).json({ error: 'Failed to check Bright Data status' });
    }
});

// Test Bright Data connection
router.post('/brightdata/test', authMiddleware, async (req, res) => {
    try {
        const { country = 'us' } = req.body;

        // Validate Bright Data config
        const validation = brightDataProxy.validateConfig();
        if (!validation.valid) {
            return res.status(400).json({
                success: false,
                error: 'Bright Data is not configured',
                message: validation.message
            });
        }

        // Generate a test proxy URL
        const testProxyUrl = brightDataProxy.buildRotatingProxy(country);

        console.log(`Testing Bright Data proxy for user ${req.user.id} (country: ${country})...`);

        // Test the proxy
        const testResult = await brightDataProxy.testProxy(testProxyUrl);

        res.json({
            success: testResult.success,
            country,
            test: {
                responseTime: testResult.responseTime,
                statusCode: testResult.statusCode,
                data: testResult.data
            },
            error: testResult.error
        });
    } catch (error) {
        console.error('Error testing Bright Data:', error);
        res.status(500).json({
            success: false,
            error: 'Test failed',
            message: error.message
        });
    }
});

// Provision Bright Data proxy for a social account
router.post('/brightdata/provision', authMiddleware, async (req, res) => {
    try {
        const { accountId, country = 'us' } = req.body;

        if (!accountId) {
            return res.status(400).json({ error: 'Account ID is required' });
        }

        // Verify account belongs to user
        const { data: account, error: accountError } = await supabase
            .from('social_accounts')
            .select('id, username, platform_id')
            .eq('id', accountId)
            .eq('user_id', req.user.id)
            .single();

        if (accountError || !account) {
            return res.status(404).json({ error: 'Account not found' });
        }

        console.log(`Provisioning Bright Data proxy for account ${accountId} (@${account.username})...`);

        // Provision the proxy
        const result = await proxyManager.provisionBrightDataProxyForAccount(
            accountId,
            req.user.id,
            { country, testProxy: true }
        );

        if (!result.success) {
            return res.status(400).json(result);
        }

        res.json({
            success: true,
            message: 'Bright Data proxy provisioned successfully',
            proxy: result.proxy,
            account: {
                id: account.id,
                username: account.username
            }
        });
    } catch (error) {
        console.error('Error provisioning Bright Data proxy:', error);
        res.status(500).json({
            success: false,
            error: 'Provisioning failed',
            message: error.message
        });
    }
});

// Get proxy statistics
router.get('/stats/overview', authMiddleware, async (req, res) => {
    try {
        // Get user's proxy count
        const { data: proxies, error } = await supabase
            .from('proxies')
            .select('id, type, status')
            .eq('user_id', req.user.id);

        if (error) {
            return res.status(500).json({ error: error.message });
        }

        // Get proxy manager stats
        const managerStats = proxyManager.getProxyStats();

        // Filter manager stats for user's proxies only
        const userProxyIds = new Set(proxies.map(p => p.id));
        const userAssignments = managerStats.assignments.filter(a =>
            proxies.some(p => p.url && proxyManager.maskProxyUrl(p.url) === a.proxyUrl)
        );

        res.json({
            totalProxies: proxies.length,
            proxyTypes: {
                brightdata_isp: proxies.filter(p => p.type === 'brightdata_isp').length,
                http: proxies.filter(p => p.type === 'http').length,
                https: proxies.filter(p => p.type === 'https').length,
                socks5: proxies.filter(p => p.type === 'socks5').length
            },
            statusBreakdown: {
                active: proxies.filter(p => p.status === 'active').length,
                inactive: proxies.filter(p => p.status === 'inactive').length
            },
            activeAssignments: userAssignments.length
        });
    } catch (error) {
        console.error('Error fetching proxy stats:', error);
        res.status(500).json({ error: 'Failed to fetch proxy statistics' });
    }
});

// ========== WEBSHARE-SPECIFIC ENDPOINTS ==========

// Bulk import proxies from CSV file
router.post('/import/csv', authMiddleware, upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        const { testProxies = 'true', skipDuplicates = 'true' } = req.body;

        console.log(`Importing proxies from CSV for user ${req.user.id}...`);

        const importer = new ProxyImporter();
        const summary = await importer.importFromCSV(req.file.path, req.user.id, {
            testProxies: testProxies === 'true',
            skipDuplicates: skipDuplicates === 'true'
        });

        // Cleanup uploaded file
        await fs.unlink(req.file.path).catch(() => {});

        res.json({
            success: summary.success,
            message: `Import completed: ${summary.imported} imported, ${summary.failed} failed, ${summary.skipped} skipped`,
            summary
        });

    } catch (error) {
        console.error('Error importing proxies from CSV:', error);

        // Cleanup on error
        if (req.file) {
            await fs.unlink(req.file.path).catch(() => {});
        }

        res.status(500).json({ error: 'Failed to import proxies', details: error.message });
    }
});

// Bulk import proxies from JSON file
router.post('/import/json', authMiddleware, upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        const { testProxies = 'true', skipDuplicates = 'true' } = req.body;

        console.log(`Importing proxies from JSON for user ${req.user.id}...`);

        const importer = new ProxyImporter();
        const summary = await importer.importFromJSON(req.file.path, req.user.id, {
            testProxies: testProxies === 'true',
            skipDuplicates: skipDuplicates === 'true'
        });

        // Cleanup uploaded file
        await fs.unlink(req.file.path).catch(() => {});

        res.json({
            success: summary.success,
            message: `Import completed: ${summary.imported} imported, ${summary.failed} failed, ${summary.skipped} skipped`,
            summary
        });

    } catch (error) {
        console.error('Error importing proxies from JSON:', error);

        // Cleanup on error
        if (req.file) {
            await fs.unlink(req.file.path).catch(() => {});
        }

        res.status(500).json({ error: 'Failed to import proxies', details: error.message });
    }
});

// Import proxies from WebShare API
router.post('/import/webshare-api', authMiddleware, async (req, res) => {
    try {
        console.log(`Importing proxies from WebShare API for user ${req.user.id}...`);

        const importer = new ProxyImporter();
        const summary = await importer.importFromWebShareAPI(req.user.id, {
            testProxies: false,
            skipDuplicates: true
        });

        res.json({
            success: summary.success,
            message: `Import completed: ${summary.imported} imported, ${summary.failed} failed, ${summary.skipped} skipped`,
            summary
        });

    } catch (error) {
        console.error('Error importing from WebShare API:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to import from WebShare API',
            details: error.message
        });
    }
});

// Get WebShare configuration status
router.get('/webshare/status', authMiddleware, async (req, res) => {
    try {
        const validation = webShareProxy.validateConfig();
        const proxyTypes = webShareProxy.getProxyTypes();

        // Get user's WebShare proxy count
        const { count } = await supabase
            .from('proxies')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', req.user.id)
            .like('type', 'webshare%');

        res.json({
            configured: validation.valid,
            hasApiKey: validation.hasApiKey,
            features: validation.features,
            proxyTypes,
            userProxyCount: count || 0
        });

    } catch (error) {
        console.error('Error checking WebShare status:', error);
        res.status(500).json({ error: 'Failed to check WebShare status' });
    }
});

// Test WebShare proxy
router.post('/webshare/test', authMiddleware, async (req, res) => {
    try {
        const { proxyId } = req.body;

        if (!proxyId) {
            return res.status(400).json({ error: 'Proxy ID is required' });
        }

        // Get proxy
        const { data: proxy, error } = await supabase
            .from('proxies')
            .select('*')
            .eq('id', proxyId)
            .eq('user_id', req.user.id)
            .single();

        if (error || !proxy) {
            return res.status(404).json({ error: 'Proxy not found' });
        }

        console.log(`Testing WebShare proxy ${proxyId} for user ${req.user.id}...`);

        // Test with geo information
        const testResult = await webShareProxy.testProxyWithGeo(proxy.url);

        // Update proxy success rate based on test result
        if (testResult.success) {
            await proxyManager.trackProxyResult(proxyId, true);
        } else {
            await proxyManager.trackProxyResult(proxyId, false, testResult.error);
        }

        res.json({
            success: testResult.success,
            proxy: {
                id: proxy.id,
                url: proxyManager.maskProxyUrl(proxy.url),
                type: proxy.type,
                region: proxy.region
            },
            test: testResult
        });

    } catch (error) {
        console.error('Error testing WebShare proxy:', error);
        res.status(500).json({ error: 'Failed to test proxy', details: error.message });
    }
});

// Force release stuck proxies (admin/maintenance endpoint)
router.post('/release-stuck', authMiddleware, async (req, res) => {
    try {
        const { olderThan = 60 } = req.body; // minutes

        const cutoffTime = new Date(Date.now() - olderThan * 60 * 1000).toISOString();

        // Find stuck proxies (assigned for too long)
        const { data: stuckProxies, error: fetchError } = await supabase
            .from('proxies')
            .select('id, url')
            .eq('user_id', req.user.id)
            .not('assigned_at', 'is', null)
            .lt('assigned_at', cutoffTime);

        if (fetchError) {
            throw fetchError;
        }

        if (!stuckProxies || stuckProxies.length === 0) {
            return res.json({
                success: true,
                message: 'No stuck proxies found',
                released: 0
            });
        }

        // Release all stuck proxies
        const { error: updateError } = await supabase
            .from('proxies')
            .update({
                assigned_at: null,
                last_used: new Date().toISOString()
            })
            .in('id', stuckProxies.map(p => p.id));

        if (updateError) {
            throw updateError;
        }

        console.log(`Released ${stuckProxies.length} stuck proxies for user ${req.user.id}`);

        res.json({
            success: true,
            message: `Released ${stuckProxies.length} stuck proxies`,
            released: stuckProxies.length,
            proxies: stuckProxies.map(p => proxyManager.maskProxyUrl(p.url))
        });

    } catch (error) {
        console.error('Error releasing stuck proxies:', error);
        res.status(500).json({ error: 'Failed to release stuck proxies', details: error.message });
    }
});

// Get proxy assignment status
router.get('/assignments', authMiddleware, async (req, res) => {
    try {
        // Get all assigned proxies for user
        const { data: assignedProxies, error } = await supabase
            .from('proxies')
            .select('id, url, type, region, assigned_at, last_used, success_rate')
            .eq('user_id', req.user.id)
            .not('assigned_at', 'is', null)
            .order('assigned_at', { ascending: false });

        if (error) {
            throw error;
        }

        const assignments = (assignedProxies || []).map(proxy => ({
            id: proxy.id,
            url: proxyManager.maskProxyUrl(proxy.url),
            type: proxy.type,
            region: proxy.region,
            assignedAt: proxy.assigned_at,
            lastUsed: proxy.last_used,
            successRate: ((proxy.success_rate || 1.0) * 100).toFixed(1) + '%',
            assignedDuration: Math.round((Date.now() - new Date(proxy.assigned_at).getTime()) / 60000) + ' min'
        }));

        res.json({
            totalAssigned: assignments.length,
            assignments
        });

    } catch (error) {
        console.error('Error fetching proxy assignments:', error);
        res.status(500).json({ error: 'Failed to fetch proxy assignments' });
    }
});

// Get proxy performance analytics
router.get('/analytics', authMiddleware, async (req, res) => {
    try {
        const { data: proxies, error } = await supabase
            .from('proxies')
            .select('id, type, region, status, success_rate, last_used, assigned_at')
            .eq('user_id', req.user.id);

        if (error) {
            throw error;
        }

        // Calculate analytics
        const total = proxies.length;
        const active = proxies.filter(p => p.status === 'active').length;
        const inactive = proxies.filter(p => p.status === 'inactive').length;
        const assigned = proxies.filter(p => p.assigned_at).length;
        const available = active - assigned;

        // Group by type
        const byType = proxies.reduce((acc, p) => {
            const type = p.type || 'unknown';
            acc[type] = (acc[type] || 0) + 1;
            return acc;
        }, {});

        // Group by region
        const byRegion = proxies.reduce((acc, p) => {
            const region = p.region || 'unknown';
            acc[region] = (acc[region] || 0) + 1;
            return acc;
        }, {});

        // Average success rate
        const avgSuccessRate = proxies.length > 0
            ? (proxies.reduce((sum, p) => sum + (p.success_rate || 1.0), 0) / proxies.length) * 100
            : 100;

        // Recently used (last 24 hours)
        const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const recentlyUsed = proxies.filter(p => p.last_used && p.last_used > oneDayAgo).length;

        res.json({
            summary: {
                total,
                active,
                inactive,
                assigned,
                available,
                recentlyUsed,
                avgSuccessRate: avgSuccessRate.toFixed(1) + '%'
            },
            byType,
            byRegion,
            topPerformers: proxies
                .filter(p => p.status === 'active')
                .sort((a, b) => (b.success_rate || 1.0) - (a.success_rate || 1.0))
                .slice(0, 10)
                .map(p => ({
                    id: p.id,
                    type: p.type,
                    region: p.region,
                    successRate: ((p.success_rate || 1.0) * 100).toFixed(1) + '%'
                }))
        });

    } catch (error) {
        console.error('Error fetching proxy analytics:', error);
        res.status(500).json({ error: 'Failed to fetch proxy analytics' });
    }
});

// ============================================
// WEBSHARE-SPECIFIC ENDPOINTS
// ============================================

// Test Webshare API connection
router.get('/webshare/test', authMiddleware, async (req, res) => {
    try {
        const result = await webshareService.testConnection();
        res.json(result);
    } catch (error) {
        console.error('Error testing Webshare connection:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Fetch proxies from Webshare API (preview only, don't save)
router.get('/webshare/fetch', authMiddleware, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const pageSize = parseInt(req.query.page_size) || 25;

        const result = await webshareService.fetchProxies({ page, pageSize });

        res.json({
            success: true,
            count: result.count,
            page,
            pageSize,
            totalPages: Math.ceil(result.count / pageSize),
            proxies: result.proxies.map(p => ({
                ip: p.ip,
                port: p.port,
                country: p.country_code,
                city: p.city_name,
                valid: p.valid,
                last_verification: p.last_verification
            }))
        });

    } catch (error) {
        console.error('Error fetching Webshare proxies:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Sync Webshare proxies to database
router.post('/webshare/sync', authMiddleware, async (req, res) => {
    try {
        const { removeOld = false, markInactive = true } = req.body;

        console.log(`[Proxies API] Syncing Webshare proxies for user ${req.user.id}...`);

        const result = await webshareService.syncToDatabase(req.user.id, {
            removeOld,
            markInactive
        });

        res.json(result);

    } catch (error) {
        console.error('Error syncing Webshare proxies:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get unassigned Webshare proxy
router.get('/webshare/unassigned', authMiddleware, async (req, res) => {
    try {
        const { country_code, exclude_ids } = req.query;

        const filters = {
            countryCode: country_code || null,
            excludeIds: exclude_ids ? exclude_ids.split(',') : []
        };

        const proxy = await webshareService.getUnassignedProxy(req.user.id, filters);

        if (!proxy) {
            return res.status(404).json({
                success: false,
                message: 'No unassigned proxies available'
            });
        }

        res.json({
            success: true,
            proxy: {
                id: proxy.id,
                ip: proxy.ip,
                port: proxy.port,
                region: proxy.region,
                status: proxy.status,
                url: proxyManager.maskProxyUrl(proxy.url)
            }
        });

    } catch (error) {
        console.error('Error getting unassigned Webshare proxy:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Auto-assign proxy to social account
router.post('/webshare/assign/:accountId', authMiddleware, async (req, res) => {
    try {
        const { accountId } = req.params;
        const { country_code } = req.body;

        // Verify account belongs to user
        const { data: account, error: accountError } = await supabase
            .from('social_accounts')
            .select('id, username')
            .eq('id', accountId)
            .eq('user_id', req.user.id)
            .single();

        if (accountError || !account) {
            return res.status(404).json({
                success: false,
                error: 'Social account not found'
            });
        }

        console.log(`[Proxies API] Auto-assigning proxy to account ${accountId} (${account.username})...`);

        const filters = country_code ? { countryCode: country_code } : {};
        const proxy = await webshareService.autoAssignProxy(req.user.id, accountId, filters);

        if (!proxy) {
            return res.status(404).json({
                success: false,
                message: 'No unassigned proxies available. Try syncing from Webshare first.'
            });
        }

        res.json({
            success: true,
            message: `Proxy assigned to ${account.username}`,
            proxy: {
                id: proxy.id,
                ip: proxy.ip,
                port: proxy.port,
                region: proxy.region,
                url: proxyManager.maskProxyUrl(proxy.url)
            }
        });

    } catch (error) {
        console.error('Error auto-assigning Webshare proxy:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

export default router;
