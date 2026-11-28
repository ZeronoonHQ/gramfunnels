# LinkedIn Intent Tracking System

A complete backend system for tracking LinkedIn engagement (comments, reactions) to identify intent signals and qualify leads.

## Overview

This system uses shared "watcher" accounts to monitor LinkedIn posts from various sources (keywords, influencer profiles, company pages), normalizes all activity into events, and scores leads based on engagement patterns.

## Architecture

### Core Principles

1. **Watcher Account Pool**: Shared backend LinkedIn accounts (NOT user accounts) for monitoring
2. **Event Normalization**: All activity (posts, comments, reactions) unified into single event model
3. **Separation of Concerns**: Data collection separated from intent scoring
4. **Cron-based Polling**: Periodic checks with configurable frequencies
5. **Bull Queues**: Heavy processing through Redis queues

### Components

```
/src/services/linkedinIntent/
├── index.js                    # Entry point, exports all services
├── client.js                   # Unipile API wrapper for LinkedIn
├── config.js                   # Constants and configuration
├── /jobs/                      # Cron jobs
│   ├── taskGeneratorCron.js    # Creates tasks every 5 min
│   ├── intentScoringCron.js    # Processes events every 10 min
│   └── watcherMaintenanceCron.js # Pool maintenance every hour
├── /services/                  # Core business logic
│   ├── watcherAccountPool.js   # Runtime account selection
│   ├── postDiscoveryService.js # Discovers posts from sources
│   ├── engagementCollectionService.js # Collects comments/reactions
│   └── intentScoringService.js # Calculates intent scores
├── /workers/                   # Bull queue workers
│   └── intentQueueWorker.js    # Executes tasks with concurrency
└── /utils/                     # Helper utilities
    ├── scoreCalculator.js      # Intent scoring algorithm
    ├── deduplication.js        # Idempotent inserts
    ├── rateLimiter.js          # Rate limit management
    └── unipileHelper.js        # Unipile response normalization
```

## Database Schema

8 tables (all prefixed with `linkedin_intent_`):

1. **watcher_accounts** - Shared monitoring accounts with rate limiting
2. **campaigns** - User-created monitoring campaigns
3. **campaign_sources** - What to monitor (keywords, profiles, companies)
4. **tracked_posts** - Posts being monitored
5. **events** - Normalized engagement events (comments + reactions)
6. **leads** - Qualified leads with intent scores
7. **score_history** - Historical score changes
8. **job_executions** - Background task tracking

**Migration**: `/migrations/20260127000001_create_linkedin_intent_system.sql`

## Task-Based Execution

### How It Works

1. **Cron Job** (`taskGeneratorCron.js`) runs every 5 minutes
2. Scans active campaigns and due posts
3. Creates tasks and enqueues to Bull (`linkedin-intent-queue`)
4. **Queue Worker** (`intentQueueWorker.js`) picks tasks
5. Worker selects watcher account **at runtime** (no binding)
6. Executes task (post discovery or engagement collection)
7. Results stored in database
8. Another cron (`intentScoringCron.js`) processes events and calculates scores

### Task Types

- **post_discovery**: Discover new posts from sources
- **engagement_collection**: Collect comments/reactions from posts
- **intent_scoring**: Calculate lead scores (direct processing, no queue)

## Intent Scoring Algorithm

Deterministic, transparent scoring (0-100):

1. **Base Points**:
   - Comment: 10 points
   - Reactions: 2-5 points (like=2, insightful=5)
   - Long comments (>100 chars): +5 bonus

2. **Frequency Boost**:
   - 3+ engagements: Multiply base by 1.5x

3. **Recency Decay**:
   - Apply: `0.9^days_since_last_engagement`

4. **Normalize**: Cap at 100

**Example Scores**:
- 1 like = 2/100 (low intent)
- 2 comments + 3 likes = 26/100 (medium intent)
- 4 comments + 2 insightful reactions + frequency boost = 77/100 (high intent)

## API Routes

Base path: `/api/linkedin-intent`

### Campaign Management
- `POST /campaigns` - Create campaign
- `GET /campaigns` - List campaigns
- `GET /campaigns/:id` - Get campaign details
- `PATCH /campaigns/:id` - Update campaign
- `DELETE /campaigns/:id` - Delete campaign
- `POST /campaigns/:id/start` - Start monitoring
- `POST /campaigns/:id/pause` - Pause monitoring
- `POST /campaigns/:id/resume` - Resume monitoring

### Source Management
- `POST /campaigns/:id/sources` - Add source
- `GET /campaigns/:id/sources` - List sources
- `PATCH /campaigns/:campaignId/sources/:sourceId` - Update source
- `DELETE /campaigns/:campaignId/sources/:sourceId` - Delete source

### Leads
- `GET /campaigns/:id/leads` - List leads (with filters)
- `GET /leads/:id` - Get lead details with events
- `PATCH /leads/:id` - Update lead status

### Analytics
- `GET /campaigns/:id/analytics` - Get campaign analytics

### Admin (Watcher Accounts)
- `GET /admin/watcher-accounts` - List watcher accounts
- `POST /admin/watcher-accounts` - Create watcher account
- `PATCH /admin/watcher-accounts/:id` - Update account status

## Configuration

Edit `config.js` to customize:

- Check frequencies (15-240 minutes)
- Scoring weights (comment, reaction points)
- Rate limits (searches, profile views per day)
- Health thresholds
- Batch sizes

## Usage

### 1. Add Watcher Accounts

```bash
curl -X POST http://localhost:3000/api/linkedin-intent/admin/watcher-accounts \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "account_name": "Watcher 1",
    "unipile_account_id": "unipile_acc_123",
    "daily_search_limit": 50,
    "daily_profile_view_limit": 100,
    "daily_post_fetch_limit": 200
  }'
```

### 2. Create Campaign

```bash
curl -X POST http://localhost:3000/api/linkedin-intent/campaigns \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "SaaS Founders Campaign",
    "check_frequency_minutes": 60,
    "scoring_threshold": 50,
    "auto_add_to_lead_list": true,
    "target_lead_list_id": "lead_list_uuid"
  }'
```

### 3. Add Sources

```bash
# Keyword source
curl -X POST http://localhost:3000/api/linkedin-intent/campaigns/CAMPAIGN_ID/sources \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "source_type": "keyword",
    "source_value": "SaaS growth"
  }'

# Influencer profile
curl -X POST http://localhost:3000/api/linkedin-intent/campaigns/CAMPAIGN_ID/sources \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "source_type": "influencer_profile",
    "source_value": "https://linkedin.com/in/influencer-name"
  }'

# Company page
curl -X POST http://localhost:3000/api/linkedin-intent/campaigns/CAMPAIGN_ID/sources \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "source_type": "company_page",
    "source_value": "company-slug"
  }'
```

### 4. Start Campaign

```bash
curl -X POST http://localhost:3000/api/linkedin-intent/campaigns/CAMPAIGN_ID/start \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### 5. Monitor

- **Bull Board**: `http://localhost:3000/admin/queues`
- **Logs**: Check console for cron job execution
- **Database**: Query `linkedin_intent_*` tables directly

## Monitoring

### Health Check

```javascript
import { getServiceHealth } from './src/services/linkedinIntent/index.js';

const health = await getServiceHealth();
console.log(health);
```

### Pool Statistics

```javascript
import { watcherAccountPool } from './src/services/linkedinIntent/index.js';

const stats = await watcherAccountPool.getPoolStats();
console.log(stats);
```

## Rate Limiting

### Watcher Account Limits (Conservative)

- Searches: 50/day
- Profile views: 100/day
- Post fetches: 200/day

Counters reset at UTC midnight. Accounts automatically cooldown on rate limit errors.

### Account Health

- Health score: 0-100 (starts at 100)
- -5 points per error
- Gradual recovery: +5 points per day without errors
- Accounts below 70 health not selected
- Accounts with 5+ consecutive errors marked as ERROR status

## Troubleshooting

### No tasks being generated

1. Check if campaigns are active: `SELECT * FROM linkedin_intent_campaigns WHERE status = 'active'`
2. Check if sources exist: `SELECT * FROM linkedin_intent_campaign_sources WHERE is_active = true`
3. Check next_check_at: `SELECT id, name, next_check_at FROM linkedin_intent_campaigns`

### No watcher accounts available

1. Check account status: `SELECT * FROM linkedin_intent_watcher_accounts`
2. Check daily limits: Look at `*_count_today` columns
3. Check cooldowns: Look at `cooldown_until` and `next_available_at`
4. Reset manually if needed: `UPDATE linkedin_intent_watcher_accounts SET search_count_today = 0, ...`

### Events not being processed

1. Check for unprocessed events: `SELECT COUNT(*) FROM linkedin_intent_events WHERE is_processed = false`
2. Check intent scoring cron logs
3. Manually trigger: `import { intentScoringService } from './src/services/linkedinIntent/index.js'; await intentScoringService.processUnprocessedEvents(campaignId)`

### Low scores

1. Review scoring weights in campaign: `SELECT scoring_weights FROM linkedin_intent_campaigns WHERE id = 'xxx'`
2. Check engagement breakdown: `SELECT * FROM v_linkedin_intent_lead_engagement`
3. Adjust weights: `PATCH /api/linkedin-intent/campaigns/:id` with new `scoring_weights`

## Development

### Run Locally

```bash
# Start Redis
redis-server

# Start orchestrator (includes LinkedIn Intent)
npm start

# Or run just the worker
node src/services/linkedinIntent/workers/intentQueueWorker.js
```

### Testing

```bash
# Create test campaign and sources via API
# Monitor Bull Board: http://localhost:3000/admin/queues
# Check cron job logs in console
# Query database to verify data collection
```

## Production Checklist

- [ ] Run migration: `20260127000001_create_linkedin_intent_system.sql`
- [ ] Add at least 2 watcher accounts (for redundancy)
- [ ] Verify Unipile API key in `.env`
- [ ] Set up Redis if not already running
- [ ] Monitor Bull Board for failed jobs
- [ ] Set up alerts for watcher account health
- [ ] Configure Sentry for error tracking

## Future Enhancements

- [ ] AI-powered lead enrichment
- [ ] Sentiment analysis on comments
- [ ] Engagement trend analysis
- [ ] Notification system for high-intent leads
- [ ] Integration with CRM systems
- [ ] Custom scoring formulas per campaign
- [ ] Lead export functionality

## Support

For issues or questions:
- Check logs: `journalctl -u gramfunnels-backend -f`
- Query job executions: `SELECT * FROM linkedin_intent_job_executions ORDER BY created_at DESC LIMIT 20`
- Check Sentry: https://sentry.io
- Review Bull Board: http://localhost:3000/admin/queues
