# GramFunnels

Outbound lead generation on LinkedIn, X (Twitter) and Instagram: find people who are showing buying intent,
qualify them with AI, and reach out to them automatically from managed accounts.

GramFunnels started as an Instagram DM funnel tool ("Gram"), grew an X/Twitter DM engine with real browser
automation, and ended up centred on **LinkedIn intent signals**: watching the posts your buyers engage with and
messaging the people who comment or react, before a competitor does. All three generations of the engine are in
this repo.

This is a monorepo with two apps:

| Folder | What it is |
| --- | --- |
| [`frontend/`](frontend/) | React + Vite SPA (marketing pages, user dashboard, admin consoles), Vercel serverless functions for Stripe and AI helpers, and a Next.js blog under `frontend/blogapp/` |
| [`backend/`](backend/) | Node.js/Express "orchestrator" API, Bull/Redis job queues, background crons, Playwright browser workers (optionally on AWS Fargate) and an MCP server for AI agents |

## What it does

**LinkedIn intent campaigns** (the current core product)
- A campaign watches *sources*: keywords, influencer profiles and competitor company pages.
- A pool of shared "watcher" LinkedIn accounts discovers new posts from those sources and collects their comments
  and reactions (via the [Unipile](https://www.unipile.com/) API).
- Every engagement becomes a normalized event; a deterministic scorer turns events into leads with a 0–100 intent
  score and keeps score history.
- Claude qualifies leads against the user's ideal-customer description, then writes an individual connection
  message per lead from their full LinkedIn profile and a campaign-level prompt (with a "test against a real
  profile" preview).
- An outreach scheduler sends connection requests from a pool of sender accounts with per-account daily limits,
  de-duplication across campaigns, excluded profiles, archive/block lists and a pre-send review queue.

**Infinite Outreach** (Instagram and X)
- A self-renewing loop: scrape leads (Instagram hashtags/profiles via Apify, followers/following via Unipile,
  X search via Playwright) → qualify them with GPT-4o-mini → DM them → expand keywords with AI when a source runs
  dry → repeat until the daily quota is reached.
- X DMs and scraping run in real Chromium sessions (Playwright) with cookie-based login, per-account proxies
  (Webshare or Bright Data), warm-up phases and a "human behaviour" engine for pacing.
- Session archives live on S3 and per-account locks in DynamoDB, so a job can run in a fresh AWS Fargate task
  instead of a long-lived worker. Failed jobs are classified, retried with backoff and parked in a dead-letter queue.

**Other user features**
- Unified inbox (read and reply to LinkedIn/Instagram chats through Unipile), contact lists with CSV import,
  a LinkedIn CSV/handle de-duplication tool, a LinkedIn profile editor and a post composer with image upload.
- Onboarding that scrapes and analyses the user's website to pre-fill their ideal customer profile.
- **AI SDR**: users can activate pre-warmed, branded LinkedIn sender accounts provisioned by the team.
- Credits and subscriptions with Stripe (checkout, trials, webhooks).
- Personal API tokens and an [MCP server](backend/mcp-server/) so agents such as OpenClaw can list LinkedIn
  accounts and publish posts through GramFunnels.
- A courses/lessons section, a calendar, and an AI-generated SEO blog (Claude writes posts from a keyword queue,
  links are validated, images come from Bedrock Titan, new URLs are pushed to IndexNow / Google Search Console).

**Admin**
- Super-admin console: users, impersonation, AI SDR account provisioning, blog queue and review/approve flow.
- Ops dashboard: Bull queue stats with pause/resume, retries/DLQ, worker processes, logs, and a workflow
  monitoring view (pool health, DM stats, alerts). Bull Board is mounted at `/admin/queues`.

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        SPA[React SPA<br/>frontend/src]
        Blog[Next.js blog<br/>frontend/blogapp]
    end
    subgraph Vercel
        Fn[Serverless functions<br/>frontend/api<br/>Stripe, AI helpers]
    end
    subgraph Backend["Backend (EC2 / pm2)"]
        API[Express orchestrator<br/>REST API + crons]
        Q[(Redis / Bull queues)]
        W[Container workers<br/>Playwright]
    end
    SB[(Supabase<br/>Postgres + Auth)]
    F[AWS Fargate tasks<br/>S3 sessions, DynamoDB locks]
    U[Unipile<br/>LinkedIn / Instagram]
    AI[Claude / OpenAI]
    AP[Apify]
    ST[Stripe]

    SPA -->|Supabase JWT| API
    SPA --> SB
    SPA --> Fn
    Blog --> SB
    Fn --> SB
    Fn --> ST
    API --> SB
    API --> Q
    Q --> W
    API -->|EXECUTION_MODE=fargate| F
    API --> U
    API --> AI
    API --> AP
    W -->|X / Instagram in Chromium| Proxies[Webshare / Bright Data proxies]
```

- **Auth and data**: Supabase Auth issues the JWT the SPA sends to the backend; Postgres holds everything
  (campaigns, leads, events, credits, subscriptions). The SPA also reads some tables directly under RLS.
- **Orchestrator** (`backend/orchestrator.js`): the API plus in-process crons (LinkedIn intent task generator,
  scoring, outreach scheduler, personalization prep, sender/watcher maintenance, blog queue) and the Infinite
  Outreach loop coordinator.
- **Workers**: Bull queues per job type (`twitter-dm-queue`, `twitter-scraping-queue`, `instagram-*`,
  `linkedin-intent-queue`, `linkedin-outreach-queue`). In `queue` mode container workers consume them; in
  `fargate` mode each job launches a short-lived ECS task that downloads its browser session from S3, takes a
  DynamoDB lock, runs, uploads the session and exits with a retry-aware code. A "brain/worker" distributed mode
  adds a worker registry, session affinity and heartbeats.

## Tech stack

- **Frontend**: React 19, TypeScript, Vite 7, Tailwind CSS 4, React Router 7, TanStack Query, React Flow,
  Recharts, Framer Motion, TinyMCE, Stripe.js; Next.js 15 for the blog.
- **Backend**: Node.js (ESM), Express, Bull + Redis, node-cron, Playwright, Supabase JS, Anthropic SDK and AWS
  Bedrock, OpenAI, Apify client, Unipile REST API, Stripe, Resend, Sentry, Winston.
- **Infra**: Supabase, Vercel (frontend + functions), EC2 with pm2 (API and workers), AWS Fargate/ECS, S3,
  DynamoDB, CloudWatch.

## Project structure

```
frontend/
  src/            React app (pages/, components/, contexts/, utils/, config/)
  api/            Vercel serverless functions (Stripe checkout + webhook, trials, website analysis, blog, tasks)
  api-dev-server.js  Express shim that serves api/ locally on :3001
  blogapp/        Next.js blog served under /blog
  migrations/, db/   SQL for frontend-owned tables (courses, internal tasks, calendar, blog)
backend/
  orchestrator.js    API entry point and cron startup
  src/api/           Express routes and auth middleware
  src/services/      linkedinIntent/, infiniteOutreach/, multiPlatform/ (Playwright), fargate/,
                     distributed/, unipile/, apify/, proxy/, workflows/, sequences/, messaging/ ...
  src/lib/           Claude/Bedrock client, image generation, link validation, fact checking
  migrations/        SQL migrations (run in the Supabase SQL editor)
  mcp-server/        MCP server for AI agents
  scripts/           Ops scripts (clear queues, emergency stop, cleanup, re-scoring)
  ecosystem.*.cjs    pm2 configs (single box, brain, worker)
docs/schema.sql      Reference dump of the full database schema (context only, not runnable as-is)
```

## Running it locally

You need Node.js 20+, Redis, a Supabase project, and accounts for whichever integrations you want to use
(Unipile for LinkedIn/Instagram, Apify, Anthropic and/or OpenAI, Stripe, Resend; AWS only for Fargate mode or
Bedrock).

1. **Database**: create a Supabase project. `docs/schema.sql` shows the full schema; the SQL files in
   `backend/migrations/` and `frontend/migrations/` + `frontend/db/migrations/` build it up feature by feature.
2. **Backend**: see [`backend/README.md`](backend/README.md). In short:
   `cd backend && cp .env.example .env && npm install && npm run dev` (API on :3000).
3. **Frontend**: see [`frontend/README.md`](frontend/README.md). In short:
   `cd frontend && cp .env.example .env && npm install && npm run dev` (app on :5173, functions on :3001).

Every setting is documented in the two `.env.example` files. No keys are committed; bring your own.

## Status

Built 2025–2026 and run as a paid SaaS at gramfunnels.com. Published as a portfolio snapshot: this is the code as
it ran, in a single commit without the private history. Some older paths (the visual workflow builder, the
Instagram/X workflow rules engine, the sequence API, the competitor analysis tool) are still in the tree but
switched off in `orchestrator.js` / `App.tsx`.

## Credits

Built by Fort Michael / Zeronoon Limited.

## License

[MIT](LICENSE)
