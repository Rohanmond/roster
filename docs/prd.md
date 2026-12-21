# Roster PRD v2

Dec 19, 2026 · Rohan Mondal

Roster is a CRM contact workspace. Version 2 puts the brief first, adds accounts so two people can test concurrent edits, and fixes the gaps found in version 1.

## What version 1 was missing

The architecture in v1 was sound. These are the gaps v2 closes, worst first.

| Gap in v1                                                                             | What would have gone wrong                                                 | v2                                                                                                                                             |
| ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **Time.** Phases 3–7 were squeezed from 13.5 hours to 8 with no scope removed         | The conflict flow, the most valuable screen, was near the end of the queue | The created-date filter, company suggestions and AI wait until the core is done, the design is settled before coding, and the plan is re-timed |
| **An expired session** sent people to the sign-in page                                | Any edit in progress was lost                                              | The draft stays on screen. Sign in again, then save                                                                                            |
| **Email was required**                                                                | Departs from the brief, which says unique _when present_                   | Email is optional, and blank is stored as `NULL`                                                                                               |
| **Cursor precision.** Postgres keeps microseconds, JavaScript dates keep milliseconds | Paging reached 50 of 5,000 rows seeded in one transaction                  | `timestamptz(3)`, which reached all 5,000                                                                                                      |
| **Name-sorted search** had no query plan                                              | “smith” took about 1.2 s on 1M rows, against a 300 ms target               | Search first, then sort: 54 ms                                                                                                                 |
| **Search input** was not escaped                                                      | `_` matched all 1M contacts                                                | Wildcards are escaped and phone searches get their own rule                                                                                    |
| **Edit form** had no rule for background refresh                                      | Saving with the refreshed version silently overwrites a colleague          | Contact and version are frozen when Edit is clicked                                                                                            |
| **The 412 response** did not say who changed what                                     | The screen promised “Dana’s edit” with no data behind it                   | The response lists each change with its author and time                                                                                        |
| **Company filter** was exact in the PRD and “contains” in the design                  | Two different features to build and test                                   | Exact match, ignoring letter case. Suggestions come later if time allows                                                                       |
| **Previous page** had no home for its history                                         | Broken after a shared link or browser Back                                 | A rule for where history lives, and a fallback                                                                                                 |
| **Bulk tagging** accepted only existing tags                                          | The design’s “Create tag” option could not work                            | The endpoint takes a tag ID or a new name                                                                                                      |
| **Contacts with no last name** had no sort rule                                       | They all sort to the top of A–Z                                            | They sort by first name                                                                                                                        |
| **Versions** were not pinned                                                          | TypeScript 7.1 crashes `vue-tsc` on day one                                | Pinned versions, checked together                                                                                                              |

## Scope

Everything in the brief ships. Accounts are the one extra that ships with it, because validators will test concurrent edits by signing in as different users. Every other extra waits.

**Ships**

- Contact list with backend search, filters (tags, company), sort (name, created date) and cursor paging
- Contact panel: view, edit, tags, recent activity
- Bulk tag assignment
- Conflict detection with field-by-field merge
- Accounts: sign up, sign in and sign out, with two seeded demo users, Dana and Rohan
- About 5,000 seeded contacts with realistic gaps: missing emails, phones and last names
- Responsive layout, accessibility basics, tests, CI and README

**If time allows, in this order**

1. Created-date filter
2. 1M-row seed script with `EXPLAIN ANALYZE` results in the README
3. Two-browser conflict test in Playwright
4. Dark theme (colours are already in the design spec)
5. Live URL
6. AI filter, “Describe a view”
7. Demo video

**Describe a view** is a text box at the top of the Filter menu. Typing “VIPs at Acme, sorted by name” produces ordinary filters that the user reviews and applies.

- `POST /ai/filters` takes the text and returns only fields the list already supports: `q`, `tag`, `company`, `sort` and `dir`.
- The API checks the answer with the same Zod schema as the list and drops unknown tags. The worst outcome is a wrong filter the user can see and edit.
- The provider key stays on the server. With no key, the box is hidden and everything else works, so reviewers can run the app without one.

**Out, and said so in the README**

- Password reset, email verification, roles and sign-in rate limiting
- Any other AI feature. Duplicates and conflicts are never decided by an LLM
- Creating, deleting, importing or merging contacts
- Bulk tag removal, custom fields, saved views, real-time updates, keyboard shortcuts

Everyone who signs up joins one shared workspace. That is right for a demo, because two new users must be able to edit the same contact. The README must say so, and that production would need invitations and rate limiting.

## Requirements

Use these IDs in commits, tests and the README.

| ID  | Feature         | Done when                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | List            | Shows name, email, phone, company, tags and created date. Newest first, 50 per page.                                                                                                                                                                                                                                                                                                                                                                                            |
| R2  | Search          | Matches any part of name, email or phone. Waits 250 ms after typing. Under 2 characters shows a hint and sends nothing.                                                                                                                                                                                                                                                                                                                                                         |
| R3  | Filter          | Tags (any of) and company (exact, ignoring letter case). Both combine with search and sort. Show company suggestions on open, then refresh after a 250 ms pause in typing. Enter applies the current text immediately. Quick views (Customers, Leads, Prospects, VIP) are one-click tag filters, along with one for every other tag in the workspace, so a new tag appears as soon as it is created. The sidebar lists them A–Z by tag name, the same order as the Filter menu. |
| R4  | Sort            | Name A–Z or Z–A, created newest or oldest. Ties never skip or repeat a row.                                                                                                                                                                                                                                                                                                                                                                                                     |
| R5  | Paging          | Next and Previous work after refresh and browser Back. Any change to search, filter or sort returns to page 1.                                                                                                                                                                                                                                                                                                                                                                  |
| R6  | URL state       | Search, filters, sort, cursor and the open contact are in the URL. Refresh or a shared link restores the view, and Copy link copies it.                                                                                                                                                                                                                                                                                                                                         |
| R7  | View contact    | Open `/contacts/:id` beside the list, in a sheet or on a full page according to screen width. Show fields, tags, timestamps and paged activity, 5 entries per page. Keep the list query when opening and closing.                                                                                                                                                                                                                                                               |
| R8  | Edit contact    | Edit, then Save. First name and company are required, and everything else is optional. Contacts saved before this rule can still hold no company; it is asked for on their next edit. A phone, when given, holds 7 to 15 digits. Errors sit next to their field. Save is disabled while nothing has changed or a save is running.                                                                                                                                               |
| R9  | Unique email    | An email already in use, in any letter case, is rejected on the email field. Several contacts may have no email.                                                                                                                                                                                                                                                                                                                                                                |
| R10 | Unsaved changes | Closing, switching contact, navigating or reloading with edits asks first.                                                                                                                                                                                                                                                                                                                                                                                                      |
| R11 | Conflicts       | A stale save changes nothing. One-sided changes merge automatically, fields both people changed need a choice, and the draft is never lost.                                                                                                                                                                                                                                                                                                                                     |
| R12 | Tags            | Add an existing tag, create one by name, or remove one. Saves immediately.                                                                                                                                                                                                                                                                                                                                                                                                      |
| R13 | Bulk tag        | Select up to 500 contacts across pages and add one tag. The result counts added, already tagged and not found.                                                                                                                                                                                                                                                                                                                                                                  |
| R14 | Activity        | Every real change writes one record with contact, type, author and time. A save that changes nothing writes none.                                                                                                                                                                                                                                                                                                                                                               |
| R15 | Sign up         | Name, email and a password of at least 10 characters. An email already registered, in any letter case, is rejected on the email field. Success signs the user in.                                                                                                                                                                                                                                                                                                               |
| R16 | States          | Loading, refreshing, no results, invalid input, save failed, conflict and offline each have a designed state.                                                                                                                                                                                                                                                                                                                                                                   |
| R17 | Sign in and out | A wrong password and an unknown email give the same message. Signing out ends the session on the server, so the old cookie stops working.                                                                                                                                                                                                                                                                                                                                       |
| R18 | Protected app   | Signed-out users go to sign-in, then back to the page they asked for. If a session ends during an edit, the draft stays on screen.                                                                                                                                                                                                                                                                                                                                              |

## Data model

Six PostgreSQL tables. `account_id` holds one fixed value here, but every contact index starts with it, so the schema is already shaped for many accounts.

```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id    uuid NOT NULL,
  name          text NOT NULL CHECK (name <> ''),
  email         text NOT NULL CHECK (email <> ''),
  password_hash text NOT NULL,
  created_at    timestamptz(3) NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_uq ON users (lower(email));

CREATE TABLE sessions (
  id_hash    bytea PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz(3) NOT NULL,
  created_at timestamptz(3) NOT NULL DEFAULT now()
);

CREATE TABLE contacts (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL,
  first_name text NOT NULL CHECK (first_name <> ''),
  last_name  text,
  email      text CHECK (email <> ''),
  phone      text,
  company    text,
  version    integer NOT NULL DEFAULT 1,
  created_at timestamptz(3) NOT NULL DEFAULT now(),
  updated_at timestamptz(3) NOT NULL DEFAULT now(),
  sort_name  text GENERATED ALWAYS AS (
    lower(coalesce(last_name || ' ', '') || first_name)) STORED,
  search_text text GENERATED ALWAYS AS (
    lower(first_name || ' ' || coalesce(last_name, '') || ' ' ||
          coalesce(email, '') || ' ' ||
          regexp_replace(coalesce(phone, ''), '\D', '', 'g'))) STORED
);

CREATE UNIQUE INDEX contacts_email_uq ON contacts (account_id, lower(email));
CREATE INDEX contacts_name_idx    ON contacts (account_id, sort_name, id);
CREATE INDEX contacts_created_idx ON contacts (account_id, created_at DESC, id DESC);
CREATE INDEX contacts_company_idx ON contacts (account_id, lower(company) text_pattern_ops);
CREATE INDEX contacts_search_idx  ON contacts USING gin (search_text gin_trgm_ops);

CREATE TABLE tags (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL,
  name       text NOT NULL CHECK (name <> '')
);
CREATE UNIQUE INDEX tags_name_uq ON tags (account_id, lower(name));

CREATE TABLE contact_tags (
  contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  tag_id     uuid NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (contact_id, tag_id)
);
CREATE INDEX contact_tags_tag_idx ON contact_tags (tag_id, contact_id);

CREATE TABLE contact_activity (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_id uuid NOT NULL,
  contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  type       text NOT NULL CHECK (type IN ('CONTACT_UPDATED', 'TAG_ADDED', 'TAG_REMOVED')),
  payload    jsonb NOT NULL,
  contact_version integer,
  actor_id   uuid NOT NULL REFERENCES users(id),
  created_at timestamptz(3) NOT NULL DEFAULT now()
);
CREATE INDEX contact_activity_idx ON contact_activity (contact_id, id DESC);

CREATE TABLE schema_migrations (
  version    text PRIMARY KEY,
  name       text NOT NULL,
  checksum   text NOT NULL,
  applied_at timestamptz(3) NOT NULL DEFAULT now()
);
```

- **`users` are people who sign in, and `contacts` are the records they edit.** Their emails are separate and follow separate rules.
- **Blank is `NULL`.** The API trims every field and turns an empty optional field into `NULL`. A unique index allows any number of `NULL` emails.
- **`version` and `updated_at` move together**, on field edits only. Tagging is a separate event, so a colleague adding a tag never causes a conflict.
- **`contact_activity.contact_version`** is the contact’s version after a field edit. It lets the API list everything that changed since a given version.
- **`schema_migrations` records which SQL files have run.** `version` is the file prefix (`0001`), and `checksum` is the SHA-256 of the file. The runner takes an advisory lock before anything else (even before creating its own table, because `CREATE TABLE IF NOT EXISTS` is not safe when two runners start together), skips applied versions, and runs each new file and its row in one transaction. If an applied file was edited, it stops with an error. The fix is a new migration, never an edit.
- **Payloads** are `{"changes": {"company": {"from": "Acme", "to": "Acme Corp"}}}` for edits and `{"tagId": "…", "tagName": "VIP"}` for tags.

## Search, sort and paging

**Search text.** Trim and lowercase the query, then escape `\`, `%` and `_`. If it holds only phone characters (digits, spaces, `+ - ( ) .`), strip it to digits before matching.

**Two query shapes.** The sort decides which one runs.

| Search with  | Shape                                                 | Typical   | Slowest measured                                        | Why                                                    |
| ------------ | ----------------------------------------------------- | --------- | ------------------------------------------------------- | ------------------------------------------------------ |
| Created sort | Plain query with `LIMIT`                              | 1–55 ms   | 158 ms (no match, “zq”)                                 | Postgres walks the date index and stops early          |
| Name sort    | Find matches first in a `MATERIALIZED` CTE, then sort | 35–300 ms | 448 ms (a later page of “com”, which is in many emails) | The plain query took 1.0–1.6 s for some ordinary names |

Timings are medians of repeated runs on Postgres 16 with 1M made-up contacts, after `VACUUM ANALYZE`. Re-run them on your own machine before quoting them. The target at 1M rows is about 300 ms for ordinary searches and under 500 ms at worst.

Apply the `LIMIT` before joining back to `contacts`. Joining first pushed the “com” search past 1 second.

```sql
-- name sort with search, first page
WITH matches AS MATERIALIZED (
  SELECT id, sort_name FROM contacts
  WHERE account_id = $1 AND search_text LIKE $2
  -- plus active filters
  -- later pages: AND (sort_name, id) > ($3, $4)
), page AS (
  SELECT id, sort_name FROM matches
  ORDER BY sort_name, id
  LIMIT 51
)
SELECT c.* FROM page p JOIN contacts c USING (id)
ORDER BY p.sort_name, p.id;
```

**Cursor.** Each page filters on `(sort value, id)` after the last row and fetches one extra row to know whether a next page exists. The cursor is base64url JSON holding the sort, the last value, the ID and a hash of the filters. A cursor that does not match the current filters gets a 400, and the UI returns to page 1.

**Previous.** The web app keeps the list of cursors visited in `sessionStorage`, keyed by the filters. Previous looks up the current URL cursor in that list and goes to the one before it, so it stays correct after browser Back. If the cursor is not in the list, as with a shared link, the button reads “First page”.

**Count.** Count at most 1,001 matches, and show “1,000+” at the cap.

## Accounts and sessions

- **Passwords** are hashed with argon2id through `@node-rs/argon2` (m = 64 MiB, t = 3, p = 1), with a random salt for each user. The salt and the parameters live inside the stored PHC string, so the cost can be raised later while old hashes still verify.
- **A session** is a random 32-byte ID. The browser gets the ID in a cookie, and the database stores only its SHA-256 hash. It lasts 7 days.
- **The cookie** is `HttpOnly`, `SameSite=Lax` and `Path=/`, plus `Secure` in production.
- **Writes** whose `Origin` header does not match the web app get 403. Development runs cross-origin too (`localhost:5173` to `localhost:3000`), so CORS and the `Origin` check behave as they will in production.
- **No `GET` changes state.** `SameSite=Lax` does send the cookie on a top-level `GET`, so every write is `POST`, `PATCH` or `DELETE`.
- **The app and the API are different origins of the same site**, `app.` and `api.` of one domain. `Lax` therefore still sends the cookie, and still blocks a cross-site write. CORS allows exactly one origin, read from `APP_ORIGIN`, with credentials. Because `If-Match` is not a safelisted header, every save sends an `OPTIONS` preflight, which is answered before the session check. The cookie carries no `Domain` attribute.
- **Only `Origin` is checked.** `Referer` is never used as a fallback, because `Referrer-Policy: same-origin` strips it from cross-origin requests. A write with no `Origin` is rejected.
- **Every response carries** a Content Security Policy, `X-Content-Type-Options: nosniff` and `Referrer-Policy: same-origin`. The policy is enforced in production, because Vite's dev server injects inline script.
- **The current user comes only from the session.** The API never takes a user ID from the request, and activity records use the session’s user.
- **Sign-in** does the same hashing work for an unknown email, so timing does not reveal which accounts exist.
- **The return address** after sign-in must be a path inside the app. Anything else goes to `/contacts`.
- **Signing out** deletes the session row and clears cached contacts and the selection. Unsaved edits ask first.

**Testing two users:** tabs in one browser share a cookie, so they share a user. Use a normal window and a private window, or two browsers. If another tab signs in as someone else, this tab shows the new user the next time it gets focus. The README must explain this and list the demo accounts.

## API contract

REST and JSON under `/api`. Every error is `{ code, message, fieldErrors?, requestId }`. Every route needs a session and returns 401 `UNAUTHENTICATED` without one, except sign-up, sign-in, sign-out and the health check.

| Endpoint                           | Purpose                                                                                                                                  | Responses                                                                                          |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `POST /auth/sign-up`               | `{name, email, password}`. Creates the user and signs in                                                                                 | 201 user · 400 · 409 `EMAIL_TAKEN`                                                                 |
| `POST /auth/sign-in`               | `{email, password}`                                                                                                                      | 200 user · 400 · 401 `UNAUTHENTICATED`, the same answer for an unknown email and a wrong password  |
| `POST /auth/sign-out`              | Ends the session                                                                                                                         | 204, even when already signed out                                                                  |
| `GET /auth/me`                     | The signed-in user                                                                                                                       | 200 `{id, name, email}` · 401                                                                      |
| `GET /contacts`                    | List: `q, tag, company, sort, dir, limit, cursor`                                                                                        | 200 `{items, nextCursor, total: {value, capped}}` · 400                                            |
| `GET /contacts/companies`          | `prefix`. Up to 50 company names that start with it, ignoring letter case, A–Z, once each                                                | 200 `string[]` · 400                                                                               |
| `GET /contacts/:id`                | One contact with tags                                                                                                                    | 200 with `ETag: "<version>"` · 404                                                                 |
| `PATCH /contacts/:id`              | Changed fields only, with `If-Match: "<version>"`                                                                                        | 200 · 400 · 404 · 409 `EMAIL_TAKEN` · 412 `VERSION_CONFLICT` · 428 missing or malformed `If-Match` |
| `GET /tags`                        | All tags                                                                                                                                 | 200                                                                                                |
| `POST /contacts/:id/tags`          | Add by `tagId` or `name`                                                                                                                 | 200 · 400 · 404                                                                                    |
| `DELETE /contacts/:id/tags/:tagId` | Remove a tag                                                                                                                             | 204 · 404                                                                                          |
| `POST /tags/bulk-assign`           | `{tagId or name, contactIds}`, up to 500. IDs are compared in lowercase, and a new tag is created only when at least one contact matches | 200 `{applied, alreadyTagged, notFound}` · 400                                                     |
| `GET /contacts/:id/activity`       | Newest first, with `cursor`                                                                                                              | 200 `{items, nextCursor}`                                                                          |
| `GET /healthz`                     | Is the API up                                                                                                                            | 200                                                                                                |

- **412 body:** `{ code, message, requestId, current, changes: [{ field, from, to, actor, at }] }`, where `changes` covers everything since the version sent and `actor` is `{ id, name }`. If the actor is the current user, they edited the contact in another tab. `current` and `changes` are read in one `REPEATABLE READ` transaction, so they always describe the same version.
- **`If-Match` is exactly one strong tag**, `"3"`. A weak `W/"3"`, a half-written header or a version past the `integer` range gets 428.
- **Every API response is `Cache-Control: no-store`, and `If-None-Match` is ignored.** The ETag is the version, which a tag change never bumps, so a 304 could hide a new tag.
- **The version check lives in the `UPDATE` itself:** `WHERE id = $1 AND account_id = $2 AND version = $3`. Checking first in code leaves a gap for another save.
- **409 comes from the unique index**, not a lookup beforehand, for the same reason.
- **Each change and its activity record share one transaction.** A tag record is written only when a row was really added or removed.
- **Tag filters use names, not IDs,** and repeat for several tags: `?tag=VIP&tag=Lead`. Links stay readable, and quick views work on any database. The seed must create Lead, Customer, Prospect and VIP.

## Concurrent edits

```mermaid
flowchart LR
  E["Click Edit<br/>freeze contact and version"] --> V["Click Save<br/>send changed fields with the frozen version"]
  V --> Q{"Same version?"}
  Q -- yes --> D["Saved<br/>version goes up by 1, activity recorded"]
  Q -- no --> C["412, nothing saved<br/>latest contact, and who changed each field"]
  C --> M["Merge field by field<br/>one side changed: automatic<br/>both changed: you choose"]
  M -- "save again with the latest version" --> V
```

Each field is compared three ways: **base** (frozen at Edit), **mine** (the form) and **theirs** (the latest from the server).

| Changed by             | Result                                               |
| ---------------------- | ---------------------------------------------------- |
| Nobody                 | Nothing to do                                        |
| Only me                | Keep mine                                            |
| Only them              | Take theirs, listed as merged automatically          |
| Both, same value       | No conflict                                          |
| Both, different values | I choose: your edit, their edit, or type a new value |

- Background refreshes may update the list and the panel, but never the open form or its frozen version.
- After merging, the latest contact becomes the new base. A second conflict runs the same flow again.
- A merged save can still hit a duplicate email. That error goes on the email field and the draft stays.
- A failed or offline save keeps the form open with the draft intact.

## Stack and versions

A pnpm monorepo: `apps/web`, `apps/api` and `packages/shared`, which holds the Zod schemas and types both sides import.

| Layer                      | Choice                                                                                                                               | Pin                                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| Language                   | TypeScript                                                                                                                           | **\~5.9**. `typescript-eslint` needs below 6.1.                                                     |
| Validation                 | Zod                                                                                                                                  | **^3.25**. The shared schemas and the API are built on it, and `@hookform/resolvers` 5 supports it. |
| Frontend                   | React and Vite                                                                                                                       | React 19, Vite 7                                                                                    |
| Forms                      | React Hook Form with `zodResolver` from `@hookform/resolvers`                                                                        | 7                                                                                                   |
| Server state               | TanStack Query for React                                                                                                             | 5                                                                                                   |
| Routing                    | React Router with a declarative route table under a data router (for `useBlocker`), with `RequireAuth` and `GuestOnly` layout routes | 7                                                                                                   |
| HTTP client                | axios, one instance in `api/client.ts`                                                                                               | ^1.22                                                                                               |
| UI state                   | React state. One `useSelection` hook holds the bulk selection                                                                        | —                                                                                                   |
| Components                 | Tailwind v4 with hand-written components on the design tokens, following the Figma file                                              | Tailwind 4                                                                                          |
| Backend                    | Node and Express                                                                                                                     | Node 22, Express 5                                                                                  |
| Request logs               | `pino-http`, which also gives each request its ID                                                                                    | Latest                                                                                              |
| Sessions                   | `cookie-parser`, with Node’s own `crypto` for hashing                                                                                | Latest                                                                                              |
| Passwords                  | `@node-rs/argon2`, with prebuilt binaries so CI needs no compiler                                                                    | Latest                                                                                              |
| Deployment, if time allows | Two Lightsail resources, `app.` and `api.` of one domain                                                                             | —                                                                                                   |
| Database                   | PostgreSQL and Kysely                                                                                                                | Postgres 16                                                                                         |
| Migrations                 | Our own small runner for plain SQL files, tracked in `schema_migrations`                                                             | None to install                                                                                     |
| Tests                      | Vitest, React Testing Library, MSW, and `supertest` with real Postgres                                                               | Latest                                                                                              |

**Who owns which state:** the URL owns list state, TanStack Query owns server data, including the signed-in user, React Hook Form owns the form, and one `useSelection` hook owns the bulk selection. Nothing is stored twice.

## Tests

Each test is written first, in the PR that builds its feature. Never cut tests 1 to 5, 12 or 13.

| #   | Risk                      | Test                                                                                                                                                            | Where     |
| --- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| 1   | Lost update               | Two saves with the same version: the second gets 412 and the first survives                                                                                     | API       |
| 2   | Duplicate email           | `A@x.com` against `a@x.com` gives 409, and two contacts with no email are fine                                                                                  | API       |
| 3   | Lost rows in paging       | 200 contacts inserted in one transaction page through with no gaps or repeats, in both sorts                                                                    | API       |
| 4   | Merge rules               | Every row of the merge table above, as plain function tests                                                                                                     | Unit      |
| 5   | Conflict screen           | A 412 keeps the draft, shows only contested fields, then saves with the new version                                                                             | Component |
| 6   | Bulk tagging              | Running it twice adds N, then 0, with one activity record per contact                                                                                           | API       |
| 7   | Activity                  | A failed save writes none, and a save that changes nothing writes none                                                                                          | API       |
| 8   | Search input              | `_` and `%` are literal, and `(415) 555` finds `415555…`                                                                                                        | API       |
| 9   | Stale responses           | A slow “jo” response never replaces “john” results                                                                                                              | Component |
| 10  | URL state                 | Changing a filter clears the cursor, and Back restores the earlier page                                                                                         | Component |
| 11  | Form errors               | Invalid email and a 409 both appear on the email field                                                                                                          | Component |
| 12  | Accounts                  | Sign-up works once per email in any letter case, and a wrong password and an unknown email get the same 401                                                     | API       |
| 13  | Protected API             | Contact routes return 401 without a session, and a cookie stops working after sign-out                                                                          | API       |
| 14  | Return address            | A signed-out user goes to sign-in, then back to the page they asked for. An outside address is ignored                                                          | Component |
| 15  | Session ends mid-edit     | A 401 on save keeps the draft and asks the user to sign in again                                                                                                | Component |
| 16  | Migrations run once       | A run on an empty database creates the tables and records each file (`0001`, `0002`), and a second run applies nothing                                          | API       |
| 17  | Migrations are not edited | Changing an applied file makes the runner stop with a checksum error                                                                                            | API       |
| 18  | Contact navigation        | Open from a filtered list, check the sheet keyboard controls and return to the same row or card. A 404 overrides stale details. Show more loads older activity. | Component |
| 19  | Panel latency             | Activity starts while details are pending. Details stay visible if activity fails.                                                                              | Component |
| 20  | Suggestion request volume | Open the company picker and type rapidly. Only the initial and settled prefixes trigger lookups.                                                                | Component |

CI runs ESLint (TypeScript and React Hooks rules), `tsc` and all tests on every push.
