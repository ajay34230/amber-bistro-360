# Current phase
- Verified: D00-D28, D30-D33 backend (CI 9e488d2).
- Now: D31 checkout UI. Cart page calls POST /api/v1/quotes, then checkout form calls POST /api/v1/orders.
- Next action: read CartPage.tsx and tests/cart.spec.ts, write failing e2e for checkout, then build the page.
