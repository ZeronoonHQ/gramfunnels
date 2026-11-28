// src/services/apify/client.js - HTTP client for Apify API

import axios from 'axios';
import { APIFY_CONFIG } from './constants.js';
import { mapApifyError } from './errors.js';

/**
 * Apify API Client
 * Handles all HTTP communications with the Apify API
 */
export class ApifyClient {
    constructor() {
        this.apiKey = APIFY_CONFIG.API_KEY;
        this.baseURL = APIFY_CONFIG.API_BASE_URL;
        this.timeout = APIFY_CONFIG.TIMEOUT;

        if (!this.apiKey) {
            throw new Error('APIFY_API_KEY environment variable is required');
        }

        // Create axios instance with default config
        this.client = axios.create({
            baseURL: this.baseURL,
            timeout: this.timeout,
            headers: {
                'Authorization': `Bearer ${this.apiKey}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            }
        });

        // Add response interceptor for error handling
        this.client.interceptors.response.use(
            (response) => response,
            (error) => {
                throw mapApifyError(error);
            }
        );
    }

    /**
     * Start an Apify actor run
     * @param {string} actorId - Actor ID (e.g., 'apify/instagram-scraper')
     * @param {object} input - Actor input configuration
     * @returns {Promise<object>} - { id, datasetId, status, startedAt }
     */
    async startActorRun(actorId, input) {
        try {
            console.log(`[ApifyClient] Starting actor run: ${actorId}`);

            const response = await this.client.post(`/acts/${actorId}/runs`, input);

            const run = response.data.data;

            console.log(`[ApifyClient] Actor run started: ${run.id}, Dataset: ${run.defaultDatasetId}`);

            return {
                id: run.id,
                datasetId: run.defaultDatasetId,
                status: run.status,
                startedAt: run.startedAt
            };

        } catch (error) {
            console.error(`[ApifyClient] Failed to start actor run:`, error.message);
            throw error;
        }
    }

    /**
     * Get actor run status
     * @param {string} runId - Actor run ID
     * @returns {Promise<object>} - { id, status, datasetId, finishedAt }
     */
    async getActorRunStatus(runId) {
        try {
            const response = await this.client.get(`/actor-runs/${runId}`);

            const run = response.data.data;

            return {
                id: run.id,
                status: run.status,
                datasetId: run.defaultDatasetId,
                finishedAt: run.finishedAt,
                stats: run.stats
            };

        } catch (error) {
            console.error(`[ApifyClient] Failed to get run status:`, error.message);
            throw error;
        }
    }

    /**
     * Get items from a dataset
     * @param {string} datasetId - Dataset ID
     * @param {object} options - Query options
     * @param {number} options.limit - Max items to fetch
     * @param {number} options.offset - Offset for pagination
     * @returns {Promise<object>} - { items, total, limit, offset }
     */
    async getDatasetItems(datasetId, options = {}) {
        try {
            const { limit = 1000, offset = 0 } = options;

            console.log(`[ApifyClient] Fetching dataset items: ${datasetId}, limit: ${limit}, offset: ${offset}`);

            const response = await this.client.get(`/datasets/${datasetId}/items`, {
                params: {
                    limit,
                    offset,
                    format: 'json'
                }
            });

            const items = response.data;

            console.log(`[ApifyClient] Fetched ${items.length} items from dataset`);

            return {
                items,
                total: items.length,
                limit,
                offset
            };

        } catch (error) {
            console.error(`[ApifyClient] Failed to fetch dataset items:`, error.message);
            throw error;
        }
    }

    /**
     * Abort an actor run
     * @param {string} runId - Actor run ID
     * @returns {Promise<object>} - Aborted run info
     */
    async abortActorRun(runId) {
        try {
            console.log(`[ApifyClient] Aborting actor run: ${runId}`);

            const response = await this.client.post(`/actor-runs/${runId}/abort`);

            const run = response.data.data;

            console.log(`[ApifyClient] Actor run aborted: ${run.id}`);

            return {
                id: run.id,
                status: run.status
            };

        } catch (error) {
            console.error(`[ApifyClient] Failed to abort run:`, error.message);
            throw error;
        }
    }
}

// Export singleton instance
export const apifyClient = new ApifyClient();
