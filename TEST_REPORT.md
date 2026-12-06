# Test report (CI evidence)

| Commit | CI run | Result | Notes |
|---|---|---|---|
| e0edcda | 47697323325 | success | D00 typecheck + 6 Playwright |
| 15b883c | 47698042595 | success | B03 route tests (all P/A routes render h1) |
| 726515c | 47698191558 | failure | D01: DomainError parameter properties rejected by Node strip-only mode |
| 273ba5e | (queued/success) | success | D01 fix; unit tests pass |
| 659f1a4 | (run) | failure | D02: pg named import from CJS |
| df78272 | (run) | success | D02: 69 passed, 0 skipped (4 DB integration tests against Postgres 16) |

Not run: Firefox, WebKit, real mobile devices, payment sandbox.
