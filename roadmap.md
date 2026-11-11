# BreakBite roadmap & status

## Architecture (current)

BreakBite is self-contained: the TanStack Start site, the Node server functions,
and the SQLite database (`node:sqlite`) all ship as one app. There is no
external database or auth service. Accounts are `@ofppt-edu.ma` email +
scrypt-hashed password, carried in an httpOnly session cookie. Every role check
and ordering rule is enforced on the server in `src/server/`.

The `supabase/` and `drizzle/` directories are the original Lovable Cloud
schema history. They are retained for reference but are **not used at runtime**;
the live schema is in `src/server/db.ts`.

## Done

- [x] Recreate the storefront, menu, bag, student orders, and staff/admin workspaces.
- [x] Replace Lovable Cloud/Supabase with the self-contained SQLite backend (accounts, sessions, seeded 44-item catalog).
- [x] Enforce all rules server-side: student allowlist + class match, per-shop cutoffs, transactional stock, hot pricing, the 20 MAD cap, 1–10 item lines, two active orders per break, idempotent checkout, unique 6-digit pickup codes.
- [x] Secret admin unlock and hidden shop entrance with per-shop passwords.
- [x] Preserve installability with preview-safe service-worker registration.
- [x] Add a `typecheck` script and CI (typecheck + lint + test + build); all checks green.
- [x] Fix the storefront crashes from unimported pricing/cutoff helpers.
- [x] Per-account unlock rate limiting and baseline security headers.
- [x] Split the seed catalog, i18n copy, format helpers, QR scanner and `EmptyAccess` out of `src/routes/index.tsx` (3,108 → 2,631 lines).
- [x] Deploy-readiness: `deploy.sh` generates and persists the admin/shop codes; `docker-compose.yml` gives a persistent named volume; `scripts/backup-db.mjs` takes consistent SQLite snapshots.
- [x] Add storefront render + auth-flow tests (hero/language, add-item/hot regression, role gates, sign-in POST, non-OFPPT rejection) — 7 tests.
- [x] Extend the UI tests with the cart drawer (item + total) and a student checkout that calls placeOrder with the right break and lines — 9 storefront tests, 33 total.
- [x] Add a shop-desk queue test (`updateShopOrder` on Confirmer) — 10 storefront tests, 34 total.
- [x] Split the storefront views into per-view components behind a `useStorefront()` controller hook; `src/routes/index.tsx` is now a 674-line shell (2,631 → 674).
- [x] Extract the shell dialogs (cart drawer, auth modal, admin unlock, QR scanner) into `src/features/storefront/dialogs/`; `src/routes/index.tsx` is now 254 lines.

## Next

- [ ] Deployment is intentionally deferred: BreakBite runs **locally for now** (`pnpm dev`, SQLite at `data/breakbite.db`). The Docker/Cloud Run tooling stays in the repo for later; when you deploy, prefer `docker-compose.yml` with the named volume over Cloud Run's ephemeral filesystem.
- [ ] Optional: deepen the UI test coverage (admin actions, pickup).
- [ ] Optional: require email verification, real mail delivery, OFPPT/Google SSO.
- [ ] Optional P1/P2 (out of scope until requested): ratings, notifications, analytics, impact page, group orders, rewards.
