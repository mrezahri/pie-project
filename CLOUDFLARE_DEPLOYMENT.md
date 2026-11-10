# BreakBite Cloudflare Workers + D1 deployment

The application is deployed to **Cloudflare Workers** with a **Cloudflare D1** database
(not a static Cloudflare Pages upload). Keep the current visual design and use the
existing project source as-is.

## Prerequisites

You will need to create or connect a Cloudflare D1 database once. Cloudflare must
authorize the database for your account — this step cannot be done by the coding agent.

## Build settings

- Framework preset: **Cloudflare Workers with the TanStack Start adapter**
- Install command: `pnpm install --frozen-lockfile`
- Build command: `pnpm exec vite build`
- Build output (static): `.output/public`
- Production server output: `.output/server`
- Worker entry: `.output/server/index.js` (configured in `wrangler.toml`)
- Node.js: 22+

## Wrangler configuration (`wrangler.toml`)

`wrangler.toml` configures the Worker, D1 binding, and static assets:

- `name = "breakbite"` — Worker name
- `main = ".output/server/index.js"` — server entry produced by `vite build`
- `[[d1_databases]] binding = "DB"` — D1 database bound as `env.DB` in the Worker
- `assets = { directory = ".output/public" }` — serves PWA assets, manifest, favicons

## D1 database setup (one-time)

Run these commands in order. The `wrangler d1 create` step requires Cloudflare
authorization for your account.

```bash
# 1. Create the D1 database (returns a database_id)
pnpm exec wrangler d1 create breakbite

# 2. Copy the returned database_id into wrangler.toml:
#    [[d1_databases]]
#    database_id = "<database_id from step 1>"

# 3. Apply the D1 migration
pnpm exec wrangler d1 migrations apply breakbite

# 4. (Local dev) Apply migration to local D1 instance
pnpm exec wrangler d1 migrations apply breakbite --local
```

Migration files live in `drizzle/migrations/d1/`. To generate a new migration after
schema changes:

```bash
pnpm exec drizzle-kit generate
```

## Environment variables

Configure these as encrypted variables/secrets in the Cloudflare Workers dashboard
(Wrangler → Settings → Variables). Do not commit them to GitHub.

### D1 (automatic)

The D1 database is bound via `wrangler.toml` as `env.DB` — no environment variable
is needed for database access.

### Authentication

The source uses Supabase Auth for sign-in and role claims. If you continue using
Supabase for auth while storing data in D1, configure:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` — secret, server-only
- `SUPABASE_PUBLISHABLE_KEY`
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

The browser-facing publishable key may be public at runtime, but keeping it in
Cloudflare environment configuration keeps the deployment setup consistent. Never
expose `SUPABASE_SERVICE_ROLE_KEY` to the browser bundle.

If migrating auth to Cloudflare Auth, replace these with your provider's settings.

## Database notes

D1 (SQLite) does not support PostgreSQL ENUM types, triggers, ROW LEVEL SECURITY,
or SECURITY DEFINER functions. Those authorization rules from the Supabase
migrations (`drizzle/migrations/*.sql`) are enforced in TanStack Start server
functions instead, authenticated with Cloud Auth and role-scoped checks.

## Owner and shop access

Do not grant the owner role from a browser-submitted email. After the owner signs
in, assign the `admin` role through the trusted admin workflow. Assign each shop
account the `shop` role and its `shop_id`. The app checks these permissions
server-side.

## Deployment workflow

```bash
git add .
git commit -m "Build BreakBite Cloudflare backend"
git push
```

After pushing, connect the repository to Cloudflare and deploy via the Cloudflare
dashboard or `wrangler deploy`.

## Local development

```bash
# Copy example variables
cp .dev.vars.example .dev.vars
# Edit .dev.vars with your settings (never commit .dev.vars)

# Start local dev with D1
pnpm exec wrangler dev

# Build for production
pnpm exec vite build

# Preview production build
pnpm exec vite preview

# Deploy
pnpm exec wrangler deploy
```

## Performance update in this handoff

Role workspaces now poll only while visible. The live countdown timer is limited
to storefront views. Menu merging uses keyed maps instead of repeated linear scans.
The existing PWA asset caching remains enabled (registration isolated to
`src/lib/pwa-registration.ts`, disabled on dev and preview hosts).
