#!/usr/bin/env node

/**
 * GramFunnels LinkedIn MCP Server
 *
 * Model Context Protocol server for LinkedIn post publishing via GramFunnels.
 * Designed for use with OpenClaw and other AI agents.
 *
 * Configuration:
 *   GRAMFUNNELS_API_TOKEN: Your GramFunnels API token (required)
 *   GRAMFUNNELS_API_URL: API base URL (optional, defaults to http://localhost:3000)
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

// Tool schemas
const PublishLinkedInPostSchema = z.object({
  account_id: z.string().uuid().describe("UUID of the LinkedIn account to post from"),
  text: z.string().max(3000).describe("The post content (max 3000 characters)"),
  mentions: z.array(z.object({
    name: z.string(),
    profile_id: z.string(),
    is_company: z.boolean().optional()
  })).optional().describe("Array of user mentions"),
  external_link: z.string().url().optional().describe("External link to include (shows a preview card)"),
  image_url: z.string().url().optional().describe("URL of an image to attach to the post"),
});

const ListLinkedInAccountsSchema = z.object({});

// Server configuration
const API_BASE_URL = process.env.GRAMFUNNELS_API_URL || 'http://localhost:3000';
const API_TOKEN = process.env.GRAMFUNNELS_API_TOKEN;

if (!API_TOKEN) {
  console.error("Error: GRAMFUNNELS_API_TOKEN environment variable is required");
  console.error("Please set your GramFunnels API token:");
  console.error("  export GRAMFUNNELS_API_TOKEN=gf_your_token_here");
  process.exit(1);
}

// Helper function to call GramFunnels API
async function callGramFunnelsAPI(endpoint: string, options: RequestInit = {}) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      'Authorization': `Bearer ${API_TOKEN}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(error.error || error.details || `API request failed: ${response.status}`);
  }

  return response.json();
}

// Create MCP server
const server = new Server(
  {
    name: "gramfunnels-linkedin",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// List available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "publish_linkedin_post",
        description: "Publish a LinkedIn post immediately to the user's account. Use this when the user wants to share content on LinkedIn. The post will be published instantly.",
        inputSchema: {
          type: "object",
          properties: {
            account_id: {
              type: "string",
              description: "UUID of the LinkedIn account (use list_linkedin_accounts to get available accounts)"
            },
            text: {
              type: "string",
              description: "The post content (max 3000 characters). Can include hashtags, mentions, and emojis."
            },
            mentions: {
              type: "array",
              description: "Optional array of user mentions in the post",
              items: {
                type: "object",
                properties: {
                  name: { type: "string", description: "Display name of the person/company" },
                  profile_id: { type: "string", description: "LinkedIn profile ID or URL" },
                  is_company: { type: "boolean", description: "True if mentioning a company page" }
                },
                required: ["name", "profile_id"]
              }
            },
            external_link: {
              type: "string",
              description: "Optional external link to include in the post (will show a preview card)"
            },
            image_url: {
              type: "string",
              description: "Optional URL of an image to attach to the post"
            }
          },
          required: ["account_id", "text"]
        }
      },
      {
        name: "list_linkedin_accounts",
        description: "List all LinkedIn accounts connected to the user's GramFunnels account. Use this first to get account IDs before publishing.",
        inputSchema: {
          type: "object",
          properties: {}
        }
      }
    ]
  };
});

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  try {
    if (request.params.name === "publish_linkedin_post") {
      const args = PublishLinkedInPostSchema.parse(request.params.arguments);

      const result = await callGramFunnelsAPI('/api/external/linkedin/publish', {
        method: 'POST',
        body: JSON.stringify(args),
      });

      return {
        content: [
          {
            type: "text",
            text: `✅ LinkedIn post published successfully!\n\nPost ID: ${result.post_id}\nPublished at: ${result.published_at}\n\nYour post is now live on LinkedIn!`
          }
        ]
      };
    }

    if (request.params.name === "list_linkedin_accounts") {
      const result = await callGramFunnelsAPI('/api/external/linkedin/accounts');

      if (!result.accounts || result.accounts.length === 0) {
        return {
          content: [
            {
              type: "text",
              text: `📋 No LinkedIn accounts found.\n\nPlease connect a LinkedIn account in your GramFunnels dashboard first.`
            }
          ]
        };
      }

      const accountList = result.accounts.map((acc: any) => {
        const status = acc.status === 'active' ? '✅' : '❌';
        return `${status} ${acc.username || 'Unknown'}\n   ID: ${acc.id}\n   Status: ${acc.status}`;
      }).join('\n\n');

      return {
        content: [
          {
            type: "text",
            text: `📋 Your LinkedIn Accounts (${result.accounts.length}):\n\n${accountList}\n\nUse the account ID when publishing posts.`
          }
        ]
      };
    }

    throw new Error(`Unknown tool: ${request.params.name}`);

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      content: [
        {
          type: "text",
          text: `❌ Error: ${errorMessage}`
        }
      ],
      isError: true,
    };
  }
});

// Start server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("GramFunnels LinkedIn MCP server running on stdio");
  console.error(`API Base URL: ${API_BASE_URL}`);
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
