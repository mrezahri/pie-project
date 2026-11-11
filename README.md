# BreakBite — ISTA Hay Hassani 1

Campus bite pickup app for ISTA Hay Hassani 1: students order from campus
shops before their break, shops prepare, and pickup stands hand over the
order against a unique 6-digit code. One self-contained app — site, backend,
and database all live in this repository.

## Self-contained backend

The app ships with its own complete backend — no external database or auth
service is needed:

- **SQLite database** (`node:sqlite`, Node 22+) created and seeded automatically
  at `data/breakbite.db` (configurable with `BREAKBITE_DB_PATH`).
- **Email/password accounts** restricted to `@ofppt-edu.ma` addresses, with
  salted scrypt password hashing and httpOnly session cookies.
- **All BreakBite rules enforced server-side**: student allowlist + class
  match, per-shop order cutoffs (10–30 min), transactional stock reservation,
  hot-item pricing, the 20 MAD cap, 1–10 item lines, two active orders per
  break, idempotent checkout, and unique 6-digit pickup codes.
- **Role-scoped workspaces** — shop, stand, and admin actions all verify the
  caller's role on the server before touching data.

Run locally with `pnpm install && pnpm dev`. Deploy anywhere Node runs; see
[DEPLOYMENT.md](./DEPLOYMENT.md) for the Google Cloud Run recipe (one
container = site + backend + database).

## Account roles

Sign-up is open to `@ofppt-edu.ma` addresses. Staff roles are granted only
from the server, never from the browser:

```bash
node scripts/grant-role.mjs <email> shop <shop-id>
node scripts/grant-role.mjs <email> stand
```

### Admin access — secret code only

The admin panel has no ordinary access path. Sign in, type the word
**admin** anywhere on the page (outside text fields), and enter the admin
code. The code lives server-side in `data/admin-code.txt` (gitignored) —
or set your own with `BREAKBITE_ADMIN_CODE`. The server verifies it
constant-time, throttles wrong attempts (5 per 5 minutes), and grants the
admin role to the signed-in account. Admin cannot be granted any other
way — not by the CLI, not from the admin panel. Anyone with the code owns
the server, so keep it private.

Student ordering still requires linking to an enabled school allowlist
record (admin panel → import national IDs).

### Shop access — hidden entrance + shop password

The shop desk is hidden, like the admin panel: sign in, then **type the
word `shop`** anywhere on the page (outside text fields). The shop space
opens and asks you to **choose your shop and enter its password**. The
server verifies it constant-time, throttles wrong attempts (5 per 5
minutes), then links the signed-in account to that shop and grants the shop
role.

Every shop starts with the same default password, **`mrezahri`** (override
with `BREAKBITE_SHOP_DEFAULT_CODE`). That shared default is meant for class
demos only — set your own before publishing. Passwords are stored in the database;
a readable mirror is written to `data/shop-codes.txt` (gitignored):

```bash
cat data/shop-codes.txt
```

In the admin panel → **Shops & passwords**, the owner can:

- **add** a shop (name only — it appears in the menu immediately),
- **remove / restore** a shop (soft delete; past orders stay intact),
- **change** a shop's password, or **reset** it back to the default.

Shop passwords are never sent to the browser; it only submits attempts.

## Checks and CI

```bash
pnpm run typecheck   # tsc --noEmit
pnpm run lint
pnpm test
pnpm run build
```

`.github/workflows/ci.yml` runs all four on every push and pull request.

## Database backup

The whole backend is one SQLite file, so backups are a single command:

```bash
pnpm run db:info                        # path, size, row counts
pnpm run db:backup                      # -> backups/breakbite-<timestamp>.db
pnpm run db:restore backups/<file>.db   # replaces the live database
```

Backups use SQLite's `VACUUM INTO`, so they are consistent even while the app
is running. See `DEPLOYMENT.md` for deploying with a persistent volume.

## Legacy directories

`supabase/` and `drizzle/` are the original Lovable Cloud schema history. The
app no longer reads them at runtime — the live schema lives in
`src/server/db.ts`. They are kept only for reference; do not wire new code to
them.
