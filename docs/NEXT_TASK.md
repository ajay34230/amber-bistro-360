# Next task (resume here; reply CONTINUE)

- Repo HEAD: 2f1273a (CI success). Read PROGRESS.md.
- Done: D00–D07.
- Phase: D08 Menu data schema.
- Scope: migration 0005: menu_categories, menu_items (status draft|published, orderable flag separate from visibility), item_variants, modifier_groups, modifier_options, nutrition/allergen text as owner-provided (empty by default), asset refs (no external URLs); public published query endpoint GET /api/v1/menu returning only published + visible items; seed 8 demo items from src/data/menu.ts (labeled demo).
- Test: integration: draft hidden; unavailable item shows but not orderable; snapshot test of response shape.
- Gate: drafts hidden, orderable status separate, snapshot schema.
- Known open: D07 staff contact queue link not built (A-screens later).
