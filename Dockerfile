# One image for production: the API, plus the built web app it serves from the
# same origin. See docs/deployment.md.

FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile
# Empty on purpose: the app calls /api on the server that sent it.
RUN VITE_API_URL= pnpm --filter @roster/web build

FROM node:22-alpine
ENV NODE_ENV=production \
    PORT=3000 \
    WEB_DIST=/app/apps/web/dist
COPY --from=build --chown=node:node /app /app
WORKDIR /app/apps/api
USER node
EXPOSE 3000
# Migrations run on every start and are no-ops when up to date. With
# SEED_DEMO=true the seed runs too, and a second run adds nothing.
CMD ["sh", "-c", "node --import tsx src/db/cli.ts migrate && if [ \"$SEED_DEMO\" = true ]; then node --import tsx src/db/cli.ts seed; fi && exec node --import tsx src/server.ts"]
