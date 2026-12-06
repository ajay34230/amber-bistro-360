# Next task (resume here; reply CONTINUE)

- Repo HEAD: 94b5f1d (CI success). Read PROGRESS.md first.
- Phase: D04 Public shell (header/footer, responsive routes, loading/error/404 and metadata, no dummy nav).
- Scope: header/footer in App.tsx already exist as minimal; add real footer (hours, contact placeholder from config), skip link, landmarks, 404/offline page P19 implemented (currently placeholder), document title per route.
- Test: tests/routes.spec.ts extended: skip link present, footer landmark, title set per route, 320px viewport no horizontal overflow on home and menu.
- Gate: every implemented route opens; keyboard and mobile width check (320px).
- After D04: D05 design primitives (buttons, fields, drawer, modal, toast) with focus tests.
