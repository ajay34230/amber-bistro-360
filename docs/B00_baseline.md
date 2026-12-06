# B00 — Baseline inventory

Date: 2026-12-07. Phase B00 gate: inventory and decisions recorded, no invented tool access.

## Inventory

- Project folder: `/home/claude/amber-bistro-360` (new; no prior repo existed).
- Input files: master prompt (101 KB), small prompt (1.7 KB), 3 reference PNGs (blueprint, tour, interface).
- Node 22.23.5, npm 10.9.9. Available globally: TypeScript, tsx, Playwright, sharp, React, react-dom.
- Not available: Three.js, Vite, npm package installs (network off for this account).
- Three.js is loaded from `cdn.jsdelivr.net` (pinned 0.160.0) in the demo.
- Browser automation: Playwright is installed globally, but browsers and a live site test were not run in this phase.
- Skill availability: see `SKILLS.md`.

## Owner unknowns (must be answered before D76)

| # | Unknown | Blocks |
|---|---|---|
| 1 | Restaurant name, address, phone, hours, timezone, closures | D06, D07, D71 |
| 2 | Real menu, prices, allergen data, tax and fee rules | D08, D12, D30 |
| 3 | Brand colors, logo, photos, and content | B04, D04 |
| 4 | Payment provider and sandbox account | D34 |
| 5 | Delivery modes in scope (pickup / dine-in / delivery) | D30 |
| 6 | Target devices (low-end phones?) | D70 |
| 7 | Optional features on or off (coupons, inventory, reviews, delivery, PWA) | D64–D68 |
| 8 | Staff accounts and branch count | D41, D60 |

Demo prices and dishes are placeholders. They are not real facts.

## Decisions recorded for B00

- Stack for D-phases: Vite + TypeScript + Three.js (not React Three Fiber) until the architect phase (B02) decides otherwise. Reason: fewer dependencies, fits the "no unnecessary tech" rule.
- The current demo is a single HTML file with no build. It is a prototype outside the phase gates. It does not count as a D-phase result.
- Scope of this session: B00 done; B01 is next.

## Gate result

- Inventory and decisions recorded: **pass**.
- Blueprint B01–B11: **not started**.
- Build D00–D76: **not started**.
