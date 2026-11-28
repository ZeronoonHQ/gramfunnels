# GramFunnels backend

Node.js/Express API and job system for GramFunnels: LinkedIn intent tracking and outreach, the Infinite Outreach
loop for Instagram and X, Playwright browser workers (locally, on pm2 workers, or one AWS Fargate task per job),
billing, admin and the AI blog pipeline. See the [root README](../README.md) for the product overview and
architecture diagram.

## Layout

- `orchestrator.js` – API entry point; mounts the routes in `src/api/routes/` and starts the crons.
- `src/services/linkedinIntent/` – watcher/sender account pools, post discovery, engagement collection, intent
  scoring, AI qualification and personalization, outreach scheduling (has its own [README](src/services/linkedinIntent/README.md)).
- `src/services/infiniteOutreach/` – the scrape → qualify → DM → expand loop, quotas and credit guard.
- `src/services/multiPlatform/` – job router, Playwright X/Twitter DM + scraping workers, proxy manager,
  warm-up and human-behaviour pacing (`containerWorker.js` is the queue consumer).
- `src/services/fargate/` – ECS task launcher, task runner, S3 session manager, DynamoDB lock coordinator, error
  classifier and retry orchestrator.
- `src/services/distributed/` – brain/worker registry, session affinity and heartbeats.
- `src/services/unipile/`, `apify/`, `proxy/` – third-party clients.
- `migrations/` – SQL migrations, applied in order in the Supabase SQL editor (`../docs/schema.sql` is the
  resulting schema for reference).
- `mcp-server/` – MCP server that lets AI agents post to LinkedIn through the external API (`/api/external/linkedin`).
- `scripts/` – ops helpers: `clear-queue.js`, `emergency-stop.js`, `cleanup-jobs.js`, `clear-campaigns.js`,
  `recalculate-scores.js`, `trigger-intent-scoring.js`, `check-workflows.js`, `setup-redis-ubuntu.sh`.
  Run them from this folder, e.g. `node scripts/clear-queue.js`.

## Setup

Requirements: Node.js 20+, Redis, a Supabase project with the migrations applied. Playwright's Chromium is only
needed for the X/Instagram browser workers (`npx playwright install chromium`).

```bash
cp .env.example .env   # Supabase, Redis and ENCRYPTION_KEY are the minimum
npm install
npm run dev            # orchestrator with nodemon on :3000
```

- `npm run worker` starts the Playwright container worker; `npm run message-worker` the message scheduler.
  `npm run start:all-legacy` runs all three together.
- Production ran under pm2: `ecosystem.config.cjs` (everything on one box), or `ecosystem.brain.config.cjs` +
  `ecosystem.worker.config.cjs` for the split brain/worker setup with `DISTRIBUTED_MODE=true`.
- `EXECUTION_MODE=fargate` sends browser jobs to ECS instead of local workers; it needs the AWS variables in
  `.env.example` (cluster, task definitions, subnets, security groups, S3 session bucket, DynamoDB lock table).
  The `Dockerfile` builds a Playwright-ready Node image that starts the orchestrator.
- Admin endpoints (`/api/admin/*`) require `role = 'admin'` on the user's `user_profiles` row or an email listed in `ADMIN_EMAILS`.
