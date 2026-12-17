# coldchain-checkins

Monthly performance check-in tool for a 20-member cold-chain logistics team, built with React, TypeScript, Tailwind CSS, Supabase, and Google Gemini.

**Live App:** https://coldchain-checkins.vercel.app

## Overview

- **Manager View (`/manager`)**: Review cycle selector (`2026-09` to `2026-12`), team KPI strip (team size, reviewed count, pending reviews, monthly average), status/department/search filters, 1–5 scoring across **Output Quality**, **Attendance**, and **Teamwork**, upsert persistence to Supabase, and an **AI Bias & Clarity Co-Pilot** (`Refine & Check Alignment`) that flags score-to-comment mismatches and rewrites rough notes into SBI-style feedback.
- **Employee View (`/employee`)**: Career and per-dimension score averages, latest-vs-previous month trend delta, vertical monthly feedback timeline, and an **AI Growth Trajectory & Next-Month Focus** coaching panel cached in Supabase (`reviews.ai_summary`).

## Demo Credentials

Use the **One-Click Demo Access** buttons on the login screen or enter any employee code:

| Role | Code | Name | Notes |
| --- | --- | --- | --- |
| Manager | `CG-MGR-01` | Vikramaditya Singh | Full 20-member roster & review submission |
| Employee | `CG-EMP-01` | Aarav Sharma | 4 monthly reviews (`2026-09` to `2026-12`) |
| Employee | `CG-EMP-02` | Priya Nair | 3 monthly reviews (`2026-09` to `2026-11`) |
| Employee (Empty State) | `CG-EMP-18` | Tanvi Deshpande | 0 reviews (demonstrates empty timeline state) |

All 21 team members (`CG-MGR-01` and `CG-EMP-01` through `CG-EMP-20`) are also browsable via the **Browse all 21 team members** quick-pick on the login page.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide React
- **Database**: Supabase (PostgreSQL via `@supabase/supabase-js`)
- **AI Serverless Proxy**: Vercel Serverless Function (`api/ai.ts`) calling Google Gemini REST API (`gemini-3.5-flash-lite`) with JSON schema output, automatic retry on transient spikes, a `GET /api/ai` health check, and Vite dev middleware for local `/api/ai` execution

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create `.env` from `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Fill in:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` (or `VITE_SUPABASE_ANON_KEY`)
   - `GEMINI_API_KEY` (kept server-side in `api/ai.ts` / Vite dev middleware)
3. Run `supabase/schema_and_seed.sql` in the Supabase SQL Editor to create `public.users` and `public.reviews` and seed 21 users + 12 historical/current reviews.
4. Start the local dev server:
   ```bash
   npm run dev
   ```

## Deployment (Vercel)

Deploy the repository root with Vercel (`vercel.json` handles Vite build settings and SPA fallback rewrites) and configure these Environment Variables:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY` (or `VITE_SUPABASE_ANON_KEY`)
- `GEMINI_API_KEY`

Verify the serverless AI endpoint after deployment at `GET /api/ai`.
