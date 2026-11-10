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

Sign-up is open to `@ofppt-edu.ma` addresses. Privileged roles are granted
only from the server, never from the browser:

```bash
node scripts/grant-role.mjs <email> admin
node scripts/grant-role.mjs <email> shop <shop-id>
node scripts/grant-role.mjs <email> stand
```

### Secret admin unlock (hidden trigger)

Owners can also unlock the admin panel from the browser: sign in, then
type the word **admin** anywhere on the page (not inside a text field)
and enter the admin code. The code is generated on first use and stored
server-side in `data/admin-code.txt` (gitignored) — or set your own with
`BREAKBITE_ADMIN_CODE`. The server verifies it, throttles wrong attempts,
and grants the admin role to the signed-in account. Anyone with the code
owns the server, so keep the file private.

Student ordering still requires linking to an enabled school allowlist
record (admin panel → import national IDs).
