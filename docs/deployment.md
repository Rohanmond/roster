# Deployment

Production runs as **one origin**: one container serves the API under `/api` and the built web app everywhere else. Development keeps two origins, the app on `localhost:5173` and the API on `localhost:3000`, so CORS and the `Origin` check are still exercised every day.

## Why one origin

Lightsail gives every container service a free HTTPS URL, `https://<service>.<random>.<region>.cs.amazonlightsail.com`, with a certificate AWS manages. Those hosts are on the Public Suffix List, so two such URLs are two different **sites**. A `SameSite=Lax` cookie set by one would never be sent by the other, and sign-in would break. Serving both from one URL removes the problem and needs no domain, no DNS and no certificate work. `docs/decisions.md` records the choice.

With one origin:

- the app calls `/api/...` on the server that sent it (`VITE_API_URL` is empty at build time);
- CORS never comes into play, because nothing is cross-origin;
- `APP_ORIGIN` is still set to the service URL, because the `Origin` check on every write compares against it;
- the cookie keeps `HttpOnly`, `Secure` and `SameSite=Lax`, with no `Domain`.

If the app later moves to its own domain, the same image works unchanged: point the domain at the container service and set `APP_ORIGIN` to it.

## What runs where

| Piece | Lightsail resource | Monthly list price |
| --- | --- | --- |
| API and web app | Container service, power `nano` (512 MB), scale 1 | $7 |
| Database | Managed PostgreSQL 16, standard `micro` plan | $15 |

Lightsail credits cover both. argon2id at 64 MiB per sign-in fits in 512 MB at this traffic; move to `micro` (1 GB) if sign-ins ever queue.

## The image

`Dockerfile` at the repo root builds one image:

1. Install every workspace with the lockfile.
2. Build the web app with an empty `VITE_API_URL`.
3. Start the API with `NODE_ENV=production` and `WEB_DIST` pointing at `apps/web/dist`. `middleware/web-app.ts` then serves the files, sends `index.html` for any other path outside `/api` so deep links work, and sets the page CSP (`connect-src 'self'`).

On every start the container runs the migrations, then, if `SEED_DEMO=true`, the seed (a second run adds nothing), then the server.

Run it locally against the dev database:

```sh
docker build -t roster .
docker run --rm -p 3100:3100 \
  -e DATABASE_URL=postgres://roster:roster@host.docker.internal:5433/roster \
  -e APP_ORIGIN=http://localhost:3100 -e PORT=3100 -e SEED_DEMO=true \
  roster
```

Then open `http://localhost:3100`. Browsers treat `localhost` as secure, so the `Secure` cookie works over plain HTTP there.

## Environment

| Variable | Where | Example | Used for |
| --- | --- | --- | --- |
| `DATABASE_URL` | container | `postgres://roster:<password>@<endpoint>:5432/roster?sslmode=no-verify` | Postgres. The managed database requires TLS; `no-verify` encrypts without checking the AWS certificate chain |
| `APP_ORIGIN` | container | `https://roster.abc123.us-east-1.cs.amazonlightsail.com` | the `Origin` check on writes, and the one CORS origin |
| `SEED_DEMO` | container | `true` | loads the two demo users and 5,000 contacts on start |
| `NODE_ENV` | image | `production` | adds `Secure` to the cookie |
| `PORT` | image | `3000` | the port the container listens on |
| `WEB_DIST` | image | `/app/apps/web/dist` | turns on serving the web app |
| `VITE_API_URL` | web build | empty in the image, `http://localhost:3000` in development | the base of every API call |

`VITE_API_URL` is inlined at build time, so changing it needs a rebuild, not a restart.

## Steps

These use the AWS CLI with the `lightsailctl` plugin, and Docker. Pick one region and use it throughout (`us-east-1` below).

1. **Database.** Create it, then wait until it is `available` (about 15 minutes).

   ```sh
   aws lightsail create-relational-database --region us-east-1 \
     --relational-database-name roster-db \
     --relational-database-blueprint-id postgres_16 \
     --relational-database-bundle-id micro_2_0 \
     --master-database-name roster --master-username roster
   aws lightsail get-relational-database-master-user-password \
     --region us-east-1 --relational-database-name roster-db
   aws lightsail get-relational-database --region us-east-1 \
     --relational-database-name roster-db \
     --query 'relationalDatabase.[state,masterEndpoint.address]'
   ```

2. **Container service.** Create it and note its URL.

   ```sh
   aws lightsail create-container-service --region us-east-1 \
     --service-name roster --power nano --scale 1
   aws lightsail get-container-services --region us-east-1 \
     --service-name roster --query 'containerServices[0].url'
   ```

3. **Image.** Build for the service's CPU and push it.

   ```sh
   docker build --platform linux/amd64 -t roster .
   aws lightsail push-container-image --region us-east-1 \
     --service-name roster --label app --image roster
   ```

   The command prints the stored name, such as `:roster.app.1`.

4. **Deploy.** Put the URL from step 2 (without the trailing slash) in `APP_ORIGIN`, and the endpoint and password from step 1 in `DATABASE_URL`.

   ```sh
   aws lightsail create-container-service-deployment --region us-east-1 \
     --service-name roster \
     --containers '{"app":{"image":":roster.app.1","ports":{"3000":"HTTP"},"environment":{"DATABASE_URL":"…","APP_ORIGIN":"https://…","SEED_DEMO":"true"}}}' \
     --public-endpoint '{"containerName":"app","containerPort":3000,"healthCheck":{"path":"/api/healthz"}}'
   ```

   The deployment is live when the service state is `RUNNING`. If it fails, `aws lightsail get-container-log --service-name roster --container-name app` shows why. A migration that cannot connect means the container cannot reach the database: switch the database to public mode (`update-relational-database --publicly-accessible`), which still requires TLS and the password.

5. **Check** the list below, then put the URL in the README.

A new version is steps 3 and 4 again, with the next image label.

## Checklist

- [ ] `GET /api/healthz` answers over HTTPS on the service URL.
- [ ] The app loads over HTTPS, and its CSP has `connect-src 'self'`.
- [ ] Sign-in works, and the cookie comes back with `Secure`, `HttpOnly`, `SameSite=Lax` and no `Domain`.
- [x] A deep link such as `/contacts/<id>` opens the app, and `/api/...` still answers JSON. *Check:* `web-app.test.ts`.
- [x] The image builds, migrates, seeds and serves the app with a working sign-in and save. *Check:* the local `docker run` above.
- [ ] Two browsers can produce a 412 against the deployed app.
- [ ] The README names the URL and the demo accounts.
- [x] No secret is in the repo or the image. The environment holds them all. *Check:* `.dockerignore` excludes `.env`.

## Not here

No CI deploy, no blue-green, no health-check-driven rollback, no backups beyond what the managed database does by default, and no log shipping. Each is a sentence to describe and hours to build, and none is needed for this app.
