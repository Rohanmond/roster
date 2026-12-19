# Roster

CRM contact workspace: Vue 3, Fastify, PostgreSQL. This file is context for AI-assisted sessions.

## Sources of truth

- `docs/prd.md`: scope, requirements, data model, API, conflict rules, tests
- `docs/design-spec.md`: layout, tokens, components, behaviour, wording
- Figma: https://www.figma.com/design/slusP4TFQrplo9NKLlpmWn?node-id=14-107
- `docs/ai-log.md`: AI suggestions that were changed or rejected

If two sources disagree, the PRD wins on behaviour and the Figma file wins on looks. Fix the other one in the same commit.

## Working agreement

- Explain the concept first, then give code in chat, one file at a time. Do not create or edit source files unless asked.
- After each phase, run its checks before moving on, and commit with a small, named commit.
- Add to `docs/ai-log.md` whenever an AI suggestion is changed or rejected, with the evidence.

## Rules that are easy to break

- Pin TypeScript to ~5.9 and Zod to ^3.25.
- Timestamps are `timestamptz(3)`. Plain `timestamptz` makes cursor paging skip rows.
- Email is optional. Blank optional fields are stored as `NULL`.
- The version check lives in the `UPDATE` itself. Duplicate email comes from the unique index.
- The edit form keeps the contact and version from when Edit was clicked. Background refreshes never touch it.
- Escape `\`, `%` and `_` in search. Name-sorted search finds matches first, then sorts.
- Every change and its activity record share one transaction.
- "Acting as" is a demo switch, not authentication.

## Stretch goals

Only after everything in "Ships" in the PRD works. The AI filter, "Describe a view", turns text into ordinary list filters that the user reviews. Never use an LLM for duplicates or conflicts.

## Not in scope

Sign-in, creating or deleting contacts, bulk tag removal, column settings, keyboard shortcuts.
