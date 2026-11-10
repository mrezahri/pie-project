# BreakBite — one self-contained container: site + backend + SQLite database.
# Runs on Node 22+ (node:sqlite is built in, so no native modules are needed).

FROM node:22-slim AS build
WORKDIR /app

# Install dependencies first so Docker can cache them.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile

# Build the app + server functions bundle.
COPY . .
RUN pnpm exec vite build

FROM node:22-slim
WORKDIR /app

# Nitro's node-server output: static assets + the server entry.
COPY --from=build /app/.output ./.output

# The SQLite database lives on a mounted volume so data survives restarts.
# (Omit the volume to get a fresh seeded database on each deploy.)
ENV NODE_ENV=production
ENV BREAKBITE_DB_PATH=/data/breakbite.db
RUN mkdir -p /data
VOLUME ["/data"]

# Cloud Run sends requests to $PORT (default 8080).
ENV PORT=8080
EXPOSE 8080

CMD ["node", ".output/server/index.mjs"]
