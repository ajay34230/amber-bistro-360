# B01 gate: atomic requirements trace

- File: `blueprint/REQUIREMENTS.csv`: 851 atomic rows (one per sentence/bullet of the master prompt), with source line number and section.
- Core 767, optional 84. Classification is keyword-based (e.g. "optional", "if enabled", "PWA", "loyalty"); review in B11.
- Screen coverage: every P01–P21 and A01–A28 ID in the master appears in at least one row. Orphans: none.
- Section coverage: sections MISSION, A–N present.
- Method: script `split` on sentence boundaries; not manually reviewed row by row.
- Result: **B01 passed** against the gate text (atomic IDs, no orphan screen or section). Manual review of row quality deferred to B11.
