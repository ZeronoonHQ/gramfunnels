// src/services/workflows/canvasInterpreter.js - Convert visual canvas to executable workflow config

/**
 * Canvas Interpreter for Workflows MVP
 *
 * Converts simplified visual canvas (2 nodes: Scrape + DM) into
 * executable workflow configuration that the orchestrator can run.
 *
 * MVP Flow:
 * Start → Scrape Config → DM Config
 *
 * System automatically handles:
 * - Scheduling (daily execution)
 * - AI keyword generation (when exhausted)
 * - DM campaign creation (when 50+ leads)
 */

class CanvasInterpreter {
    /**
     * Parse simplified canvas into workflow configuration
     * @param {Array} nodes - Canvas nodes from ReactFlow
     * @returns {Object} Workflow configuration
     */
    parseSimplified(nodes) {
        if (!nodes || nodes.length === 0) {
            throw new Error('Canvas nodes are required');
        }

        // Find the two main nodes
        const scrapeNode = nodes.find(n => n.type === 'scrape' || n.data?.actionType === 'scrape');
        const dmNode = nodes.find(n => n.type === 'dm' || n.data?.actionType === 'dm');

        if (!scrapeNode) {
            throw new Error('Scrape configuration node is required');
        }

        if (!dmNode) {
            throw new Error('DM configuration node is required');
        }

        // Validate scrape node data
        const scrapeConfig = scrapeNode.data?.config || scrapeNode.data || {};

        // Debug logging
        console.log('[Canvas Interpreter] Scrape node structure:', JSON.stringify({
            type: scrapeNode.type,
            hasData: !!scrapeNode.data,
            hasConfig: !!scrapeNode.data?.config,
            keywords: scrapeConfig.keywords,
            keywordsLength: scrapeConfig.keywords?.length
        }, null, 2));

        if (!scrapeConfig.keywords || scrapeConfig.keywords.length === 0) {
            throw new Error('At least one keyword is required');
        }

        if (!scrapeConfig.dailyTarget || scrapeConfig.dailyTarget < 10) {
            throw new Error('Daily target must be at least 10 leads');
        }

        // Validate DM node data
        const dmConfig = dmNode.data?.config || dmNode.data || {};
        if (!dmConfig.messages || dmConfig.messages.length === 0) {
            throw new Error('At least one message template is required');
        }

        // Parse keywords (handle both array and comma-separated string)
        let keywords = [];
        if (Array.isArray(scrapeConfig.keywords)) {
            keywords = scrapeConfig.keywords
                .map(kw => (typeof kw === 'string' ? kw.trim().toLowerCase() : ''))
                .filter(kw => kw.length > 0);
        } else if (typeof scrapeConfig.keywords === 'string') {
            keywords = scrapeConfig.keywords
                .split(',')
                .map(kw => kw.trim().toLowerCase())
                .filter(kw => kw.length > 0);
        }

        if (keywords.length === 0) {
            throw new Error('No valid keywords found');
        }

        // Calculate target range (±25% of daily target for flexibility)
        const dailyTarget = parseInt(scrapeConfig.dailyTarget) || 100;
        const targetMin = Math.round(dailyTarget * 0.75);
        const targetMax = Math.round(dailyTarget * 1.25);

        // Build workflow configuration
        const workflowConfig = {
            // Keyword configuration
            initial_keywords: keywords,

            // Target lead counts
            target_leads_min: targetMin,
            target_leads_max: targetMax,
            target_period: 'daily',

            // Lead filters
            filters: {
                min_followers: parseInt(scrapeConfig.minFollowers) || 0,
                max_followers: scrapeConfig.maxFollowers ? parseInt(scrapeConfig.maxFollowers) : null,
                verified_only: scrapeConfig.verifiedOnly === true,
                has_bio: scrapeConfig.hasBio === true,
                exclude_business: scrapeConfig.excludeBusiness === true
            },

            // DM Configuration
            dm_config: {
                enabled: true,
                message_templates: Array.isArray(dmConfig.messages)
                    ? dmConfig.messages.filter(m => m && m.trim().length > 0)
                    : [dmConfig.messages].filter(m => m && m.trim().length > 0),
                daily_limit: parseInt(dmConfig.dailyLimit) || 50,
                schedule: dmConfig.schedule || {
                    timezone: 'UTC',
                    timeFrom: '09:00',
                    timeTo: '17:00',
                    activeDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']
                },
                start_after_leads: parseInt(dmConfig.startAfterLeads) || 50,
                exclude_previously_messaged: dmConfig.excludePrevious !== false,
                exclude_scope: dmConfig.excludeScope || 'account'
            },

            // AI & Strategy (always on for MVP)
            ai_enabled: true,
            max_keywords: 20,
            keyword_rotation_strategy: 'performance',

            // Timing
            start_date: new Date().toISOString(),
            end_date: null, // Runs forever until user stops

            // Workflow type
            type: 'scraping'
        };

        return workflowConfig;
    }

    /**
     * Validate canvas structure
     * @param {Array} nodes - Canvas nodes
     * @param {Array} edges - Canvas edges
     * @returns {Object} { valid: boolean, errors: string[] }
     */
    validateCanvas(nodes, edges) {
        const errors = [];

        if (!nodes || nodes.length === 0) {
            errors.push('Canvas must contain at least one node');
            return { valid: false, errors };
        }

        // Check for required nodes
        const hasScrapeNode = nodes.some(n =>
            n.type === 'scrape' || n.data?.actionType === 'scrape'
        );
        const hasDMNode = nodes.some(n =>
            n.type === 'dm' || n.data?.actionType === 'dm'
        );

        if (!hasScrapeNode) {
            errors.push('Workflow must have a Scrape configuration node');
        }

        if (!hasDMNode) {
            errors.push('Workflow must have a DM configuration node');
        }

        // Check connections (edges)
        if (edges && edges.length > 0) {
            const scrapeNode = nodes.find(n => n.type === 'scrape' || n.data?.actionType === 'scrape');
            const dmNode = nodes.find(n => n.type === 'dm' || n.data?.actionType === 'dm');

            if (scrapeNode && dmNode) {
                const isConnected = edges.some(e =>
                    (e.source === scrapeNode.id && e.target === dmNode.id) ||
                    (e.target === scrapeNode.id || e.target === dmNode.id)
                );

                if (!isConnected) {
                    errors.push('Scrape and DM nodes must be connected');
                }
            }
        }

        return {
            valid: errors.length === 0,
            errors
        };
    }

    /**
     * Generate canvas structure from existing workflow (for editing)
     * @param {Object} workflow - Workflow from database
     * @returns {Object} { nodes: [], edges: [] }
     */
    workflowToCanvas(workflow) {
        const nodes = [
            // Start node (visual only)
            {
                id: 'start-1',
                type: 'start',
                position: { x: 250, y: 50 },
                data: {
                    label: 'Daily Schedule',
                    description: 'Workflow runs automatically every day'
                }
            },
            // Scrape configuration node
            {
                id: 'scrape-1',
                type: 'scrape',
                position: { x: 250, y: 180 },
                data: {
                    label: 'Scrape Leads',
                    actionType: 'scrape',
                    config: {
                        keywords: workflow.initial_keywords || [],
                        dailyTarget: Math.round((workflow.target_leads_min + workflow.target_leads_max) / 2),
                        minFollowers: workflow.filters?.min_followers || 0,
                        maxFollowers: workflow.filters?.max_followers || null,
                        verifiedOnly: workflow.filters?.verified_only || false,
                        hasBio: workflow.filters?.has_bio || false,
                        excludeBusiness: workflow.filters?.exclude_business || false
                    }
                }
            },
            // DM configuration node
            {
                id: 'dm-1',
                type: 'dm',
                position: { x: 250, y: 340 },
                data: {
                    label: 'Send DMs',
                    actionType: 'dm',
                    config: {
                        messages: workflow.dm_config?.message_templates || [''],
                        dailyLimit: workflow.dm_config?.daily_limit || 50,
                        schedule: workflow.dm_config?.schedule || {
                            timezone: 'UTC',
                            timeFrom: '09:00',
                            timeTo: '17:00',
                            activeDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']
                        },
                        startAfterLeads: workflow.dm_config?.start_after_leads || 50,
                        excludePrevious: workflow.dm_config?.exclude_previously_messaged !== false,
                        excludeScope: workflow.dm_config?.exclude_scope || 'account'
                    }
                }
            }
        ];

        const edges = [
            {
                id: 'e1-2',
                source: 'start-1',
                target: 'scrape-1',
                type: 'smoothstep',
                animated: true,
                style: { stroke: '#1D9BF0', strokeWidth: 2 }
            },
            {
                id: 'e2-3',
                source: 'scrape-1',
                target: 'dm-1',
                type: 'smoothstep',
                animated: true,
                style: { stroke: '#FF6B35', strokeWidth: 2 }
            }
        ];

        return { nodes, edges };
    }

    /**
     * Extract human-readable summary from canvas
     * @param {Array} nodes - Canvas nodes
     * @returns {Object} Summary object
     */
    getSummary(nodes) {
        try {
            const config = this.parseSimplified(nodes);

            return {
                keywords: config.initial_keywords.join(', '),
                dailyTarget: `${config.target_leads_min}-${config.target_leads_max} leads`,
                filters: {
                    minFollowers: config.filters.min_followers,
                    verifiedOnly: config.filters.verified_only,
                    hasBio: config.filters.has_bio
                },
                dmConfig: {
                    messageCount: config.dm_config.message_templates.length,
                    dailyLimit: config.dm_config.daily_limit,
                    threshold: config.dm_config.start_after_leads
                },
                aiEnabled: config.ai_enabled
            };
        } catch (error) {
            return {
                error: error.message
            };
        }
    }
}

// Export singleton instance
const canvasInterpreter = new CanvasInterpreter();
export default canvasInterpreter;
