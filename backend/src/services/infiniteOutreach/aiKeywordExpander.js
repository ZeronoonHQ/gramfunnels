/**
 * AIKeywordExpander Service
 *
 * Limited AI keyword expansion with strict safety constraints for Infinite Outreach.
 *
 * Safety Rules:
 * 1. NEVER deletes seed keywords (is_seed_keyword = true)
 * 2. Enforces max_ai_keywords limit (default 20)
 * 3. Only adds closely related, Instagram-safe keywords
 * 4. Filters duplicates and unsafe terms
 * 5. Generates 3-5 keywords per expansion
 *
 * Uses OpenAI API (GPT-4) for keyword generation.
 */

import OpenAI from 'openai';
import { supabase } from '../../config/supabase.js';
import * as creditsService from '../creditsService.js';
import { CREDIT_COSTS } from '../../config/creditCosts.js';

class AIKeywordExpander {
    constructor() {
        this.client = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY
        });

        // Instagram-banned terms (keywords to filter out)
        this.bannedTerms = [
            'bot', 'automation', 'spam', 'buy followers', 'fake followers',
            'auto like', 'auto follow', 'auto dm', 'mass follow',
            'follow4follow', 'like4like', 'follow back', 'f4f', 'l4l',
            'grow hack', 'instagram hack', 'cheat', 'violation'
        ];
    }

    /**
     * Expand keywords for infinite campaign
     * CRITICAL: Only adds keywords, never deletes seed keywords
     * @param {string} campaignId - Infinite campaign ID
     * @returns {Promise<Object>} { generated: string[], skipped: number, reason: string }
     */
    async expandKeywords(campaignId) {
        try {
            console.log(`[AIKeywordExpander] Expanding keywords for campaign ${campaignId}`);

            // 1. Get campaign details
            const { data: campaign, error: campaignError } = await supabase
                .from('infinite_outreach_campaigns')
                .select('*, workflows(*)')
                .eq('id', campaignId)
                .single();

            if (campaignError || !campaign) {
                throw new Error(`Campaign ${campaignId} not found`);
            }

            // 2. Fetch existing audience sources and filter to hashtags only
            const { data: existingSources, error: countError } = await supabase
                .from('workflow_audience_sources')
                .select('*')
                .eq('workflow_id', campaign.workflow_id);

            if (countError) {
                throw new Error(`Failed to fetch existing sources: ${countError.message}`);
            }

            // CRITICAL: Only work with hashtag sources
            const hashtags = (existingSources || []).filter(s => s.source_type === 'hashtag');
            const currentHashtagCount = hashtags.length;
            const availableSlots = campaign.max_ai_keywords - currentHashtagCount;

            console.log(`[AIKeywordExpander] Current hashtag sources: ${currentHashtagCount}/${campaign.max_ai_keywords}`);

            // 3. Check if can expand
            if (availableSlots <= 0) {
                console.log(`[AIKeywordExpander] Max hashtag keywords reached (${campaign.max_ai_keywords})`);
                return {
                    generated: [],
                    skipped: 0,
                    reason: 'max_keywords_reached',
                    currentCount: currentHashtagCount,
                    maxAllowed: campaign.max_ai_keywords
                };
            }

            // Check if there are any hashtags to base expansion on
            if (hashtags.length === 0) {
                console.log(`[AIKeywordExpander] No hashtag sources available for expansion`);
                return {
                    generated: [],
                    skipped: 0,
                    reason: 'no_hashtags_available',
                    currentCount: 0,
                    maxAllowed: campaign.max_ai_keywords
                };
            }

            // 4. Select best-performing hashtag as base
            const bestHashtag = hashtags
                .filter(s => s.status === 'active' && s.avg_leads_per_campaign > 0)
                .sort((a, b) => (b.avg_leads_per_campaign || 0) - (a.avg_leads_per_campaign || 0))[0];

            const baseKeyword = bestHashtag?.source_value || hashtags[0].source_value;

            console.log(`[AIKeywordExpander] Using base keyword: "${baseKeyword}"`);

            // 5. Check credits BEFORE calling OpenAI
            const keywordCost = CREDIT_COSTS.ai.keyword_expansion;
            const balance = await creditsService.getCreditBalance(campaign.user_id);

            if (balance.available < keywordCost) {
                console.log(`[AIKeywordExpander] Insufficient credits for expansion. Available: ${balance.available}, Required: ${keywordCost}`);
                return {
                    generated: [],
                    skipped: 0,
                    reason: 'insufficient_credits',
                    creditsAvailable: balance.available,
                    creditsRequired: keywordCost,
                    currentCount: currentHashtagCount,
                    maxAllowed: campaign.max_ai_keywords
                };
            }

            // 6. Generate new keywords via OpenAI
            const countToGenerate = Math.min(5, availableSlots);
            const generatedKeywords = await this._generateWithOpenAI(
                baseKeyword,
                campaign.name,
                countToGenerate,
                bestKeyword?.avg_leads_per_campaign
            );

            // 6. Filter keywords (check against existing hashtag sources)
            const filtered = await this._filterKeywords(
                generatedKeywords,
                hashtags,
                campaign.seed_keywords || []
            );

            console.log(`[AIKeywordExpander] Generated ${generatedKeywords.length}, filtered to ${filtered.length}`);

            if (filtered.length === 0) {
                return {
                    generated: [],
                    skipped: generatedKeywords.length,
                    reason: 'all_filtered',
                    currentCount,
                    maxAllowed: campaign.max_ai_keywords
                };
            }

            // 7. Insert new hashtag sources into workflow_audience_sources
            const sourcesToInsert = filtered.map(keyword => ({
                workflow_id: campaign.workflow_id,
                source_type: 'hashtag',
                source_value: keyword,
                target_account_username: null, // NULL for hashtags
                is_seed_source: false, // NEVER mark AI keywords as seed
                ai_can_modify: true,
                generated_by_ai: true,
                status: 'active',
                created_at: new Date().toISOString()
            }));

            const { data: insertedSources, error: insertError } = await supabase
                .from('workflow_audience_sources')
                .insert(sourcesToInsert)
                .select();

            if (insertError) {
                throw new Error(`Failed to insert keywords: ${insertError.message}`);
            }

            // 8. Deduct credits AFTER successful keyword generation
            try {
                await creditsService.deductAICredits(
                    campaign.user_id,
                    'ai',
                    'keyword_expansion',
                    1, // 1 expansion = 5 credits
                    campaignId
                );
                console.log(`[AIKeywordExpander] Deducted ${keywordCost} credits for keyword expansion`);
            } catch (creditError) {
                console.error('[AIKeywordExpander] Failed to deduct credits (non-critical):', creditError);
                // Don't fail the expansion if credit deduction fails - keywords already inserted
            }

            // 9. Update campaign AI tracking
            await supabase
                .from('infinite_outreach_campaigns')
                .update({
                    ai_keywords_generated: campaign.ai_keywords_generated + filtered.length,
                    last_ai_expansion_at: new Date().toISOString(),
                    updated_at: new Date().toISOString()
                })
                .eq('id', campaignId);

            console.log(`[AIKeywordExpander] Successfully added ${filtered.length} new keywords`);

            return {
                generated: filtered,
                skipped: generatedKeywords.length - filtered.length,
                reason: 'success',
                insertedCount: insertedSources?.length || 0,
                currentCount: currentHashtagCount + filtered.length,
                maxAllowed: campaign.max_ai_keywords
            };

        } catch (error) {
            console.error(`[AIKeywordExpander] Error expanding keywords:`, error);
            throw error;
        }
    }

    /**
     * Generate keywords using OpenAI API
     * @private
     */
    async _generateWithOpenAI(baseKeyword, niche, count, avgLeads) {
        try {
            const performanceContext = avgLeads
                ? `\n\nPerformance: This keyword collected an average of ${Math.round(avgLeads)} leads per scraping campaign.`
                : '';

            const prompt = `Generate ${count} Instagram hashtag keywords related to "${baseKeyword}" for finding "${niche}" profiles.

Base keyword: "${baseKeyword}"${performanceContext}

CRITICAL Requirements:
1. Generate SHORT hashtags (1-2 words MAX) that actually exist on Instagram
2. Use POPULAR, COMMON hashtags with thousands of posts
3. Keywords will be combined into single words (spaces removed), so keep them SHORT
4. Focus on broad, active niches that have engaged users
5. DO NOT use banned automation terms (bot, spam, auto-follow, etc.)
6. Avoid overly specific or long phrases

Good Examples (will become single-word hashtags):
- "entrepreneur" → #entrepreneur
- "smallbiz" → #smallbiz
- "marketing" → #marketing
- "socialmedia" → #socialmedia
- "hustler" → #hustler

Bad Examples (too long/specific):
- "wellness transformation coach" → #wellnesstransformationcoach (TOO LONG)
- "personal training specialist" → #personaltrainingspecialist (TOO LONG)

Return ONLY a valid JSON object with this exact structure:
{
    "keywords": ["keyword1", "keyword2", "keyword3"]
}

No explanations, no markdown, just the JSON object.`;

            const completion = await this.client.chat.completions.create({
                model: 'gpt-4o', // Use GPT-4o for better quality and speed
                max_tokens: 500,
                messages: [
                    {
                        role: 'system',
                        content: 'You are an expert at generating Instagram hashtag keywords for lead generation. You always respond with valid JSON only, no markdown or explanations.'
                    },
                    {
                        role: 'user',
                        content: prompt
                    }
                ],
                temperature: 0.7,
                response_format: { type: 'json_object' } // Force JSON response
            });

            const content = completion.choices[0].message.content.trim();

            // Parse JSON response
            let parsed;
            try {
                // Remove markdown code blocks if present (just in case)
                const cleaned = content
                    .replace(/```json\n?/g, '')
                    .replace(/```\n?/g, '')
                    .trim();

                parsed = JSON.parse(cleaned);
            } catch (parseError) {
                console.error('[AIKeywordExpander] Failed to parse OpenAI response:', content);
                throw new Error('Invalid JSON response from OpenAI API');
            }

            // Extract keywords array
            const keywords = parsed.keywords || parsed.generated_keywords || parsed;

            if (!Array.isArray(keywords) || keywords.length === 0) {
                throw new Error('No keywords in OpenAI response');
            }

            // Clean and validate keywords
            const cleaned = keywords
                .filter(kw => typeof kw === 'string' && kw.trim().length > 0)
                .map(kw => kw.trim().toLowerCase())
                .slice(0, count);

            console.log(`[AIKeywordExpander] OpenAI generated ${cleaned.length} keywords`);

            return cleaned;

        } catch (error) {
            console.error('[AIKeywordExpander] OpenAI API error:', error);

            // Fallback: generate simple variations
            console.log('[AIKeywordExpander] Using fallback keyword generation');
            return this._generateFallbackKeywords(baseKeyword, count);
        }
    }

    /**
     * Fallback keyword generation (rule-based)
     * @private
     */
    _generateFallbackKeywords(baseKeyword, count) {
        // Generate short, common variations that are likely to exist on Instagram
        // Extract the main word from baseKeyword if it's multi-word
        const mainWord = baseKeyword.split(' ')[0];

        const variations = [
            mainWord,                    // Just the first word
            `${mainWord}er`,            // e.g., market → marketer
            `${mainWord}ing`,           // e.g., market → marketing
            `${mainWord}s`,             // e.g., entrepreneur → entrepreneurs
            `small${mainWord}`,         // e.g., smallbusiness
            `digital${mainWord}`,       // e.g., digitalmarketing
            `online${mainWord}`,        // e.g., onlinebusiness
            `${mainWord}life`,          // e.g., businesslife
        ];

        // Filter out invalid variations and return requested count
        const keywords = variations
            .filter(kw => kw.length <= 20)  // Keep hashtags reasonably short
            .slice(0, count);

        return keywords;
    }

    /**
     * Filter keywords: remove duplicates, seed keywords, and unsafe terms
     * @private
     */
    async _filterKeywords(generatedKeywords, existingHashtagSources, seedKeywords) {
        const existingSet = new Set(existingHashtagSources.map(s => s.source_value.toLowerCase()));
        const seedSet = new Set((seedKeywords || []).map(k => {
            // Handle both string arrays and object arrays
            return typeof k === 'string' ? k.toLowerCase() : (k.value || '').toLowerCase();
        }));

        const filtered = generatedKeywords.filter(keyword => {
            const lower = keyword.toLowerCase();

            // Remove duplicates
            if (existingSet.has(lower)) {
                console.log(`[AIKeywordExpander] Filtered duplicate: "${keyword}"`);
                return false;
            }

            // Don't re-add seed keywords
            if (seedSet.has(lower)) {
                console.log(`[AIKeywordExpander] Filtered seed keyword: "${keyword}"`);
                return false;
            }

            // Remove unsafe keywords
            if (!this.isInstagramSafe(keyword)) {
                console.log(`[AIKeywordExpander] Filtered unsafe keyword: "${keyword}"`);
                return false;
            }

            return true;
        });

        return filtered;
    }

    /**
     * Check if keyword is safe for Instagram
     * @param {string} keyword
     * @returns {boolean}
     */
    isInstagramSafe(keyword) {
        const lower = keyword.toLowerCase();

        // Check against banned terms
        for (const banned of this.bannedTerms) {
            if (lower.includes(banned)) {
                return false;
            }
        }

        // Keyword should have reasonable length (not too short or too long)
        const wordCount = keyword.trim().split(/\s+/).length;
        if (wordCount > 5 || wordCount === 0) {
            return false;
        }

        // Basic validation: no special characters except spaces and hyphens
        if (!/^[a-z0-9\s\-]+$/i.test(keyword)) {
            return false;
        }

        return true;
    }

    /**
     * Get expansion status for campaign
     * @param {string} campaignId - Infinite campaign ID
     * @returns {Promise<Object>} Stats about keyword expansion
     */
    async getExpansionStatus(campaignId) {
        try {
            const { data: campaign, error: campaignError } = await supabase
                .from('infinite_outreach_campaigns')
                .select('workflow_id, max_ai_keywords, ai_keywords_generated, seed_sources')
                .eq('id', campaignId)
                .single();

            if (campaignError || !campaign) {
                throw new Error(`Campaign ${campaignId} not found`);
            }

            // Get hashtag source counts
            const { data: sources, error: sourceError } = await supabase
                .from('workflow_audience_sources')
                .select('source_type, is_seed_source, status')
                .eq('workflow_id', campaign.workflow_id);

            if (sourceError) {
                throw new Error(`Failed to fetch sources: ${sourceError.message}`);
            }

            // Only count hashtag sources
            const hashtags = (sources || []).filter(s => s.source_type === 'hashtag');
            const totalHashtags = hashtags.length;
            const seedHashtags = hashtags.filter(s => s.is_seed_source).length;
            const aiHashtags = hashtags.filter(s => !s.is_seed_source).length;
            const activeHashtags = hashtags.filter(s => s.status === 'active').length;

            const canExpand = totalHashtags < campaign.max_ai_keywords;
            const availableSlots = campaign.max_ai_keywords - totalHashtags;

            return {
                total_keywords: totalHashtags,
                seed_keywords: seedHashtags,
                ai_generated: aiHashtags,
                active_keywords: activeHashtags,
                max_allowed: campaign.max_ai_keywords,
                can_expand: canExpand,
                available_slots: Math.max(0, availableSlots),
                ai_expansions_performed: campaign.ai_keywords_generated,
                last_expansion: campaign.last_ai_expansion_at
            };

        } catch (error) {
            console.error(`[AIKeywordExpander] Error getting expansion status:`, error);
            throw error;
        }
    }

    /**
     * Validate that seed sources are protected
     * (Safety check - should be enforced by DB constraints)
     * @param {string} workflowId
     * @returns {Promise<boolean>}
     */
    async validateSeedKeywordsProtected(workflowId) {
        try {
            const { data: sources, error } = await supabase
                .from('workflow_audience_sources')
                .select('*')
                .eq('workflow_id', workflowId)
                .eq('is_seed_source', true);

            if (error) {
                console.error('[AIKeywordExpander] Error validating seed sources:', error);
                return false;
            }

            // All seed sources should still exist and be active
            const allProtected = sources.every(s => s.status !== 'deleted');

            if (!allProtected) {
                console.error('[AIKeywordExpander] WARNING: Some seed sources have been deleted!');
            }

            return allProtected;

        } catch (error) {
            console.error('[AIKeywordExpander] Error in validation:', error);
            return false;
        }
    }
}

// Export singleton instance
export default new AIKeywordExpander();
