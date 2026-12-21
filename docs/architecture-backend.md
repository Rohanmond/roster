# Backend architecture

This file owns **structure**: the layers, where a file goes, and what each layer may touch. `docs/prd.md` owns behaviour, and wins wherever the two seem to disagree.

The checklist at the end is ticked as each PR lands. An unticked box is honest, not a bug.

## The shape

```
HTTP request
   │
   ▼
middleware/        logging, request ID, security headers, CORS and preflight,
                body and cookie parsing, origin check, session check
                                                      (middleware, in order)
   │
   ▼
modules/*/routes.ts      validates input with Zod, chooses the status code
   │
   ▼
modules/*/service.ts     the rules, and the transaction boundary
   │
   ▼
modules/*/repository.ts  SQL, through Kysely
   │
   ▼
PostgreSQL               unique indexes and the version check
   │
   ▼
middleware/error-handler.ts last middleware, turns any throw into one JSON shape
```

## Layers, and what each may touch

| Layer | May use | Must not |
| --- | --- | --- |
| Route | Zod schemas from `packages/shared`, one service | Write SQL, hold a rule, read the body twice |
| Service | Repositories, other services, the transaction | Know about `req`, `res`, headers or status codes |
| Repository | Kysely and SQL | Decide anything. It takes arguments and returns rows |

A route is thin on purpose: validate, call one service, map the result or error to a status. That is why swapping Express for another framework would touch only `app.ts`, `middleware/` and `routes.ts`.

## Files

```
apps/api/
  migrations/           0001_init.sql, and one file per later change
  src/
    app.ts              builds the Express app and returns it. Tests import this
    server.ts           reads the port and listens. Nothing else
    config.ts           reads env once, fails loudly if something is missing
    db/
      connection.ts     the Kysely instance and the pg pool
      migrate.ts        the runner that uses schema_migrations
      seed.ts           5,000 contacts, four tags, two users
    test-database.ts    testPool() and resetSchema(): the only way tests empty a database
    middleware/
      session.ts        reads the cookie, loads the user, or 401
      cors.ts           one allowed origin, and answers OPTIONS
      origin.ts         rejects a write whose Origin is not ours
      security-headers.ts  CSP, nosniff, Referrer-Policy
      web-app.ts        serves the built web app outside /api, in production only
      error-handler.ts  the last middleware
    modules/
      auth/             routes, service, repository
      contacts/
      tags/
      activity/
```

`app.ts` and `server.ts` are split so tests can build the app without opening a port.

## The request pipeline, in order

1. Log the request and give it an ID (`pino-http`). The path is logged without its query string, and cookies, `Set-Cookie` and bad-JSON bodies are redacted (`middleware/request-logger.ts`). In production (`WEB_DIST` set), any path outside `/api` is then answered by `middleware/web-app.ts`: a file from the built app, or `index.html` for a deep link, with the page CSP. Nothing below runs for those.
2. Set the security headers and `Cache-Control: no-store`, so even a 401 carries them.
3. Set the CORS headers, and answer an `OPTIONS` preflight with 204 right here. A preflight carries no cookie, so it must never reach the session check. Then gzip any response over 1 kB (`compression`): a page of 50 contacts shrinks about five times.
4. Parse JSON and cookies. A body that is not valid JSON is 400 `VALIDATION_FAILED`, not 500.
5. On a write, check `Origin`. A mismatch is 403, and a missing one is too.
6. Check the session. No session is 401 `UNAUTHENTICATED`. Only sign-up, sign-in, sign-out and `GET /api/healthz` skip this.
7. Route: validate with Zod. A bad body is 400 `VALIDATION_FAILED` with `fieldErrors`.
8. Service: apply the rules, in a transaction if it writes.
9. Repository: run the SQL.
10. Error handler: turn any throw into `{ code, message, fieldErrors?, requestId }`.

Order matters in both directions. The preflight must be answered before the session check, or every save fails with a 401. The session check must come before any route that needs a user. The error handler must be added last, or Express will not reach it.

## Rules the database enforces, not the code

Why they live there is below. Which index serves which query, and how paging and search use them, is in `docs/database.md`.

| Rule | Where it lives |
| --- | --- |
| No two contacts share an email, in any letter case | `contacts_email_uq`, caught as 409 `EMAIL_TAKEN` |
| No two users share a sign-in email | `users_email_uq` |
| A stale save cannot overwrite a newer one | `UPDATE … WHERE id = $1 AND account_id = $2 AND version = $3`, 0 rows is 412 |
| A contact cannot hold the same tag twice | `contact_tags` primary key |
| A contact's version is 1 or more | `contacts_version_check` (migration 0003) |

Never check first and write second. Two requests can pass the same check at the same moment.

## Errors

A service throws an error carrying a code. The handler maps it:

| Code | Status |
| --- | --- |
| `VALIDATION_FAILED` | 400, and 413 for a body over the 100 kB limit (the handler answers it directly) |
| `UNAUTHENTICATED` | 401 |
| `NOT_FOUND` | 404 |
| `EMAIL_TAKEN` | 409 |
| `VERSION_CONFLICT` | 412 |
| `VERSION_REQUIRED` | 428 |
| anything else | 500, logged with its request ID, message not shown to the user |

Codes live in `packages/shared` so the web app matches on them, never on message text.

## Checklist

Tick a box when the code is true, not when it is planned. The PR column says where it becomes true.

### Layering

- [x] No route file imports from `db/` or contains SQL. *Check:* `grep -rn "kysely\|SELECT\|INSERT" apps/api/src/modules/*/routes.ts` finds nothing. (PR 3)
- [x] No service file mentions `req`, `res`, `status` or a header. *Check:* `grep -rn "req\.\|res\.\|status(" apps/api/src/modules/*/service.ts` finds nothing. (PR 3)
- [x] Every repository function takes arguments and returns rows, with no branching on business rules. *Check:* read them. (PR 4)
- [x] `app.ts` exports a function that builds the app and never calls `listen`. *Check:* `grep -n listen apps/api/src/app.ts` finds nothing. (PR 1)

### Pipeline

- [x] Middleware is added in the ten steps above, and the error handler is last. *Check:* read `app.ts` top to bottom. (PR 1, finished PR 3)
- [x] A contact route with no cookie returns 401, not 500. *Check:* test 13. (PR 3)
- [x] Every response carries a request ID, errors included. *Check:* the error-handler test. (PR 1)

### Data

- [x] API tests may empty only a database whose name ends in `_test`. *Check:* `grep -rn "DROP SCHEMA" apps/api/src` finds only `test-database.ts`, which reads `current_database()` first and refuses anything else. (PR 12)

- [x] No service runs a `SELECT` to check uniqueness or a version before an `INSERT` or `UPDATE`. *Check:* read the save path, and tests 1 and 2. (PR 6)

Index, paging, transaction and migration checks live in `docs/database.md`.

### Accounts

- [x] Every contact, tag and activity query filters on `account_id`. *Check:* `grep -c account_id` in each repository equals its query count. (PR 4)

Password, session, CSRF and header checks live in `docs/security.md`.

### Shape of answers

- [x] Every error response is `{ code, message, fieldErrors?, requestId }`. *Check:* the error-handler test. (PR 1)
- [x] Error codes are imported from `packages/shared`, with no string literals in routes. *Check:* `grep -rn "'VERSION_CONFLICT'" apps/api/src/modules` finds only the import. (PR 6)
