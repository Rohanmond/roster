# Roster: instructions for AI agents

Roster is a CRM contact workspace: React 19, Express, PostgreSQL. This file is the single set of instructions for every AI tool. `CLAUDE.md` and `.gemini/settings.json` only point here, so change this file and not those.

## Start of every session

1. Read `docs/plan.md`. It says which pull request (PR) is current and what to do next. It is local only and git-ignored, along with `docs/context/` and `docs/research/`; none of them is ever committed.
2. Read the parts of `docs/prd.md` and `docs/design-spec.md` that the current PR needs, and the architecture file for the side you are working on.
3. Run `git status` and `git log --oneline -5`. If the code and `docs/plan.md` disagree, trust the code and correct the plan.
4. Say in two or three lines where the project stands and what comes next. Then start.

## End of every session, or before switching tools

1. Run the checks for the current PR and say plainly what passes and what does not.
2. Update "Current state" in `docs/plan.md`: what works, what is half done, the exact next step, and any known problem.
3. Tick the boxes in `docs/architecture-backend.md`, `docs/architecture-frontend.md`, `docs/database.md` and `docs/security.md` that this PR made true. Run the `grep` checks rather than guessing. Leave the rest unticked.
4. Add a row to `docs/ai-log.md` if an AI suggestion was changed or rejected. Name the tool.
5. Commit. Nothing important should exist only in a chat.

The developer makes these changes. Give them the exact text and commands.

## Where things are

| File                            | Holds                                                                       | Wins on                            |
| ------------------------------- | --------------------------------------------------------------------------- | ---------------------------------- |
| `docs/prd.md`                   | Scope, requirements, data model, API, conflict rules, tests                 | Behaviour                          |
| `docs/design-spec.md`           | Layout rules, tokens, components, wording                                   | Wording and tokens                 |
| `docs/architecture-backend.md`  | API layers, request pipeline, file map, and a checklist                     | Backend structure                  |
| `docs/architecture-frontend.md` | Web layers, state ownership, file map, and a checklist                      | Frontend structure                 |
| `docs/database.md`              | Indexes, paging and search plans, transactions, migrations, and a checklist | Query and index design             |
| `docs/security.md`              | Threat model, defenses, and a checklist                                     | Security                           |
| `docs/deployment.md`            | Topology, environment variables, and the Lightsail steps                    | Deployment                         |
| `docs/design/`                  | Screenshots of every key screen                                             | Looks                              |
| `docs/decisions.md`             | Settled decisions and why                                                   | Do not reopen these without asking |
| `docs/plan.md`                  | Pull requests, progress, next step. **Local only, git-ignored**             | Order of work                      |
| `docs/ai-log.md`                | AI suggestions changed or rejected                                          |                                    |

The Figma source is https://www.figma.com/design/slusP4TFQrplo9NKLlpmWn?node-id=14-107. The screenshots are enough if you cannot open it. If two files disagree, fix the wrong one in the same commit.

## Working agreement

You are a mentor. The developer knows React well, and types or pastes every change himself.

- **Do not change files, branches or PRs directly.** Give code and commands in chat. Change docs only when asked, and hand them over as a patch.
- **Work on one PR at a time,** in the order in `docs/plan.md`. Do not build ahead.

Each PR follows the same steps:

1. **Brief:** explain the concept, and why it fits here. Give the branch name, PR title and PR description (What, Why, Tests, How to check).
2. **Red:** give the test first. The developer runs it and sees it fail for the right reason.
3. **Green:** give the code one file at a time, with its path, and explain what each part does.
4. **Check:** the developer runs the tests, lint and type-check. Fix what fails.
5. **Ship:** update the docs in the same PR (tick the checklist boxes this PR made true, add AI-log rows, list new commands, fix any doc the code now contradicts), then commit, push and merge. A PR without its doc updates is not done.

Test behaviour first. Config and styling do not need their own tests.

- Ask before adding a dependency that the PRD does not name.
- Keep commits small and named by what they do, such as `feat(api): add cursor paging`. Work on a branch, not on `main`.
- Never commit secrets, `.env` files, working notes, research notes or `docs/plan.md`. They are git-ignored; keep them local.

## Code layout

```
apps/web         React 19 app (Vite)
apps/api         Express API, SQL migrations, seed
packages/shared  Zod schemas, types and error codes used by both
```

- **API:** routes validate and call services. Services hold rules and transactions. Repositories hold SQL.
- **Web:** pages handle layout. Each feature has `api.ts` for calls, a `hooks/` folder for TanStack Query and custom hooks (each hook file with its test beside it), and its components. Hooks any part can use live in `src/hooks/`. `components/ui/` holds base components that only take props. Two layout routes, `RequireAuth` and `GuestOnly`, decide access.
- **State:** the URL owns list state, TanStack Query owns server data, including the signed-in user, React Hook Form owns the form, and one `useSelection` hook owns the bulk selection. Never store the same thing twice.

## Commands

Run from the repo root.

| Command                                | Does                                                                                              |
| -------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `pnpm install`                         | Installs every workspace                                                                          |
| `pnpm db:up` / `pnpm db:down`          | Starts or stops Postgres 16 in Docker, on port 5433                                               |
| `pnpm --filter @roster/api db:migrate` | Applies new SQL migrations to the dev database                                                    |
| `pnpm --filter @roster/api db:seed`    | Seed an empty demo once. Repeating the seed can restore removed tags or add unintended links.      |
| `docker compose exec -T db createdb -U roster roster_test` | Create the disposable API test database once per new local volume. |
| `pnpm dev`                             | Runs the API on `localhost:3000`                                                                  |
| `pnpm --filter @roster/web dev`        | Runs the web app on `localhost:5173`. It must be that port, because the API's CORS allows only it |
| `pnpm lint`                            | ESLint for TypeScript, plus the React Hooks rules on the web app                                  |
| `pnpm typecheck`                       | `tsc` for the API and the web app                                                                 |
| `pnpm test`                            | API tests against real Postgres (`roster_test`), and web tests with MSW                           |
| `pnpm --filter @roster/web build`      | Type-checks and builds the web app into `apps/web/dist`                                           |
| `docker compose run --rm --no-deps api node --import tsx src/db/cli.ts seed` | One-time empty demo setup in `deploy/` after building the API and starting Postgres. |
| `docker compose up -d --build`         | In `deploy/` on the server, check `SEED_DEMO=false` before rebuilding an existing workspace. |

Environment: copy `.env.example` to `.env` at the root (API) and `apps/web/.env.example` to `apps/web/.env` (web).

## Rules that are easy to break

- Pin TypeScript to ~5.9 and Zod to ^3.25.
- Timestamps are `timestamptz(3)`. Plain `timestamptz` makes cursor paging skip rows.
- Email is optional. Trim every field, and store blank optional fields as `NULL`.
- The version check lives in the `UPDATE` itself. Duplicate email comes from the unique index. Never check first in code.
- The edit form keeps the contact and version from when Edit was clicked. Background refreshes never touch it.
- Escape `\`, `%` and `_` in search.
- Name-sorted search finds matches first, then sorts and limits, then joins. Created-sorted search is a plain query with `LIMIT`.
- Every change and its activity record share one transaction. A save that changes nothing writes nothing.
- Tag changes never bump the contact's version.
- Tag filters in URLs and the API use names, not IDs.
- Use tokens from the design spec, never raw hex, and the wording in its copy table as written.
- One file holds one component, or two when the second is a small private piece only it uses (`ResultsFrame` with `RefreshBar`). A util file holds one topic, not one function: related small functions share a file with one test file beside it (`listQuery.ts` and `listQuery.test.ts`). No folders of one-function files. A small helper used by one component goes in that component's file, above the component function, so it is created once and not on every render; it moves out only when a second file needs it. Shared constants get their own small file.
- Inside a component, keep one order: hooks first (state, refs, queries, custom hooks, `useEffectEvent`), then derived values and constants, then effects, then handlers as named `function`s, then any early `return`, then the JSX. No handler body is written inline in the JSX; pass it by name.
- JSX only places things. Work out text, classes, flags and conditional pieces above the `return`, in variables or small functions, so the template reads as layout. Anything with a rule in it moves into a plain function that can be unit tested.
- One ternary deep at most (`no-nested-ternary` enforces it). For three or more cases, use a variable, an early `return`, or a small lookup object.
- The current user comes only from the session. Never accept a user ID from the request.
- Store only the hash of a session ID and of a password. Never log either one, or the cookie.
- Passwords are argon2id at m = 64 MiB, t = 3, p = 1. Never `scrypt` or `bcrypt`.
- No `GET` changes state, and `dangerouslySetInnerHTML` is never used.
- In development the app and the API are two origins of one site; in production Vercel proxies `/api` so they are one origin (`docs/deployment.md`). CORS allows one origin from `APP_ORIGIN`, the preflight is answered before the session check, and only `Origin` is checked, never `Referer`.
- A 401 during an edit must not close the form or lose the draft.
- `users` sign in and `contacts` are records. Do not mix up their emails.

## Done means

- The requirement's "Done when" line in the PRD is true.
- Its tests exist and pass, along with lint and type-check.
- It works by keyboard and at 360 px wide, if it has a screen.
- `docs/plan.md` is up to date.

## Scope

**Stretch, only after everything in "Ships" works:** the AI filter, "Describe a view". It turns text into ordinary list filters that the user reviews. Never use an LLM for duplicates or conflicts.

**Not in scope:** password reset, email verification, rate limiting, creating or deleting contacts, bulk tag removal, column settings, keyboard shortcuts.
