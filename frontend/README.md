# GramFunnels frontend

React + TypeScript + Vite single-page app for GramFunnels: the marketing landing pages, the user dashboard
(LinkedIn intent campaigns, Infinite Outreach, inbox, contact lists, AI SDR, billing, courses) and the admin
consoles. See the [root README](../README.md) for what the product does and how the pieces fit together.

## Layout

- `src/` – the SPA. Routes live in `src/App.tsx`; API base URL handling in `src/config/api.ts`; the Supabase
  client in `src/lib/supabase.ts`.
- `api/` – Vercel serverless functions: Stripe checkout sessions, trials and webhook, website analysis (Apify +
  OpenAI), blog post generation (Claude), and AI parsing / daily instance generation for internal tasks
  (the latter runs as a Vercel cron, see `vercel.json`).
- `api-dev-server.js` – a small Express server that mounts `api/` on port 3001 for local development; Vite proxies
  `/api` to it.
- `blogapp/` – a separate Next.js app for the SEO blog, served under `/blog` (see `blogapp/INDEXING_SETUP.md`).
- `migrations/`, `db/migrations/` – SQL for the tables this app owns (admin role, courses, calendar, internal
  tasks, blog). Run them in the Supabase SQL editor.

## Setup

```bash
cp .env.example .env     # fill in Supabase, backend URL, Stripe, AI keys
npm install
npm run dev              # Vite on :5173 + local API functions on :3001
```

The dashboard talks to the backend at `VITE_BACKEND_API_URL` / `VITE_MY_API_URL` (default
`http://localhost:3000/api`), so start [`../backend`](../backend/) as well.

Other scripts: `npm run build` (type-check + production build), `npm run lint`, `npm run preview`.

To make someone an admin, set `role = 'admin'` on their `user_profiles` row (see `migrations/add_admin_role.sql`).

The "OpenClaw guide" page links to `/mcp-server.js`; build it from `../backend/mcp-server` (`npm run bundle`) and
copy `dist/bundle.js` to `public/mcp-server.js` if you want that download to work.

Deployment was on Vercel: `vercel.json` rewrites `/blog` to the Next.js app, sends other paths to the SPA and
schedules the internal-tasks cron.
