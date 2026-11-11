# BreakBite deployment guide

BreakBite is a single self-contained app: the site, the backend server
functions, and the SQLite database all ship together. There is no external
database or auth service to configure.

Because everything runs in one process, the app **must run as a single
instance** (one replica). It keeps its SQLite file and its in-memory unlock
throttle in-process, so two instances would serve diverging data. That is why
every deployment method below pins the replica count to 1.

## Run it on your PC

```bash
pnpm install
pnpm dev          # http://localhost:8080
```

The database file is created and seeded automatically on first run
(default location: `data/breakbite.db`). Change it with `BREAKBITE_DB_PATH`.

## Environment variables

All optional in development, but see the notes:

| Variable                               | Default             | Purpose                                                                                                                             |
| -------------------------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `BREAKBITE_DB_PATH`                    | `data/breakbite.db` | SQLite database file location                                                                                                       |
| `BREAKBITE_ADMIN_CODE`                 | auto-generated      | Secret code that unlocks the admin panel (Ctrl+Shift+A). **Set this in production.**                                                |
| `BREAKBITE_SHOP_DEFAULT_CODE`          | `mrezahri`          | Default password every shop starts with. **Set this in production.**                                                                |
| `BREAKBITE_REQUIRE_EMAIL_VERIFICATION` | off                 | Set to `1` to require clicking a verification link after signup (the link is printed to the server console — no mail server needed) |
| `PORT` / `HOST`                        | `8080` / `0.0.0.0`  | Nitro node-server listen settings                                                                                                   |

Password hashing uses scrypt and sessions are random tokens stored hashed in
the database, so no additional secret is required — but the two codes above
gate privileged panels and **must not be left at their defaults** for a real
deployment. `deploy.sh` generates strong values for you.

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

(There is also a hidden in-app shortcut: press Ctrl+Shift+A and enter
`BREAKBITE_ADMIN_CODE` to unlock the admin panel without the CLI.)

## Production build (plain Node)

```bash
pnpm exec vite build
node .output/server/index.mjs   # serves the site + API, port 8080
```

## Deploy with Docker (persistent — recommended)

The included `docker-compose.yml` runs the app with a **named volume** at
`/data`, so accounts, orders and shop passwords survive restarts and rebuilds.
This is the right choice for a real deployment on a VPS or any always-on host.

```bash
# Generate two secrets once and keep them somewhere safe:
export ADMIN_CODE="$(head -c 8 /dev/urandom | base64 | tr -dc 'A-Z2-9' | head -c 8)"
export SHOP_CODE="$(head -c 16 /dev/urandom | base64 | tr -dc 'A-Z2-9' | head -c 12)"

ADMIN_CODE="$ADMIN_CODE" SHOP_CODE="$SHOP_CODE" docker compose up -d --build
```

The app is served on `http://<host>:8080`. Put it behind a TLS reverse proxy
(Caddy, nginx, or a Cloudflare Tunnel) before sharing the link, so the session
cookie travels over HTTPS.

### Where the data lives

- Inside the container: `/data/breakbite.db` (plus `admin-code.txt` and
  `shop-codes.txt` mirrors).
- On the host: the `breakbite-data` Docker volume. Inspect it with
  `docker volume inspect breakbite-data`.
- Back it up with `docker compose exec breakbite node scripts/backup-db.mjs backup`
  (see below), then copy the file out of the volume.

## Deploy to Google Cloud Run

`./deploy.sh` automates the whole flow (login, project, build, deploy) and
prints the live URL plus the admin/shop codes it generated. It stores those
codes in `.breakbite-secrets.env` (gitignored) so re-deploys reuse them.

```bash
./deploy.sh
```

Or do it by hand:

```bash
gcloud run deploy breakbite \
  --source . \
  --region europe-west1 \
  --allow-unauthenticated \
  --max-instances 1 \
  --set-env-vars BREAKBITE_DB_PATH=/data/breakbite.db,BREAKBITE_ADMIN_CODE=YOUR-CODE,BREAKBITE_SHOP_DEFAULT_CODE=YOUR-SHOP-PASSWORD
```

`--max-instances 1` is required (see the top of this file).

### Keeping data on Cloud Run

Cloud Run's container filesystem is **ephemeral**: each new revision starts
with an empty `/data`, so the database is re-seeded and all accounts/orders are
lost on every deploy. You have three options:

1. **Demo / one-off (default):** accept the reset. Recreate the few demo
   accounts after each deploy, or re-import the student allowlist. Fine for a
   short-lived class link.
2. **Persistent disk (advanced):** mount a Google Filestore (NFS) share at
   `/data` with `--add-volume` / `--add-volume-mount`, and keep
   `--max-instances 1`. SQLite works over NFS for a single writer, but **do
   not** use a Cloud Storage (GCS FUSE) bucket — it does not provide the file
   locking SQLite needs and can corrupt the database.
3. **Move to Postgres:** all data access is isolated in `src/server/db.ts` and
   `src/server/ops.ts`, so swapping the driver is contained. Do this before
   you ever need more than one instance.

If persistence matters, **Docker on a VPS (above) is simpler and safer than
Cloud Run.**

## Backup and restore

The entire backend is one SQLite file, so backups are trivial and fast. Use the
included script — it uses SQLite's `VACUUM INTO` to take a consistent snapshot
even while the server is running (a plain `cp` can capture a torn page).

```bash
pnpm run db:info                         # show path, size, and row counts
pnpm run db:backup                       # -> backups/breakbite-<timestamp>.db
pnpm run db:backup -- /path/to/copy.db   # custom destination

pnpm run db:restore backups/breakbite-<timestamp>.db
```

`db:restore` first saves the current database to `<db>.before-restore`, so a
mistaken restore is recoverable. Restart the server afterwards so it reopens
the database.

Set `BREAKBITE_DB_PATH` to point the scripts at a different database (e.g. one
inside a Docker volume).

## Health check

`GET /api/public/health` returns `{"status":"ok","database":"ok"}` when the
backend and database are up — use it as the health check path. The Compose
service already wires this up.
