# Roster: instructions for AI agents

Roster is a CRM contact workspace: Vue 3, Fastify, PostgreSQL. This file is the single set of instructions for every AI tool. `CLAUDE.md` and `.gemini/settings.json` only point here, so change this file and not those.

## Start of every session

1. Read `docs/plan.md`. It says which phase is current and what to do next.
2. Read the parts of `docs/prd.md` and `docs/design-spec.md` that the current phase needs.
3. Run `git status` and `git log --oneline -5`. If the code and `docs/plan.md` disagree, trust the code and correct the plan.
4. Say in two or three lines where the project stands and what you will do next. Then start.

## End of every session, or before switching tools

1. Run the checks for the current phase and say plainly what passes and what does not.
2. Update "Current state" in `docs/plan.md`: what works, what is half done, the exact next step, and any known problem.
3. Add a row to `docs/ai-log.md` if an AI suggestion was changed or rejected. Name the tool.
4. Commit. Nothing important should exist only in a chat.

## Where things are

| File | Holds | Wins on |
| --- | --- | --- |
| `docs/prd.md` | Scope, requirements, data model, API, conflict rules, tests | Behaviour |
| `docs/design-spec.md` | Layout rules, tokens, components, wording | Wording and tokens |
| `docs/design/` | Screenshots of every key screen | Looks |
| `docs/decisions.md` | Settled decisions and why | Do not reopen these without asking |
| `docs/plan.md` | Phases, progress, next step | Order of work |
| `docs/ai-log.md` | AI suggestions changed or rejected | |

The Figma source is https://www.figma.com/design/slusP4TFQrplo9NKLlpmWn?node-id=14-107. The screenshots are enough if you cannot open it. If two files disagree, fix the wrong one in the same commit.

## Working agreement

- Explain the concept first, with the React equivalent where it helps. Then give code in chat, one file at a time, with its path.
- Do not create or edit source files unless asked. Docs are fine to edit.
- Work on one phase at a time. Do not build ahead.
- Ask before adding a dependency that the PRD does not name.
- Keep commits small and named by what they do, such as `feat(api): add cursor paging`. Work on a branch, not on `main`.
- Never commit secrets, `.env` files or the assignment PDFs. This repo is public.

## Code layout

```
apps/web         Vue 3 app
apps/api         Fastify API, SQL migrations, seed
packages/shared  Zod schemas, types and error codes used by both
```

- **API:** routes validate and call services. Services hold rules and transactions. Repositories hold SQL.
- **Web:** pages handle layout. Composables hold logic. Components show things.
- **State:** the URL owns list state, Vue Query owns server data, VeeValidate owns the form, and Pinia owns selection and the acting user. Never store the same thing twice.

## Commands

There is no code yet. Phase 0 creates the commands. Add each one here as soon as it works, and do not guess at commands that are not listed.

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
- "Acting as" is a demo switch, not authentication. Never describe it as security.

## Done means

- The requirement's "Done when" line in the PRD is true.
- Its tests exist and pass, along with lint and type-check.
- It works by keyboard and at 360 px wide, if it has a screen.
- `docs/plan.md` is up to date.

## Scope

**Stretch, only after everything in "Ships" works:** the AI filter, "Describe a view". It turns text into ordinary list filters that the user reviews. Never use an LLM for duplicates or conflicts.

**Not in scope:** sign-in, creating or deleting contacts, bulk tag removal, column settings, keyboard shortcuts.
