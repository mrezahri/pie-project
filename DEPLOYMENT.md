# BreakBite deployment guide

BreakBite is a single self-contained app: the site, the backend server
functions, and the SQLite database all ship together. There is no external
database or auth service to configure.

## Run it on your PC

```bash
pnpm install
pnpm dev          # http://localhost:8080
```

The database file is created and seeded automatically on first run
(default location: `data/breakbite.db`). Change it with `BREAKBITE_DB_PATH`.

## Environment variables

All optional:

| Variable                               | Default             | Purpose                                                                                                                             |
| -------------------------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `BREAKBITE_DB_PATH`                    | `data/breakbite.db` | SQLite database file location                                                                                                       |
| `BREAKBITE_REQUIRE_EMAIL_VERIFICATION` | off                 | Set to `1` to require clicking a verification link after signup (the link is printed to the server console — no mail server needed) |
| `PORT` / `HOST`                        | `8080` / `0.0.0.0`  | Nitro node-server listen settings                                                                                                   |

No secrets are required: password hashing uses scrypt and sessions are
random tokens stored hashed in the database.

## Accounts and roles

1. Anyone with an `@ofppt-edu.ma` email can create an account from the
   sign-in dialog (password must be 8+ characters). Accounts are verified
   automatically unless `BREAKBITE_REQUIRE_EMAIL_VERIFICATION=1`.
2. Students link their national ID (CIN) after an administrator imports the
   allowlist (admin panel → import CSV, or one-by-one in the database).
3. Privileged roles are **never** granted from the browser. After a person
   signs up, grant their role from the server:

```bash
node scripts/grant-role.mjs teacher@ofppt-edu.ma admin
node scripts/grant-role.mjs shop-owner@ofppt-edu.ma shop dar-msemen
node scripts/grant-role.mjs stand-staff@ofppt-edu.ma stand
```

## Production build (plain Node)

```bash
pnpm exec vite build
node .output/server/index.mjs   # serves the site + API, port 8080
```

## Deploy to Google Cloud Run

The included `Dockerfile` builds the whole app as one Node server image.

```bash
# One-time: sign in and pick your Google Cloud project
gcloud auth login
gcloud config set project YOUR_PROJECT_ID

# Build and push the container, then deploy
gcloud run deploy breakbite \
  --source . \
  --region europe-west1 \
  --allow-unauthenticated \
  --set-env-vars BREAKBITE_DB_PATH=/data/breakbite.db
```

Cloud Run gives you an `https://…run.app` URL you can share with your teacher.

### Keep the database between restarts

The SQLite file lives inside the container filesystem by default, so a new
revision starts with a fresh seeded database. To persist data:

- **Simplest (recommended for demos):** after deploying, create the accounts
  and demo data once per revision, or
- **Persistent disk:** attach a Cloud Run volume mount backed by a GCP file
  store and mount it at `/data`, or
- **Swap in Postgres later:** all data access is isolated in
  `src/server/db.ts` and `src/server/ops.ts`, so a driver swap is contained.

## Health check

`GET /api/public/health` returns `{"status":"ok","database":"ok"}` when the
backend and database are up — use it as the Cloud Run health check path.
