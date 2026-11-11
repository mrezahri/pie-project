# BreakBite — P0 design

## Product promise

Help ISTA Hay Hassani 1 students spend a 15–30 minute break eating, not waiting. Partner shops prepare orders off-site; the school stand handles one pickup for each student's multi-shop order.

## Screen and interaction direction

- Mobile-first, quick-loading storefront with a clear next-break and order-cutoff signal, food-emoji menu tiles, filters, a persistent bag, and a short checkout.
- Separate, role-scoped desks for partner shops, stand staff, and school/BreakBite administrators; make the shop's batch manifest and the stand's pickup queue easy to scan at a glance.
- Use the requested midnight-navy base with electric mint, saffron, and tomato accents; restrained zellige geometry and terminal details; generous, touch-friendly controls and a mobile bottom bar.
- Keep a light/dark switch, French/Arabic/English language selector, true right-to-left Arabic layout, and reduced-motion support. Use CSS/SVG/emoji artwork only; official school logos and real shop photos remain replaceable placeholders.

## Trust and operating rules

- The self-contained backend owns sign-in: an `@ofppt-edu.ma` email plus a scrypt-hashed password, carried in an httpOnly session cookie. Privileged roles and all ordering rules remain enforced by authenticated server functions against SQLite, never browser storage.
- Imported students must match the school allowlist before receiving student access. Do not expose real credentials or invent reusable test accounts.
- Reserve per-break stock transactionally, enforce the two-active-orders limit and 10-item line cap, accept no item above 20 MAD including hot extras, and honor each shop's 10–30 minute cutoff (15 minutes by default).
- A break schedule belongs to a class group and weekday. The student sees only their group's upcoming breaks; the shared “All students” schedule is the fallback.

## Delivery boundary

P0 covers sign-in, menu/bag/checkout/tracking, shop order preparation and batch manifest, stand QR and six-digit pickup, basic admin, and the three languages. This stage stops after its preview/publish checks. Ratings, notifications, analytics, demo mode, impact page, AI help, group orders, and rewards remain outside P0 until the user says “continue.”

## Current release blockers

Source user, student allowlist, shop membership, class-group schedule, and operational-order exports are not attached. They are required to link existing people and exercise real role-based order/pickup journeys. Published offline behavior and camera hardware require a published app and device verification. No sample role credentials will be fabricated.
