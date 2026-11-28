// src/services/workflows/leadPoolService.js - Lead Pool Management Service
// Producer-Consumer Buffer for Continuous Lead Generation

import { supabase } from '../../config/supabase.js';
import crypto from 'crypto';

class LeadPoolService {
    constructor() {
        this.stats = {
            totalAdded: 0,
            totalConsumed: 0,
            totalDuplicatesSkipped: 0
        };
    }

    /**
     * Add leads to workflow pool (Producer)
     * @param {string} workflowId - Workflow UUID
     * @param {Array} leads - Array of lead objects
     * @param {string} keyword - Keyword that scraped these leads
     * @param {string} keywordId - Keyword UUID
     * @param {string} scrapingCampaignId - Source scraping campaign ID
     * @returns {Promise<Object>} Result with counts
     */
    async addLeadsToPool(workflowId, leads, keyword, keywordId = null, scrapingCampaignId = null) {
        try {
            console.log(`[LeadPoolService] Adding ${leads.length} leads to pool for workflow ${workflowId}`);

            if (!leads || leads.length === 0) {
                return { added: 0, duplicates: 0, errors: 0 };
            }

            // Prepare leads for insertion
            const leadsToInsert = leads.map(lead => {
                const leadHash = this.generateLeadHash(workflowId, lead.platform_id, lead.username);

                // Support both flat structure and profile_data jsonb
                const profileData = lead.profile_data || lead;

                return {
                    workflow_id: workflowId,
                    lead_username: lead.username,
                    lead_platform_id: lead.platform_id,
                    lead_display_name: profileData.displayName || profileData.display_name || lead.display_name || lead.name || '',
                    lead_bio: profileData.bio || profileData.description || lead.bio || lead.description || '',
                    lead_followers_count: profileData.followersCount || profileData.followers_count || lead.followers_count || lead.followersCount || 0,
                    lead_profile_image_url: profileData.profileImageUrl || profileData.profileImage || profileData.profile_image_url || lead.profile_image_url || lead.profileImageUrl || '',
                    lead_metadata: {
                        following_count: profileData.followingCount || profileData.following_count || lead.following_count || lead.followingCount || 0,
                        verified: profileData.isVerified || profileData.verified || lead.verified || false,
                        is_business: profileData.is_business || profileData.isBusiness || lead.is_business || lead.isBusiness || false,
                        location: profileData.location || lead.location || '',
                        url: profileData.website || profileData.url || lead.url || '',
                        banner_image_url: profileData.bannerImageUrl || profileData.banner_image_url || '',
                        tweet_count: profileData.tweetCount || profileData.tweet_count || 0,
                        join_date: profileData.joinDate || profileData.join_date || '',
                        is_private: profileData.isPrivate || profileData.is_private || false,
                        raw_data: lead
                    },
                    pool_status: 'pending',
                    keyword_used: keyword,
                    keyword_id: keywordId,
                    scraping_campaign_id: scrapingCampaignId,
                    lead_hash: leadHash
                };
            });

            // Batch insert with conflict handling
            const { data, error } = await supabase
                .from('workflow_lead_pool')
                .insert(leadsToInsert)
                .select('id');

            if (error) {
                // Check if error is due to unique constraint violation (duplicates)
                if (error.code === '23505') {
                    console.log(`[LeadPoolService] Duplicate leads detected, filtering...`);

                    // Insert one by one to get accurate count
                    let added = 0;
                    let duplicates = 0;

                    for (const leadData of leadsToInsert) {
                        const { error: insertError } = await supabase
                            .from('workflow_lead_pool')
                            .insert(leadData);

                        if (insertError) {
                            if (insertError.code === '23505') {
                                duplicates++;
                            } else {
                                console.error(`[LeadPoolService] Error inserting lead:`, insertError);
                            }
                        } else {
                            added++;
                        }
                    }

                    this.stats.totalAdded += added;
                    this.stats.totalDuplicatesSkipped += duplicates;

                    console.log(`[LeadPoolService] Added ${added} leads, skipped ${duplicates} duplicates`);

                    // Update workflow pool_current_size
                    const { count: currentPoolSize } = await supabase
                        .from('workflow_lead_pool')
                        .select('*', { count: 'exact', head: true })
                        .eq('workflow_id', workflowId)
                        .eq('pool_status', 'pending');

                    await supabase
                        .from('workflows')
                        .update({
                            pool_current_size: currentPoolSize || 0,
                            updated_at: new Date().toISOString()
                        })
                        .eq('id', workflowId);

                    return { added, duplicates, errors: 0 };
                }

                console.error(`[LeadPoolService] Error adding leads to pool:`, error);
                throw error;
            }

            const addedCount = data?.length || 0;
            this.stats.totalAdded += addedCount;

            console.log(`[LeadPoolService] Successfully added ${addedCount} leads to pool`);

            // Update workflow pool_last_refilled_at and pool_current_size
            const { count: currentPoolSize } = await supabase
                .from('workflow_lead_pool')
                .select('*', { count: 'exact', head: true })
                .eq('workflow_id', workflowId)
                .eq('pool_status', 'pending');

            await supabase
                .from('workflows')
                .update({
                    pool_last_refilled_at: new Date().toISOString(),
                    pool_current_size: currentPoolSize || 0,
                    updated_at: new Date().toISOString()
                })
                .eq('id', workflowId);

            return { added: addedCount, duplicates: 0, errors: 0 };

        } catch (error) {
            console.error(`[LeadPoolService] Error in addLeadsToPool:`, error);
            throw error;
        }
    }

    /**
     * Consume leads from pool for DM campaign (Consumer)
     * @param {string} workflowId - Workflow UUID
     * @param {number} count - Number of leads to consume
     * @param {string} campaignId - DM campaign consuming these leads
     * @returns {Promise<Array>} Array of leads
     */
    async consumeLeadsFromPool(workflowId, count, campaignId = null) {
        try {
            console.log(`[LeadPoolService] Consuming ${count} leads from pool for workflow ${workflowId}`);

            // Get pending leads (FIFO - oldest first)
            const { data: leads, error } = await supabase
                .from('workflow_lead_pool')
                .select('*')
                .eq('workflow_id', workflowId)
                .eq('pool_status', 'pending')
                .order('added_to_pool_at', { ascending: true })
                .limit(count);

            if (error) {
                console.error(`[LeadPoolService] Error fetching leads from pool:`, error);
                throw error;
            }

            if (!leads || leads.length === 0) {
                console.log(`[LeadPoolService] No pending leads available in pool`);
                return [];
            }

            console.log(`[LeadPoolService] Found ${leads.length} leads to consume`);

            // Mark leads as consumed
            const leadIds = leads.map(l => l.id);
            const { error: updateError } = await supabase
                .from('workflow_lead_pool')
                .update({
                    pool_status: 'consumed',
                    consumed_at: new Date().toISOString(),
                    consumed_by_campaign_id: campaignId
                })
                .in('id', leadIds);

            if (updateError) {
                console.error(`[LeadPoolService] Error marking leads as consumed:`, updateError);
                // Don't throw - leads were fetched, just not marked
            }

            this.stats.totalConsumed += leads.length;

            // Update workflow pool_current_size after consuming leads
            const { count: currentPoolSize } = await supabase
                .from('workflow_lead_pool')
                .select('*', { count: 'exact', head: true })
                .eq('workflow_id', workflowId)
                .eq('pool_status', 'pending');

            await supabase
                .from('workflows')
                .update({
                    pool_current_size: currentPoolSize || 0,
                    updated_at: new Date().toISOString()
                })
                .eq('id', workflowId);

            return leads;

        } catch (error) {
            console.error(`[LeadPoolService] Error in consumeLeadsFromPool:`, error);
            throw error;
        }
    }

    /**
     * Get current pool size
     * @param {string} workflowId - Workflow UUID
     * @returns {Promise<number>} Number of pending leads
     */
    async getPoolSize(workflowId) {
        try {
            const { count, error } = await supabase
                .from('workflow_lead_pool')
                .select('*', { count: 'exact', head: true })
                .eq('workflow_id', workflowId)
                .eq('pool_status', 'pending');

            if (error) throw error;

            return count || 0;

        } catch (error) {
            console.error(`[LeadPoolService] Error getting pool size:`, error);
            return 0;
        }
    }

    /**
     * Get pool health status
     * @param {string} workflowId - Workflow UUID
     * @returns {Promise<Object>} Pool health metrics
     */
    async getPoolHealth(workflowId) {
        try {
            // Get workflow with pool config
            const { data: workflow, error: workflowError } = await supabase
                .from('workflows')
                .select('*, social_accounts(username)')
                .eq('id', workflowId)
                .single();

            if (workflowError || !workflow) {
                throw new Error('Workflow not found');
            }

            const poolConfig = workflow.lead_pool_config || {};
            const currentSize = workflow.pool_current_size || 0;

            // Calculate health status
            const minSize = poolConfig.min_pool_size || 50;
            const targetSize = poolConfig.target_pool_size || 150;
            const maxSize = poolConfig.max_pool_size || 300;
            const refillThreshold = poolConfig.refill_threshold || 75;

            let healthStatus = 'good';
            let needsRefill = false;

            if (currentSize < refillThreshold) {
                healthStatus = 'low';
                needsRefill = true;
            } else if (currentSize >= targetSize) {
                healthStatus = 'optimal';
            } else if (currentSize < minSize) {
                healthStatus = 'critical';
                needsRefill = true;
            }

            // Get consumption rate (leads per hour)
            const { data: recentConsumed } = await supabase
                .from('workflow_lead_pool')
                .select('consumed_at')
                .eq('workflow_id', workflowId)
                .eq('pool_status', 'consumed')
                .gte('consumed_at', new Date(Date.now() - 3600000).toISOString()); // Last hour

            const consumptionRate = recentConsumed?.length || 0;

            // Get refill rate (leads per hour)
            const { data: recentAdded } = await supabase
                .from('workflow_lead_pool')
                .select('added_to_pool_at')
                .eq('workflow_id', workflowId)
                .gte('added_to_pool_at', new Date(Date.now() - 3600000).toISOString());

            const refillRate = recentAdded?.length || 0;

            // Estimate time until empty (hours)
            const timeUntilEmpty = consumptionRate > 0
                ? Math.round((currentSize / consumptionRate) * 10) / 10
                : null;

            return {
                workflow_id: workflowId,
                workflow_name: workflow.name,
                current_size: currentSize,
                min_size: minSize,
                target_size: targetSize,
                max_size: maxSize,
                refill_threshold: refillThreshold,
                health_status: healthStatus,
                needs_refill: needsRefill,
                consumption_rate_per_hour: consumptionRate,
                refill_rate_per_hour: refillRate,
                net_rate_per_hour: refillRate - consumptionRate,
                time_until_empty_hours: timeUntilEmpty,
                is_balanced: Math.abs(refillRate - consumptionRate) < 5, // Within 5 leads/hour
                last_refilled_at: workflow.pool_last_refilled_at,
                account_username: workflow.social_accounts?.username
            };

        } catch (error) {
            console.error(`[LeadPoolService] Error getting pool health:`, error);
            throw error;
        }
    }

    /**
     * Mark lead as failed (couldn't send DM)
     * @param {string} leadId - Lead pool ID
     * @param {string} reason - Failure reason
     * @returns {Promise<void>}
     */
    async markLeadAsFailed(leadId, reason = '') {
        try {
            await supabase
                .from('workflow_lead_pool')
                .update({
                    pool_status: 'failed',
                    lead_metadata: supabase.raw(`lead_metadata || '{"failure_reason": "${reason}"}'::jsonb`)
                })
                .eq('id', leadId);

        } catch (error) {
            console.error(`[LeadPoolService] Error marking lead as failed:`, error);
        }
    }

    /**
     * Mark lead as skipped (filtered out)
     * @param {string} leadId - Lead pool ID
     * @param {string} reason - Skip reason
     * @returns {Promise<void>}
     */
    async markLeadAsSkipped(leadId, reason = '') {
        try {
            await supabase
                .from('workflow_lead_pool')
                .update({
                    pool_status: 'skipped',
                    lead_metadata: supabase.raw(`lead_metadata || '{"skip_reason": "${reason}"}'::jsonb`)
                })
                .eq('id', leadId);

        } catch (error) {
            console.error(`[LeadPoolService] Error marking lead as skipped:`, error);
        }
    }

    /**
     * Cleanup old consumed leads (archive/delete)
     * @param {string} workflowId - Workflow UUID
     * @param {number} daysOld - Delete consumed leads older than X days
     * @returns {Promise<number>} Number of deleted leads
     */
    async cleanupConsumedLeads(workflowId, daysOld = 30) {
        try {
            console.log(`[LeadPoolService] Cleaning up consumed leads older than ${daysOld} days for workflow ${workflowId}`);

            const cutoffDate = new Date();
            cutoffDate.setDate(cutoffDate.getDate() - daysOld);

            const { data, error } = await supabase
                .from('workflow_lead_pool')
                .delete()
                .eq('workflow_id', workflowId)
                .eq('pool_status', 'consumed')
                .lt('consumed_at', cutoffDate.toISOString())
                .select('id');

            if (error) throw error;

            const deletedCount = data?.length || 0;
            console.log(`[LeadPoolService] Deleted ${deletedCount} old consumed leads`);

            return deletedCount;

        } catch (error) {
            console.error(`[LeadPoolService] Error cleaning up consumed leads:`, error);
            return 0;
        }
    }

    /**
     * Get pool statistics
     * @param {string} workflowId - Workflow UUID
     * @returns {Promise<Object>} Statistics
     */
    async getPoolStatistics(workflowId) {
        try {
            const { data: stats, error } = await supabase
                .from('workflow_lead_pool')
                .select('pool_status')
                .eq('workflow_id', workflowId);

            if (error) throw error;

            const pending = stats.filter(s => s.pool_status === 'pending').length;
            const consumed = stats.filter(s => s.pool_status === 'consumed').length;
            const failed = stats.filter(s => s.pool_status === 'failed').length;
            const skipped = stats.filter(s => s.pool_status === 'skipped').length;

            return {
                total: stats.length,
                pending,
                consumed,
                failed,
                skipped,
                success_rate: consumed + failed > 0 ? (consumed / (consumed + failed)) * 100 : 0
            };

        } catch (error) {
            console.error(`[LeadPoolService] Error getting pool statistics:`, error);
            return null;
        }
    }

    /**
     * Generate hash for lead deduplication
     * @param {string} workflowId - Workflow UUID
     * @param {string} platformId - Platform ID
     * @param {string} username - Lead username
     * @returns {string} MD5 hash
     */
    generateLeadHash(workflowId, platformId, username) {
        const input = `${workflowId}:${platformId}:${username.toLowerCase()}`;
        return crypto.createHash('md5').update(input).digest('hex');
    }

    /**
     * Check if lead exists in pool
     * @param {string} workflowId - Workflow UUID
     * @param {string} platformId - Platform ID
     * @param {string} username - Lead username
     * @returns {Promise<boolean>} True if exists
     */
    async leadExistsInPool(workflowId, platformId, username) {
        try {
            const leadHash = this.generateLeadHash(workflowId, platformId, username);

            const { data, error } = await supabase
                .from('workflow_lead_pool')
                .select('id')
                .eq('workflow_id', workflowId)
                .eq('lead_hash', leadHash)
                .limit(1);

            if (error) throw error;

            return data && data.length > 0;

        } catch (error) {
            console.error(`[LeadPoolService] Error checking lead existence:`, error);
            return false;
        }
    }

    /**
     * Get service statistics
     * @returns {Object} Service stats
     */
    getServiceStats() {
        return { ...this.stats };
    }

    /**
     * Reset service statistics
     */
    resetStats() {
        this.stats = {
            totalAdded: 0,
            totalConsumed: 0,
            totalDuplicatesSkipped: 0
        };
    }
}

// Singleton instance
const leadPoolService = new LeadPoolService();

export default leadPoolService;
