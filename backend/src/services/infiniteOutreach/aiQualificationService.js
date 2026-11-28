/**
 * AI Qualification Service
 *
 * Uses Claude AI to filter leads before sending DMs.
 * Qualifies leads in batches based on user-defined target audience criteria.
 *
 * Core Strategy:
 * - Batch process leads (50-100 at a time) to minimize API costs
 * - Score each lead (0-100) based on match to target criteria
 * - Mark low-scoring leads as filtered to skip in DM queue
 * - Track qualification stats for analytics
 */

import OpenAI from 'openai';
import { supabase } from '../../config/supabase.js';
import * as creditsService from '../creditsService.js';
import { CREDIT_COSTS } from '../../config/creditCosts.js';

class AIQualificationService {
    constructor() {
        this.openai = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY
        });

        // Default batch size for processing
        this.DEFAULT_BATCH_SIZE = 50;

        // Soft floor score - minimum to ever send DMs (prevents spam)
        // Leads below this score are marked as filtered and never sent
        this.SOFT_FLOOR_SCORE = 30;

        // AI model to use (gpt-4o-mini is fast and cheap for batch processing)
        this.AI_MODEL = 'gpt-4o-mini';
    }

    /**
     * Qualify pending leads for a campaign using AI
     * @param {string} campaignId - Infinite outreach campaign ID
     * @param {number} batchSize - Number of leads to process (default 50)
     * @returns {Promise<object>} - Stats: { qualified, rejected, avgScore }
     */
    async qualifyPendingLeads(campaignId, batchSize = this.DEFAULT_BATCH_SIZE) {
        const startTime = Date.now();

        try {
            // 1. Get campaign with AI settings
            const campaign = await this._getCampaign(campaignId);

            if (!campaign) {
                console.error(`[AI Qualification] Campaign ${campaignId} not found`);
                return { qualified: 0, rejected: 0, avgScore: 0 };
            }

            if (!campaign.enable_ai_qualification) {
                console.log(`[AI Qualification] Skipped for campaign ${campaignId} (disabled)`);
                return { qualified: 0, rejected: 0, avgScore: 0 };
            }

            if (!campaign.ai_target_description) {
                console.warn(`[AI Qualification] No target description for campaign ${campaignId}`);
                return { qualified: 0, rejected: 0, avgScore: 0 };
            }

            // 2. Get unqualified leads
            const leads = await this._getUnqualifiedLeads(campaignId, batchSize);

            if (leads.length === 0) {
                console.log(`[AI Qualification] No pending leads for campaign ${campaignId}`);
                return { qualified: 0, rejected: 0, avgScore: 0 };
            }

            console.log(`[AI Qualification] Processing ${leads.length} leads for campaign ${campaignId}...`);

            // 3. Check credits BEFORE calling Claude
            const costPerLead = CREDIT_COSTS.ai.lead_qualification;
            const totalCost = Math.ceil(costPerLead * leads.length);
            const balance = await creditsService.getCreditBalance(campaign.user_id);

            if (balance.available < totalCost) {
                console.log(`[AI Qualification] Insufficient credits. Available: ${balance.available}, Required: ${totalCost}`);
                return {
                    qualified: 0,
                    rejected: 0,
                    skipped: leads.length,
                    avgScore: 0,
                    reason: 'insufficient_credits',
                    creditsAvailable: balance.available,
                    creditsRequired: totalCost
                };
            }

            // 4. Create batch record
            const batchId = await this._createBatchRecord(campaignId, leads.length);

            // 5. Build AI prompt
            const prompt = this._buildQualificationPrompt(campaign.ai_target_description, leads);

            // 6. Call AI
            const { results, tokensUsed, cost } = await this._callAI(prompt);

            // 7. Apply results to leads
            const stats = await this._applyQualificationResults(campaignId, leads, results);

            // 8. Deduct credits AFTER successful qualification
            try {
                await creditsService.deductAICredits(
                    campaign.user_id,
                    'ai',
                    'lead_qualification',
                    leads.length,
                    campaignId
                );
                console.log(`[AI Qualification] Deducted ${totalCost} credits for qualifying ${leads.length} leads`);
            } catch (creditError) {
                console.error('[AI Qualification] Failed to deduct credits (non-critical):', creditError);
                // Don't fail the qualification if credit deduction fails - leads already qualified
            }

            // 9. Update batch record
            const processingTime = Date.now() - startTime;
            await this._completeBatchRecord(batchId, stats, tokensUsed, cost, processingTime);

            console.log(`[AI Qualification] ✅ Campaign ${campaignId}: ${stats.qualified} qualified, ${stats.rejected} rejected (avg score: ${stats.avgScore.toFixed(1)}) in ${processingTime}ms`);

            return stats;

        } catch (error) {
            console.error(`[AI Qualification] Error qualifying leads for ${campaignId}:`, error);

            // Mark batch as failed if we created one
            if (error.batchId) {
                await this._failBatchRecord(error.batchId, error.message);
            }

            return { qualified: 0, rejected: 0, avgScore: 0, error: error.message };
        }
    }

    /**
     * Build AI prompt for batch qualification
     * @private
     */
    _buildQualificationPrompt(targetDescription, leads) {
        // Extract relevant profile data for AI analysis
        const leadSummaries = leads.map(lead => {
            const profile = lead.profile_data || {};

            // DEBUG: Log what we're actually reading from profile_data
            console.log(`[AI Qualification] DEBUG - Profile data for @${lead.username}:`, JSON.stringify(profile, null, 2));

            return {
                username: lead.username,
                bio: profile.bio || profile.biography || 'No bio',
                followers: profile.followers_count || 0,
                following: profile.following_count || 0,
                verified: profile.is_verified || false,
                private: profile.is_private || false,
                fullName: profile.full_name || profile.name || lead.username
            };
        });

        return `You are qualifying Instagram leads for outreach. Your job is to determine if each lead matches the target audience criteria.

TARGET AUDIENCE CRITERIA:
${targetDescription}

LEADS TO QUALIFY (${leads.length} total):
${JSON.stringify(leadSummaries, null, 2)}

For each lead, analyze their profile and determine:
1. Does their bio indicate they match the target criteria?
2. Do they have indicators of being an active business/professional? (follower count, verification, bio keywords)
3. Should we send them a DM based on the target criteria?

QUALIFICATION RULES:
- Score each lead 0-100 (100 = perfect match, 0 = completely irrelevant)
- Qualified = score >= 60
- DEFAULT SCORE: Give 30-40 points by default unless there's a clear reason not to
- Look for: business keywords in bio, professional profile, booking links, "DM me" language
- HIGH SCORES (60-100): Clear business indicators, booking links, selling services, has bio with relevant keywords
- MEDIUM SCORES (30-59): Generic profiles, personal accounts, unclear purpose, no obvious business indicators
- LOW SCORES (0-29): Only for obvious spam, fake accounts, or clearly irrelevant (e.g., students, "aspiring" profiles)
- IMPORTANT: Low follower count or no posts does NOT mean fake profile - many real people have private/new accounts
- Private accounts with no bio: Score 25-35 (give benefit of doubt)

Respond with ONLY valid JSON in this exact format:
{
  "results": [
    {
      "username": "user1",
      "qualified": true,
      "score": 85,
      "reason": "SaaS founder, has Calendly link in bio, active business profile"
    },
    {
      "username": "user2",
      "qualified": false,
      "score": 25,
      "reason": "Student profile, no business indicators"
    }
  ]
}`;
    }

    /**
     * Call OpenAI for qualification
     * @private
     */
    async _callAI(prompt) {
        try {
            // ========================================
            // LOG REQUEST TO OPENAI
            // ========================================
            console.log('\n' + '='.repeat(80));
            console.log('🤖 AI QUALIFICATION REQUEST');
            console.log('='.repeat(80));
            console.log('Model:', this.AI_MODEL);
            console.log('Timestamp:', new Date().toISOString());
            console.log('\n--- PROMPT START ---');
            console.log(prompt);
            console.log('--- PROMPT END ---\n');

            const response = await this.openai.chat.completions.create({
                model: this.AI_MODEL,
                max_tokens: 4096,
                temperature: 0.3, // Lower temperature for more consistent scoring
                response_format: { type: "json_object" },
                messages: [{
                    role: 'system',
                    content: 'You are a lead qualification assistant. Respond with valid JSON only.'
                }, {
                    role: 'user',
                    content: prompt
                }]
            });

            // Extract JSON from response
            const content = response.choices[0].message.content;

            // ========================================
            // LOG RESPONSE FROM OPENAI
            // ========================================
            console.log('\n' + '='.repeat(80));
            console.log('🤖 AI QUALIFICATION RESPONSE');
            console.log('='.repeat(80));
            console.log('Model:', this.AI_MODEL);
            console.log('Input tokens:', response.usage.prompt_tokens);
            console.log('Output tokens:', response.usage.completion_tokens);
            console.log('Finish reason:', response.choices[0].finish_reason);
            console.log('\n--- RAW RESPONSE START ---');
            console.log(content);
            console.log('--- RAW RESPONSE END ---\n');

            // Parse JSON response
            const parsedResponse = JSON.parse(content);

            // OpenAI with json_object format returns an object, extract the array
            const results = parsedResponse.results || parsedResponse.leads || parsedResponse;

            // Calculate cost (approximate)
            const tokensUsed = response.usage.prompt_tokens + response.usage.completion_tokens;
            const cost = this._calculateAICost(response.usage.prompt_tokens, response.usage.completion_tokens);

            // ========================================
            // LOG PARSED RESULTS
            // ========================================
            console.log('--- PARSED RESULTS START ---');
            console.log('Total leads qualified:', results.length);
            console.log('Results:');
            results.forEach((result, idx) => {
                console.log(`  [${idx + 1}] @${result.username}: ${result.qualified ? '✅ QUALIFIED' : '❌ REJECTED'} (score: ${result.score}/100)`);
                console.log(`      Reason: ${result.reason}`);
            });
            console.log('--- PARSED RESULTS END ---');
            console.log('\n💰 Cost Analysis:');
            console.log(`   Total tokens: ${tokensUsed.toLocaleString()}`);
            console.log(`   Input tokens: ${response.usage.prompt_tokens.toLocaleString()}`);
            console.log(`   Output tokens: ${response.usage.completion_tokens.toLocaleString()}`);
            console.log(`   Estimated cost: $${cost.toFixed(6)}`);
            console.log('='.repeat(80) + '\n');

            return { results, tokensUsed, cost };

        } catch (error) {
            console.error('\n' + '='.repeat(80));
            console.error('❌ AI QUALIFICATION ERROR');
            console.error('='.repeat(80));
            console.error('Error:', error.message);
            console.error('Stack:', error.stack);
            console.error('='.repeat(80) + '\n');
            throw new Error(`AI qualification failed: ${error.message}`);
        }
    }

    /**
     * Calculate AI API cost based on token usage
     * @private
     */
    _calculateAICost(inputTokens, outputTokens) {
        // GPT-4o-mini pricing (as of 2024)
        // Input: $0.150 per 1M tokens
        // Output: $0.600 per 1M tokens
        const inputCost = (inputTokens / 1000000) * 0.150;
        const outputCost = (outputTokens / 1000000) * 0.600;
        return inputCost + outputCost;
    }

    /**
     * Apply qualification results to lead records
     * @private
     */
    async _applyQualificationResults(campaignId, leads, results) {
        let qualified = 0;
        let rejected = 0;
        let totalScore = 0;

        for (const result of results) {
            const lead = leads.find(l => l.username === result.username);
            if (!lead) {
                console.warn(`[AI Qualification] Lead ${result.username} not found in batch`);
                continue;
            }

            // Soft floor check: only reject if below minimum threshold
            const meetsMinimum = result.score >= this.SOFT_FLOOR_SCORE;

            // Update lead record
            const { error } = await supabase
                .from('scraping_campaign_leads')
                .update({
                    is_filtered: !meetsMinimum,  // Only reject if < soft floor
                    filter_reason: meetsMinimum ? null : `Score too low (${result.score}/100 - minimum ${this.SOFT_FLOOR_SCORE})`,
                    ai_qualification_score: result.score,
                    priority: result.score // Higher score = higher priority
                })
                .eq('id', lead.id);

            if (error) {
                console.error(`[AI Qualification] Error updating lead ${lead.username}:`, error);
                continue;
            }

            if (meetsMinimum) {
                qualified++;
            } else {
                rejected++;
            }
            totalScore += result.score;
        }

        const avgScore = results.length > 0 ? totalScore / results.length : 0;

        return { qualified, rejected, avgScore };
    }

    /**
     * Get unqualified leads for campaign
     * @private
     */
    async _getUnqualifiedLeads(campaignId, limit) {
        console.log(`[AI Qualification] DEBUG - Getting unqualified leads for campaign ${campaignId}`);

        // Get the campaign's workflow_id to find associated scraping campaigns
        const { data: campaign } = await supabase
            .from('infinite_outreach_campaigns')
            .select('workflow_id')
            .eq('id', campaignId)
            .single();

        console.log(`[AI Qualification] DEBUG - Campaign workflow_id: ${campaign?.workflow_id || 'NOT FOUND'}`);

        if (!campaign) {
            console.log(`[AI Qualification] DEBUG - Campaign not found, returning empty`);
            return [];
        }

        // Get scraping campaigns for this workflow
        const { data: scrapingCampaigns } = await supabase
            .from('scraping_campaigns')
            .select('id')
            .eq('workflow_id', campaign.workflow_id);

        console.log(`[AI Qualification] DEBUG - Found ${scrapingCampaigns?.length || 0} scraping campaigns for workflow ${campaign.workflow_id}`);
        if (scrapingCampaigns && scrapingCampaigns.length > 0) {
            console.log(`[AI Qualification] DEBUG - Scraping campaign IDs:`, scrapingCampaigns.map(sc => sc.id));
        }

        if (!scrapingCampaigns || scrapingCampaigns.length === 0) {
            console.log(`[AI Qualification] DEBUG - No scraping campaigns found for workflow, returning empty`);
            return [];
        }

        const scrapingCampaignIds = scrapingCampaigns.map(sc => sc.id);

        // DEBUG: Check what leads exist before filtering
        const { data: allLeads } = await supabase
            .from('scraping_campaign_leads')
            .select('id, username, status, is_filtered, ai_qualification_score, source_type')
            .in('scraping_campaign_id', scrapingCampaignIds)
            .limit(50);

        console.log('[AI Qualification] DEBUG - All leads in scraping campaigns:');
        console.log(`  Total leads found: ${allLeads?.length || 0}`);
        if (allLeads && allLeads.length > 0) {
            console.log('  Sample leads:');
            allLeads.slice(0, 10).forEach(lead => {
                console.log(`    - @${lead.username}: status="${lead.status}", is_filtered=${lead.is_filtered}, score=${lead.ai_qualification_score}, source=${lead.source_type}`);
            });
        }

        // Get leads that need qualification
        const { data, error } = await supabase
            .from('scraping_campaign_leads')
            .select('id, username, profile_data, source_type, created_at')
            .in('scraping_campaign_id', scrapingCampaignIds)
            .eq('status', 'new')
            .is('is_filtered', null) // Not yet qualified
            .order('created_at', { ascending: true })
            .limit(limit);

        if (error) {
            console.error('[AI Qualification] Error fetching unqualified leads:', error);
            return [];
        }

        console.log(`[AI Qualification] DEBUG - Leads matching qualification criteria: ${data?.length || 0}`);

        return data || [];
    }

    /**
     * Get campaign with AI settings
     * @private
     */
    async _getCampaign(campaignId) {
        const { data, error } = await supabase
            .from('infinite_outreach_campaigns')
            .select('id, workflow_id, user_id, enable_ai_qualification, ai_target_description, ai_qualification_prompt')
            .eq('id', campaignId)
            .single();

        if (error) {
            console.error('[AI Qualification] Error fetching campaign:', error);
            return null;
        }

        return data;
    }

    /**
     * Create batch record for tracking
     * @private
     */
    async _createBatchRecord(campaignId, batchSize) {
        const { data, error } = await supabase
            .from('ai_qualification_batches')
            .insert({
                campaign_id: campaignId,
                batch_size: batchSize,
                leads_processed: 0,
                leads_qualified: 0,
                leads_rejected: 0,
                ai_model: this.AI_MODEL,
                status: 'processing',
                started_at: new Date().toISOString()
            })
            .select('id')
            .single();

        if (error) {
            console.error('[AI Qualification] Error creating batch record:', error);
            return null;
        }

        return data.id;
    }

    /**
     * Complete batch record with results
     * @private
     */
    async _completeBatchRecord(batchId, stats, tokensUsed, cost, processingTime) {
        if (!batchId) return;

        const { error } = await supabase
            .from('ai_qualification_batches')
            .update({
                leads_processed: stats.qualified + stats.rejected,
                leads_qualified: stats.qualified,
                leads_rejected: stats.rejected,
                ai_tokens_used: tokensUsed,
                ai_cost_usd: cost,
                processing_time_ms: processingTime,
                status: 'completed',
                completed_at: new Date().toISOString()
            })
            .eq('id', batchId);

        if (error) {
            console.error('[AI Qualification] Error completing batch record:', error);
        }
    }

    /**
     * Mark batch as failed
     * @private
     */
    async _failBatchRecord(batchId, errorMessage) {
        if (!batchId) return;

        await supabase
            .from('ai_qualification_batches')
            .update({
                status: 'failed',
                error_message: errorMessage,
                completed_at: new Date().toISOString()
            })
            .eq('id', batchId);
    }

    /**
     * Get qualification stats for campaign
     * @param {string} campaignId - Campaign ID
     * @returns {Promise<object>} - Stats
     */
    async getQualificationStats(campaignId) {
        const { data, error } = await supabase
            .from('v_ai_qualification_stats')
            .select('*')
            .eq('campaign_id', campaignId)
            .single();

        if (error) {
            console.error('[AI Qualification] Error fetching stats:', error);
            return null;
        }

        return data;
    }
}

// Export singleton instance
export default new AIQualificationService();
