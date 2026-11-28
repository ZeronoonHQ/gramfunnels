// src/services/ai/keywordGenerator.js - OpenAI-powered keyword generation for workflows

import OpenAI from 'openai';

class KeywordGenerator {
    constructor() {
        this.client = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY
        });
    }

    /**
     * Generate related keywords using OpenAI
     * @param {string} baseKeyword - The keyword to generate variations from
     * @param {Object} context - Additional context for generation
     * @param {number} count - Number of keywords to generate
     * @returns {Promise<string[]>} Array of generated keywords
     */
    async generateRelatedKeywords(baseKeyword, context = {}, count = 5) {
        const { niche, platform, performanceData } = context;

        const performanceInfo = performanceData
            ? `\n\nPerformance Context:\n- This keyword collected ${performanceData.leads_collected || 0} leads\n- Used in ${performanceData.campaigns_created || 0} campaigns\n- Average leads per campaign: ${performanceData.avg_leads_per_campaign || 0}`
            : '';

        const prompt = `Generate ${count} related but distinct keywords for finding "${niche || baseKeyword}" profiles on ${platform || 'Twitter'}.

Base keyword: "${baseKeyword}"${performanceInfo}

Requirements:
1. Keywords should be semantically related to "${baseKeyword}"
2. Use variations in terminology, phrasing, and context
3. Avoid overly generic terms (like just "influencer" or "coach")
4. Target engaged, active users who would be valuable leads
5. Each keyword should be 2-5 words maximum
6. Consider different angles: job titles, activities, identifiers, communities
7. Make keywords specific enough to find quality leads

Examples of good keyword variations for "fitness influencer":
- "personal trainer coach"
- "gym transformation specialist"
- "fitness content creator"
- "nutrition wellness coach"
- "bodybuilding motivator"

Return ONLY a JSON array of ${count} keyword strings, nothing else. No explanations, no markdown, just the JSON array.`;

        try {
            const response = await this.client.chat.completions.create({
                model: 'gpt-4o-mini',
                messages: [
                    {
                        role: 'system',
                        content: 'You are a keyword generation expert for social media lead generation. You generate precise, effective keywords that help find specific types of users. You always respond with ONLY valid JSON arrays, no additional text or formatting.'
                    },
                    {
                        role: 'user',
                        content: prompt
                    }
                ],
                temperature: 0.8,
                max_tokens: 500,
                response_format: { type: "json_object" }
            });

            const content = response.choices[0].message.content.trim();

            // Try to parse JSON
            let keywords;
            try {
                const parsed = JSON.parse(content);
                // Handle different possible JSON structures
                if (Array.isArray(parsed)) {
                    keywords = parsed;
                } else if (parsed.keywords && Array.isArray(parsed.keywords)) {
                    keywords = parsed.keywords;
                } else if (parsed.generated_keywords && Array.isArray(parsed.generated_keywords)) {
                    keywords = parsed.generated_keywords;
                } else {
                    // Try to extract array from object
                    const firstKey = Object.keys(parsed)[0];
                    if (Array.isArray(parsed[firstKey])) {
                        keywords = parsed[firstKey];
                    } else {
                        throw new Error('Unexpected JSON structure');
                    }
                }
            } catch (parseError) {
                console.error('Failed to parse OpenAI response:', content);
                throw new Error('Invalid JSON response from OpenAI');
            }

            // Validate and clean keywords
            const validKeywords = keywords
                .filter(kw => typeof kw === 'string' && kw.trim().length > 0)
                .map(kw => kw.trim().toLowerCase())
                .slice(0, count);

            if (validKeywords.length === 0) {
                throw new Error('No valid keywords generated');
            }

            console.log(`[KeywordGenerator] Generated ${validKeywords.length} keywords for "${baseKeyword}"`);
            return validKeywords;

        } catch (error) {
            console.error('[KeywordGenerator] OpenAI keyword generation failed:', error);

            // Fallback: generate simple variations
            console.log('[KeywordGenerator] Using fallback keyword generation');
            return this.generateFallbackKeywords(baseKeyword, count);
        }
    }

    /**
     * Fallback keyword generation (rule-based)
     * Used when OpenAI API fails
     */
    generateFallbackKeywords(baseKeyword, count = 5) {
        const prefixes = ['top', 'professional', 'expert', 'certified', 'leading'];
        const suffixes = ['specialist', 'expert', 'pro', 'consultant', 'advisor'];

        const keywords = [];
        const words = baseKeyword.split(' ');

        // Add prefix variations
        for (let i = 0; i < Math.min(2, count); i++) {
            keywords.push(`${prefixes[i]} ${baseKeyword}`);
        }

        // Add suffix variations
        for (let i = 0; i < Math.min(2, count - keywords.length); i++) {
            keywords.push(`${baseKeyword} ${suffixes[i]}`);
        }

        // Add word reordering if multi-word
        if (words.length > 1 && keywords.length < count) {
            keywords.push(words.reverse().join(' '));
        }

        return keywords.slice(0, count);
    }

    /**
     * Check if keyword should be marked as exhausted based on fast-fail threshold
     * @param {Object} keyword - Keyword object with performance data
     * @param {Object} config - Configuration for thresholds
     * @returns {boolean} Whether keyword should be exhausted
     */
    shouldMarkAsExhausted(keyword, config = {}) {
        const {
            minCampaigns = 2,
            minAvgLeads = 10,
            zeroResultThreshold = 1 // Mark exhausted after 1 zero-result campaign
        } = config;

        const campaigns = keyword.campaigns_created || 0;
        const avgLeads = keyword.avg_leads_per_campaign || 0;
        const zeroResultCampaigns = keyword.zero_result_campaigns || 0;

        // Fast-fail: Mark exhausted after 1 zero-result campaign
        if (zeroResultCampaigns >= zeroResultThreshold) {
            return true;
        }

        // Standard threshold: 2+ campaigns averaging <10 leads
        if (campaigns >= minCampaigns && avgLeads < minAvgLeads) {
            return true;
        }

        return false;
    }

    /**
     * Analyze keyword performance and provide recommendations
     * @param {Array} keywordHistory - Array of keyword performance data
     * @param {Object} config - Configuration for thresholds
     * @returns {Object} Analysis and recommendations
     */
    async analyzeKeywordPerformance(keywordHistory, config = {}) {
        if (!keywordHistory || keywordHistory.length === 0) {
            return {
                shouldGenerateNew: true,
                bestPerformers: [],
                worstPerformers: [],
                recommendation: 'No keywords found. Generate initial keywords.',
                healthScore: 0
            };
        }

        // Filter active and exhausted keywords
        const activeKeywords = keywordHistory.filter(k => k.status === 'active');
        const exhaustedKeywords = keywordHistory.filter(k => k.status === 'exhausted');

        // Identify keywords with no performance history
        const untestedKeywords = activeKeywords.filter(k => (k.campaigns_created || 0) === 0);

        // Identify best performers (high avg leads and success rate)
        const performingKeywords = activeKeywords
            .filter(k => (k.avg_leads_per_campaign || 0) > 10)
            .sort((a, b) => {
                const scoreA = (a.avg_leads_per_campaign || 0) * (a.success_rate || 0.5);
                const scoreB = (b.avg_leads_per_campaign || 0) * (b.success_rate || 0.5);
                return scoreB - scoreA;
            });

        // Identify worst performers using fast-fail threshold
        const underperformingKeywords = activeKeywords
            .filter(k => (k.avg_leads_per_campaign || 0) < 10 && (k.campaigns_created || 0) > 0)
            .sort((a, b) => (a.avg_leads_per_campaign || 0) - (b.avg_leads_per_campaign || 0));

        // Calculate health score (0-100)
        const avgLeadsPerCampaign = activeKeywords.length > 0
            ? activeKeywords.reduce((sum, k) => sum + (k.avg_leads_per_campaign || 0), 0) / activeKeywords.length
            : 0;

        const activeRatio = activeKeywords.length / (keywordHistory.length || 1);
        const healthScore = Math.round(
            (Math.min(avgLeadsPerCampaign / 20, 1) * 50) + // Performance score (max 50)
            (activeRatio * 50) // Active keyword ratio (max 50)
        );

        // Determine if new keywords should be generated
        const shouldGenerateNew =
            activeKeywords.length < 2 || // Too few active keywords (lowered from 3)
            exhaustedKeywords.length > activeKeywords.length || // More exhausted than active
            performingKeywords.length === 0 || // No good performers
            healthScore < 40; // Low health score

        // Generate recommendation
        let recommendation;
        if (activeKeywords.length === 0) {
            recommendation = 'URGENT: All keywords exhausted. Generate new keywords immediately.';
        } else if (untestedKeywords.length > 2) {
            recommendation = 'INFO: Multiple untested keywords. Consider parallel testing to gather performance data.';
        } else if (performingKeywords.length === 0) {
            recommendation = 'WARNING: No high-performing keywords. Consider generating new variations.';
        } else if (shouldGenerateNew) {
            recommendation = 'Generate new keywords to maintain workflow performance.';
        } else {
            recommendation = 'Keyword performance is healthy. Continue monitoring.';
        }

        return {
            shouldGenerateNew,
            bestPerformers: performingKeywords.slice(0, 3),
            worstPerformers: underperformingKeywords.slice(0, 3),
            untestedKeywords,
            recommendation,
            healthScore,
            stats: {
                total: keywordHistory.length,
                active: activeKeywords.length,
                exhausted: exhaustedKeywords.length,
                untested: untestedKeywords.length,
                avgLeadsPerCampaign: Math.round(avgLeadsPerCampaign * 10) / 10
            }
        };
    }

    /**
     * Generate batch keywords for multiple base keywords
     * @param {string[]} baseKeywords - Array of keywords to generate from
     * @param {Object} context - Shared context
     * @param {number} countPerKeyword - Keywords to generate per base
     * @returns {Promise<Object>} Map of base keywords to generated keywords
     */
    async generateBatchKeywords(baseKeywords, context = {}, countPerKeyword = 3) {
        const results = {};

        for (const baseKeyword of baseKeywords) {
            try {
                const generated = await this.generateRelatedKeywords(
                    baseKeyword,
                    context,
                    countPerKeyword
                );
                results[baseKeyword] = generated;
            } catch (error) {
                console.error(`[KeywordGenerator] Failed to generate for "${baseKeyword}":`, error);
                results[baseKeyword] = [];
            }

            // Add small delay to avoid rate limits
            await new Promise(resolve => setTimeout(resolve, 500));
        }

        return results;
    }
}

// Export singleton instance
export default new KeywordGenerator();
