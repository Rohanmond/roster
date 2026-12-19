# PRD — CRM Contact Workspace

Dec 19, 2026 · Rohan Mondal

> Source of truth: this file. The original was a Claude Doc (https://claude.ai/artifact/MWU4n1MTTVAxuF53kTSYzv), exported here on 19 Dec 2026.

## Overview

We are building a full-stack Contacts app for HighLevel’s SDE2/SDE3 take-home. It lets a signed-in user browse, search, filter, sort and page through contacts, view and edit one contact, manage its tags (including bulk tagging), see its activity, and edit safely when another user changes the same contact. Submission is due Sunday 20 Dec 2026, evening IST: a GitHub repo, a README and a live URL.

**How it will be judged.** HighLevel’s guidance puts frontend quality first: polished and consistent UI, component architecture, state management, responsive layout, accessibility, and loading, error and edge states. Backend correctness comes next (APIs, validation, data integrity, concurrency), then meaningful tests. Reviewers also expect the candidate to explain and defend every decision.

**Success criteria**

- Every requirement in the brief works end to end on the deployed URL.
- Two signed-in users editing the same contact never silently overwrite each other; conflicts are shown and resolved field by field.
- Search, filter, sort and pagination run on the backend, designed for millions of contacts (indexes plus cursor pagination) and measured on a large seed.
- The README covers decisions, data model, concurrency approach, scale plan and AI usage.
- Rohan can explain and extend every line, because he types the code himself with mentoring.

**Working name:** to be decided (see Open questions).

## Users and key scenarios

One kind of user: a team member who manages a shared contact list. Everyone signed in sees the same contacts. The second audience is the HighLevel reviewer, who will click through the app, try to break it, and read the code and README.

1. **Find a contact.** Type part of a name, email or phone; narrow by tag, company or created date; sort by name or newest; page forward and back. Refreshing or sharing the URL restores the exact view.
2. **Review a contact.** Open it beside the list; see all fields, tags and recent activity.
3. **Correct a contact.** Edit fields, see validation errors next to each field, save once. A duplicate email is rejected with a clear message.
4. **Tag contacts.** Add or remove a tag on one contact; select many contacts and add a tag to all of them at once.
5. **Edit at the same time as a colleague.** Dana and Rohan open Maya Patel. Dana saves first. When Rohan saves, the app tells him Dana changed the contact, keeps his draft, merges fields only one of them changed, and asks him to choose only where both changed the same field.
6. **Reviewer test pass.** Two browsers (one incognito) signed in as two demo users; duplicate emails in mixed case; double-clicking Save; refresh mid-edit; mobile width; keyboard-only navigation; dark mode.

## Scope

**In scope**

- Sign up, sign in, sign out with a session cookie and CSRF protection; two seeded demo users.
- Contact list with backend search, filters (tags, company, created date range), sort (name, created date) and cursor pagination.
- Contact detail and edit (first name, last name, email, phone, company); created and updated dates shown read-only.
- Tags: view, add, remove on one contact; bulk-add one tag to selected contacts; create a new tag while adding.
- Activity history per contact: CONTACT\_UPDATED (with field changes), TAG\_ADDED, TAG\_REMOVED.
- Concurrent edit detection (version check) and field-level conflict resolution.
- Email required and unique, case-insensitive.
- Light and dark theme; responsive down to 360px; WCAG 2.2 AA basics.
- Seed data: \~5,000 demo contacts, plus an optional 1,000,000-row local seed to prove index design.
- Tests, CI, deployment, README, demo video.

**Out of scope** (stated in the README)

- Creating and deleting contacts, import/export, merging duplicates.
- Workspaces, teams, roles, invitations; password reset; email verification; social login.
- Real-time push updates (conflicts are caught on save and on window focus instead).
- Keyboard shortcuts and a command palette.
- Custom fields, saved views, internationalisation.

**Stretch** (only if every in-scope item is done)

- AI natural-language filter (“VIPs at Acme added this month” becomes normal URL filters).
- Bulk remove tag.

## Functional requirements

Each requirement has an ID we will use in commits, tests and the README.

| ID | Requirement | Acceptance criteria |
| --- | --- | --- |
| FR-1 | Sign up | Name, email, password (10+ chars). Email unique, case-insensitive. Success signs the user in. Errors show next to fields. |
| FR-2 | Sign in / sign out | Wrong credentials show one generic message. Session cookie is HttpOnly, Secure, SameSite=Lax, 7-day expiry, new session ID on every sign-in. Sign out ends the session server-side. |
| FR-3 | Protected app | Signed-out users are sent to sign-in and returned to the page they asked for. Any 401 from the API does the same. |
| FR-4 | CSRF | Every request that changes data needs a valid CSRF token header and an allowed Origin; otherwise 403. |
| FR-5 | List contacts | Table shows name, company, email, phone, tags (2 + “+N”), created date. Default sort: newest first. Page size 25/50/100, default 50. |
| FR-6 | Search | Matches part of first name, last name, email or phone (phone digits ignore formatting). Debounced 250ms. Under 2 characters: hint shown, no request. |
| FR-7 | Filter | Tags (any of), company (exact, case-insensitive), created date (range or presets). Filters combine with search and sort. Active filters are visible and removable. |
| FR-8 | Sort | Name (last name, then first name) A–Z / Z–A; created date newest / oldest. Ties never duplicate or skip rows across pages. |
| FR-9 | Paginate | Next and Previous with cursors. Changing search, filter or sort resets to page 1. Previous works after a browser refresh. Count shown as “1,000+” when above the threshold. |
| FR-10 | URL state | Search, filters, sort, page size, cursor and open contact live in the URL. Refresh, Back/Forward and a shared link restore the exact view. |
| FR-11 | View contact | Opens beside the list (full page on mobile) at /contacts/:id; shows all fields, tags, created/updated dates and recent activity. |
| FR-12 | Edit contact | Explicit Edit, then Save. First name and email required; last name, phone, company optional. Client and server validate with the same rules; server errors appear on the matching field. Save disabled until something changed and while saving. Unchanged save makes no change. |
| FR-13 | Unique email | Saving an email used by another contact (any letter case) is rejected with 409 and shown on the email field. |
| FR-14 | Unsaved changes | Closing the panel, opening another contact, navigating or reloading with unsaved edits asks for confirmation. |
| FR-15 | Concurrent edits | Each save carries the version it started from. A stale save returns 412 with the latest contact. Fields only one side changed merge automatically; fields both changed need a choice per field; the user’s draft is kept until they save or discard. A second conflict repeats the flow. |
| FR-16 | Tags on one contact | Add an existing tag or create one by name; remove with one click. Saves immediately, no version bump, updates the list and activity. |
| FR-17 | Bulk add tag | Select rows (or the whole page); choose one tag; result reports applied and already-tagged counts. Max 500 contacts per request. Selection clears when filters change. |
| FR-18 | Activity | Every change writes an activity record in the same transaction: CONTACT\_UPDATED with old → new values per field, TAG\_ADDED, TAG\_REMOVED, each with contact ID, actor and timestamp. Newest first, paginated. |
| FR-19 | Theme | Light, dark, system; remembered per browser. |
| FR-20 | Feedback states | Loading, refreshing (previous rows kept), empty list, no results, error with retry and request ID, offline, save failed with draft kept. |

## Data model

PostgreSQL, seven tables. Every business table carries a hidden `account_id` (one fixed value in this app) so every index and query is already shaped for per-account scale.

| Table | Key columns | Rules and indexes |
| --- | --- | --- |
| users | id, email, name, password\_hash, created\_at | Unique on lower(email). Password hashed with argon2id. |
| sessions | id\_hash, user\_id, csrf\_token, expires\_at, created\_at | Stores a SHA-256 hash of the session ID, never the raw ID. Expired rows cleaned up. |
| contacts | id, account\_id, first\_name, last\_name, email, phone, phone\_digits, company, version, created\_at, updated\_at | Unique (account\_id, lower(email)). `version` starts at 1 and goes up by 1 on every field update. Indexes for name sort, created sort, company filter, and a trigram index for search. |
| tags | id, account\_id, name, color | Unique (account\_id, lower(name)). |
| contact\_tags | contact\_id, tag\_id, created\_at | Primary key (contact\_id, tag\_id), so adding the same tag twice is a no-op. Index on (tag\_id, contact\_id) for tag filters. |
| contact\_activity | id, account\_id, contact\_id, type, payload, actor\_user\_id, created\_at | type is CONTACT\_UPDATED, TAG\_ADDED or TAG\_REMOVED. payload holds field changes {field: {from, to}} or the tag. Index (contact\_id, created\_at desc, id desc). |
| schema\_migrations | version, applied\_at | Plain SQL migrations, applied in order. |

Relationships: a contact has many tags through contact\_tags and many activity rows; an activity row points to the user who made the change.

## API contract

REST under `/api`, JSON only. The browser talks to one origin, so the session cookie stays first-party. Errors use one shape: `{ code, message, fieldErrors?, requestId }` (RFC 9457 style).

| Method and path | Purpose | Main responses |
| --- | --- | --- |
| POST /api/auth/signup | Create user and sign in | 201 user · 400 fieldErrors · 409 EMAIL\_TAKEN |
| POST /api/auth/login | Sign in | 200 user · 401 INVALID\_CREDENTIALS · 429 rate limited |
| POST /api/auth/logout | End session | 204 |
| GET /api/auth/me | Current user + CSRF token | 200 · 401 |
| GET /api/contacts | List: `q, tags, company, createdFrom, createdTo, sort, dir, limit, cursor` | 200 `{items, pageInfo: {nextCursor, hasNextPage}, approxTotal}` · 400 bad params or cursor |
| GET /api/contacts/:id | One contact with tags | 200 + `ETag: "<version>"` · 404 |
| PATCH /api/contacts/:id | Update changed fields only; header `If-Match: "<version>"` | 200 new version · 400 · 404 · 409 EMAIL\_TAKEN · 412 VERSION\_CONFLICT + current contact · 428 missing If-Match |
| GET /api/tags | All tags with usage counts | 200 |
| POST /api/contacts/:id/tags | Add tag by `tagId` or new `name` | 200 tags · 400 |
| DELETE /api/contacts/:id/tags/:tagId | Remove tag | 204 · 404 |
| POST /api/tags/bulk-assign | `{tagId, contactIds[]}`, max 500 | 200 `{applied, skipped}` · 400 |
| GET /api/contacts/:id/activity | `cursor, limit`, newest first | 200 `{items, pageInfo}` |
| GET /api/healthz | Liveness for hosting | 200 |

Validation schemas (Zod) live in a shared package and are used by both the API and the frontend forms.

## UX requirements

The design restarts from wireframes once this PRD is approved: we agree layout and flows in grey boxes first, then apply visual style. That avoids polishing a layout we later throw away.

**Layout (to confirm in review)**

- No sidebar. A slim top bar holds the product name, theme toggle and account menu (name, sign out).
- Quick views (All, Leads, Customers, Prospects, VIP) as tabs above the table. They are tag filters, so every tab leads somewhere real.
- Desktop ≥ 1280px: contact opens in a right-hand panel beside the list. Tablet: a slide-over sheet. Mobile < 768px: list becomes cards; contact opens as a full page.
- Conflict review happens inside the contact panel, not a separate modal.
- Selection shows an inline bar above the table with the count, Clear and Add tag.

**States every screen must design:** loading, refreshing, empty, no results, validation error, duplicate email, save failed, conflict, offline, signed out.

**Accessibility (WCAG 2.2 AA basics)**

- Semantic table with sortable headers (`aria-sort`); visible labels on every field; errors linked to fields.
- Everything reachable and usable by Tab, Enter, Space and Esc; visible focus rings; dialogs trap and return focus.
- Text contrast 4.5:1 in both themes; colour never the only signal; targets at least 24×24px (44px on touch).
- Result counts and save outcomes announced politely to screen readers.

**Visual principles**

- One accent colour used sparingly; neutral surfaces; 13–14px UI text; tabular numbers for dates and phones.
- Tokens (colour, spacing, radius, type) defined once and shared by Figma and Tailwind, with light and dark modes.
- Motion short (150–200ms) and off when the OS asks for reduced motion.

## Non-functional requirements

| Area | Target |
| --- | --- |
| List performance | p95 under 300ms for search + filter + sort on 1,000,000 local contacts, shown with `EXPLAIN ANALYZE` in the README. No OFFSET paging and no COUNT(\*) on every request. |
| Correctness | No lost updates (version check inside the UPDATE itself). No duplicate emails (unique index, not a pre-check). Activity written in the same transaction as the change. Bulk tagging is idempotent. |
| Security | Argon2id passwords; hashed session IDs; HttpOnly + Secure + SameSite=Lax cookies; CSRF token + Origin check; login rate limit; parameterised SQL only; no secrets in the repo. |
| Reliability | Data survives restarts (Postgres). Failed saves keep the user’s draft. Stale responses never overwrite newer ones on screen. |
| Observability | Structured JSON logs with a request ID; the same ID returned in error bodies and shown in error states. |
| Frontend quality | No console errors; lint and type-check clean; route-level code splitting. |

**Scale story for the README** (described, not built): split data by account; move search to Elasticsearch/OpenSearch fed by an outbox; read replicas for lists; async queue for large bulk jobs; move activity to an analytics store; cache tag lists; estimated counts instead of exact ones.

## Tech stack and architecture

A pnpm monorepo with three packages: `apps/web` (Vue), `apps/api` (Node) and `packages/shared` (validation schemas and types both sides import).

One origin: the Vue app calls the API; only the API talks to Postgres.

```mermaid
flowchart LR
  subgraph Web["Browser · Vue 3 SPA"]
    W1["Router + URL query state<br/>Vue Query: server cache<br/>Pinia: selection + theme<br/>VeeValidate + Zod forms<br/>Tailwind tokens, light/dark"]
  end
  subgraph API["API · Node + Fastify"]
    A1["Session + CSRF hooks<br/>Zod request validation<br/>Services: contacts, tags<br/>Repositories: SQL (Kysely)<br/>pino logs + request IDs"]
  end
  subgraph DB["PostgreSQL 16"]
    D1["contacts · tags · contact_tags<br/>contact_activity<br/>users · sessions<br/>trigram + keyset indexes<br/>Lightsail in prod, Docker locally"]
  end
  Shared["packages/shared<br/>Zod schemas · DTO types · error codes"]
  Web -- "HTTPS /api · cookie + CSRF" --> API
  API -- "parameterised SQL" --> DB
  Shared -.-> Web
  Shared -.-> API
```

The browser only ever calls its own origin; the hosting layer forwards `/api` to the API server, so cookies stay first-party and no CORS setup is needed.

| Layer | Choice | Why |
| --- | --- | --- |
| Frontend | Vue 3.5 + TypeScript + Vite | Brief prefers Vue + TS; HighLevel’s own stack. |
| Server state | @tanstack/vue-query v5 | Caching, keep previous data while refetching, request cancellation, stale responses can’t overwrite new ones. |
| UI state | Pinia (small) | Selection set, theme. Server data never copied into Pinia. |
| Routing | vue-router 4 | URL is the source of truth for list state. |
| Forms | VeeValidate 4 + Zod | Same schema on client and server; server errors mapped onto fields. |
| UI kit | Tailwind CSS v4 + shadcn-vue (Reka UI) | Accessible dialogs, menus, comboboxes without hand-rolling focus traps; we own and restyle the code. |
| Backend | Node 22 + Fastify + Zod (decision pending, see below) | Light, fast, typed validation; quicker to learn in a day than NestJS. |
| Database access | Kysely + plain SQL migrations | Keeps the SQL visible and defensible (keyset, partial indexes, ON CONFLICT). |
| Database | PostgreSQL 16 + pg\_trgm | Case-insensitive unique email, substring search, transactions for activity. |
| Auth | Cookie sessions in Postgres, argon2id, CSRF token | Simple, secure, no third-party service. |
| Testing | Vitest, Supertest, Vue Testing Library, MSW, Playwright | Behaviour tests on both sides plus a two-browser conflict test. |

## Testing and quality bar

Tests target the riskiest behaviour, not coverage numbers. Each risk maps to at least one test named in the README.

| Risk | Test | Layer |
| --- | --- | --- |
| Lost update | Two PATCHes with the same If-Match: second gets 412, database keeps the first | API (Vitest + Supertest, real Postgres) |
| Duplicate email | `A@x.com` vs `a@x.com` returns 409; message shown on the email field | API + component |
| Cursor stability | 50 contacts with identical names and dates page through with no gaps or duplicates, both sorts | API |
| Bulk tagging | Running bulk-assign twice applies N then 0; activity written once per contact | API |
| Activity atomicity | A failed update leaves no activity row and no partial change | API |
| Auth and CSRF | No cookie gives 401; missing or wrong CSRF token gives 403; login rate limit gives 429 | API |
| Stale responses | Typing “jo” then “john” with a slow first response never shows “jo” results | Component (Vue Testing Library + MSW) |
| URL state | Changing a filter clears the cursor; Back restores the previous page | Component |
| Validation | Errors appear next to fields; Save disabled while invalid or saving | Component |
| Conflict flow | Two browser contexts as two users edit the same contact; merge screen shows only contested fields; final save succeeds | End-to-end (Playwright) |

**Always green before any commit is pushed:** ESLint (Vue, accessibility and TanStack Query rules), `vue-tsc` type-check, all tests. A GitHub Actions workflow runs the same on every push. No console errors in the browser.

## Deployment and hosting

Everything runs on one AWS Lightsail instance paid from AWS credits, using the same Docker Compose setup as local development. One server and one origin means no CORS, first-party cookies, and nothing that sleeps when a reviewer opens the link days later.

| Piece | Where | Notes |
| --- | --- | --- |
| Server | AWS Lightsail Linux instance, 2 GB RAM (about $10–12/month from credits) | Static IP attached; firewall open only on ports 22, 80 and 443. |
| Web + HTTPS | Caddy container | Serves the built Vue app and forwards `/api/*` to the API. Gets a free Let’s Encrypt certificate automatically. |
| API | Node container | Same image as local; runs migrations on start; `/api/healthz` for checks. |
| Database | Postgres 16 container with a persistent volume | Nightly `pg_dump` plus a weekly Lightsail snapshot for backups. |
| Address | Free DuckDNS subdomain (e.g. `roster.duckdns.org`) pointed at the static IP | Instant, no approval; HTTPS works through Caddy. |
| Local | Docker Compose | `docker compose up` starts the same stack. |

**Account safety:** if the AWS account is on the Free plan, it can close after 6 months or when credits run out. Upgrade it to the Paid plan (credits still apply) and set a budget alert at $5 so nothing surprises you mid-hiring. Fallback if AWS setup blocks us: Vercel + Render + Neon, about 30 minutes to switch.

## Submission deliverables

- [ ] GitHub repo with a readable commit history (small, named commits per phase, not one big dump).
- [ ] Live URL plus two demo logins (Dana and Rohan) listed in the README.
- [ ] README sections the brief asks for: how to run frontend and backend; tech stack; important decisions; data model; concurrent update approach; known issues and incomplete work; scale considerations; AI usage.
- [ ] README extras: “How to test concurrent editing” in numbered steps; test plan table (risk → test); `EXPLAIN ANALYZE` results from the 1M-row seed; one line on email being required (the brief says unique “when present”).
- [ ] Short decision records in `docs/decisions/`: database choice, cursor pagination, concurrency with version + If-Match, sessions and CSRF.
- [ ] AI usage section: tools used, what for, how output was checked, and at least one concrete AI suggestion we rejected with evidence. We keep a running `docs/ai-log.md` during the build so this is real, not reconstructed.
- [ ] 5–7 minute demo video: search, filter, sort, paging and Back; edit with validation; two-browser conflict and merge; bulk tag; activity; dark mode and mobile.

## Delivery plan

Nine build phases over about 30 hours, backend Saturday and frontend Sunday, submitting by 19:30 IST on Sunday 20 Dec. The backend does not depend on visuals, so the design redo runs in parallel on Saturday and is approved before Phase 5.

| Phase | When (IST) | What we build | What you learn | Done when |
| --- | --- | --- | --- | --- |
| Design | Sat 14:00–15:00, polish Sat evening | Grey-box wireframes of every screen and state, then visual design in Figma | Designing layout before style | You approve the wireframes |
| 0 Setup | Sat 14:00–15:00 | Monorepo, Docker Postgres, shared package, lint and format | pnpm workspaces, TypeScript project setup | `docker compose up` and a hello route both work |
| 1 Database | Sat 15:00–16:30 | SQL migrations, 5k seed, 1M seed script | Indexes, pg\_trgm, keyset pagination, why not OFFSET | Seed runs; `EXPLAIN` shows index scans |
| 2 Auth | Sat 16:30–18:30 | Signup, login, logout, me, sessions, CSRF, rate limit, tests | Cookies, CSRF, password hashing, Fastify hooks | Auth tests green |
| 3 Contacts API | Sat 18:30–21:30 | List with search, filters, sort and cursors; get; PATCH with version, 409 and 412; tests | Transactions, optimistic concurrency, error design | Lost-update and duplicate-email tests green |
| 4 Tags and activity | Sat 21:30–00:30 | Tag add/remove, bulk assign, activity feed, tests; deploy API and database | Idempotent writes, same-transaction audit log, deploying | Live `/api/healthz` responds |
| 5 Vue foundations | Sun 08:30–10:30 | Vite app, router, Vue Query, Tailwind tokens, base components, sign-in pages | Vue reactivity, composables vs React hooks, server vs UI state | Signed-in shell renders in both themes |
| 6 List page | Sun 10:30–13:00 | URL-synced search, filters, sort, paging, selection, loading and empty states | Debounce, query keys, keeping previous data | List matches FR-5 to FR-10 |
| 7 Contact panel | Sun 13:00–16:00 | Detail, edit form, unsaved-changes guard, conflict review, tags, bulk tag, activity | Forms with VeeValidate + Zod, mutations, three-way merge | Two-browser conflict works by hand |
| 8 Quality | Sun 16:00–17:30 | Responsive, accessibility pass, Playwright test, CI | Testing behaviour, a11y checks | CI green |
| 9 Ship | Sun 17:30–19:30 | Deploy frontend, README, decision records, AI section, demo video, submit | Explaining trade-offs | Submitted |

**How each phase runs (mentor mode)**

1. I explain the concept first, in a few paragraphs, with the React equivalent where it helps.
2. I give you the code in chat, one file at a time, with its path. You type it yourself; I do not create or edit files.
3. You run the checkpoint command and paste the output or error; I review and we fix together.
4. I suggest a commit message, and you add an entry to `docs/ai-log.md` when an AI suggestion was changed or rejected.
5. I end each phase with 3–4 interview questions on what we just built, so you can defend it.

**If we fall behind, cut in this order:** 1M-row seed → Playwright test (keep API and component tests) → tablet layout → created-date presets (keep the date range) → rate limiting. Never cut: conflict handling, validation, URL state, tests for lost updates and duplicate email.

## Decisions and open questions

**Decided so far**

| Decision | Choice | Reason |
| --- | --- | --- |
| Database | PostgreSQL | Case-insensitive unique email, substring search and same-transaction activity are all native. |
| Pagination | Cursor (keyset) with id tie-breaker | Stable at millions of rows; mirrors HighLevel’s own search-after API. |
| Concurrency | Integer version + If-Match, 412 on stale save | Atomic check in the UPDATE; timestamps can collide. |
| Editing | Explicit Edit → Save; tags save instantly | One versioned save per edit; tags are separate events. |
| Auth | Cookie sessions + CSRF; no workspaces | Real multi-user demo without extra product scope. |
| Tenancy | Hidden `account_id`, one fixed value | Scale-ready schema, nothing in the UI. |
| Removed | Keyboard shortcuts, command palette, sidebar with fake links, workspace UI | Not needed; nothing in the UI should lead nowhere. |
| AI feature | Stretch only | Core requirements come first. |
| Build mode | You type all code; I explain and review in chat | You must be able to defend every line. |

**Open questions for your review** (my recommendation in bold)

| Question | Options | Recommendation |
| --- | --- | --- |
| Product name shown in the top bar | Roster · Kin · Rolo · just “Contacts” | **Your pick.** A plain name reads fine. |
| Backend framework | Fastify · NestJS | **Fastify**: less boilerplate to learn in one day. NestJS matches HighLevel’s stack but adds modules and decorators to learn. |
| Email | Required (current) · optional as the brief implies | **Required is fine**, noted in the README. Optional would reuse the same unique index with a “when present” condition. |
| Last name | Required · optional | **Optional**: many contacts have one name. |
| Navigation | Top bar + quick-view tabs · sidebar | **Top bar + tabs**: no empty sidebar, every element leads somewhere real. |
| Contact detail on desktop | Side panel · full page | **Side panel**, full page on mobile. |
| Hosting | AWS Lightsail (credits) · Vercel + Render + Neon | **AWS Lightsail + Docker Compose (decided: uses your AWS credits).** |
