- [x] Recreate the BreakBite storefront, menu, bag, student orders, and staff/admin workspaces.
- [x] Migrate the schema and seed the bundled 44-item menu, shops, and schedules in Lovable Cloud.
- [x] Move account access to verified Lovable Cloud email/social sign-in and tighten role checks.
- [x] Preserve installability and add preview-safe service-worker registration.
- [x] Record source storage, endpoints, providers, callbacks, and health-monitor path changes in the migration ledger.
- [x] Review `BREAKBITE_DESIGN.md` against the source: the stated P0 scope and design direction are represented in the current implementation. P1/P2 items remain out of scope until the user says “continue.”
- [x] Verify locally: production build succeeds; strict TypeScript check succeeds; 2 test files / 6 tests pass; ESLint passes on the modified route and server-function files.
- [x] Fix the production service-worker output path: the worker and Workbox runtime now emit into `.output/public` beside the generated client assets; the local production build precaches 13 entries.
- [x] Put normal email/password sign-in first and Google sign-in second; accept only `@ofppt-edu.ma` addresses in the email form and verify the Google account's returned domain.
- [x] Remove visible halal badges and claims from the storefront, results, metadata, and footer while preserving server/database halal requirements.
- [x] Add admin-only product creation and soft removal; constrain shop price edits to products belonging to the signed-in shop.
- [x] Show incoming and accepted/preparing order totals on the shop dashboard; retain its price and per-break stock controls.
- [x] Document Google provider setup and trusted admin-role assignment in the README.
- [ ] Enable/configure the Google OAuth provider and redirect URLs in Lovable Cloud for the published OFPPT app, then test a real OFPPT Google account.
- [ ] Assign the requested first administrator account after its Google identity exists; no user email or account exports were provided, so no account was granted admin access.
- [ ] Verify offline behavior in a published app on a real device.
- [ ] Import source student/account/order and class schedule records and verify signed-in ordering and pickup workflows after the required sanitized exports arrive.
- [ ] Assign the first administrator after account data arrives, then coordinate publication and any external health-monitor/cutover updates.

## External prerequisites

Source user, student allowlist, shop membership, class-group schedule, and operational-order exports are not attached. They are required to link existing people and exercise real role-based order/pickup journeys. Published offline behavior and camera hardware require a published app and device verification. No sample role credentials should be fabricated.

## Local verification notes

Dependencies were installed in the working copy with pnpm. Tests and TypeScript were run with their local binaries because the environment's pnpm install guard rejects dependency build scripts when invoking package scripts; the binaries themselves run successfully. `pnpm lint` also reports extensive existing Prettier formatting violations (592 errors across the project), separate from the successful type/test/build checks. The PWA output-path fix was verified in a production build; hardware and published-offline checks remain open.
