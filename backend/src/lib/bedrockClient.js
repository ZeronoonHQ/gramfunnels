/**
 * AWS Bedrock Client for Claude
 *
 * Provides a drop-in replacement for the Anthropic SDK using AWS Bedrock.
 * Uses AWS credentials from environment or IAM role.
 */

import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';

/**
 * Map Anthropic model IDs to Bedrock model IDs
 */
const MODEL_MAP = {
  // Claude Sonnet 4.5 - use inference profile for on-demand throughput
  'claude-sonnet-4-5-20250929': 'us.anthropic.claude-sonnet-4-5-20250929-v1:0',
  // Claude 3.5 Sonnet
  'claude-3-5-sonnet-20241022': 'anthropic.claude-3-5-sonnet-20241022-v2:0',
  'claude-3-5-sonnet-20240620': 'anthropic.claude-3-5-sonnet-20240620-v1:0',
  // Claude 3
  'claude-3-opus-20240229': 'anthropic.claude-3-opus-20240229-v1:0',
  'claude-3-sonnet-20240229': 'anthropic.claude-3-sonnet-20240229-v1:0',
  'claude-3-haiku-20240307': 'anthropic.claude-3-haiku-20240307-v1:0',
  // Haiku 4.5 - use inference profile for on-demand throughput
  'claude-haiku-4-5-20251001': 'us.anthropic.claude-haiku-4-5-20251001-v1:0',
};

/**
 * Bedrock client wrapper that mimics Anthropic SDK interface
 */
export class BedrockClient {
  constructor(config = {}) {
    const { region = process.env.AWS_REGION || 'us-east-1' } = config;

    this.client = new BedrockRuntimeClient({ region });
    this.messages = {
      create: this.createMessage.bind(this)
    };
  }

  /**
   * Create a message using Bedrock (mimics anthropic.messages.create)
   */
  async createMessage({ model, max_tokens, system, messages, temperature, top_p, top_k, stop_sequences }) {
    // Map Anthropic model to Bedrock model ID
    const bedrockModelId = MODEL_MAP[model] || model;

    // Build request body in Bedrock format
    const requestBody = {
      anthropic_version: 'bedrock-2023-05-31',
      max_tokens: max_tokens || 4096,
      messages: messages.map(msg => ({
        role: msg.role,
        content: typeof msg.content === 'string'
          ? [{ type: 'text', text: msg.content }]
          : msg.content
      }))
    };

    // Add optional parameters
    if (system) requestBody.system = system;
    if (temperature !== undefined) requestBody.temperature = temperature;
    if (top_p !== undefined) requestBody.top_p = top_p;
    if (top_k !== undefined) requestBody.top_k = top_k;
    if (stop_sequences) requestBody.stop_sequences = stop_sequences;

    // Call Bedrock
    const command = new InvokeModelCommand({
      modelId: bedrockModelId,
      contentType: 'application/json',
      accept: 'application/json',
      body: JSON.stringify(requestBody)
    });

    try {
      const response = await this.client.send(command);
      const responseBody = JSON.parse(new TextDecoder().decode(response.body));

      // Transform Bedrock response to match Anthropic format
      return {
        id: responseBody.id || `msg_${Date.now()}`,
        type: 'message',
        role: 'assistant',
        content: responseBody.content,
        model: model,
        stop_reason: responseBody.stop_reason,
        usage: responseBody.usage,
        // Add bedrock-specific metadata
        _bedrockModelId: bedrockModelId
      };
    } catch (error) {
      // Transform Bedrock errors to match Anthropic error format
      throw new Error(`Bedrock API Error: ${error.message}`);
    }
  }
}

/**
 * Factory function to create client based on environment
 */
export async function createClaudeClient() {
  const useBedrock = process.env.USE_AWS_BEDROCK === 'true';

  if (useBedrock) {
    console.log('[Claude Client] Using AWS Bedrock');
    return new BedrockClient();
  } else {
    console.log('[Claude Client] Using Anthropic API directly');
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
}
