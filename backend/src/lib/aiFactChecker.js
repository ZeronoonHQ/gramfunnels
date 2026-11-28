/**
 * AI Fact Checker for Blog Content
 *
 * Uses Claude AI to verify factual accuracy of generated blog posts.
 * Catches errors like:
 * - Platform confusion (calling Twitter/X tool an Instagram tool)
 * - Wrong pricing information
 * - Invalid competitor comparisons
 * - False feature claims
 */

import { createClaudeClient } from './bedrockClient.js';
import { PRODUCT_FACTS } from '../config/productFacts.js';

/**
 * Extract factual claims from blog content using AI
 */
export async function extractClaims(title, bodyHtml) {
  const anthropic = await createClaudeClient();

  // Remove HTML tags for cleaner analysis
  const textContent = bodyHtml.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const preview = textContent.substring(0, 3000); // First 3000 chars for analysis

  const prompt = `You are a fact-extraction AI. Extract ALL factual claims about GramFunnels, Drippi, competitors, platforms, pricing, and features from this blog post.

**Title:** ${title}

**Content Preview:**
${preview}

Extract claims in these categories:
1. Platform claims (what platform is GramFunnels/Drippi for?)
2. Pricing claims (any specific prices mentioned)
3. Feature claims (what does GramFunnels do?)
4. Competitor claims (what tools are compared?)

Return ONLY valid JSON:
{
  "platformClaims": ["claim 1", "claim 2"],
  "pricingClaims": ["claim 1"],
  "featureClaims": ["claim 1", "claim 2"],
  "competitorClaims": ["claim 1"]
}`;

  try {
    const message = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001', // Fast, cheap model for extraction
      max_tokens: 1000,
      messages: [{ role: 'user', content: prompt }]
    });

    const responseText = message.content[0].text.trim();
    let cleaned = responseText;

    // Remove code blocks
    if (cleaned.startsWith('```json')) {
      cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    } else if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }

    // Extract JSON object/array by finding first { or [ and last } or ]
    const startIdx = Math.min(
      cleaned.indexOf('{') >= 0 ? cleaned.indexOf('{') : Infinity,
      cleaned.indexOf('[') >= 0 ? cleaned.indexOf('[') : Infinity
    );
    const endIdx = Math.max(
      cleaned.lastIndexOf('}'),
      cleaned.lastIndexOf(']')
    );

    if (startIdx !== Infinity && endIdx > startIdx) {
      cleaned = cleaned.substring(startIdx, endIdx + 1);
    }

    const claims = JSON.parse(cleaned);
    return {
      claims,
      usage: message.usage
    };
  } catch (error) {
    console.error('[Fact Checker] Failed to extract claims:', error.message);
    return {
      claims: {
        platformClaims: [],
        pricingClaims: [],
        featureClaims: [],
        competitorClaims: []
      },
      usage: null
    };
  }
}

/**
 * Verify claims against product facts using AI reasoning
 */
export async function verifyClaims(claims) {
  const anthropic = await createClaudeClient();

  // Build verification context from product facts
  const verificationContext = `
**GramFunnels Facts:**
- Platform: ${PRODUCT_FACTS.product.currentPlatforms.join(', ')}
- Type: ${PRODUCT_FACTS.product.type}
- Core Features: ${PRODUCT_FACTS.product.coreFeatures.join(', ')}
- Use Cases: ${PRODUCT_FACTS.product.useCases.join(', ')}
- NOT supported: ${PRODUCT_FACTS.product.notSupported.join(', ')}

**Valid Competitors (same platform):**
${PRODUCT_FACTS.competitors.sameCategory.map(c => `- ${c.name}: ${c.platform} tool`).join('\n')}

**Invalid Competitors (different platforms - should NOT compare):**
${PRODUCT_FACTS.competitors.differentCategories.map(c => `- ${c.name}: ${c.platform} tool`).join('\n')}

**Validation Rules:**
1. Platform: GramFunnels is ONLY for LinkedIn, not Twitter/X, Instagram, Facebook, or TikTok
2. Competitors: Only compare to LinkedIn outbound tools, not Instagram/Twitter/other platform tools
3. Pricing: $99/month Starter is correct. Flag any other pricing as inaccurate.
4. Features: Only claim features from the core features list
`;

  const prompt = `You are a fact-checking AI. Verify if these claims are accurate based on the facts provided.

${verificationContext}

**Claims to Verify:**

Platform Claims:
${claims.platformClaims.map((c, i) => `${i + 1}. "${c}"`).join('\n')}

Pricing Claims:
${claims.pricingClaims.map((c, i) => `${i + 1}. "${c}"`).join('\n')}

Feature Claims:
${claims.featureClaims.map((c, i) => `${i + 1}. "${c}"`).join('\n')}

Competitor Claims:
${claims.competitorClaims.map((c, i) => `${i + 1}. "${c}"`).join('\n')}

For each claim, determine if it's correct or incorrect.

Return ONLY valid JSON:
{
  "valid": true/false,
  "errors": [
    {
      "claim": "the incorrect claim",
      "category": "platform|pricing|feature|competitor",
      "issue": "explanation of what's wrong",
      "severity": "high|medium|low"
    }
  ],
  "totalErrors": number,
  "action": "publish|needs_review|reject"
}

Severity levels:
- high: Factually wrong (wrong platform, wrong pricing, invalid competitor)
- medium: Misleading or unverified claim
- low: Minor inaccuracy

Action:
- publish: 0 errors
- needs_review: 1-2 errors
- reject: 3+ errors or any high-severity error`;

  try {
    const message = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 2000,
      messages: [{ role: 'user', content: prompt }]
    });

    const responseText = message.content[0].text.trim();
    let cleaned = responseText;

    // Remove code blocks
    if (cleaned.startsWith('```json')) {
      cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    } else if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }

    // Extract JSON object/array by finding first { or [ and last } or ]
    const startIdx = Math.min(
      cleaned.indexOf('{') >= 0 ? cleaned.indexOf('{') : Infinity,
      cleaned.indexOf('[') >= 0 ? cleaned.indexOf('[') : Infinity
    );
    const endIdx = Math.max(
      cleaned.lastIndexOf('}'),
      cleaned.lastIndexOf(']')
    );

    if (startIdx !== Infinity && endIdx > startIdx) {
      cleaned = cleaned.substring(startIdx, endIdx + 1);
    }

    const result = JSON.parse(cleaned);
    return {
      ...result,
      usage: message.usage
    };
  } catch (error) {
    console.error('[Fact Checker] Failed to verify claims:', error.message);
    // On error, assume needs review to be safe
    return {
      valid: false,
      errors: [{
        claim: 'Fact-checking failed',
        category: 'system',
        issue: error.message,
        severity: 'medium'
      }],
      totalErrors: 1,
      action: 'needs_review',
      usage: null
    };
  }
}

/**
 * Main fact-checking function
 * Returns validation result with errors (if any) and usage stats
 */
export async function factCheckBlogPost(title, bodyHtml) {
  console.log('[Fact Checker] Extracting claims from blog post...');

  // Track token usage for cost calculation
  let totalInputTokens = 0;
  let totalOutputTokens = 0;

  // Step 1: Extract claims
  const { claims, usage: extractUsage } = await extractClaims(title, bodyHtml);
  if (extractUsage) {
    totalInputTokens += extractUsage.input_tokens;
    totalOutputTokens += extractUsage.output_tokens;
  }

  const totalClaims =
    claims.platformClaims.length +
    claims.pricingClaims.length +
    claims.featureClaims.length +
    claims.competitorClaims.length;

  console.log(`[Fact Checker] Found ${totalClaims} claims to verify`);

  if (totalClaims === 0) {
    // No claims to verify
    return {
      valid: true,
      errors: [],
      totalErrors: 0,
      action: 'publish',
      usage: {
        inputTokens: totalInputTokens,
        outputTokens: totalOutputTokens
      }
    };
  }

  // Step 2: Verify claims
  console.log('[Fact Checker] Verifying claims against product facts...');
  const verification = await verifyClaims(claims);

  // Track usage from verification
  if (verification.usage) {
    totalInputTokens += verification.usage.input_tokens;
    totalOutputTokens += verification.usage.output_tokens;
  }

  console.log(`[Fact Checker] Verification complete: ${verification.totalErrors} errors found`);

  if (verification.errors && verification.errors.length > 0) {
    console.log('[Fact Checker] Errors detected:');
    verification.errors.forEach((error, i) => {
      console.log(`  ${i + 1}. [${error.severity.toUpperCase()}] ${error.category}: ${error.claim}`);
      console.log(`     Issue: ${error.issue}`);
    });
  }

  return {
    ...verification,
    usage: {
      inputTokens: totalInputTokens,
      outputTokens: totalOutputTokens
    }
  };
}

export default factCheckBlogPost;
