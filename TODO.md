# BreakBite update

- [x] Preserve the existing BreakBite look and customer-facing flow while using the uploaded updated source as the baseline.
- [x] Keep the owner-only admin workspace with server-side `admin` role checks for shops, approvals, schedules, student allowlist, staff assignment, products, prices, stock and cutoffs.
- [x] Keep the shop workspace with server-side shop membership checks for queue updates, menu prices and per-break stock.
- [x] Keep the database/RLS role and shop-scoping migrations intact; do not move authorization to browser-only state.
- [x] Reduce unnecessary rerenders by limiting the live countdown timer to storefront views.
- [x] Reduce unnecessary network work by polling orders, pickup, shop and admin data only while their workspace is visible.
- [x] Add the managed website route manifest.
- [ ] Run build, type check, unit tests and lint; resolve actionable regressions caused by this update.
- [ ] Sync the finished source into the persistent managed website repository and publish only after a successful checkpoint.
