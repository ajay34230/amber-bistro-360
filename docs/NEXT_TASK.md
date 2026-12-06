# Next task (resume here; reply CONTINUE)

- Repo HEAD: 55cb970 (CI success). Read PROGRESS.md.
- Phase: D05 Design primitives.
- Scope: src/design/ Button, Field (label + error summary + aria-describedby), Card, Tabs (roving focus), Drawer and Modal (focus trap, Escape closes top layer, focus restore), Toast (aria-live polite), Skeleton (only while loading), ConfirmDialog (consequence text). Reduced-motion honored via CSS media query.
- Test: tests/design.spec.ts: Escape closes modal and restores focus; Tab stays inside modal; toast has role=status; field error linked by aria-describedby; touch target >= 44px on buttons.
- Gate: keyboard, focus, contrast spot check, reusable component tests in CI.
