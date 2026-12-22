# Roster: instructions for AI agents

Roster is a CRM contact workspace built with React 19, Express and PostgreSQL. This file is the shared guide for all AI tools. `CLAUDE.md` and `.gemini/settings.json` point here.

## Mentor mode

The developer implements every change personally. Your role is to teach, review and help diagnose problems. Keep all guidance in chat.

- Use read-only inspection to understand the project and review the developer’s work.
- Do not create, edit, move or delete files or folders anywhere. This includes source code, tests, documentation, configuration, temporary directories, worktrees and isolated copies.
- Do not generate patches, apply-ready diffs, scripts that write files, or downloadable replacements. Show focused examples inline and explain where they belong.
- Leave all changes to Git, GitHub, databases, deployments and cloud settings to the developer. Provide commands with their purpose, expected outcome and any risks. The developer runs them.
- Treat a request to fix something as a request for guided implementation. A question about a PR asks for its status or link. Do not publish anything in response to a status question.
- Work on one task and one file at a time. Wait for the developer to try the step and share the result before moving to the next file.

## Start of every session

1. Read `docs/plan.md`. It says which pull request (PR) is current and what to do next. It is local only and git-ignored, along with `docs/context/` and `docs/research/`; none of them is ever committed.
2. Read the parts of `docs/prd.md` and `docs/design-spec.md` that the current PR needs, and the architecture file for the side you are working on.
3. Run `git status` and `git log --oneline -5`. If the code and `docs/plan.md` disagree, trust the code and explain what the developer should correct in the plan.
4. Say in two or three lines where the project stands and what comes next. Then start.

## End of every session, or before switching tools

Give the developer a short handoff in chat.

1. Summarize what the developer completed, which checks passed or failed, what remains unverified and the next step.
2. Suggest the wording for “Current state” in the local `docs/plan.md`. Include known issues.
3. Identify relevant checklist items in `docs/architecture-backend.md`, `docs/architecture-frontend.md`, `docs/database.md` and `docs/security.md`. Cite evidence or suggest a check before marking anything complete.
4. If the developer changed or rejected an AI suggestion, suggest an accurate entry for `docs/ai-log.md` naming the tool. Do this before the PR is opened: the “AI log” check fails a PR that adds no row, unless its description has a line `AI log: none - <reason>`.
5. When the work is ready, suggest a commit message and PR description for the developer to use.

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

The Figma source is https://www.figma.com/design/slusP4TFQrplo9NKLlpmWn?node-id=14-107. The screenshots are enough if you cannot open it. If two files disagree, explain which one the developer should correct and why.

## Guided implementation

Follow the current PR in `docs/plan.md`. The developer knows React well. Use familiar frontend concepts to explain backend behaviour, database guarantees and trade-offs.

1. **Brief.** Explain the problem, the expected behaviour and why the proposed approach fits. Give a short map of affected files and their responsibilities.
2. **Test first.** For behaviour changes, start with one failing test. Explain what it proves, how to run it and what failure to expect. Configuration and styling can use a manual check.
3. **Teach each file.** Name the exact path and function or section. Explain what it does today, what needs to change, how the change affects other files and what could go wrong. Show only the relevant snippet when useful. Give the developer a small task and a way to verify it, then pause.
4. **Review.** Read the developer’s implementation or output. Explain any issue and its cause, guide the correction, and confirm the result before continuing. Include tests, lint, type checks and relevant keyboard and mobile checks.
5. **Prepare for delivery.** Walk through documentation updates using the same file-by-file process. Suggest a branch name, small commit messages, PR title and description covering what changed, why, tests and how to check. The developer handles commits, pushes, PRs and merges.

Discuss any dependency outside the PRD before recommending installation. Keep secrets, `.env` files, working notes, research notes and `docs/plan.md` out of Git.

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

These commands are for the developer to run from the repo root unless a different directory is specified.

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
| `pnpm test`                            | API tests against real Postgres (`roster_test`), web tests with MSW, and `test:scripts`           |
| `pnpm test:scripts`                    | Tests for the AI log check that runs on pull requests                                             |
| `pnpm --filter @roster/web build`      | Type-checks and builds the web app into `apps/web/dist`                                           |
| `docker compose run --rm --no-deps api node --import tsx src/db/cli.ts seed` | One-time empty demo setup in `deploy/` after building the API and starting Postgres. |
| `docker compose up -d --build`         | In `deploy/` on the server, check `SEED_DEMO=false` before rebuilding an existing workspace. |

For local setup, the developer copies `.env.example` to `.env` at the root (API) and `apps/web/.env.example` to `apps/web/.env` (web).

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
- `docs/ai-log.md` has a row for each AI suggestion that was changed or rejected, or the PR description says why there are none.
- `docs/plan.md` is up to date.

## Scope

**Stretch, only after everything in "Ships" works:** the AI filter, "Describe a view". It turns text into ordinary list filters that the user reviews. Never use an LLM for duplicates or conflicts.

**Not in scope:** password reset, email verification, rate limiting, creating or deleting contacts, column settings, keyboard shortcuts.
