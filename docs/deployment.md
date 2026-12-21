# Deployment

[Open Roster](https://roster-contact.vercel.app/) · [Check API liveness](https://roster-contact.vercel.app/api/healthz) · [Try a filtered deep link](https://roster-contact.vercel.app/contacts?tag=VIP)

## Topology

| Component | Where it runs | How it is reached |
| --- | --- | --- |
| React app | Vercel, project root `apps/web` | `https://roster-contact.vercel.app` |
| API proxy | Vercel rewrite | `https://roster-contact.vercel.app/api/*` |
| Caddy and Express | AWS Lightsail, Sydney (`ap-southeast-2`) | Caddy terminates HTTPS at `32-236-105-157.sslip.io` and forwards to `api:3000` |
| PostgreSQL 16 | Same Lightsail instance | `db:5432` on the Compose network, with a named volume and no published database port |

## How a request reaches the API

A request to `/api/contacts` stays on the frontend origin from the browser’s perspective. Vercel forwards it to Caddy over HTTPS. Express sets a host-only session cookie through the proxy, checks the frontend `Origin` on writes and returns `Cache-Control: no-store` for API responses. See [session and origin checks](security.md#sessions-and-csrf).

In development the web app uses `http://localhost:5173` and the API uses `http://localhost:3000`. These are different origins. Local requests exercise credentialed CORS, including preflight for cross-origin updates.

## Frontend (Vercel)

1. Import the repository with `apps/web` as the root directory, Vite as the framework and `dist` as the output directory.
2. Leave `VITE_API_URL` empty for production, as set in [the production build file](../apps/web/.env.production). Vite embeds this value during the build. Rebuild after a change.
3. Use [vercel.json](../apps/web/vercel.json) for the `/api/:path*` proxy, the SPA fallback and page security headers. If the backend hostname changes, update the rewrite destination and `API_HOST` together.
4. Set the API’s `APP_ORIGIN` to the exact public frontend origin. The current value is `https://roster-contact.vercel.app`. A Vercel preview has a different origin, so the production API rejects writes from that preview.

## Backend (Lightsail)

The demo uses one Ubuntu instance with Docker Compose. [The stack](../deploy/compose.yml) runs PostgreSQL, the API and Caddy. Only Caddy publishes container ports (80 and 443). Keep the database and Express ports private. Plan access for both administrators and the SSH deployment job before narrowing firewall rules.

### First deployment to an empty database

On the instance, start in a new checkout. Use the example only for initial setup. Keep any existing `deploy/.env` and database credentials intact.

```sh
git clone https://github.com/Rohanmond/roster.git /opt/roster
cd /opt/roster/deploy
cp .env.example .env
```

Edit `deploy/.env` before starting the stack. Keep it out of Git.

| Variable | Value for this deployment |
| --- | --- |
| `APP_ORIGIN` | `https://roster-contact.vercel.app` with no trailing slash |
| `API_HOST` | `32-236-105-157.sslip.io`, the hostname Caddy serves |
| `POSTGRES_PASSWORD` | A private URL-safe value for the database, generated once, for example with `openssl rand -hex 24` |
| `SEED_DEMO` | Explicitly set `false` to skip automatic seeding on every API start |

On a **new, empty demo database only**, run the seed once. The [database CLI](../apps/api/src/db/cli.ts) applies pending migrations before it inserts sample records.

```sh
docker compose build api
docker compose up -d --wait db
docker compose run --rm --no-deps api node --import tsx src/db/cli.ts seed
docker compose up -d
docker compose ps
```

### Existing installations and redeploys

**Check `SEED_DEMO=false` in the server’s `deploy/.env` before an API rebuild.** Compose defaults to `false` for missing or empty values. An explicit `true` in an older deployment overrides that default. The example only affects new copies. An existing container retains its environment until Compose recreates it.

The [startup command](../Dockerfile) applies migrations and runs the seed when enabled. The [seed](../apps/api/src/db/seed.ts) recalculates tag links for existing contacts. Repeating it can restore removed tags or assign a new tag to unrelated contacts without activity history. For a populated workspace, skip the first-deployment steps and keep seeding off. Changing this setting prevents future runs and leaves existing data as-is.

For a flag-only change, edit the existing file on the instance. Keep all other values intact. Check the effective flag before recreating the API with its current image. This briefly interrupts API traffic. The commands leave PostgreSQL and Caddy running.

```sh
cd /opt/roster/deploy
docker compose config --format json | python3 -c 'import json,sys; print(json.load(sys.stdin)["services"]["api"]["environment"]["SEED_DEMO"])'
# Continue only if the value above is false.
docker compose up -d --no-deps --no-build --pull never api
docker compose exec -T api printenv SEED_DEMO
curl -fsS https://roster-contact.vercel.app/api/healthz
```

Expect `false` in the running container and a healthy response after startup. For a code rollout, use `docker compose up -d --build` from `/opt/roster/deploy`. A named volume persists data across container replacement. Keep independent backups and test restores if you need to recover from instance loss.

## Delivery and verification

Vercel builds the frontend from `main`. After successful push CI on `main`, [Deploy API](../.github/workflows/deploy.yml) connects over SSH and checks out the tested commit. The job uses `SSH_PRIVATE_KEY`, `SSH_KNOWN_HOSTS` and `SSH_HOST` from GitHub Actions secrets.

Changes under `apps/api`, `packages/shared` or **any file in `deploy/`**, including the example environment file, can trigger an API rebuild. The job also watches `Dockerfile`, `.dockerignore` and `pnpm-lock.yaml`. A manual run forces a rebuild. The workflow checks the health endpoint through Vercel.

| Check | Expected result |
| --- | --- |
| Open the [health endpoint](https://roster-contact.vercel.app/api/healthz) | HTTP 200 and `{"status":"ok"}`. This checks Express liveness only. |
| Open the [VIP view](https://roster-contact.vercel.app/contacts?tag=VIP) while signed out | Sign in with a [demo account](../README.md#try-it-in-two-minutes). The VIP filter survives the redirect and contacts load from PostgreSQL. |
| Inspect page and API responses | The page CSP includes `connect-src 'self'`. API responses use `no-store`. The session cookie has `Secure`, `HttpOnly`, `SameSite=Lax` and no `Domain`. |
| Test a conflict on disposable demo data | Two sessions edit one contact. The stale save returns 412 and shows the draft alongside the latest changes. |
