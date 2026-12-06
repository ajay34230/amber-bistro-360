# Decisions (B02)

- D-1 Stack: Vite + React 18 + TypeScript + React Router 6. Three.js added in D13 (direct, no R3F). Reason: spec default, one renderer.
- D-2 Backend (later phase D02+): Express + PostgreSQL + SQL migrations. Not in this checkpoint.
- D-3 Payments: simulated only. Real gateway adapter disabled until credentials supplied. Simulated orders are labeled "demo".
- D-4 Currency INR, minor units (paise) as integers. Tax rate is demo config (5%), editable in admin (later phase).
- D-5 Business data (name, hours, menu, prices, tax) is config data, not hard-coded UI text. Admin editing is a later phase.
- D-6 Testing: GitHub Actions runs typecheck, build, Playwright. No local runs required.
- D-7 Persistence this checkpoint: in-memory cart only. Versioned localStorage cart is a later phase.
