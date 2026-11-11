# BreakBite performance + role-panel plan

## Scope

Keep the existing BreakBite customer-facing appearance, navigation, multilingual copy, ordering flow, pickup flow, PWA behavior, and product rules unchanged. Improve runtime efficiency and make the existing role workspaces reliable and clearly scoped.

## Implementation decisions

- Keep all role authorization in authenticated server functions backed by the self-contained SQLite database (`src/server/`); client navigation is only a convenience and never an authorization boundary.
- Keep the owner/admin panel responsible for shops, approvals, schedules, student allowlist, staff roles, catalog creation and removal.
- Keep the shop panel responsible for that shop’s order queue, prices and per-break stock; admin may select/manage any shop.
- Reduce background work by enabling role-specific polling only while the corresponding workspace is visible and limiting the one-second countdown timer to storefront views.
- Keep the current asset pipeline, PWA caching, and visual tokens; no new imagery or visual redesign.
- Publish route metadata through `public/manus-routes.json` for the managed website runtime.

## Project structure

- `src/routes/index.tsx`: the storefront shell (header, navigation, footer, dialogs) plus customer navigation and role-workspace wiring.
- `src/features/storefront/`: the screen's controller (`use-storefront.tsx`) and the per-view components (`views/`) for home, menu, orders, shop, stand and admin.
- `src/lib/breakbite.functions.ts`: authenticated server functions for menu, orders, shop operations and admin operations.
- `src/server/`: the live schema (`db.ts`), auth (`auth.ts`), break expansion (`breaks.ts`) and all business rules (`ops.ts`). The `drizzle/migrations/` and `supabase/` directories are legacy Lovable Cloud history and are no longer used at runtime.
- `public/`: PWA assets, manifest, route manifest and favicon.
- `src/styles.css`: existing BreakBite visual system; preserve styling.

## Acceptance criteria

- Existing customer-facing look and ordering behavior remain unchanged.
- Admin navigation is shown only to accounts carrying the server-verified `admin` role, and admin server functions reject non-admin users.
- Shop navigation is shown only to accounts carrying the server-verified `shop` role or admin role; shop server functions restrict non-admin shop users to their assigned shop.
- Shop users can process their queue and edit their own menu price and per-break stock.
- Admin users can manage products, partner approval, cutoffs, schedules, student access and staff roles.
- Visible non-storefront views do not incur the storefront countdown rerender, and inactive role panels do not keep polling.
- Build, type checks and tests pass.
