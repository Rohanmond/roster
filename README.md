# Roster — CRM contact workspace

A CRM contact workspace: React 19, Express, PostgreSQL. **Work in progress.**

This README will grow into the full guide: run instructions, stack, decisions, data model, concurrency approach, known issues, scale considerations and AI usage.

## Demo accounts

`pnpm --filter @roster/api db:seed` creates two users. They share one contact list, so two people can edit the same contact at once.

| Name | Email | Password |
| --- | --- | --- |
| Rohan Mondal | `rohan@roster.app` | `roster-demo-1` |
| Dana Whitfield | `dana@roster.app` | `roster-demo-2` |

To see a conflict, sign in as each user in a separate browser profile (or one normal and one private window), since the session is a cookie per browser. Open the same contact in both, edit the same field differently, and save one after the other: the second save shows the conflict review.

These are local demo passwords only. Never reuse them anywhere real.

## Production

One Docker image runs everything: the API answers `/api` and serves the built web app from the same origin, on a Lightsail container service with managed PostgreSQL 16. Migrations run on start, and `SEED_DEMO=true` loads the demo accounts. The steps, the environment variables and why it is one origin are in [`docs/deployment.md`](docs/deployment.md).

## Security in one paragraph

Sessions are an HTTP-only, `SameSite=Lax` cookie holding a random ID; only its hash is stored. Passwords are argon2id. There is no CSRF token, on purpose: `SameSite=Lax` keeps the cookie off cross-site writes, every write must carry the app's `Origin` (else 403), writes are JSON or carry `If-Match`, so a foreign page triggers a CORS preflight that only the app's origin passes, and no `GET` changes state. The reasoning, and the cases where a token would become necessary, are in [`docs/security.md`](docs/security.md#why-there-is-no-csrf-token).

## Docs

Until the full README lands:

- `docs/plan.md`: pull requests, progress and the next step
- `docs/prd.md`: scope, requirements, data model, API, conflict rules, tests
- `docs/design-spec.md` and `docs/design/`: design rules and screenshots
- [Figma file](https://www.figma.com/design/slusP4TFQrplo9NKLlpmWn/CRM-Contact-Workspace?node-id=14-107&m=dev): the screens. The design spec holds the rules behind them, and wins wherever a screen differs.
- `docs/deployment.md`: the production image and the Lightsail steps
- `docs/decisions.md`: settled decisions and why
- `docs/ai-log.md`: AI suggestions that were changed or rejected
- `AGENTS.md`: instructions for any AI tool working in this repo
