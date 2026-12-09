# Graph Report - amber-bistro-360  (2026-12-09)

## Corpus Check
- 158 files · ~102,361 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: .csv 3, (none) 1, .zip 1)

## Summary
- 788 nodes · 1815 edges · 37 communities (30 shown, 7 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 18 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Community 0: src/domain
- Community 1: tests/integration
- Community 2: src/scene
- Community 3: src/scene
- Community 4: package.json
- Community 5: src/pages
- Community 6: .github/workflows
- Community 7: src/pages
- Community 8: src/pages
- Community 9: src/scene
- Community 10: server/pricing.ts
- Community 11: .github/workflows
- Community 12: src/scene
- Community 13: src/scene
- Community 14: src/domain
- Community 15: src/scene
- Community 16: src/scene
- Community 17: src/scene
- Community 18: tests/scene.spec.ts
- Community 19: src/design
- Community 20: src/scene
- Community 21: tsconfig.json
- Community 22: src/cart.tsx
- Community 23: src/pages
- Community 24: tests/reserve.spec.ts
- Community 25: src/pages
- Community 26: src/scene
- Community 27: src/scene
- Community 28: tests/checkout.spec.ts
- Community 29: src/routes.ts
- Community 30: src/scene
- Community 31: tests/menu.spec.ts
- Community 32: tests/cart.spec.ts
- Community 34: tests/item.spec.ts

## God Nodes (most connected - your core abstractions)
1. `@playwright/test` - 43 edges
2. `startScene()` - 43 edges
3. `paise()` - 26 edges
4. `createApp()` - 24 edges
5. `Button()` - 23 edges
6. `pg` - 22 edges
7. `react` - 22 edges
8. `three` - 22 edges
9. `ExplorePage()` - 19 edges
10. `registerReservations()` - 18 edges

## Surprising Connections (you probably didn't know these)
- `addUser()` --calls--> `hashPassword()`  [EXTRACTED]
  tests/integration/staff-orders.spec.ts → server/auth/password.ts
- `storeContact()` --calls--> `validateContact()`  [EXTRACTED]
  server/contact.ts → src/domain/contact.ts
- `priceQuote()` --calls--> `paise()`  [EXTRACTED]
  server/pricing.ts → src/domain/money.ts
- `priceQuote()` --calls--> `taxHalfUp()`  [EXTRACTED]
  server/pricing.ts → src/domain/money.ts
- `getPublicBusiness()` --calls--> `businessDate()`  [EXTRACTED]
  server/business.ts → src/domain/time.ts

## Import Cycles
- None detected.

## Communities (37 total, 7 thin omitted)

### Community 0 - "Community 0: src/domain"
Cohesion: 0.06
Nodes (62): getPublicBusiness(), PublicBusiness, Body, Fail, fail(), lock(), MAX_AHEAD_HOURS, MIN_LEAD_MINUTES (+54 more)

### Community 1 - "Community 1: tests/integration"
Cohesion: 0.10
Nodes (38): express@5.0.1, express, pg, createApp(), requireSession(), dummyHash, issueGuestToken(), readCookie() (+30 more)

### Community 2 - "Community 2: src/scene"
Cohesion: 0.08
Nodes (41): HoloDish(), Status, buildDish(), countTriangles(), Dish, DISH_DIAMETER, DISH_MAX_HEIGHT, DishDetail (+33 more)

### Community 3 - "Community 3: src/scene"
Cohesion: 0.08
Nodes (35): clampView(), DEFAULT_VIEW, DRAG_RAD_PER_PX, DRAG_THRESHOLD_PX, dragView(), FOV_MAX, FOV_MIN, FOV_STEP (+27 more)

### Community 4 - "Community 4: package.json"
Cohesion: 0.06
Nodes (41): dependencies, @fontsource-variable/hanken-grotesk@^5.0.0, @fontsource-variable/unbounded@^5.0.0, pg@8.13.1, react@18.3.1, react-dom@18.3.1, react-router-dom@6.28.0, three@0.160.0 (+33 more)

### Community 5 - "Community 5: src/pages"
Cohesion: 0.10
Nodes (24): Category, MENU, MenuItem, RESTAURANT, Toast(), formatINR(), Paise, DishImage() (+16 more)

### Community 6 - "Community 6: .github/workflows"
Cohesion: 0.06
Nodes (32): runs-on, steps, concurrency, cancel-in-progress, group, environment, needs, runs-on (+24 more)

### Community 7 - "Community 7: src/pages"
Cohesion: 0.12
Nodes (26): react-router-dom, App(), Footer(), Header(), Home(), IMPLEMENTED, NotFound(), Placeholder() (+18 more)

### Community 8 - "Community 8: src/pages"
Cohesion: 0.09
Nodes (19): Icon(), IconName, PATHS, ExplorePage(), changeQuality(), State, Props, TableCard() (+11 more)

### Community 9 - "Community 9: src/scene"
Cohesion: 0.13
Nodes (26): CHAIR, EYE_HEIGHT, Footprint, SEAT_EYE_HEIGHT, seatFor(), adj, clampToRoom(), Destination (+18 more)

### Community 10 - "Community 10: server/pricing.ts"
Cohesion: 0.12
Nodes (25): Failure, loadBusiness(), loadItem(), MODES, PricedLine, priceQuote(), pricingHash(), Quote (+17 more)

### Community 11 - "Community 11: .github/workflows"
Cohesion: 0.07
Nodes (26): DATABASE_URL, POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, jobs, test, name, on (+18 more)

### Community 12 - "Community 12: src/scene"
Cohesion: 0.11
Nodes (16): LABELS, MiniMap(), act(), Props, Holo, holoize(), BAR_ISLAND, LOW_TABLE (+8 more)

### Community 13 - "Community 13: src/scene"
Cohesion: 0.17
Nodes (16): three, WALL_HEIGHT, applyNormalOnly(), buildRoom(), geo(), panel(), RoomBuild, vaultPoint() (+8 more)

### Community 14 - "Community 14: src/domain"
Cohesion: 0.21
Nodes (14): DomainError, ErrorBody, ErrorCode, toErrorBody(), addPaise(), MAX_PAISE, mulQty(), paise() (+6 more)

### Community 15 - "Community 15: src/scene"
Cohesion: 0.19
Nodes (16): FurnitureBuild, BOOTH, CHAIRS, chairsFor(), ChairSpot, COUNTER, DOOR, HALL_HALF_WIDTH (+8 more)

### Community 16 - "Community 16: src/scene"
Cohesion: 0.19
Nodes (12): make(), menuPanelTexture(), PanelRow, planetTexture(), rng(), skyTexture(), techFloorTexture(), towerTexture() (+4 more)

### Community 17 - "Community 17: src/scene"
Cohesion: 0.16
Nodes (12): pbr(), applyPbr(), build(), CANVASES, clamp(), paint(), PbrKind, pbrSet() (+4 more)

### Community 19 - "Community 19: src/design"
Cohesion: 0.21
Nodes (12): react, Mode, MODES, useCart(), Button(), ConfirmDialog(), ConfirmProps, Modal() (+4 more)

### Community 20 - "Community 20: src/scene"
Cohesion: 0.20
Nodes (7): HeroCanvas(), webglAvailable(), createHeroScene(), draw(), tick(), glow(), HeroHandle

### Community 21 - "Community 21: tsconfig.json"
Cohesion: 0.14
Nodes (13): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, resolveJsonModule (+5 more)

### Community 22 - "Community 22: src/cart.tsx"
Cohesion: 0.24
Nodes (12): CartApi, CartContext, CartLine, CartProvider(), isLine(), keyOf(), loadDraft(), NewLine (+4 more)

### Community 23 - "Community 23: src/pages"
Cohesion: 0.25
Nodes (9): TextField(), TextFieldProps, DEMO_HOURS, CheckoutPage(), Errors, newKey(), PlacedOrder, QuoteView (+1 more)

### Community 24 - "Community 24: tests/reserve.spec.ts"
Cohesion: 0.28
Nodes (5): booking(), manage(), NOW, setup(), SLOTS

### Community 25 - "Community 25: src/pages"
Cohesion: 0.39
Nodes (7): clock(), findToken(), key(), LABEL, label(), OrderView, TrackingPage()

### Community 26 - "Community 26: src/scene"
Cohesion: 0.29
Nodes (5): buildFurniture(), instanced(), place(), mergeGeos(), roundedRect()

### Community 27 - "Community 27: src/scene"
Cohesion: 0.38
Nodes (4): buildWings(), box(), own(), std()

### Community 28 - "Community 28: tests/checkout.spec.ts"
Cohesion: 0.38
Nodes (4): CART, mockApi(), order(), quote()

### Community 29 - "Community 29: src/routes.ts"
Cohesion: 0.40
Nodes (3): Access, RouteDef, ROUTES

### Community 30 - "Community 30: src/scene"
Cohesion: 0.40
Nodes (4): box(), footprints(), buildContactShadows(), ContactShadows

## Knowledge Gaps
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@playwright/test` connect `Community 18: tests/scene.spec.ts` to `Community 32: tests/cart.spec.ts`, `Community 33: tests/dishes3d.spec.ts`, `Community 1: tests/integration`, `Community 34: tests/item.spec.ts`, `Community 4: package.json`, `Community 35: tests/tracking.spec.ts`, `Community 3: src/scene`, `Community 0: src/domain`, `Community 2: src/scene`, `Community 9: src/scene`, `Community 10: server/pricing.ts`, `Community 8: src/pages`, `Community 14: src/domain`, `Community 15: src/scene`, `Community 24: tests/reserve.spec.ts`, `Community 28: tests/checkout.spec.ts`, `Community 29: src/routes.ts`, `Community 31: tests/menu.spec.ts`?**
  _High betweenness centrality (0.219) - this node is a cross-community bridge._
- **Should `Community 0: src/domain` be split into smaller, more focused modules?**
  _Cohesion score 0.05827505827505827 - nodes in this community are weakly interconnected._
- **Why does `three` connect `Community 13: src/scene` to `Community 2: src/scene`, `Community 3: src/scene`, `Community 4: package.json`, `Community 12: src/scene`, `Community 15: src/scene`, `Community 16: src/scene`, `Community 17: src/scene`, `Community 20: src/scene`, `Community 30: src/scene`?**
  _High betweenness centrality (0.116) - this node is a cross-community bridge._
- **Should `Community 1: tests/integration` be split into smaller, more focused modules?**
  _Cohesion score 0.09830508474576272 - nodes in this community are weakly interconnected._
- **Why does `startScene()` connect `Community 3: src/scene` to `Community 8: src/pages`, `Community 9: src/scene`, `Community 12: src/scene`, `Community 13: src/scene`, `Community 16: src/scene`, `Community 26: src/scene`, `Community 27: src/scene`, `Community 30: src/scene`?**
  _High betweenness centrality (0.085) - this node is a cross-community bridge._
- **Should `Community 2: src/scene` be split into smaller, more focused modules?**
  _Cohesion score 0.07514124293785311 - nodes in this community are weakly interconnected._
- **Should `Community 3: src/scene` be split into smaller, more focused modules?**
  _Cohesion score 0.07585568917668825 - nodes in this community are weakly interconnected._