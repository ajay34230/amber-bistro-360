# Test report (CI evidence, GitHub Actions)

| Commit | CI run | Result | Notes |
|---|---|---|---|
| e0edcda | 47697323325 | success | D00 typecheck + 6 Playwright |
| 15b883c | 47698042595 | success | B03 route tests (all P/A routes render h1) |
| 726515c | 47698191558 | failure | D01: DomainError parameter properties rejected (Node strip-only) |
| 273ba5e | (run) | success | D01 fix; unit tests pass |
| 659f1a4 | (run) | failure | D02: named import of CJS pg |
| df78272 | (run) | success | D02: 69 passed, 0 skipped (DB integration against Postgres 16) |
| 184bd72 | (run) | failure | D03: parallel workers reset shared test DB; users table missing |
| 94b5f1d | (run) | success | D03 with workers: 1 (serial); 81 passed |
| c00a2ae | (docs) | — | checkpoint only |
| 25d7f5c | (run) | failure | D04: footer duplicate text, strict locator; 85 passed otherwise |
| 55cb970 | (run) | success | D04 fixed |
| 5bd8d58 | (run) | success | D05 design primitives |
| 3e346ed | (run) | failure | D06: test DB had no business_settings row → 404 |
| f54bc4d | (run) | success | D06 seed fixed; business integration tests pass |
| 9f1260a | (run) | failure | D07: malformed JSON → 500; duplicate 'Menu' link name (strict) |
| 2f1273a | (run) | success | D07 fixed; 102 passed |
| b1969be | (run) | success | D08 menu data; integration menu tests pass |

Not run: Firefox, WebKit, real mobile devices, payment sandbox, real email/SMS.

| a9b7302 | (run) | success | D09 menu UI tests |
| 8f03340 | (run) | success | D10 (earlier runs failed on stale INR format assertions; fixed) |
| 58c0163 | (run) | success | D11 cart |
| fd7ede8 | (run) | success | D12 quotes integration tests |
| df9f605 | (run) | success | D13 |
| 2bb6d16 | (run) | success | D14 |
| 6cc28a7 | (run) | success | D15 |
| d4a7b0c | (run) | success | D16 |
| 87b712e | (run) | success | D17 |
| 1647dae | (run) | success | D18 |
| 1e434a1 | (run) | success | room redesign, 230 tests |
| cc19c19 | (run) | success | menu cards, tour layout, 230 tests |
| 8761e48 | (run) | failure | D22-D28: dish triangle budget exceeded (pizza 4080) |
| ad3ceb0 | (run) | failure | biryani 6960 triangles over budget 6000 |
| b8bb5a0 | (run) | success | small-sphere optimisation, 237 tests |
| 1015bd9 | (run) | success | floating hologram viewer, 237 tests |

## Orders (CI run 9e488d2): 252 passed, 0 failed
- Red first: run 7be453a failed 14 tests (orders endpoints missing). Green after implementation.
- tests/integration/orders.spec.ts: 14 tests (placement, token read, idempotency, concurrency, quote reuse/expiry/price change, immutability, validation, dine-in, slot rules, slot capacity under concurrency, delivery disabled).

## D31 checkout (CI run c5d3b8e): 266 passed, 0 failed
- Red first: run f5c7573 (helper module missing). Then a typing error (094b17d), fixed, green at c5d3b8e.
- tests/unit/checkout.spec.ts (4) and tests/checkout.spec.ts (10, API mocked).

## D35 tracking (CI 3135961): 274 passed. Red run 1124c4e: 8 failed as expected.

## Staff orders (CI 9ba9c0f): 284 passed. Red first at 6854b9e (10 failed).

## Reservations backend (CI 5b47684): 299 passed.

## Reservation page (CI b24215d): 309 passed. Red first at 2eba444.

## Design v2 (CI a44225b): 311 passed. First run b87b6f2 had one timeout (scene.spec D16 touch test) caused by fixed background; fixed.

## Design v3: tests/hero.spec.ts (6 tests) and shots3.spec.ts (review screenshots). Red first at 61b7ede (6 failed as intended). Two old tests in scene.spec.ts now ignore the decorative home hero canvas. CI runs showed intermittent timeouts in explore-page scene tests (D19, D20) after the blurred header was added; header made opaque on the tour page. Final CI result is recorded in the commit status of the latest push.
