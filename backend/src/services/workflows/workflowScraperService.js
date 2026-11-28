// src/services/workflows/workflowScraperService.js
// Workflow-specific scraping service for continuous outreach workflows
// Bridges the gap between containerWorker, Playwright scraper, and lead pool integration

import { supabase } from '../../config/supabase.js';
import scraperIntegration from './scraperIntegration.js';

// NOTE: This service is now called from containerWorker which has access to
// PlaywrightTwitterScraper via TwitterContainerScraper
// The scraping is initiated by containerWorker, not directly from here

class WorkflowScraperService {
    /**
     * Scrape leads for a continuous workflow
     * This method orchestrates the entire workflow scraping process:
     * 1. Calls Twitter scraper with keyword search
     * 2. Transforms leads to pool format
     * 3. Feeds leads to workflow pool via scraperIntegration
     *
     * @param {string} campaignId - Scraping campaign ID
     * @param {string} workflowId - Workflow ID
     * @param {string} keywordId - Keyword ID
     * @param {string} accountId - Social account ID
     * @param {Object} searchConfig - Search configuration with keywords, matchLogic, etc.
     * @param {number} targetCount - Target lead count
     * @param {Object} filters - Filters (follower count, verified, etc.)
     * @returns {Promise<Object>} Result with success, leadsCollected, error
     */
    async scrapeForWorkflow(campaignId, workflowId, keywordId, accountId, searchConfig, targetCount, filters) {
        console.log(`[WorkflowScraper] Starting scrape for workflow ${workflowId}, keyword ${keywordId}`);
        console.log(`[WorkflowScraper] Search config:`, JSON.stringify(searchConfig));
        console.log(`[WorkflowScraper] Target count: ${targetCount}`);

        try {
            // ERROR: Twitter scraping is now handled by containerWorker with Playwright
            // This method should not be called from legacy worker.js
            // It should be integrated into containerWorker's workflow path
            throw new Error('Twitter scraping for workflows must be processed through containerWorker. The old twitterScraper service has been removed.');

            console.log(`[WorkflowScraper] Scraper completed successfully, collected ${result.leadsCollected || 0} leads`);

            // Get platform_id from account for lead transformation
            const { data: account } = await supabase
                .from('social_accounts')
                .select('platform_id')
                .eq('id', accountId)
                .single();

            const platformId = account?.platform_id;

            if (!platformId) {
                console.warn(`[WorkflowScraper] No platform_id found for account ${accountId}`);
            }

            // Transform leads from Twitter format to pool format
            const transformedLeads = this.transformLeadsToPoolFormat(
                result.leads || [],
                platformId
            );

            console.log(`[WorkflowScraper] Transformed ${transformedLeads.length} leads to pool format`);

            // Get keyword object for callback
            const { data: keyword } = await supabase
                .from('workflow_keywords')
                .select('*')
                .eq('id', keywordId)
                .single();

            if (!keyword) {
                console.warn(`[WorkflowScraper] Keyword ${keywordId} not found in database`);
            }

            // Feed leads to pool via scraperIntegration
            // This calls handleScrapedLeads() which adds to workflow_lead_pool
            if (transformedLeads.length > 0) {
                const poolResult = await scraperIntegration.handleScrapedLeads(
                    workflowId,
                    campaignId,
                    transformedLeads,
                    keyword
                );

                console.log(`[WorkflowScraper] Pool integration result: ${poolResult.added} added, ${poolResult.duplicates} duplicates, ${poolResult.errors} errors`);
            } else {
                console.log(`[WorkflowScraper] No leads to add to pool`);
            }

            return {
                success: true,
                leadsCollected: result.leadsCollected || transformedLeads.length
            };

        } catch (error) {
            console.error(`[WorkflowScraper] Error during workflow scraping:`, error);
            return {
                success: false,
                error: error.message,
                leadsCollected: 0
            };
        }
    }

    /**
     * Transform Twitter leads to workflow pool format
     * Handles field name differences and missing values
     *
     * @param {Array} leads - Twitter leads with snake_case or camelCase fields
     * @param {string} platformId - Platform ID from social_accounts
     * @returns {Array} Transformed leads ready for pool insertion
     */
    transformLeadsToPoolFormat(leads, platformId) {
        return leads.map(lead => ({
            username: lead.username,
            platform_id: platformId,
            display_name: lead.displayName || lead.display_name || '',
            followers_count: lead.followersCount || lead.followers_count || 0,
            following_count: lead.followingCount || lead.following_count || 0,
            verified: lead.verified || false,
            bio: lead.bio || lead.description || '',
            profile_image_url: lead.profileImageUrl || lead.profile_image_url || '',
            is_business: lead.is_business || false,
            location: lead.location || '',
            url: lead.url || ''
        }));
    }
}

// Export singleton instance and class
export const workflowScraperService = new WorkflowScraperService();
export { WorkflowScraperService };
