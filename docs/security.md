# Security

What this app defends against, how, and where each defense lives. `docs/prd.md` owns behaviour and the two architecture files own structure. This file owns the threat model and points at them.

This is a small app with real sign-in, not a hardened production deployment. The last section names what is deliberately missing.

## Threats and defenses

| Threat | Defense | Where it lives |
| --- | --- | --- |
| Stolen database, passwords cracked offline | argon2id, memory-hard, per-user salt | `auth/service.ts` |
| Stolen database, sessions replayed | Only the SHA-256 of the session ID is stored | `sessions.id_hash` |
| Session ID read by page scripts | `HttpOnly` cookie | `auth/service.ts` |
| Session ID read on the wire | `Secure` in production | `auth/service.ts` |
| Another site posting as the user (CSRF) | `SameSite=Lax`, plus an `Origin` check on writes | `middleware/origin.ts` |
| A cookie reaching an origin it was not meant for | No `Domain` attribute, and one allowed origin in CORS | `middleware/cors.ts` |
| Script injected through a contact's name | React escapes text, and `dangerouslySetInnerHTML` is never used | the web app |
| Script injected through a response | Content Security Policy, and `nosniff` | `middleware/security-headers.ts` |
| SQL injection | Kysely parameterizes, and `%`, `_`, `\` are escaped in search | repositories |
| Acting as another user | The user comes from the session row only | `middleware/session.ts` |
| Learning which emails exist | The same hashing work and the same 401 either way | `auth/service.ts` |
| Secrets in logs or in the repo | `pino` redacts cookies, `Set-Cookie` and bad-JSON bodies, logs paths without the query string, and `.env` is never committed | `middleware/request-logger.ts`, `.gitignore` |
| Internals leaked in an error | 500 returns a generic message and a request ID | `middleware/error-handler.ts` |

## Passwords

argon2id through `@node-rs/argon2`, with **m = 64 MiB, t = 3, p = 1**. That is above the OWASP minimum of 19 MiB and t = 2, and it measures about 80 ms per hash on two cores, which a sign-in can afford.

The package ships prebuilt binaries for macOS arm64 and Linux x64, so there is no `node-gyp` build in CI. It is the one dependency added for this.

The stored value is a PHC string:

```
$argon2id$v=19$m=65536,t=3,p=1$<salt>$<hash>
```

The salt and the parameters live inside it, so `password_hash` needs no second column, and the cost can be raised later while old hashes still verify. A hash below the current cost is replaced on the user's next sign-in.

## Sessions and CSRF

`SameSite=Lax` and the `Origin` check are two layers against the same attack, and neither depends on a token:

- **`SameSite=Lax`** means the browser sends the cookie on a top-level navigation and withholds it from a cross-site `POST`. An attacker's form submitted from their page arrives with no cookie and gets a 401.
- **The `Origin` check** catches what `SameSite` misses: an old browser, or a request shaped to look same-site. A write whose `Origin` is not ours gets 403.

Three rules follow, and all three are easy to break later:

- **No `GET` ever changes state.** `Lax` does send the cookie on a top-level `GET`, so a state-changing `GET` would be reachable from a link in an email. Every write is `POST`, `PATCH` or `DELETE`.
- **`Origin` is checked, `Referer` is never used as a fallback.** `Referrer-Policy: same-origin` strips `Referer` from every cross-origin request, so the usual "fall back to `Referer`" pattern would silently pass everything. A write with no `Origin` header is rejected.
- **The cookie carries no `Domain` attribute,** so it stays host-only to the API. A `Domain=.roster.dev` cookie would be sent to every subdomain, including any future one.

A CSRF token would be a third layer. With `Lax` plus the `Origin` check it is not needed here, because the app and the API are the same **site** even when they are different origins. The next section explains why that distinction is the one that matters.

### Why there is no CSRF token

A CSRF attack needs three things: the browser must attach the victim's cookie to a request that another site started, the server must accept that request as a real write, and the attacker must not need to read the answer. A token breaks the second one by asking for a secret the attacker's page cannot know. This app already breaks the first two in other ways:

| What the attacker tries | What stops it |
| --- | --- |
| A hidden `<form method="post">` on their site, auto-submitted | `SameSite=Lax`: the browser leaves the cookie off a cross-site `POST`, so the request arrives signed out and gets 401 |
| The same, from a browser that ignores `SameSite` | `originCheck`: the `Origin` header names the attacker's site, so the write gets 403 (`FORBIDDEN_ORIGIN`, covered by a test in `auth.test.ts`) |
| `fetch` with `credentials: "include"` and a JSON body | A JSON body, or the `If-Match` header on every save, makes the browser send a CORS preflight first, and CORS allows one origin only, so the real request is never sent |
| A link or an `<img>` that triggers a `GET` | No `GET` changes state, so there is nothing to trigger |
| A request with no `Origin` at all | Refused: a write must carry our `Origin` |

`Origin` cannot be forged from a page: browsers set it themselves on every cross-origin request and on every `POST`, `PATCH` and `DELETE`, and script cannot change it. A tool like `curl` can send any `Origin`, but `curl` has no victim's cookie to send with it, so that is not CSRF.

A token would add a session-bound secret, an endpoint or cookie to deliver it, a header on every write, and handling for an expired token, all to block attacks the two layers above already block. OWASP's CSRF cheat sheet describes both the `Origin` check and `SameSite` cookies. It still prefers a token as the main defence for apps in general, mostly because classic apps serve HTML forms. This one does not: every write is a `fetch` with JSON, so the conditions below are what would change the answer.

**When a token would become necessary,** and what to add then:

- Any write served by a plain HTML form or a `GET`. A form post needs no preflight, so only `SameSite` and `Origin` would stand in the way.
- `SameSite=None`, for example if the app and the API moved to two registrable domains (`roster-app.com` and `roster-api.com`). The cookie would then travel on cross-site requests.
- A subdomain on the same site that other people control, such as user content on `*.roster.dev`. It counts as same-site, so `Lax` would send the cookie to requests it starts.
- Clients that might not send `Origin`, such as very old browsers or some proxies that strip it.

In any of those cases the fix is a synchronizer token: a random value stored with the session row, sent to the app once (for example in the `GET /api/auth/me` response), returned by the app in an `X-CSRF-Token` header on every write, and compared in constant time in a middleware right after `originCheck`. A custom header also forces a preflight, so the CORS rule keeps blocking every other origin.

## Origins and sites

In development the app (`localhost:5173`) and the API (`localhost:3000`) are two origins. In production they are one: the container that answers `/api` also serves the built app, on Lightsail's service URL (`docs/deployment.md`). Lightsail's service hosts are on the Public Suffix List, so an app and an API on two of those URLs would be two different **sites**, and the cookie would never cross. Origin and site mean different things:

| | Origin | Site |
| --- | --- | --- |
| Defined by | scheme, host and port | the registrable domain |
| `app.roster.dev` vs `api.roster.dev` | different | **same** |
| `roster-app.com` vs `roster-api.com` | different | different |

`SameSite=Lax` is about the second column. Across subdomains of one domain the cookie is still sent, so `Lax` keeps working and keeps protecting. Two separate registrable domains would force `SameSite=None; Secure`, which makes the cookie a third-party cookie: Safari blocks those by default and Firefox partitions them, so sign-in would silently fail for some browsers. That is why production serves both from one origin, and why a move to a custom domain would use one host or two subdomains of it, never two domains.

In development, and in any deploy that splits the two, CORS is on with exactly one allowed origin. On one origin it never comes into play, and the `Origin` check on writes still compares against `APP_ORIGIN`:

| Header | Value |
| --- | --- |
| `Access-Control-Allow-Origin` | the app's exact origin, from `APP_ORIGIN`. Never `*`, which is illegal with credentials |
| `Access-Control-Allow-Credentials` | `true` |
| `Access-Control-Allow-Methods` | `GET, POST, PATCH, DELETE, OPTIONS` |
| `Access-Control-Allow-Headers` | `Content-Type, If-Match` |
| `Access-Control-Max-Age` | `600`, so preflights are not repeated for every edit |

`If-Match` is not a CORS-safelisted request header, so **every save sends an `OPTIONS` preflight first**. A preflight carries no cookie, so the `OPTIONS` handler has to answer before the session check or every save would fail with a 401. The pipeline order in `docs/architecture-backend.md` puts it there.

Development runs cross-origin too, with the app on `localhost:5173` and the API on `localhost:3000`. A different port does not change the site, so `Lax` behaves exactly as it will in production, and a CORS mistake shows up locally instead of only after a deploy.

## XSS

React escapes every value placed in JSX with `{ }`, so a contact named `<script>alert(1)</script>` renders as those characters. The rules exist to keep it that way:

- **`dangerouslySetInnerHTML` is never used.** Not once, not for a "safe" string. It is the one way to get injected markup back.
- **Data is escaped on output, never sanitized on input.** Stripping characters on the way in corrupts real names and companies: `O'Brien`, `A & B Ltd`, `Smith <smith@x.com>`.
- **Model output is never rendered as markup.** The AI filter returns `q`, `tag`, `company`, `sort` and `dir`. They are validated with the same Zod schema as a typed filter, applied as filters, and shown as text.
- **No `innerHTML` and no `eval`.**

The app's pages carry this policy, set in `middleware/web-app.ts` when the API serves the built app. Like `middleware/security-headers.ts`, it is a few lines with no dependency:

| Header | Value |
| --- | --- |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `same-origin` |

The built web app has no inline script, so that policy needs no `unsafe-inline`. Vite's dev server does inject inline script for hot reload, so the policy is enforced in production only.

There are two header sets. The app's pages carry the CSP above; `connect-src 'self'` is enough because the API is on the same origin. The API's own responses carry `nosniff` and `Referrer-Policy` and a minimal `default-src 'none'`, since nothing it returns is ever rendered as a page.

## Checklist

Tick a box when the code is true, not when it is planned.

- [x] Passwords are argon2id at m = 64 MiB, t = 3, p = 1. *Check:* read `auth/service.ts`. (PR 3)
- [x] No plain password is logged, returned or stored. *Check:* `grep -rn "password" apps/api/src` shows only hashing and validation. (PR 3)
- [x] An unknown email and a wrong password take the same work and return the same 401. *Check:* test 12. (PR 3)
- [x] The session cookie is `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Secure` in production. *Check:* read the `Set-Cookie` in the sign-in test. (PR 3)
- [x] Only the session ID's hash reaches the database. *Check:* `sessions` has `id_hash` and no plain column. (PR 2)
- [x] The log holds no session id, password or search term: the cookie, `Set-Cookie`, the authorization header and bad-JSON bodies are redacted, and paths are logged without the query string. *Check:* the three log tests in `review.test.ts`. (PR 1, again after review)
- [x] No route that changes state answers `GET`. *Check:* `grep -rn "router.get" apps/api/src/modules` lists reads only. (PR 4, again PR 7)
- [x] `Access-Control-Allow-Origin` is one exact origin read from `APP_ORIGIN`, never `*`. *Check:* `grep -rn "Allow-Origin" apps/api/src` shows no literal `*`. (PR 3)
- [x] An `OPTIONS` preflight is answered before the session check, and a preflight with no cookie gets 204. *Check:* a `supertest` case. (PR 3)
- [ ] A request from an origin that is not `APP_ORIGIN` gets no CORS headers back. *Check:* a `supertest` case. (PR 3)
- [x] The session cookie sets no `Domain` attribute. *Check:* read the `Set-Cookie` in the sign-in test. (PR 3)
- [x] A write with no `Origin` header is rejected, and `Referer` is never read. *Check:* `grep -rn "referer\|referrer" apps/api/src` finds nothing, plus a `supertest` case. (PR 3)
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

Password strength today is a minimum length only, which is enough for this app. None of the rows above is needed for its core use, and `docs/prd.md` lists the first two as out of scope.
