# GramFunnels LinkedIn MCP Server

Model Context Protocol (MCP) server for publishing LinkedIn posts via GramFunnels. Designed for use with OpenClaw and other AI agents.

## Installation

1. **Build the server** (from this folder):

```bash
npm install
npm run bundle   # writes dist/bundle.js, a single self-contained file
```

   The dashboard's "OpenClaw guide" page offers this bundle as a download at `/mcp-server.js`;
   copy `dist/bundle.js` to `frontend/public/mcp-server.js` if you want that link to work.

2. **Get an API token** from the GramFunnels dashboard: Settings → API Tokens → Generate New Token
   (shown only once).

3. **Add it to your MCP client config** (OpenClaw: `~/.openclaw/config.json`):

```json
{
  "mcpServers": {
    "gramfunnels": {
      "command": "node",
      "args": ["/path/to/bundle.js"],
      "env": {
        "GRAMFUNNELS_API_TOKEN": "gf_your_token_here",
        "GRAMFUNNELS_API_URL": "https://your-backend.example.com"
      }
    }
  }
}
```

4. **Restart your MCP client**

## Usage Examples

### Ask OpenClaw to list your LinkedIn accounts:

```
User: List my LinkedIn accounts
```

### Schedule a LinkedIn post:

```
User: Post to LinkedIn tomorrow at 9am: "Excited to announce our new product launch! 🚀"
```

### Post immediately:

```
User: Post this to my LinkedIn right now: "Just finished an amazing project! #productivity"
```

## Available Tools

### `list_linkedin_accounts`

Lists all LinkedIn accounts connected to your GramFunnels account.

**Returns:**
- Account username
- Account ID (needed for posting)
- Account status

### `publish_linkedin_post`

Publishes a post to LinkedIn immediately.

**Parameters:**
- `account_id` (required): UUID of the LinkedIn account
- `text` (required): Post content (max 3000 characters)
- `mentions` (optional): Array of user mentions
- `external_link` (optional): External link to include

**Example:**
```json
{
  "account_id": "123e4567-e89b-12d3-a456-426614174000",
  "text": "Excited to share our new product! 🚀 #innovation #tech",
  "external_link": "https://example.com/product"
}
```

## Configuration

### Environment Variables

- `GRAMFUNNELS_API_TOKEN` (required): Your GramFunnels API token
- `GRAMFUNNELS_API_URL` (optional): API base URL (defaults to http://localhost:3000)

## Troubleshooting

### "No token provided" error

Make sure you've set the `GRAMFUNNELS_API_TOKEN` environment variable in your OpenClaw config.

### "Account not found" error

1. Check that you've connected a LinkedIn account in GramFunnels dashboard
2. Use `list_linkedin_accounts` to get the correct account ID
3. Make sure the account status is "active"

### "Invalid token" error

Your API token may have expired or been revoked. Generate a new token in GramFunnels dashboard.

## Support

Part of the GramFunnels monorepo — see the root `README.md`.

## License

MIT
