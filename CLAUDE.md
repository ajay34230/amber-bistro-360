# Amber Bistro 360 — project rules

Source of truth: `docs/Restaurant_360_Master_Prompt.txt`. Read only the current phase section. Never reread the whole master prompt.

## Mandatory skill matrix

| Restaurant website task | Required skills |
|---|---|
| Project inspection | Superpowers + Context Mode |
| Architecture and planning | Superpowers + 3D Web Pack |
| Restaurant interior | Three.js Scenes + Three.js Skills |
| Furniture and decorations | Three.js Scenes + Three.js Skills |
| 3D food modelling | Three.js Skills + Open 3D Skills |
| Materials and textures | Three.js Skills |
| Lighting and shadows | Three.js Skills |
| 360-degree navigation | Three.js Scenes + GSAP |
| Camera movement | Three.js Scenes + GSAP |
| Holographic menus | Impeccable + Three.js Skills + GSAP |
| Floating food animation | GSAP + Three.js Skills |
| Food customization | Open 3D Skills + Three.js Skills |
| Premium website interfaces | Impeccable + Frontend Design |
| Shopping cart | Superpowers + Impeccable + Webapp Testing |
| Checkout and payments | Superpowers + Webapp Testing |
| Table reservations | Superpowers + Frontend Design + Webapp Testing |
| Order tracking | GSAP + Impeccable + Webapp Testing |
| Admin dashboard | Impeccable + Frontend Design |
| Kitchen management | Superpowers + Webapp Testing |
| Inventory management | Superpowers + Webapp Testing |
| Mobile optimization | Three.js Skills + Frontend Design |
| Rendering optimization | Three.js Skills + 3D Web Pack |
| Bug fixing | Superpowers + Agent Browser |
| Visual inspection | Impeccable + Agent Browser |
| Functional testing | Agent Browser + Webapp Testing |
| Context optimization | Context Mode |
| Concise communication | Caveman |
| Final verification | Superpowers + Agent Browser + Webapp Testing |

Load one skill per microtask, not all at once. See `SKILLS.md` for what is actually installed.

## Hard rules (from the master prompt)

- One small task at a time. Do not restart or rebuild completed work.
- No fake results. Never claim a test, install or phase passed without running it.
- Free tools only. No paid gateways.
- No people in scenes. Lightweight procedural geometry.
- Every control must work, or be marked display-only. No dead buttons.
- Ordering must work without 3D (2D fallback).
- Phases B00–B11 (blueprint) come before D00–D76 (build).

## Code graph (graphify)

A knowledge graph of the code is in `graphify-out/` (`graph.json`, `GRAPH_REPORT.md`, `graph.html`). Code only; docs and images are not in it.
- Before reading or grepping source, query it: `graphify def NAME`, `graphify callers NAME`, `graphify callees NAME`, `graphify chain FROM TO`, `graphify importers FILE`, `graphify outline FILE`, or `graphify query "<question>"`.
- Read `graphify-out/GRAPH_REPORT.md` for the god nodes and communities first.
- After code changes, refresh it: `graphify update .` (code only, no LLM, changed files only), then commit `graphify-out/`.
- Install if missing: `pip install graphifyy`.
