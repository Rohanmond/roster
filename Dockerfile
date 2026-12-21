# The API for production. The web app is built and hosted by Vercel, not here.
FROM node:22-alpine
WORKDIR /app
RUN corepack enable
COPY . .
# Only the API and the shared package it needs: no React, no Vite.
RUN pnpm install --frozen-lockfile --filter "@roster/api..."
ENV NODE_ENV=production PORT=3000
WORKDIR /app/apps/api
USER node
EXPOSE 3000
# Migrate on startup. Keep automatic seeding off after initial setup.
# Replaying the seed can change tag assignments on existing contacts.
CMD ["sh", "-c", "node --import tsx src/db/cli.ts migrate && if [ \"$SEED_DEMO\" = true ]; then node --import tsx src/db/cli.ts seed; fi && exec node --import tsx src/server.ts"]