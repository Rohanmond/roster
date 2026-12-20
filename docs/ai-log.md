# AI usage log

Running log for the README's "AI usage" section. Add an entry whenever an AI suggestion is accepted with changes or rejected. Keep it honest and specific (what was suggested, what we did instead, evidence).

| Date | Tool | Phase / area | Suggestion | What we did | Evidence / why |
| --- | --- | --- | --- | --- | --- |
| 2026-12-19 | Claude | Planning / design | Several generated UI directions (generic Tailwind admin with sidebar; "Quiet Ledger"; a sidebar layout copied from a ChatGPT design) | Rejected the first two. First rejected the third as well, then chose it after a review fixed its flaws: conflict actions, contrast, missing mobile bulk tagging, and controls for features not being built | `docs/design-spec.md`, and the version history of the Figma file |
| 2026-12-19 | Claude | Planning / scope | Keyboard shortcuts + ⌘K command palette as "signature details" | Removed | Not needed for the brief; added surface area with no reviewer value |
| 2026-12-19 | Claude | Planning / AI scope | LLM for duplicate detection and conflict explanation | Rejected; deterministic only | Must be exact, testable, auditable |
| 2026-12-19 | Claude | Planning / scope | Replace sign-in with an "Acting as" switch between two demo users, to save time | Rejected. Sign up, sign in and sign out are back in, and the created-date filter and company suggestions wait | Validators will test concurrent edits by signing in as different users |
| 2026-12-20 | Claude | PR 1 / tooling | Allow esbuild's build script with `onlyBuiltDependencies`, first in `pnpm-workspace.yaml` and then in `package.json` | Both were wrong. pnpm 12 removed that setting and ignores the `package.json` field. Replaced with the `allowBuilds` map after reading the pnpm docs | Two failed installs. The version was never asked for before advising |
| 2026-12-20 | Claude | PR 1 / security | Scaffolded the API without disabling `x-powered-by` | Added `app.disable('x-powered-by')` and a test asserting the header is absent | Spotted in the running server's own request log |
| 2026-12-19 | Claude | Planning / backend | Use Fastify for the API, for its built-in testing, logging and validation hooks | Changed to Express 5, with `supertest` and `pino-http` filling those gaps | Express is easier to explain, and the brief allows any backend framework |
| 2026-12-20 | Claude | PR 3 / structure | Named the middleware folder `plugins/`, left over from the Fastify plan | Renamed to `middleware/`, the Express term, and updated every import and doc | Spotted by the developer while reading the file layout |
| 2026-12-20 | Claude | PR 3 / process | Gave the test change that passes a pool to `buildApp` before the `app.ts` that accepts one | Gave `app.ts` next, then the remaining files in import order so each one compiled | The developer noticed the missing step |
| 2026-12-20 | Claude | PR 4 / query design | Wrote the tag filter as `EXISTS (...)` | Rewrote it as a `MATERIALIZED` CTE, as `docs/database.md` requires | Caught while ticking the database checklist. `EXPLAIN ANALYZE` now shows an index-only scan on `contact_tags_tag_idx` |
