# Agent team and work distribution

The master prompt forbids parallel edits to overlapping files. So the team works in **ordered handoffs**: one owner per microtask, a gate check before the next owner starts. Each role maps to an agent type or skill that exists in this session.

## Roles

| Role | Agent type / skill | Owns phases | Output |
|---|---|---|---|
| Coordinator (PM) | — (main agent) | B00, B11, D00, D76 | Task list, gate sign-off, handover |
| Architect | `3d-web-pack:threejs-architect` | B02, B05, B10 | Stack, scene graph, budgets, data flow |
| Requirements analyst | Superpowers `writing-plans` | B01, B03 | Requirement IDs, route map |
| Design lead | `frontend-design:frontend-design`, Impeccable (pending install) | B04, D04, D05 | Tokens, components, states |
| Scene engineer | `threejs-scenes` / `threejs-skills` / `r3f-engineer` | D13–D20 | Room, furniture, camera, collisions |
| Food modeller | `threejs-skills` + Open 3D (pending) | D21–D25 | Procedural dish recipes |
| Motion designer | `motion-choreographer` / GSAP (pending) | D16, D27 | Camera and dish motion |
| Commerce engineer | Superpowers `test-driven-development` | D01, D08–D12, D28–D38 | Menu, cart, pricing, orders |
| Backend / security | Superpowers `systematic-debugging` | D02, D03, D72 | DB, auth, webhooks |
| Performance | `3d-web-pack:webgl-perf-auditor` | D70 | Draw calls, memory, quality tiers |
| QA | Superpowers `verification-before-completion`, Webapp Testing, Agent Browser (pending) | Each gate, D73, D74 | Real test output, screenshots |
| Docs / token | Caveman (terse updates), Context Mode (pending) | All | Handover notes |

## Handoff rule

1. Coordinator writes the microtask in `docs/NEXT_TASK.md`: one file or one feature, owner, gate.
2. Owner loads only the skills in the matrix for that task.
3. Owner builds and runs a targeted test.
4. QA checks the gate with real output. No pass without evidence.
5. Coordinator updates the phase doc and `NEXT_TASK.md`.

## Current status

- Working alone this session. Only the coordinator role has run. The other roles are defined, not yet spawned, because the blueprint phases come first and the team has no separate work until D-phases start.
