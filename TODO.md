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
- [ ] Persist the SQLite file on Cloud Run (attach a volume at `/data`) before relying on production data.
