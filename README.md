# Roster

A contact workspace for a small sales team: search and filter thousands of contacts, edit them, tag them in bulk, and see who changed what. When two people edit the same contact at once, nobody's work is lost: Roster shows what changed and lets you merge field by field.

**Live app: [roster-contact.vercel.app](https://roster-contact.vercel.app/)** · **Design: [Figma](https://www.figma.com/design/slusP4TFQrplo9NKLlpmWn/CRM-Contact-Workspace?node-id=14-107&m=dev)**

React 19 · Vite · TanStack Query · Express 5 · PostgreSQL 16 · TypeScript end to end

## Try it in two minutes

Sign in with a demo account. Both share one workspace of about 5,000 seeded contacts.

| Name | Email | Password |
| --- | --- | --- |
| Rohan Mondal | `rohan@roster.app` | `roster-demo-1` |
| Dana Whitfield | `dana@roster.app` | `roster-demo-2` |

These are demo passwords only. Never reuse them anywhere real.

1. **Search and filter.** Type part of a name, email or phone (`smith`, `415 555`). Open **Filter** and pick tags or a company, or click a quick view in the sidebar (Customer, Lead, Prospect, VIP). Sort by name or created date, and page with Next and Previous.
2. **Share a view.** Everything is in the URL: search, filters, sort, page and the open contact. Click **Copy link**, open it in another tab, and the same view comes back. Refresh and browser Back work too.
3. **Open and edit a contact.** Click a row. The panel shows fields, tags and recent activity. Click **Edit**, change something and save; the change appears in activity with your name. Try an email another contact already has: the error appears on the email field.
4. **Tag in bulk.** Tick several rows (the selection survives paging), then **Add tag**. Pick a tag or create one by name. The result counts added, already tagged and not found.
5. **Make a conflict.** Sign in as Rohan in a normal window and as Dana in a private window. Open the same contact in both and click **Edit** in both. Change the same field to different values and save one, then the other. The second save is refused and shows **Review changes**: fields only Dana changed merge automatically, and for the field you both changed you pick yours, theirs, or type a new value.
6. **Small screens and themes.** Narrow the window to a phone width: the list becomes cards and the contact opens as a sheet. Switch System, Light or Dark at the foot of the sidebar.

## Run it locally

Needs Node 22, pnpm and Docker.

```sh
pnpm install
pnpm db:up                                 # Postgres 16 in Docker, port 5433
cp .env.example .env
cp apps/web/.env.example apps/web/.env
pnpm --filter @roster/api db:migrate
pnpm --filter @roster/api db:seed          # 5,000 contacts, 4 tags, the two demo users
pnpm dev                                   # API on http://localhost:3000
pnpm --filter @roster/web dev              # app on http://localhost:5173
```

Checks, the same ones CI runs on every push and pull request:

```sh
pnpm lint
pnpm typecheck
pnpm test        # API tests against a real Postgres (roster_test), web tests with MSW
```

## What's in it

| Area | What it does |
| --- | --- |
| List | Name, email, phone, company, tags and created date, 50 per page, newest first |
| Search | Any part of name, email or phone, 250 ms after typing; `_` and `%` are literal, and `(415) 555` finds `415555…` |
| Filters and sort | Tags (any of), company (exact, ignoring case), name A–Z / Z–A, created newest / oldest. Ties never skip or repeat a row |
| Paging | Cursor-based, so rows added while you page don't shift or repeat results |
| Contact panel | Beside the list on desktop, a sheet on tablet, a full page on phone. Fields, tags and paged activity |
| Edit | First name and company required, phone 7–15 digits, email optional but unique in any letter case. Unsaved changes ask before you leave |
| Conflicts | Optimistic locking with a version number; a stale save changes nothing and opens a field-by-field merge |
| Tags | Add, create or remove from the panel; bulk add to up to 500 contacts across pages |
| Activity | Every real change is recorded with author and time; a save that changes nothing records nothing |
| Accounts | Sign up, sign in and sign out. If a session ends mid-edit, the draft stays on screen |
| States | Loading, refreshing, no results, invalid input, save failed, conflict and offline each have a designed state |

## How it works

```
Browser ──> roster-contact.vercel.app  (Vercel: the built React app)
               └── /api/*  proxied to ──> Lightsail instance (Mumbai)
                                            Caddy (HTTPS) ──> API container (Express) ──> Postgres container
```

- **Monorepo.** `apps/web` (React), `apps/api` (Express, SQL migrations, seed) and `packages/shared` (Zod schemas, types and error codes both sides import, so a field rule is written once).
- **API layers.** Routes validate with Zod and call a service; services hold the rules and transactions; repositories hold the SQL (Kysely). Every change and its activity record share one transaction.
- **State on the web.** The URL owns list state, TanStack Query owns server data, React Hook Form owns the edit form, and one hook owns the bulk selection. Nothing is stored twice.
- **One origin in production.** Vercel proxies `/api` to the backend, so the session cookie stays first-party and `SameSite=Lax` works in every browser. A push to `main` redeploys the web app on Vercel, and once CI passes, a GitHub Action redeploys the API over SSH. Details in [`docs/deployment.md`](docs/deployment.md).

### Concurrent edits

Clicking **Edit** freezes the contact and its `version`. Save sends only the changed fields with that version, and the check happens inside the `UPDATE ... WHERE version = $n` itself, so two saves can never both win. A stale save gets **412** with the latest contact and who changed each field. Each field is then compared three ways: base (when you clicked Edit), mine and theirs. One-sided changes merge automatically; fields both people changed differently need a choice. Background refreshes never touch the open form. Duplicate emails come from a unique index (**409**), never a check-then-write.

### Search and paging at scale

- Cursor paging on `(created_at, id)` or `(name, id)`, with `timestamptz(3)` so JavaScript's millisecond dates match Postgres exactly.
- Name-sorted search finds matches with a trigram index first, then sorts and limits, then joins tags. On 1M rows that took "smith" from about 1.2 s to 54 ms.
- Every plan is checked with `EXPLAIN ANALYZE`; see [`docs/database.md`](docs/database.md).

### Security in one paragraph

Sessions are an `HttpOnly`, `Secure`, `SameSite=Lax` cookie holding a random ID; only its hash is stored. Passwords are argon2id (m = 64 MiB, t = 3, p = 1). There is no CSRF token, on purpose: `SameSite=Lax` keeps the cookie off cross-site writes, every write must carry the app's `Origin` (else 403), writes are JSON or carry `If-Match`, and no `GET` changes state. React escapes all output and `dangerouslySetInnerHTML` is never used. The reasoning, and when a token would become necessary, are in [`docs/security.md`](docs/security.md#why-there-is-no-csrf-token).

## Not included, on purpose

Password reset, email verification, roles and sign-in rate limiting; creating or deleting contacts; bulk tag removal. Duplicates and conflicts are never decided by an LLM.

## Known issues

- If only the activity request fails, the panel says "Couldn’t load activity." without a Try again button; reopening the contact retries.
- A very long activity value (such as a long email) can run past the panel edge instead of wrapping.

## Docs

| File | Holds |
| --- | --- |
| [`docs/prd.md`](docs/prd.md) | Scope, requirements R1–R18, data model, API contract, conflict rules, test list |
| [`docs/design-spec.md`](docs/design-spec.md) and [`docs/design/`](docs/design) | Layout rules, tokens, components, wording, and screenshots of every key screen |
| [Figma](https://www.figma.com/design/slusP4TFQrplo9NKLlpmWn/CRM-Contact-Workspace?node-id=14-107&m=dev) | Desktop light and dark, tablet and mobile, states and overlays |
| [`docs/architecture-backend.md`](docs/architecture-backend.md) | API layers, request pipeline, file map |
| [`docs/architecture-frontend.md`](docs/architecture-frontend.md) | Web layers, state ownership, file map |
| [`docs/database.md`](docs/database.md) | Indexes, query plans, paging, transactions, migrations |
| [`docs/security.md`](docs/security.md) | Threat model and defences |
| [`docs/deployment.md`](docs/deployment.md) | Vercel, Lightsail, environment, automatic deploys |
| [`docs/decisions.md`](docs/decisions.md) | Settled decisions, why, and what was considered instead |
| [`docs/ai-log.md`](docs/ai-log.md) | AI suggestions that were changed or rejected, and why |
| [`AGENTS.md`](AGENTS.md) | Rules for any AI tool working in this repo |

## AI usage

AI tools helped plan, review and write code. Every suggestion was read and tested before it went in, and the ones that were wrong or changed are logged with the fix in [`docs/ai-log.md`](docs/ai-log.md).
