# Security

What this app defends against, how, and where each defense lives. `docs/prd.md` owns behaviour and the two architecture files own structure. This file owns the threat model and points at them.

**Public demo.** All signups and the published accounts share one editable workspace. Use fictional values. A real deployment would need membership checks, controlled registration and authentication throttling.

## Threats and defenses

| Threat | Defense | Where it lives |
| --- | --- | --- |
| Stolen database, passwords cracked offline | argon2id, memory-hard, per-user salt | `auth/service.ts` |
| Stolen database, sessions replayed | Only the SHA-256 of the session ID is stored | `sessions.id_hash` |
| Session ID read by page scripts | `HttpOnly` cookie | `auth/routes.ts` |
| Session ID read on the wire | `Secure` in production | `auth/routes.ts` |
| Another site posting as the user (CSRF) | `SameSite=Lax`, plus an `Origin` check on writes | `middleware/origin.ts` |
| Cookie sent to sibling hosts | Omitting `Domain` scopes the session cookie to the issuing host | `auth/routes.ts` |
| Script injected through a contact's name | React escapes text, and `dangerouslySetInnerHTML` is never used | the web app |
| Script injected through a response | Content Security Policy, and `nosniff` | `middleware/security-headers.ts` |
| SQL injection | Kysely parameterizes, and `%`, `_`, `\` are escaped in search | repositories |
| Acting as another user | The user comes from the session row only | `middleware/session.ts` |
| Sign-in disclosing whether an email exists | Unknown email and incorrect password both trigger verification and the same 401 | `auth/service.ts` |
| Secrets in logs or in the repo | `pino` redacts cookies, `Set-Cookie` and bad-JSON bodies, logs paths without the query string, and `.env` is never committed | `middleware/request-logger.ts`, `.gitignore` |
| Internals leaked in an error | 500 returns a generic message and a request ID | `middleware/error-handler.ts` |

## Passwords

argon2id through `@node-rs/argon2`, with **m = 64 MiB, t = 3, p = 1**. That is above the OWASP minimum of 19 MiB and t = 2, and it measures about 80 ms per hash on two cores, which a sign-in can afford.

The package ships prebuilt binaries for macOS arm64 and Linux x64, so there is no `node-gyp` build in CI. It is the one dependency added for this.

The stored value is a PHC string:

```
$argon2id$v=19$m=65536,t=3,p=1$<salt>$<hash>
```

The salt and the parameters live inside it, so `password_hash` needs no second column, and the cost can be raised later while old hashes still verify. Automatic rehashing on sign-in is not implemented.

## Sessions and CSRF

The browser receives a random session ID in a host-only cookie with `HttpOnly`, `SameSite=Lax` and `Path=/`. The API adds `Secure` in production. PostgreSQL stores a digest and expiry, and the API checks the session before protected operations. Sign-out deletes the session and clears the cookie.

The browser clears cached workspace data when sign-out starts. A `roster-sign-out-pending` flag contains no session or user data. It prevents the app from restoring contacts on reload and signals other tabs. On a failed request the user can retry the idempotent sign-out endpoint. Only its 204 response confirms completion.

This flag is a UI safeguard. Clearing or blocking local storage can bypass it, and a failed network request can leave the server session active. On a shared device, retry and confirm sign-out before leaving.

### Why there is no CSRF token

Roster relies on the following controls for its browser client.

- [Origin middleware](../apps/api/src/middleware/origin.ts) checks every write, including sign-in and sign-out, against the exact configured frontend origin. Missing and mismatched origins receive 403. There is no `Referer` fallback.
- `SameSite=Lax` limits when the browser sends the session cookie across sites. A top-level GET can carry it, so GET routes must remain read-only.
- The session identifies the user and workspace. An origin match alone grants no access to protected records.

A bodyless sign-out POST can reach the server without a preflight. The explicit origin check therefore matters even when CORS is configured. Revisit a session-bound CSRF token if new clients require relaxing origin checks or the cookie policy. See [OWASP’s CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).

## Origins and sites

| Environment | Browser request | Behavior |
| --- | --- | --- |
| Production | `https://roster-contact.vercel.app` → `/api/*` | Same origin. Vercel forwards the request to Lightsail. The browser uses a first-party cookie. |
| Local development | `http://localhost:5173` → `http://localhost:3000/api/*` | Different origins on the same site. Axios sends credentials, and Express permits the configured web origin. |

The [CORS middleware](../apps/api/src/middleware/cors.ts) returns a fixed allowed origin from `APP_ORIGIN`. Browsers compare this value with the requesting origin before exposing a cross-origin response. The server separately checks the origin of writes.

In development, a cross-origin PATCH with `If-Match` needs preflight permission. The API answers `OPTIONS` with 204 before the session check, permits `Content-Type` and `If-Match` and advertises a 600-second preflight cache lifetime. A browser can reuse that permission. The production [proxy](deployment.md#topology) keeps browser calls same-origin.

### Search privacy

The API logger strips the query string from the request path and redacts cookie and authorization headers. Search terms can still appear in shared links, browser history and same-origin `Referer` headers. Limit logged headers and review proxy logs before handling personal data.

## XSS

React escapes text in JSX. For example, a contact named `<script>alert(1)</script>` displays as text. Keep field validation separate from output encoding so legitimate values like `O'Brien` and `A & B Ltd` survive a round trip. Avoid raw HTML injection and `eval`.

Vercel applies the following page headers through [vercel.json](../apps/web/vercel.json).

| Header | Value |
| --- | --- |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `same-origin` |

The built web app has no inline script, so that policy needs no `unsafe-inline`. Vite's dev server does inject inline script for hot reload, so the policy is enforced in production only.

There are two header sets, because the app and the API are served by different things. The app's pages carry the CSP above from Vercel; `connect-src 'self'` is enough because `/api` is on the same origin. The API's own responses carry `nosniff` and `Referrer-Policy` and a minimal `default-src 'none'`, since nothing it returns is ever rendered as a page.

## Checklist

Tick a box when the code is true, not when it is planned.

- [x] Passwords are argon2id at m = 64 MiB, t = 3, p = 1. *Check:* read `auth/service.ts`. (PR 3)
- [x] No plain password is logged, returned or stored. *Check:* `grep -rn "password" apps/api/src` shows only hashing and validation. (PR 3)
- [x] An unknown email and a wrong password take the same work and return the same 401. *Check:* test 12. (PR 3)
- [x] The session cookie is `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Secure` in production. *Check:* read the `Set-Cookie` in the sign-in test. (PR 3)
- [x] Only the session ID's hash reaches the database. *Check:* `sessions` has `id_hash` and no plain column. (PR 2)
- [x] The logger redacts the cookie, `Set-Cookie`, the authorization header and bad-JSON bodies. It strips the query from the request path. *Check:* the three log tests in `review.test.ts`. (PR 1, again after review)
- [x] No route that changes state answers `GET`. *Check:* `grep -rn "router.get" apps/api/src/modules` lists reads only. (PR 4, again PR 7)
- [x] `Access-Control-Allow-Origin` is one exact origin read from `APP_ORIGIN`, never `*`. *Check:* `grep -rn "Allow-Origin" apps/api/src` shows no literal `*`. (PR 3)
- [x] An `OPTIONS` preflight is answered before the session check, and a preflight with no cookie gets 204. *Check:* a `supertest` case. (PR 3)
- [x] CORS allows one configured origin. *Check:* inspect `middleware/cors.ts` and the preflight and rejected write cases in `auth.test.ts`.
- [x] The session cookie sets no `Domain` attribute. *Check:* read the `Set-Cookie` in the sign-in test. (PR 3)
- [x] A write with no `Origin` header is rejected, and `Referer` is never read. *Check:* inspect `middleware/origin.ts` and the missing-origin test in `auth.test.ts`. (PR 3)
- [x] A write with a wrong `Origin` returns 403. *Check:* a `supertest` case. (PR 3)
- [x] `dangerouslySetInnerHTML` appears nowhere. *Check:* `grep -rn "dangerouslySetInnerHTML" apps/web/src` finds nothing. (PR 8)
- [x] `innerHTML` and `eval` appear nowhere. *Check:* `grep -rn "innerHTML\|eval(" apps/web/src` finds nothing. (PR 8)
- [x] Security headers are set on every response. *Check:* a `supertest` case asserting all three. (PR 1)
- [x] `x-powered-by` is not sent. *Check:* the headers test asserts it is undefined. (PR 1)
- [x] No raw SQL interpolates a value. *Check:* `grep -rn "sql.raw\|\${" apps/api/src/modules/*/repository.ts` finds no user input. (PR 4)
- [x] `%`, `_` and `\` are literal in search. *Check:* test 8. (PR 5)
- [x] No user ID is read from a body, query or parameter. *Check:* `grep -rn "userId" apps/api/src/modules` shows only session-derived values. (PR 3)
- [x] A 500 returns a generic message plus a request ID, and never a stack. *Check:* the error-handler test. (PR 1)
- [x] No `.env` file and no secret is committed. *Check:* `git log --all --name-only | grep -c "\.env$"` is 0. (every PR)

## Deliberately not here

Named so a reader does not have to guess whether they were forgotten:

| Missing | What production would do |
| --- | --- |
| Rate limiting | A per-IP and per-email limit on sign-in and sign-up, with a lockout after repeated failures |
| Password reset and email verification | A signed single-use token sent by email, and an unverified state until it is used |
| Breached-password check | Reject passwords found in a public breach list, by range query |
| Multi-factor sign-in | TOTP, or a passkey |
| Audit of reads | `contact_activity` records changes only, not who viewed what |
| Rotating session IDs | A new ID periodically during a long session, not only at sign-in |

The current password policy enforces a minimum length. See the [deployment guide](deployment.md) for environment settings and backup considerations.
