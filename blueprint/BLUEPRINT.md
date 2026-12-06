# Blueprint index (B00–B11), compact

Source: master prompt K/L/M and blueprint/REQUIREMENTS.csv (851 rows). Roles and decisions: DECISIONS.md, ROLE_MATRIX.csv. Routes: src/routes.ts (P01–P21, A01–A28).

| Phase | Status | Where |
|---|---|---|
| B00 baseline | done | docs/B00_baseline.md |
| B01 trace | done | REQUIREMENTS.csv, B01_GATE.md |
| B02 roles/decisions | done | DECISIONS.md, ROLE_MATRIX.csv |
| B03 navigation | route map done; wireframes in this file | src/routes.ts, tests/routes.spec.ts |
| B04 design tokens | done (below) | DESIGN_TOKENS.json |
| B05 scene plan | done (below) | demo/index.html reference geometry |
| B06 food plan | done (below) | 8 recipes, D21–D25 |
| B07 commerce | done (below) | D08–D12, D28, D30–D32 |
| B08 reservations/account/content | done (below) | D07, D36–D38, D55–D57 |
| B09 staff | done (below) | A01–A28 in routes.ts, D41–D67 |
| B10 backend/security/tests | done (below) | D02–D03, D72–D75, M section T01–T20 |
| B11 coverage audit | pending final pass | see bottom |

## B03 navigation (wireframes, text)
- Desktop ≥1200px: header 68px; logo left; Virtual tour, Menu, Order, Reserve, Contact; account right; cart count.
- Tour screen P02: left vertical tools (360 view, map, sound, quality, help, exit); bottom zone dock; right drawer 320–380px for item or cart; never two drawers at once.
- Tablet 768–1199px: condensed header; bottom sheet for menu/cart.
- Phone 320–767px: header 56px with logo, cart badge, menu button; bottom action row Menu, Explore, Cart, Reserve.
- Customer and staff shells separate. Staff: 240px sidebar (icons collapse), sticky top bar.
- Routes not built show a labeled placeholder with phase ID (removed per phase).

## B04 design tokens: see DESIGN_TOKENS.json
Contrast targets verified in D05 (WCAG 2.2 AA). Touch target 44px. Motion 120–700ms, reduced-motion disables float and camera tweens.

## B05 scene plan
Room 14 m × 11 m, ceiling 3.6 m, y-up. Coordinates x −7..7, z −5.5..5.5. Entrance z=5.5. Counter x=0, z=−4.7. Tables T01–T06 (IDs stable). Camera eye y=1.55, pitch ±65°, FOV 60 (45–80). Seated anchor y≈1.15. Walk graph: aisle anchors only; no paths through tables. Quality: low DPR 1.0, no shadows; medium 1.25; high 1.5. Fallback: 2D zone cards (P02).
Reference geometry for D13–D15: demo/index.html (room, six tables, counter, pendants).

## B06 food plan (8 recipes, D21–D25)
pizza (disc stack + pepperoni), burger (stacked cylinders), paneer tikka (cubes + ring), biryani (instanced rice grains, cap 150–250), pasta (instanced tubes, cap), dosa (cone + two bowls), cake (layered wedge), coffee (cup + foam disc). Each has catalog ID = menu item ID (src/data/menu.ts). Variant/modifier change swaps topping meshes only.

## B07 commerce
Quote → order with idempotency key; server recomputes totals in paise (domain/money.ts). Payment states CREATED→INITIATED→PENDING→CAPTURED|FAILED|EXPIRED (domain/states.ts). Cash at counter counts as paid only after staff confirm. Duplicate order: same idempotency key returns the same order.

## B08 reservations/account/content
Hold TTL server-side; expired holds cannot confirm. Overlap checked with table buffer, in a DB transaction (D36). Guest access by high-entropy token, not order number. Content: hours and contact editable (A17); SEO JSON-LD from real config only.

## B09 staff
Every A-screen maps to one route and to D-phases in routes.ts. Each control: role + branch scope check on the server. Bulk actions preview counts. Finance hidden from kitchen role (ROLE_MATRIX.csv).

## B10 backend/security/tests
Postgres, SQL migrations, Express, Zod validation (D02). Auth: argon2id or scrypt, secure HttpOnly SameSite cookies, CSRF, rate limits (D03). Test plan = T01–T20 in master section M; fixtures in tests/ and the report fixture (A ₹450 cash, B ₹300 online with ₹100 refund, C ₹200 unpaid, D ₹150 cancelled → confirmed net ₹650).

## B11 coverage audit (pending)
Run before sign-off: every REQUIREMENTS.csv row has a status (PLANNED / IMPLEMENTED_UNVERIFIED / VERIFIED / BLOCKED / NOT_RUN).
