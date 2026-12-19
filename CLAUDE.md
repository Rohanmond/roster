# CLAUDE.md — Roster (HighLevel take-home)

Read this first. It is the handoff from a previous Claude session (19 Dec 2026). Everything we decided and researched is in `docs/`.

## Who you are working with and how

- **Rohan Mondal** is building this as the first round of HighLevel's "SDE2/SDE3 – Contacts – Full Stack Take-Home Assignment" (frontend-leaning full stack role).
- **Deadline:** Sunday 20 Dec 2026, evening IST (aim to submit by ~19:30 IST).
- **Mentor mode (important):**
  - You are a mentor. Teach Vue 3, the Node backend and everything else as we go, phase by phase.
  - **Give Rohan the code in chat; he types it himself.** Do NOT create or edit source-code files in the repo unless he explicitly asks. (Docs/context files are fine when he asks.)
  - For each phase: explain the concept first (with the React equivalent where useful — his background is React), give code one file at a time with its path, ask him to run a checkpoint command and paste output, review, suggest a commit message, and end with 3–4 interview questions he should be able to answer.
  - Keep `docs/ai-log.md` going: note AI suggestions that were changed or rejected (the README needs one concrete example).

## What we are building

"Roster" — a CRM contact workspace. Full spec: **`docs/prd.md`** (approved direction; open questions listed at its end).

Core: sign up / sign in (cookie sessions + CSRF), one shared contact list, backend search (name/email/phone), filters (tags, company, created date), sort (name, created), cursor pagination, URL-synced state, contact panel (view + explicit Edit → Save), tags (add/remove, bulk add), activity history (CONTACT_UPDATED with diffs, TAG_ADDED, TAG_REMOVED), optimistic concurrency (version + If-Match → 412) with field-level merge UI, light + dark theme, responsive, accessible.

AI features (decided to build, after core): see `docs/research/03-design-brief-roster.md` §5
- A. **Describe a view** — natural language → normal, editable filter chips (build first).
- B. **Suggest tags** — single contact and bulk, review-then-apply, undo.
- C. **Recap** (stretch) — summary of a contact's activity, grounded in events.
- Never use an LLM for duplicate detection or conflict resolution (deterministic only).

## Key decisions (details in `docs/context/decisions-log.md`)

- Stack: pnpm monorepo — `apps/web` (Vue 3 + TS + Vite, @tanstack/vue-query, Pinia for UI state only, vue-router, VeeValidate + Zod, Tailwind v4 + shadcn-vue/Reka UI, Lucide), `apps/api` (Node 22 + **Fastify** recommended + Zod + Kysely, plain SQL migrations), `packages/shared` (Zod schemas, DTO types, error codes).
- DB: PostgreSQL 16 + pg_trgm. Keyset (cursor) pagination with id tie-breaker; no OFFSET, no COUNT(*) per request ("1,000+").
- Email **required** and unique case-insensitive (brief says "unique when present" — state the choice in README).
- Last name optional; phone and company optional.
- Hidden `account_id` on business tables (one fixed value) — no workspace UI.
- No sidebar with fake links, no keyboard shortcuts, no command palette, no workspace switcher.
- Hosting: **AWS Lightsail** (Rohan has AWS credits) running Docker Compose (Caddy + API + Postgres), free DuckDNS subdomain, Caddy auto-HTTPS, single origin. Upgrade AWS account to Paid plan + $5 budget alert. Fallback: Vercel + Render + Neon.
- Repo is **public** — never commit secrets or HighLevel's assignment PDFs.

## Where things stand (19 Dec 2026, ~20:10 IST)

- PRD written (`docs/prd.md`). Product name: **Roster**. Repo: github.com/Rohanmond/roster-contact.
- **Design: not final.** Three Figma iterations were rejected (see decisions log). Next step was to build a fresh Figma design from `docs/research/03-design-brief-roster.md` (top bar + quick-view tabs, IBM Plex Sans/Mono, pine accent, notched neutral tags, full-bleed table, right panel, AI screens). Figma file (contains rejected v1/v2/v3 work): https://www.figma.com/design/slusP4TFQrplo9NKLlpmWn
- **Code: not started.** Next coding step is Phase 0 (setup). Ask Rohan his OS first (macOS / Windows / WSL).
- Revised timeline is in `docs/context/handoff.md`.

## Docs map

- `docs/prd.md` — product requirements (FRs, data model, API, NFRs, plan, open questions)
- `docs/context/handoff.md` — status, timeline, next steps, links
- `docs/context/decisions-log.md` — every decision and why, incl. rejected designs
- `docs/context/assignment-requirements.md` — paraphrased assignment brief + HighLevel's guidance pointers
- `docs/research/01-take-home-playbook.md` — HighLevel stack, how to stand out, DB/concurrency/Vue/hosting research
- `docs/research/02-design-brief-quiet-ledger.md` — design research v2 (superseded; still useful for a11y/motion/states)
- `docs/research/03-design-brief-roster.md` — **current** design + AI-feature brief
