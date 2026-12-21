# Deployment

The frontend is on Vercel and the backend on one AWS Lightsail instance. To the browser they are **one origin**: Vercel serves the built app and proxies `/api/*` to the backend, so the browser never talks to the backend's host directly.

## Topology

| Piece    | Where                                                           | Address                                                          |
| -------- | --------------------------------------------------------------- | ---------------------------------------------------------------- |
| Web app  | Vercel, project root `apps/web`                                 | `https://<project>.vercel.app`                                   |
| `/api/*` | A Vercel rewrite to the backend                                 | same origin as the web app                                       |
| API      | Lightsail instance in Mumbai, Docker Compose, Caddy for HTTPS   | `https://32-236-105-157.sslip.io` (the static IP, free hostname) |
| Database | Postgres 16 in a container on the same instance, no public port | private                                                          |

## Why the proxy

The Vercel host and the backend host are different **sites** (`vercel.app` is on the Public Suffix List). If the browser called the backend directly, the `SameSite=Lax` session cookie would become a third-party cookie: Safari blocks those, so sign-in would fail. Through the rewrite the browser only ever sees the Vercel origin, so:

- the cookie is first-party and keeps `HttpOnly`, `Secure` and `SameSite=Lax`, with no `Domain`;
- the browser sends the Vercel origin as `Origin`, Vercel passes it on, and the API's `Origin` check compares it with `APP_ORIGIN`;
- CORS never comes into play in production, because nothing is cross-origin;
- the page CSP needs only `connect-src 'self'`.

The API sends `Cache-Control: no-store` on every answer, so Vercel never caches an API response.

Development keeps two origins, the app on `localhost:5173` and the API on `localhost:3000`, so CORS and the preflight are still exercised every day.

## Frontend (Vercel)

`apps/web/vercel.json`:

- rewrites `/api/:path*` to the backend, and any other path to `index.html` so deep links open the app (real files such as `/assets/*` are served first);
- sets the page CSP, `nosniff` and `Referrer-Policy` on every path outside `/api`;
- caches the hashed `/assets` files for a year.

`apps/web/.env.production` sets `VITE_API_URL=` (empty), so production builds call `/api` on their own origin. Vite reads it only for production builds; `pnpm dev` still uses `apps/web/.env`.

Set up once:

1. Import the repo at vercel.com/new. Root Directory `apps/web`, framework Vite, build and output settings left as detected (`dist`).
2. If the install fails on the pnpm version, add the environment variable `ENABLE_EXPERIMENTAL_COREPACK=1` and redeploy.

After that, every push to `main` deploys.

## Backend (Lightsail)

The instance: Ubuntu 24.04, 1 GB, Mumbai, static IP `32.236.105.157`, firewall open on 22, 80 and 443, Docker installed. `32-236-105-157.sslip.io` resolves to that IP with no DNS setup, and Caddy gets its HTTPS certificate.

`deploy/compose.yml` runs three containers:

| Service | Does                                                                                                                                                                                         |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `db`    | Postgres 16 with its data in a volume. No published port                                                                                                                                     |
| `api`   | Built from the root `Dockerfile` (the API and `packages/shared` only). On every start it runs the migrations, then the seed if `SEED_DEMO=true` (a second run adds nothing), then the server |
| `caddy` | Listens on 80 and 443, gets and renews the certificate, and proxies to `api:3000`                                                                                                            |

`deploy/.env` on the server (copied from `deploy/.env.example`, never committed) holds `API_HOST`, `APP_ORIGIN`, `POSTGRES_PASSWORD` and `SEED_DEMO`.

First deploy, over SSH on the instance:

```sh
git clone https://github.com/Rohanmond/roster.git /opt/roster
cd /opt/roster/deploy
cp .env.example .env    # then set APP_ORIGIN to the Vercel URL and POSTGRES_PASSWORD to `openssl rand -hex 24`
docker compose up -d --build
docker compose logs -f api    # wait for "API listening"
```

A new version deploys itself: after CI passes on `main`, `.github/workflows/deploy.yml` SSHes in (secrets `SSH_PRIVATE_KEY`, `SSH_KNOWN_HOSTS`, `SSH_HOST`), resets `/opt/roster` to that commit, and rebuilds the API only if `apps/api`, `packages/shared`, the `Dockerfile`, `deploy/` or the lockfile changed. Then it checks `/api/healthz` through Vercel. **Run workflow** in the Actions tab forces a rebuild.

## Environment

| Variable       | Where     | Value                                                              | Used for                                              |
| -------------- | --------- | ------------------------------------------------------------------ | ----------------------------------------------------- |
| `VITE_API_URL` | web build | empty in `.env.production`, `http://localhost:3000` in development | the base of every API call                            |
| `APP_ORIGIN`   | API       | the Vercel URL, with `https://` and no trailing slash              | the `Origin` check on writes, and the one CORS origin |
| `DATABASE_URL` | API       | the Compose database                                               | Postgres                                              |
| `NODE_ENV`     | API       | `production`                                                       | adds `Secure` to the cookie                           |

`VITE_API_URL` is inlined at build time, so changing it needs a rebuild, not a restart.

## Checklist

- [ ] The Vercel URL shows the sign-in page, and a deep link such as `/contacts` opens the app.
- [ ] The page carries the CSP with `connect-src 'self'`.
- [ ] `GET /api/healthz` answers through the Vercel URL.
- [ ] Sign-in works, and the cookie comes back with `Secure`, `HttpOnly`, `SameSite=Lax` and no `Domain`.
- [ ] Two browsers can produce a 412 against the deployed app.
- [ ] The README names the URL and the demo accounts.
- [x] No secret is in the repo. The environment holds them all. (every PR)

## Not here

No blue-green, no health-check-driven rollback, no backups beyond a Postgres volume, and no log shipping. Each is a sentence to describe and hours to build, and none is needed for this app.
