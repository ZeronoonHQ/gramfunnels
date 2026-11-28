// src/utils/proxyImporter.js - Bulk proxy import utility for WebShare proxies
import { supabase } from '../config/supabase.js';
import { webShareProxy } from '../services/proxy/webshareBuilder.js';
import fs from 'fs/promises';
import path from 'path';

/**
 * Proxy Import Utility
 * Handles bulk import of WebShare proxies from CSV, JSON, or WebShare API
 */
export class ProxyImporter {
    constructor() {
        this.importedCount = 0;
        this.failedCount = 0;
        this.skippedCount = 0;
        this.errors = [];
    }

    /**
     * Import proxies from CSV file
     * Expected format: ip,port,username,password[,region,type,label]
     * Or: ip:port:username:password[:region:type:label]
     *
     * @param {string} filePath - Path to CSV file
     * @param {string} userId - User ID to assign proxies to (optional)
     * @param {Object} options - Import options
     * @returns {Promise<Object>} Import summary
     */
    async importFromCSV(filePath, userId = null, options = {}) {
        const {
            testProxies = true,
            skipDuplicates = true,
            batchSize = 10
        } = options;

        console.log(`[ProxyImporter] Starting CSV import from ${filePath}...`);
        this.reset();

        try {
            // Read CSV file
            const content = await fs.readFile(filePath, 'utf-8');
            const proxies = webShareProxy.parseProxyCSV(content);

            console.log(`[ProxyImporter] Found ${proxies.length} proxies in CSV`);

            // Process in batches
            for (let i = 0; i < proxies.length; i += batchSize) {
                const batch = proxies.slice(i, i + batchSize);
                await this.processBatch(batch, userId, { testProxies, skipDuplicates });

                // Progress update
                console.log(`[ProxyImporter] Progress: ${Math.min(i + batchSize, proxies.length)}/${proxies.length}`);
            }

            return this.getSummary();

        } catch (error) {
            console.error('[ProxyImporter] Error importing from CSV:', error);
            throw error;
        }
    }

    /**
     * Import proxies from JSON file
     * Expected format: Array of proxy objects with {ip, port, username, password, ...}
     *
     * @param {string} filePath - Path to JSON file
     * @param {string} userId - User ID to assign proxies to (optional)
     * @param {Object} options - Import options
     * @returns {Promise<Object>} Import summary
     */
    async importFromJSON(filePath, userId = null, options = {}) {
        const {
            testProxies = true,
            skipDuplicates = true,
            batchSize = 10
        } = options;

        console.log(`[ProxyImporter] Starting JSON import from ${filePath}...`);
        this.reset();

        try {
            // Read JSON file
            const content = await fs.readFile(filePath, 'utf-8');
            const data = JSON.parse(content);

            // Handle both single object and array
            const proxies = Array.isArray(data) ? data : [data];

            console.log(`[ProxyImporter] Found ${proxies.length} proxies in JSON`);

            // Process in batches
            for (let i = 0; i < proxies.length; i += batchSize) {
                const batch = proxies.slice(i, i + batchSize);
                await this.processBatch(batch, userId, { testProxies, skipDuplicates });

                console.log(`[ProxyImporter] Progress: ${Math.min(i + batchSize, proxies.length)}/${proxies.length}`);
            }

            return this.getSummary();

        } catch (error) {
            console.error('[ProxyImporter] Error importing from JSON:', error);
            throw error;
        }
    }

    /**
     * Import proxies directly from WebShare API
     * Requires WEBSHARE_API_KEY in environment
     *
     * @param {string} userId - User ID to assign proxies to (optional)
     * @param {Object} options - Import options
     * @returns {Promise<Object>} Import summary
     */
    async importFromWebShareAPI(userId = null, options = {}) {
        const {
            testProxies = false, // Skip testing since they come from API
            skipDuplicates = true,
            batchSize = 10
        } = options;

        console.log('[ProxyImporter] Starting WebShare API import...');
        this.reset();

        try {
            // Fetch proxies from WebShare API
            const proxies = await webShareProxy.fetchProxiesFromAPI();

            console.log(`[ProxyImporter] Retrieved ${proxies.length} proxies from WebShare API`);

            // Filter only valid proxies
            const validProxies = proxies.filter(p => p.valid);
            console.log(`[ProxyImporter] ${validProxies.length} valid proxies found`);

            // Process in batches
            for (let i = 0; i < validProxies.length; i += batchSize) {
                const batch = validProxies.slice(i, i + batchSize);
                await this.processBatch(batch, userId, { testProxies, skipDuplicates });

                console.log(`[ProxyImporter] Progress: ${Math.min(i + batchSize, validProxies.length)}/${validProxies.length}`);
            }

            return this.getSummary();

        } catch (error) {
            console.error('[ProxyImporter] Error importing from WebShare API:', error);
            throw error;
        }
    }

    /**
     * Process a batch of proxies
     * @private
     */
    async processBatch(proxies, userId, options) {
        const { testProxies, skipDuplicates } = options;

        for (const proxyData of proxies) {
            try {
                await this.importSingleProxy(proxyData, userId, { testProxies, skipDuplicates });
            } catch (error) {
                this.failedCount++;
                this.errors.push({
                    proxy: `${proxyData.ip}:${proxyData.port}`,
                    error: error.message
                });
                console.error(`[ProxyImporter] Failed to import ${proxyData.ip}:${proxyData.port}:`, error.message);
            }
        }
    }

    /**
     * Import a single proxy
     * @private
     */
    async importSingleProxy(proxyData, userId, options) {
        const { testProxies, skipDuplicates } = options;

        // Build proxy URL
        const proxyUrl = webShareProxy.buildProxyUrl(proxyData);

        // Check for duplicates
        if (skipDuplicates) {
            const { data: existing } = await supabase
                .from('proxies')
                .select('id')
                .eq('url', proxyUrl)
                .single();

            if (existing) {
                this.skippedCount++;
                console.log(`[ProxyImporter] Skipping duplicate: ${proxyData.ip}:${proxyData.port}`);
                return;
            }
        }

        // Test proxy if requested
        if (testProxies) {
            console.log(`[ProxyImporter] Testing proxy: ${proxyData.ip}:${proxyData.port}...`);
            const testResult = await webShareProxy.testProxy(proxyUrl, { retries: 1, timeout: 10000 });

            if (!testResult.success) {
                this.failedCount++;
                this.errors.push({
                    proxy: `${proxyData.ip}:${proxyData.port}`,
                    error: `Test failed: ${testResult.error}`
                });
                console.warn(`[ProxyImporter] Proxy test failed for ${proxyData.ip}:${proxyData.port}`);
                return;
            }
            console.log(`[ProxyImporter] Test passed (${testResult.responseTime}ms)`);
        }

        // Format for database
        const dbProxy = webShareProxy.formatForDatabase(proxyData, userId);

        // Ensure type has 'webshare_' prefix
        if (dbProxy.type && !dbProxy.type.startsWith('webshare_')) {
            dbProxy.type = `webshare_${dbProxy.type}`;
        } else if (!dbProxy.type) {
            dbProxy.type = 'webshare_residential';
        }

        // Insert into database
        const { error } = await supabase
            .from('proxies')
            .insert(dbProxy);

        if (error) {
            throw new Error(`Database insert failed: ${error.message}`);
        }

        this.importedCount++;
        console.log(`[ProxyImporter] Imported: ${proxyData.ip}:${proxyData.port}`);
    }

    /**
     * Reset counters
     * @private
     */
    reset() {
        this.importedCount = 0;
        this.failedCount = 0;
        this.skippedCount = 0;
        this.errors = [];
    }

    /**
     * Get import summary
     */
    getSummary() {
        return {
            imported: this.importedCount,
            failed: this.failedCount,
            skipped: this.skippedCount,
            total: this.importedCount + this.failedCount + this.skippedCount,
            errors: this.errors,
            success: this.failedCount === 0
        };
    }

    /**
     * Generate example CSV file
     */
    static generateExampleCSV(outputPath) {
        const example = `# WebShare Proxy CSV Format
# Format: ip,port,username,password,region,type,label
# Or: ip:port:username:password:region:type:label
192.168.1.100,8080,user1,pass1,US,residential,US Proxy 1
192.168.1.101,8080,user2,pass2,UK,datacenter,UK Proxy 1
192.168.1.102:8080:user3:pass3:CA:mobile:CA Proxy 1`;

        return fs.writeFile(outputPath, example, 'utf-8');
    }

    /**
     * Generate example JSON file
     */
    static generateExampleJSON(outputPath) {
        const example = [
            {
                ip: '192.168.1.100',
                port: 8080,
                username: 'user1',
                password: 'pass1',
                region: 'US',
                type: 'webshare_residential',
                label: 'US Proxy 1'
            },
            {
                ip: '192.168.1.101',
                port: 8080,
                username: 'user2',
                password: 'pass2',
                region: 'UK',
                type: 'datacenter',
                label: 'UK Proxy 1'
            }
        ];

        return fs.writeFile(outputPath, JSON.stringify(example, null, 2), 'utf-8');
    }
}

// CLI usage example
if (import.meta.url === `file://${process.argv[1]}`) {
    const command = process.argv[2];
    const filePath = process.argv[3];
    const userId = process.argv[4] || null;

    const importer = new ProxyImporter();

    switch (command) {
        case 'csv':
            if (!filePath) {
                console.error('Usage: node proxyImporter.js csv <file-path> [user-id]');
                process.exit(1);
            }
            importer.importFromCSV(filePath, userId, { testProxies: true })
                .then(summary => {
                    console.log('\n=== Import Summary ===');
                    console.log(`Imported: ${summary.imported}`);
                    console.log(`Failed: ${summary.failed}`);
                    console.log(`Skipped: ${summary.skipped}`);
                    console.log(`Total: ${summary.total}`);
                    if (summary.errors.length > 0) {
                        console.log('\nErrors:');
                        summary.errors.forEach(e => console.log(`  - ${e.proxy}: ${e.error}`));
                    }
                    process.exit(summary.success ? 0 : 1);
                })
                .catch(error => {
                    console.error('Import failed:', error);
                    process.exit(1);
                });
            break;

        case 'json':
            if (!filePath) {
                console.error('Usage: node proxyImporter.js json <file-path> [user-id]');
                process.exit(1);
            }
            importer.importFromJSON(filePath, userId, { testProxies: true })
                .then(summary => {
                    console.log('\n=== Import Summary ===');
                    console.log(`Imported: ${summary.imported}`);
                    console.log(`Failed: ${summary.failed}`);
                    console.log(`Skipped: ${summary.skipped}`);
                    console.log(`Total: ${summary.total}`);
                    process.exit(summary.success ? 0 : 1);
                })
                .catch(error => {
                    console.error('Import failed:', error);
                    process.exit(1);
                });
            break;

        case 'api':
            importer.importFromWebShareAPI(userId, { testProxies: false })
                .then(summary => {
                    console.log('\n=== Import Summary ===');
                    console.log(`Imported: ${summary.imported}`);
                    console.log(`Failed: ${summary.failed}`);
                    console.log(`Skipped: ${summary.skipped}`);
                    console.log(`Total: ${summary.total}`);
                    process.exit(summary.success ? 0 : 1);
                })
                .catch(error => {
                    console.error('Import failed:', error);
                    process.exit(1);
                });
            break;

        case 'example-csv':
            const csvPath = filePath || './proxies-example.csv';
            ProxyImporter.generateExampleCSV(csvPath)
                .then(() => {
                    console.log(`Example CSV generated: ${csvPath}`);
                    process.exit(0);
                })
                .catch(error => {
                    console.error('Failed to generate example:', error);
                    process.exit(1);
                });
            break;

        case 'example-json':
            const jsonPath = filePath || './proxies-example.json';
            ProxyImporter.generateExampleJSON(jsonPath)
                .then(() => {
                    console.log(`Example JSON generated: ${jsonPath}`);
                    process.exit(0);
                })
                .catch(error => {
                    console.error('Failed to generate example:', error);
                    process.exit(1);
                });
            break;

        default:
            console.log('Usage:');
            console.log('  node proxyImporter.js csv <file-path> [user-id]');
            console.log('  node proxyImporter.js json <file-path> [user-id]');
            console.log('  node proxyImporter.js api [user-id]');
            console.log('  node proxyImporter.js example-csv [output-path]');
            console.log('  node proxyImporter.js example-json [output-path]');
            process.exit(1);
    }
}
