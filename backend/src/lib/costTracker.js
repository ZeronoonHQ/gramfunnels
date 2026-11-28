/**
 * AWS Bedrock Cost Tracking Utility
 *
 * Calculates costs based on token usage for Claude models and image generation.
 * Prices are in USD per 1M tokens (as of Feb 2025).
 */

// Pricing per 1M tokens (USD)
const MODEL_PRICING = {
  // Claude Sonnet 4.5
  'claude-sonnet-4-5-20250929': {
    input: 3.00,   // $3 per 1M input tokens
    output: 15.00  // $15 per 1M output tokens
  },
  'us.anthropic.claude-sonnet-4-5-20250929-v1:0': {
    input: 3.00,
    output: 15.00
  },

  // Claude Haiku 4.5
  'claude-haiku-4-5-20251001': {
    input: 0.25,   // $0.25 per 1M input tokens
    output: 1.25   // $1.25 per 1M output tokens
  },
  'us.anthropic.claude-haiku-4-5-20251001-v1:0': {
    input: 0.25,
    output: 1.25
  },

  // Claude 3.5 Sonnet (legacy)
  'claude-3-5-sonnet-20241022': {
    input: 3.00,
    output: 15.00
  },
  'anthropic.claude-3-5-sonnet-20241022-v2:0': {
    input: 3.00,
    output: 15.00
  }
};

// Image generation pricing (per image)
const IMAGE_PRICING = {
  'amazon.titan-image-generator-v2:0': 0.008  // ~$0.008 per 1024x1024 image
};

/**
 * Calculate cost for a Claude API call
 *
 * @param {string} model - Model ID
 * @param {number} inputTokens - Number of input tokens
 * @param {number} outputTokens - Number of output tokens
 * @returns {number} Cost in USD
 */
export function calculateClaudeCost(model, inputTokens, outputTokens) {
  const pricing = MODEL_PRICING[model];

  if (!pricing) {
    console.warn(`[Cost Tracker] Unknown model pricing: ${model}, assuming Sonnet 4.5 pricing`);
    return (inputTokens / 1_000_000 * 3.00) + (outputTokens / 1_000_000 * 15.00);
  }

  const inputCost = (inputTokens / 1_000_000) * pricing.input;
  const outputCost = (outputTokens / 1_000_000) * pricing.output;

  return inputCost + outputCost;
}

/**
 * Calculate cost for image generation
 *
 * @param {string} model - Model ID (e.g., amazon.titan-image-generator-v2:0)
 * @param {number} count - Number of images generated
 * @returns {number} Cost in USD
 */
export function calculateImageCost(model, count = 1) {
  const pricing = IMAGE_PRICING[model] || 0.008;
  return pricing * count;
}

/**
 * Format cost as a readable string
 *
 * @param {number} cost - Cost in USD
 * @returns {string} Formatted cost (e.g., "$0.0234" or "$0.00")
 */
export function formatCost(cost) {
  if (cost < 0.01) {
    return `$${cost.toFixed(4)}`;
  }
  return `$${cost.toFixed(2)}`;
}

/**
 * Aggregate multiple cost entries
 *
 * @param {Array<{model: string, inputTokens: number, outputTokens: number}>} entries
 * @returns {object} Aggregated cost data
 */
export function aggregateCosts(entries) {
  let totalCost = 0;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  const breakdown = [];

  for (const entry of entries) {
    const cost = calculateClaudeCost(entry.model, entry.inputTokens, entry.outputTokens);
    totalCost += cost;
    totalInputTokens += entry.inputTokens;
    totalOutputTokens += entry.outputTokens;

    breakdown.push({
      model: entry.model,
      inputTokens: entry.inputTokens,
      outputTokens: entry.outputTokens,
      cost
    });
  }

  return {
    totalCost,
    totalInputTokens,
    totalOutputTokens,
    breakdown
  };
}
