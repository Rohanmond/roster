# Settled decisions

These are decided. Do not reopen one without asking, and update this table if one changes.

| Decision | Why | Instead of |
| --- | --- | --- |
| PostgreSQL 16 with `pg_trgm` | Case-insensitive unique email, substring search and same-transaction activity, all in one database | SQLite, MongoDB |
| Express 5 | Widely known and easy to explain. Routes stay thin, so the rules do not depend on it | Fastify, NestJS |
| Kysely and plain SQL migrations | The SQL stays visible and easy to explain | A full ORM |
| Cursor paging on `(sort value, id)` | Stays correct and fast on large tables | `OFFSET` |
| Show exact totals through 10,000 matches and “10,000+” above that | The 5,000-contact demo gets an exact total. The count query stops after 10,001 matches for larger workspaces | `COUNT(*)` on every request |
| Name sort goes by first name, then last name | The list shows “Arjun Khan”, so any other order looks broken. The assignment only asks for “Sort by Name” | Last name first, the original order, which put Arjun Kobayashi after every Khan |
| `timestamptz(3)` | JavaScript dates keep milliseconds. With microseconds, paging reached 50 of 5,000 rows seeded in one transaction | Plain `timestamptz` |
| Integer `version` with `If-Match` | The check is atomic inside the `UPDATE` | Comparing `updated_at` |
| 412 for a stale save, 409 for a duplicate email | The UI can tell the two apart | One status for both |
| Field-by-field merge | Nobody loses work, and people choose only where both changed a field | Reload and lose the draft |
| Tags save at once and never bump the version | A colleague adding a tag should not cause a conflict | Tags inside the edit form |
| Contact email is optional, and unique when present | Many CRM contacts have only a phone, but two contacts must never share an email | Required email |
| Real accounts: sign up, sign in, sign out | Concurrent edits need two real users to test and demo | An "Acting as" switch with no sign-in |
| Everyone joins one shared workspace | Two new users must be able to edit the same contact | A workspace for each user |
| Session in Postgres, ID in an `HttpOnly` cookie | Signing out really ends the session, and page scripts cannot read the ID | A JWT in `localStorage` |
| argon2id for passwords, through `@node-rs/argon2` | The OWASP first choice, and the package ships prebuilt binaries so CI needs no compiler | Node's own `scrypt`, `bcrypt` |
| Frontend on Vercel, API on a Lightsail instance, joined by a Vercel rewrite of `/api/*` so the browser sees one origin | `vercel.app` and the backend host are different sites, so a direct call would make the session cookie third-party, which Safari blocks. Through the rewrite the cookie stays first-party `SameSite=Lax`, the `Origin` check still works, and no domain has to be bought. Development keeps two origins so CORS stays tested | Two subdomains of a bought domain (the first plan), the browser calling the API host directly with `SameSite=None`, the API serving the built app from one container |
| `SameSite=Lax` and an `Origin` check, with no CSRF token | Two layers that need no token, and the app is same-origin | A synchronizer or double-submit token |
| Security headers written by hand | Ten lines, no dependency, and every value can be explained | `helmet` |
| Company filter is a typed exact match | Tag and company cover the common views | Suggestions with their own endpoint, until time allows |
| Test first, one small PR per feature | Each step is checked and easy to explain | Writing tests at the end |
| `account_id` on business tables, one fixed value | The schema is ready for many accounts | Adding it later |
| Sidebar with quick views | Every item leads somewhere real | Top bar with tabs |
| Own SQL migration runner with checksums, tracked in `schema_migrations` | Plain SQL stays visible and the logic is easy to explain | Kysely Migrator, Prisma |
| AI filter is a stretch goal | The core comes first | Building AI features early |
| axios for HTTP, one instance in `api/client.ts` | One interceptor maps every failure to the API's error code, and credentials and a timeout are set once. The developer already uses it in production | `fetch` with a small wrapper |
| Hand-written Tailwind components on the design tokens, no component library | The screens follow the Figma file and the design spec exactly, with no library styles to override, and every line of focus and Escape handling can be explained | shadcn/ui |
| React 19 for the web app | React is the stack the developer knows in depth, so every line can be explained and defended | Vue 3 |
| React Router with a declarative route table (`Routes`), mounted under a data router with one catch-all route, and `RequireAuth` and `GuestOnly` layout routes | Access rules are plain components that read `useSession()`. The data router is there only for `useBlocker`, so a form can stop navigation while edits are unsaved. There are no loaders | Data-router loaders; a custom click and popstate guard on `BrowserRouter` |
| Sign out asks first when edits are unsaved, and a session that ends mid-edit keeps the form open | The design spec says both. Redirecting to sign-in would unmount the form and lose the draft, so `RequireAuth` waits while edits exist and the form's banner opens sign-in in a new tab | Saving the draft to storage and restoring it after sign-in |
| A phone holds 7 to 15 digits in any layout, checked in `packages/shared` | The design spec asks for “Enter 7 to 15 digits”. One schema serves the form and the API, and search already strips a phone to digits | Checking on the client only |
| Each feature has `api.ts` and a `hooks/` folder | Calls, cache keys and hooks for one feature sit together, one file per main hook with its test beside it, and a component only calls a hook | Queries written inside components |
| API paths, query keys and route paths as constant objects | One place to change each, and a typo fails the type check | String literals at each call |
| The panel adds a tag through the same dialog as bulk tagging, opened from + | One picker to build, test and make accessible: search, radios, Create and the focus trap. It also keeps a long tag list off the narrow panel | An inline combobox on the Tags line, as the component table first said |
| A bulk removal with no answer refreshes the list and says what Try again will do | The first try may have been saved, and a colleague may have put the tag back since. The user decides with that in mind. The gap that is left is small, and activity shows every step | An operation ID with stored results, which needs a table and cleanup |
| Bulk removal offers every tag in use, and reports how many contacts didn’t have it | The selection can span pages and holds only IDs, so the browser doesn’t know those contacts’ tags | A lookup endpoint for the selected contacts’ tags |
| Keep unused tags out of the sidebar and show them in Filter only while selected | People can uncheck a stale filter without clearing the others. Add tag still offers every saved tag. `GET /tags` marks it `unused`. Activity keeps its tag, and nobody can delete a tag while someone else is adding it | Deleting the tag with its last link; a separate delete-tag screen |
| Dark theme through `light-dark()` in each token and `color-scheme` on `<html>`, with a System, Light, Dark switch | One list of tokens holds both values, the device setting works before any script runs, and native controls and scrollbars follow too. A saved pick is applied before the first paint by `public/theme-init.js`, a same-origin script that `script-src 'self'` allows | A second `[data-theme=dark]` block repeating every token, an inline script in `index.html`, or applying it in `main.tsx`, which can paint light first on a slow network |
