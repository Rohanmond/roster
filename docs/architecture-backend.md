# Backend architecture

This file owns **structure**: the layers, where a file goes, and what each layer may touch. `docs/prd.md` owns behaviour, and wins wherever the two seem to disagree.

The checklist at the end is ticked as each PR lands. An unticked box is honest, not a bug.

## The shape

```
HTTP request
   │
   ▼
plugins/        logging, request ID, body and cookie parsing,
                origin check, session check          (middleware, in order)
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
plugins/error-handler.ts last middleware, turns any throw into one JSON shape
```

## Layers, and what each may touch

| Layer | May use | Must not |
| --- | --- | --- |
| Route | Zod schemas from `packages/shared`, one service | Write SQL, hold a rule, read the body twice |
| Service | Repositories, other services, the transaction | Know about `req`, `res`, headers or status codes |
| Repository | Kysely and SQL | Decide anything. It takes arguments and returns rows |

A route is thin on purpose: validate, call one service, map the result or error to a status. That is why swapping Express for another framework would touch only `app.ts`, `plugins/` and `routes.ts`.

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
    plugins/
      session.ts        reads the cookie, loads the user, or 401
      origin.ts         rejects a write whose Origin is not ours
      error-handler.ts  the last middleware
    modules/
      auth/             routes, service, repository
      contacts/
      tags/
      activity/
```

`app.ts` and `server.ts` are split so tests can build the app without opening a port.

## The request pipeline, in order

1. Log the request and give it an ID (`pino-http`).
2. Parse JSON and cookies.
3. On a write, check `Origin`. A mismatch is 403.
4. Check the session. No session is 401 `UNAUTHENTICATED`. Only sign-up, sign-in, sign-out and `GET /api/healthz` skip this.
5. Route: validate with Zod. A bad body is 400 `VALIDATION_FAILED` with `fieldErrors`.
6. Service: apply the rules, in a transaction if it writes.
7. Repository: run the SQL.
8. Error handler: turn any throw into `{ code, message, fieldErrors?, requestId }`.

Order matters. The session check must come before any route that needs a user, and the error handler must be added last or Express will not reach it.

## Rules the database enforces, not the code

| Rule | Where it lives |
| --- | --- |
| No two contacts share an email, in any letter case | `contacts_email_uq`, caught as 409 `EMAIL_TAKEN` |
| No two users share a sign-in email | `users_email_uq` |
| A stale save cannot overwrite a newer one | `UPDATE … WHERE id = $1 AND account_id = $2 AND version = $3`, 0 rows is 412 |
| A contact cannot hold the same tag twice | `contact_tags` primary key |

Never check first and write second. Two requests can pass the same check at the same moment.

## Errors

A service throws an error carrying a code. The handler maps it:

| Code | Status |
| --- | --- |
| `VALIDATION_FAILED` | 400 |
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

- [ ] No route file imports from `db/` or contains SQL. *Check:* `grep -rn "kysely\|SELECT\|INSERT" apps/api/src/modules/*/routes.ts` finds nothing. (PR 3)
- [ ] No service file mentions `req`, `res`, `status` or a header. *Check:* `grep -rn "req\.\|res\.\|status(" apps/api/src/modules/*/service.ts` finds nothing. (PR 3)
- [ ] Every repository function takes arguments and returns rows, with no branching on business rules. *Check:* read them. (PR 4)
- [ ] `app.ts` exports a function that builds the app and never calls `listen`. *Check:* `grep -n listen apps/api/src/app.ts` finds nothing. (PR 1)

### Pipeline

- [ ] Middleware is added in the eight steps above, and the error handler is last. *Check:* read `app.ts` top to bottom. (PR 1, finished PR 3)
- [ ] A contact route with no cookie returns 401, not 500. *Check:* test 13. (PR 3)
- [ ] A write with a wrong `Origin` returns 403. *Check:* a `supertest` case. (PR 3)
- [ ] Every response carries a request ID, errors included. *Check:* the error-handler test. (PR 1)

### Data

- [ ] `schema_migrations` exists and a second migration run applies nothing. *Check:* tests 16 and 17. (PR 2)
- [ ] No service runs a `SELECT` to check uniqueness before an `INSERT` or `UPDATE`. *Check:* read the save path, and test 2. (PR 6)
- [ ] The version check sits inside the `UPDATE`, and 0 rows becomes 412. *Check:* test 1. (PR 6)
- [ ] A field edit and its activity row share one transaction. *Check:* test 7. (PR 6)
- [ ] A save that changes nothing writes nothing, and the version does not move. *Check:* test 7. (PR 6)
- [ ] A tag change does not bump the contact's version. *Check:* test 6. (PR 7)
- [ ] Timestamps are `timestamptz(3)`. *Check:* `grep -n timestamptz apps/api/migrations/0001_init.sql` shows `(3)` on every one. (PR 2)

### Accounts

- [ ] The current user comes from the session row only. *Check:* `grep -rn "body.userId\|query.userId\|params.userId" apps/api/src` finds nothing. (PR 3)
- [ ] Only the hash of a session ID is stored, and neither the ID nor the cookie is logged. *Check:* read `auth/service.ts` and the `pino-http` redact list. (PR 3)
- [ ] An unknown email and a wrong password return the same 401 after the same hashing work. *Check:* test 12. (PR 3)
- [ ] Every contact, tag and activity query filters on `account_id`. *Check:* `grep -c account_id` in each repository equals its query count. (PR 4)

### Shape of answers

- [ ] Every error response is `{ code, message, fieldErrors?, requestId }`. *Check:* the error-handler test. (PR 1)
- [ ] Error codes are imported from `packages/shared`, with no string literals in routes. *Check:* `grep -rn "'VERSION_CONFLICT'" apps/api/src/modules` finds only the import. (PR 6)
