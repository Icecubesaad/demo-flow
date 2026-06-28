# DemoFlow

DemoFlow is a **web app that generates cinematic product demo videos from a URL + natural-language flow description**.

It runs as a single Next.js application (frontend + backend API) with an in-process worker that executes browser automation jobs and renders video output.

---

## What this application does

At a high level, DemoFlow:

1. accepts a user prompt ("show this workflow on this site"),
2. plans and executes browser actions with Playwright,
3. records the flow,
4. renders a polished video with Remotion,
5. stores/serves the output and job status.

Core product surfaces in this repo:

- marketing pages (`/`, `/pricing`, etc.)
- auth pages (`/login`, `/signup`, `/reset`)
- dashboard pages (`/dashboard`, `/dashboard/new`, `/dashboard/jobs/[id]`)
- API routes under `src/app/api/*` for job creation, status, download, webhooks, etc.

---

## Scope (important for other AI agents)

### In scope

This codebase is focused on:

- browser-driven demo generation for standard websites/SaaS dashboards,
- authenticated and unauthenticated flows (with Supabase auth/session handling),
- background job processing with status persistence,
- cinematic post-processing/rendering pipeline,
- usage/quota tracking + billing/webhook hooks.

### Out of scope / known non-goals (beta reliability boundaries)

This repo is **not** promising robust support for:

- CAPTCHA / aggressive anti-bot websites,
- heavily fingerprinted flows,
- canvas-first apps (Figma-like editors, games, complex whiteboards),
- complex cross-origin iframe-heavy interactions,
- desktop/native automation outside the browser.

When these appear, failure diagnostics are expected behavior.

---

## Architecture in one view

```text
Next.js app (UI + API)
  ├─ API routes enqueue jobs in Supabase (`jobs` table)
  ├─ instrumentation hook starts in-process worker
  ├─ worker polls/claims pending jobs
  ├─ V2 runtime loop executes browser actions (Playwright)
  ├─ recording + events -> Remotion render pipeline
  └─ final video uploaded to R2-compatible storage
```

Key files:

- `src/app/api/generate/route.ts` — enqueue job requests
- `src/instrumentation.ts` — starts worker on server boot
- `src/lib/job-worker.ts` — polling/claiming worker loop
- `src/lib/run-job.ts` — end-to-end pipeline orchestration
- `src/lib/v2/runtime-loop.ts` — V2 micro-action execution loop
- `src/lib/render.ts` — Remotion + ffmpeg render/upload flow
- `supabase/schema.sql` — DB schema used by auth/jobs/usage

---

## Runtime model

- **Single app process** handles UI + API.
- **In-process worker** handles pending jobs asynchronously.
- Worker claims jobs from Supabase with an atomic status update guard.
- Local filesystem artifacts are used during execution (`videos/`, `public/jobs/`) then cleaned up.

Note: current worker design is primarily tuned for single-instance behavior; horizontal scaling needs stronger queue/locking primitives.

---

## Tech stack

- Next.js 16 (App Router)
- React 19 + TypeScript
- Supabase (Auth + Postgres)
- Playwright (browser automation/recording)
- Remotion + ffmpeg (video rendering/post-processing)
- Cloudflare R2 (or S3-compatible storage) for final video assets

---

## Environment dependencies

This app requires external services to fully function:

- Supabase (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`)
- R2/S3-compatible storage (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, etc.)
- LLM provider (`OPENAI_API_KEY` or `OPENROUTER_API_KEY`)

Optional integrations exist (billing/webhooks/mail/safe-browsing/etc.).

If Supabase is not reachable, expect `fetch failed` errors in login, middleware, and worker polling.

---

## Local development

From repo root:

```bash
npm install
npm run dev
```

Then open `http://localhost:3000` (or next available port).

Important:

- frontend and backend are the same Next.js process,
- API routes are served by the same dev server,
- worker starts automatically unless `DEMOFLOW_DISABLE_WORKER=1`.

Useful scripts:

- `npm run dev` — dev server
- `npm run build` — production build
- `npm run start` — start production server
- `npm run lint` — lint
- `npm run typecheck` — TypeScript check

---

## Current product maturity

This repo contains an evolving **V2 beta runtime**. It is substantially more robust than basic scripted replay, but still has active stabilization work and documented beta-surface gaps.

Treat it as a serious MVP/beta system, not a finished "supports everything" automation platform.

---

## Guidance for AI agents editing this repo

- Prefer **surgical changes** over broad refactors.
- Respect existing pipeline phases: enqueue -> worker claim -> run loop -> render -> finalize.
- Do not assume all websites are automatable; preserve explicit failure paths.
- Keep auth/storage/LLM dependencies configurable via env vars.
- If changing API behavior, verify corresponding dashboard polling/status/download flows.
- If changing runtime or renderer behavior, validate both job progression and final artifact generation.

If unsure where to start, inspect `src/lib/run-job.ts` first; it is the best entry point for end-to-end behavior.
