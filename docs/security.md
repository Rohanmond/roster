# Security

What this app defends against, how, and where each defense lives. `docs/prd.md` owns behaviour and the two architecture files own structure. This file owns the threat model and points at them.

This is a take-home with real sign-in, not a production deployment. The last section names what is deliberately missing.

## Threats and defenses

| Threat | Defense | Where it lives |
| --- | --- | --- |
| Stolen database, passwords cracked offline | argon2id, memory-hard, per-user salt | `auth/service.ts` |
| Stolen database, sessions replayed | Only the SHA-256 of the session ID is stored | `sessions.id_hash` |
| Session ID read by page scripts | `HttpOnly` cookie | `auth/service.ts` |
| Session ID read on the wire | `Secure` in production | `auth/service.ts` |
| Another site posting as the user (CSRF) | `SameSite=Lax`, plus an `Origin` check on writes | `plugins/origin.ts` |
| Script injected through a contact's name | Vue escapes text, and `v-html` is never used | the web app |
| Script injected through a response | Content Security Policy, and `nosniff` | `plugins/security-headers.ts` |
| SQL injection | Kysely parameterizes, and `%`, `_`, `\` are escaped in search | repositories |
| Acting as another user | The user comes from the session row only | `plugins/session.ts` |
| Learning which emails exist | The same hashing work and the same 401 either way | `auth/service.ts` |
| Secrets in logs or in the repo | `pino` redacts, and `.env` is never committed | `app.ts`, `.gitignore` |
| Internals leaked in an error | 500 returns a generic message and a request ID | `plugins/error-handler.ts` |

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

Two rules follow, and both are easy to break later:

- **No `GET` ever changes state.** `Lax` does send the cookie on a top-level `GET`, so a state-changing `GET` would be reachable from a link in an email. Every write is `POST`, `PATCH` or `DELETE`.
- **CORS stays off.** No `cors` package and no `Access-Control-Allow-Credentials`. In development Vite proxies `/api`, so the browser sees one origin and the cookie rules behave as they do in production.

A CSRF token would be a third layer. With `Lax` plus the `Origin` check it is not needed here, and it would be the next thing to add if the app ever had to support cross-origin requests with credentials.

## XSS

Vue escapes everything in `{{ }}`, so a contact named `<script>alert(1)</script>` renders as those characters. The rules exist to keep it that way:

- **`v-html` is never used.** Not once, not for a "safe" string. It is the one way to get injected markup back.
- **Data is escaped on output, never sanitized on input.** Stripping characters on the way in corrupts real names and companies: `O'Brien`, `A & B Ltd`, `Smith <smith@x.com>`.
- **Model output is never rendered as markup.** The AI filter returns `q`, `tag`, `company`, `sort` and `dir`. They are validated with the same Zod schema as a typed filter, applied as filters, and shown as text.
- **No `innerHTML` and no `eval`.**

`plugins/security-headers.ts` is about ten lines and needs no dependency:

| Header | Value |
| --- | --- |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `same-origin` |

The built web app has no inline script, so that policy needs no `unsafe-inline`. Vite's dev server does inject inline script for hot reload, so the policy is enforced in production only.

## Checklist

Tick a box when the code is true, not when it is planned.

- [ ] Passwords are argon2id at m = 64 MiB, t = 3, p = 1. *Check:* read `auth/service.ts`. (PR 3)
- [ ] No plain password is logged, returned or stored. *Check:* `grep -rn "password" apps/api/src` shows only hashing and validation. (PR 3)
- [ ] An unknown email and a wrong password take the same work and return the same 401. *Check:* test 12. (PR 3)
- [ ] The session cookie is `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Secure` in production. *Check:* read the `Set-Cookie` in the sign-in test. (PR 3)
- [ ] Only the session ID's hash reaches the database. *Check:* `sessions` has `id_hash` and no plain column. (PR 2)
- [ ] `pino` redacts the cookie, the authorization header and any password field. *Check:* read the `redact` list in `app.ts`. (PR 1)
- [ ] No route that changes state answers `GET`. *Check:* `grep -rn "router.get" apps/api/src/modules` lists reads only. (PR 4, again PR 7)
- [ ] No `cors` package, and no `Access-Control-Allow-Credentials` anywhere. *Check:* `grep -rn "cors\|Access-Control" apps/api` finds nothing. (PR 3)
- [ ] A write with a wrong `Origin` returns 403. *Check:* a `supertest` case. (PR 3)
- [ ] `v-html` appears nowhere. *Check:* `grep -rn "v-html" apps/web/src` finds nothing. (PR 8)
- [ ] `innerHTML` and `eval` appear nowhere. *Check:* `grep -rn "innerHTML\|eval(" apps/web/src` finds nothing. (PR 8)
- [ ] Security headers are set on every response. *Check:* a `supertest` case asserting all three. (PR 1)
- [ ] No raw SQL interpolates a value. *Check:* `grep -rn "sql.raw\|\${" apps/api/src/modules/*/repository.ts` finds no user input. (PR 4)
- [ ] `%`, `_` and `\` are literal in search. *Check:* test 8. (PR 5)
- [ ] No user ID is read from a body, query or parameter. *Check:* `grep -rn "userId" apps/api/src/modules` shows only session-derived values. (PR 3)
- [ ] A 500 returns a generic message plus a request ID, and never a stack. *Check:* the error-handler test. (PR 1)
- [ ] No `.env` file and no secret is committed. *Check:* `git log --all --name-only | grep -c "\.env$"` is 0. (every PR)

## Deliberately not here

Named so a reviewer does not have to guess whether they were forgotten:

| Missing | What production would do |
| --- | --- |
| Rate limiting | A per-IP and per-email limit on sign-in and sign-up, with a lockout after repeated failures |
| Password reset and email verification | A signed single-use token sent by email, and an unverified state until it is used |
| Breached-password check | Reject passwords found in a public breach list, by range query |
| Multi-factor sign-in | TOTP, or a passkey |
| Audit of reads | `contact_activity` records changes only, not who viewed what |
| Rotating session IDs | A new ID periodically during a long session, not only at sign-in |

Password strength today is a minimum length only, which is what the brief needs. The brief does not ask for any of the rows above, and `docs/prd.md` lists the first two as out of scope.
