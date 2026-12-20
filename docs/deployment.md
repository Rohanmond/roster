# Deployment

**This is item 5 on the if-time list in `docs/plan.md`, not committed scope.** It happens only after everything in "Ships" works. The architecture below is designed in from PR 1 so that deploying is a configuration job rather than a rewrite, but a half-finished deployment is worse than none.

## Topology

Two origins of one site:

| | Host | Serves |
| --- | --- | --- |
| Web | `app.<domain>` | the built React app, static files only |
| API | `api.<domain>` | Express |
| Database | private | Postgres 16 |

They are different **origins** and the same **site**, which is the whole reason the cookie still works. `docs/security.md` explains why two separate domains would break it.

## Environment

| Variable | Where | Example | Used for |
| --- | --- | --- | --- |
| `VITE_API_URL` | web, at build time | `https://api.roster.dev` | every request from `api/client.ts` |
| `APP_ORIGIN` | API | `https://app.roster.dev` | the one allowed CORS origin, and the `Origin` check |
| `DATABASE_URL` | API | — | Postgres |
| `NODE_ENV` | API | `production` | adds `Secure` to the cookie, and enforces the CSP |
| `PORT` | API | `3000` | — |

`VITE_API_URL` is inlined at build time, not read at runtime, so a change to it needs a rebuild and not just a restart. That catches people out.

Development uses the same shape: the app on `localhost:5173`, the API on `localhost:3000`, no proxy. A different port does not change the site, so `SameSite=Lax` behaves locally exactly as it will in production and a CORS mistake surfaces before the deploy rather than after it.

## Lightsail

Lightsail container services take custom domains, and the certificates for them are issued and renewed by AWS Certificate Manager, so TLS costs nothing and needs no `certbot` cron. Managed Postgres offers versions 12 to 16, so 16 matches development.

| Piece | Resource |
| --- | --- |
| API | A container service, one container, with `api.<domain>` as a custom domain |
| Web | A bucket plus a CDN distribution, with `app.<domain>` as a custom domain |
| Database | A managed Postgres 16 database, or Postgres on an instance to save the cost |
| DNS | A Lightsail DNS zone, with the registrar's name servers pointed at it |

The managed database is the only real cost of the small setup, starting around $15 a month. Running Postgres on the instance itself is free beyond the instance and is fine for a demo.

## Order of operations

The first three steps contain waiting that cannot be compressed, so they come first:

1. Register the domain, if there is not one already, and point its name servers at the Lightsail DNS zone. Propagation takes time.
2. Create the certificates for `app.` and `api.` and add the validation records. Validation takes time.
3. Create the managed database, and run the migrations against it.
4. Build the API container, push it, and set the environment variables. Confirm `GET /api/healthz` over HTTPS.
5. Build the web app with `VITE_API_URL` pointing at the API, and upload it to the bucket.
6. Set `APP_ORIGIN` on the API to the web origin and redeploy. Until this is set, every request is refused by CORS, which is the correct behaviour and looks like a bug.
7. Sign in on the deployed app, in two browsers, and make a conflicting save. If the cookie is missing, the cause is almost always a wrong `APP_ORIGIN`, a missing `credentials: 'include'`, or a `Domain` attribute that should not be there.

## Checklist

- [ ] `GET /api/healthz` answers over HTTPS on `api.<domain>`. (if time)
- [ ] The app loads over HTTPS on `app.<domain>` and its CSP `connect-src` names the API. (if time)
- [ ] Sign-in works, and the cookie comes back with `Secure`, `HttpOnly`, `SameSite=Lax` and no `Domain`. (if time)
- [ ] A save succeeds, which means the `OPTIONS` preflight for `If-Match` is answered. (if time)
- [ ] A request from any other origin gets no CORS headers. (if time)
- [ ] Two browsers can produce a 412 against the deployed app. (if time)
- [ ] The README names the URL and the demo accounts. (PR 14)
- [ ] No secret is in the repo. The environment holds them all. (every PR)

## Open question

Whether a domain is already registered with DNS that can be pointed at Lightsail. If not, steps 1 and 2 alone can take an hour of waiting, and the honest answer may be to skip deployment and spend the time on the if-time items ahead of it.

## Not here

No CI deploy, no blue-green, no health-check-driven rollback, no backups beyond whatever the managed database does by default, and no log shipping. Each is a sentence to describe and hours to build, and none of them is what the brief asks for.
