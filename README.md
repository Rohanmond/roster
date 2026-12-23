# Roster


| Desktop | Mobile |
| --- | --- |
|<img width="1470" height="878" alt="Screenshot 2026-12-23 at 3 12 23 PM" src="https://github.com/user-attachments/assets/1b0ffcbe-b550-4ed8-87b3-adb80601cf51" /> | <img width="322" height="706" alt="Screenshot 2026-12-23 at 3 13 46 PM" src="https://github.com/user-attachments/assets/9eafba46-ea8d-45b5-b084-4efe4add66c0" /> |






Roster lets a sales team search, edit and tag contacts in a shared workspace. When two people edit the same contact, the second editor can compare both versions, keep independent changes and resolve conflicting fields.

[Open the live app](https://roster-contact.vercel.app/) · [Try the VIP view](https://roster-contact.vercel.app/contacts?tag=VIP) · [View the design in Figma](https://www.figma.com/design/slusP4TFQrplo9NKLlpmWn/CRM-Contact-Workspace?node-id=14-107&m=dev)

React 19 · TypeScript · Vite · TanStack Query · Express 5 · Kysely · PostgreSQL 16

## Try it in two minutes

**Use fictional data only.** Both demo accounts and every new signup share the same editable workspace of about 5,000 contacts. Other visitors can see your edits and activity.

| Name | Email | Password |
| --- | --- | --- |
| Rohan Mondal | `rohan@roster.app` | `roster-demo-1` |
| Dana Whitfield | `dana@roster.app` | `roster-demo-2` |

1. **Find a contact.** Search for `smith` or `415 555`. Combine a tag with a company filter, sort by name, and use **Next**. Refresh and try **Previous**. **Copy link** shares the current search, filters, sort, page and open contact.
2. **Try a concurrent edit.** Sign in as Rohan in one browser and Dana in a private window. Open the same contact and click **Edit** in both. Change the company to different values. Also change the phone as Dana. Save as Dana first, then as Rohan. In **Review changes**, confirm that Dana’s phone is preserved, choose a company and click **Save merged contact**. Check **Recent activity** for both edits.
3. **Tag across pages.** Select contacts on two pages and choose **Add tag**. Repeat with the same contacts and tag. The second result should count them as already tagged without adding duplicate history.
4. **Try mobile.** Narrow the window to see contact cards. Open a card for full-screen details. The menu contains quick views, theme settings and sign-out.

## Run locally

Use Node.js 22, pnpm 12.30.1 and Docker with Compose. Run these commands from the repository root on a fresh checkout.

```sh
pnpm install --frozen-lockfile
cp .env.example .env
cp apps/web/.env.example apps/web/.env
pnpm db:up
docker compose exec -T db pg_isready -U roster -d roster
```

Repeat the last command until it reports `accepting connections`. PostgreSQL listens on port 5433 on the host. For an empty database, run the following once.

```sh
pnpm --filter @roster/api db:migrate
pnpm --filter @roster/api db:seed
```

The seed creates 5,000 fictional contacts, four tags and two users. **Skip the seed on subsequent starts.** Running it on an edited workspace can restore removed tags or assign new ones without activity records.

| Terminal | Command | Address |
| --- | --- | --- |
| 1 · API | `pnpm dev` | [Health check](http://localhost:3000/api/healthz) |
| 2 · Web | `pnpm --filter @roster/web dev` | [Open Roster](http://localhost:5173/) |

Use the demo accounts above. After pulling schema changes, rerun `pnpm --filter @roster/api db:migrate`.

### Run the checks

Create the test database **once per fresh local volume** after PostgreSQL is ready. Skip this step if `roster_test` exists. CI provisions it separately.

```sh
docker compose exec -T db createdb -U roster roster_test
```

The API tests reset the test database schema. Use a dedicated disposable database if overriding `TEST_DATABASE_URL`. Web tests use MSW to simulate API responses.

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

CI runs the first three checks on pull requests and pushes to `main`. Run the build locally to check both applications. A separate check fails a pull request that neither updates the [AI log](docs/ai-log.md) nor says why it needs no entry.

## What's in it

| Area | What it does |
| --- | --- |
| List | Name, email, phone, company, tags and created date, 50 per page, newest first |
| Search | Enter at least two characters of a name, email or phone number. Search runs after a 250 ms pause. `_` and `%` are literal, and `(415) 555` finds `415555…` |
| Filters and sort | Tags (any of), company (exact, ignoring case), name A–Z / Z–A, created newest / oldest |
| Paging | A cursor uses the last sort value and ID to break ties. Editing a sort field can move a record between pages. |
| Contact panel | Beside the list on desktop, a sheet on tablet, a full page on phone. Fields, tags and paged activity |
| Edit | First name and company required. Optional phone (7–15 digits) and email. A warning protects unsaved edits. |
| Conflicts | A version check prevents stale saves and opens a field-by-field merge |
| Tags | Create, add or remove tags in the panel. Add a tag to, or remove one from, up to 500 contacts across pages. |
| Activity | Each edit or tag change records the actor and time. Unchanged saves add no event. |
| Accounts | Sign up, sign in and sign out. If a session ends mid-edit, the draft stays on screen |
| States | Loading, refreshing, no results, invalid input, save failed, conflict and offline each have a designed state |

## How it works

```text
Browser → roster-contact.vercel.app (Vercel serves React)
          └─ /api/* → Lightsail in Sydney → Caddy → Express → PostgreSQL
```

The URL holds the current view, TanStack Query caches server responses, React Hook Form owns the draft and a selection provider tracks checked IDs. The contact panel loads details and activity in parallel.

Express routes validate inputs with the Zod schemas in `packages/shared`. Services own transactions and business rules. Repositories use Kysely and parameterized SQL. The API derives the workspace and actor from the session.

### Data model

- `users` sign in through expiring `sessions`. The people they manage live in `contacts`.
- `contacts` has a unique index on `(account_id, lower(email))`. Multiple contacts may have no email. A duplicate returns **409** on the email field.
- `contact_tags` links `contacts` and `tags`. Its composite primary key prevents duplicate assignments. Bulk tagging writes events only for newly inserted links, and bulk removal only for deleted ones.
- `contact_activity` records the contact, actor, timestamp and change details. A change and its event commit in the same transaction.

### Concurrent edits

**Edit** captures a snapshot. A save sends changed fields and the original version in `If-Match`. PostgreSQL checks the workspace, ID and version and locks the matching row during the update. A real field change increments the version. Tag operations are independent.

A stale save returns **412** with the current record and change history. The form compares the original, the draft and the latest record. It keeps one-sided changes and asks for a choice where both editors changed the same field differently. Confirmation submits against the latest version. Another intervening edit starts a fresh comparison.

### Scaling considerations

| Workload | Current approach and next step |
| --- | --- |
| Millions of contacts per account | Composite indexes support cursor paging. The page and count share one repeatable-read snapshot. Totals are exact through 10,000 matches and show 10,000+ above that. Check deep pages and common and rare tags with `EXPLAIN ANALYZE` on representative data. |
| Millions of updates per day | Keep edits and activity atomic. Measure peak write load, lock waits and history growth. Move secondary work to a queue and partition activity if maintenance becomes costly. |
| Frequent searches and filters | Debounce input, cancel obsolete list requests and use a trigram index for substring search. Track p95 latency for short and broad terms before adding a search service. |
| Many simultaneous users | Add API replicas behind a load balancer, cap the combined connection pools and monitor queue time. Keep version checks and conflict reads on the primary database. |

### Security and limitations

Vercel proxies `/api` on the frontend origin. The API stores password hashes with Argon2id and stores only the digest of each session ID. Production cookies use `HttpOnly`, `Secure` and `SameSite=Lax`. The API rejects writes with a missing or mismatched `Origin`. See [security](docs/security.md) and [deployment](docs/deployment.md).

The demo has no workspace invitations, roles, sign-in throttling, password reset or email verification. Contact creation and deletion are outside the assignment.

### Known issues

- A failed initial session check can redirect to sign-in. Long activity values may overflow a narrow panel.
- If sign-out fails, the workspace stays hidden. Select **Retry sign out** before leaving a shared device. The server session can remain active until the request succeeds. Blocking browser storage limits this protection to the current tab until reload.
- Automatic seeding defaults to off. Older installations can still specify `SEED_DEMO=true`. [Check the running API](docs/deployment.md#existing-installations-and-redeploys) before relying on a restart to preserve tag assignments.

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

I used Claude and ChatGPT/Codex for planning, implementation assistance, code review and testing. I rejected an AI suggestion to use a language model for duplicate detection and conflict resolution. A database constraint enforces email uniqueness, and a version check plus field-level review makes conflicting edits explicit. The [AI log](docs/ai-log.md) records more examples and the reasoning behind them.
