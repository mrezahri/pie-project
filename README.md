# Campus Bite Pickup

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/6340a39a-9b62-42f9-827c-da142113ef4d).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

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

Student ordering still requires linking to an enabled school allowlist
record (admin panel → import student IDs).
