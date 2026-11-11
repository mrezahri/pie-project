# BreakBite update

- [x] Preserve the existing BreakBite look and customer-facing flow while using the uploaded updated source as the baseline.
- [x] Keep the owner-only admin workspace with server-side `admin` role checks for shops, approvals, schedules, student allowlist, staff assignment, products, prices, stock and cutoffs.
- [x] Keep the shop workspace with server-side shop membership checks for queue updates, menu prices and per-break stock.
- [x] Keep all role and shop scoping enforced in the server-side SQLite backend (`src/server/`); do not move authorization to browser-only state. The `supabase/` and `drizzle/` directories are legacy and unused at runtime.
- [x] Reduce unnecessary rerenders by limiting the live countdown timer to storefront views.
- [x] Reduce unnecessary network work by polling orders, pickup, shop and admin data only while their workspace is visible.
- [x] Add the managed website route manifest.
- [x] Run build, type check, unit tests and lint; resolve actionable regressions caused by this update.
- [x] Add `pnpm run typecheck` and a CI workflow (typecheck + lint + test + build).
- [x] Fix the storefront crashes from unimported `isValidMenuPrice` / `isValidCutoffMinutes` helpers.
- [x] Replace the process-wide unlock throttle with a per-account rate limiter.
- [x] Generate and persist `BREAKBITE_ADMIN_CODE` / `BREAKBITE_SHOP_DEFAULT_CODE` in `deploy.sh` (saved to `.breakbite-secrets.env`).
- [x] Add `docker-compose.yml` with a persistent named volume, and document Cloud Run persistence options in `DEPLOYMENT.md`.
- [x] Add `scripts/backup-db.mjs` (`db:backup` / `db:restore` / `db:info`) for consistent SQLite snapshots.
- [x] Add storefront render + auth-flow tests (7 tests) covering the hero/language switch, the add-item/hot regression, role gates, and the sign-in POST.
- [x] Extend the UI tests with the cart drawer (item + total) and a student checkout that calls `placeOrder` with the right break and lines (9 storefront tests, 33 total).
- [x] Split the storefront views into per-view components behind a `useStorefront()` controller hook (`src/routes/index.tsx` 2,631 → 674 lines).
- [ ] Decide the production data home: Docker on a VPS with the named volume (recommended), or a Filestore mount on Cloud Run. Do not rely on the ephemeral Cloud Run filesystem for real data.
