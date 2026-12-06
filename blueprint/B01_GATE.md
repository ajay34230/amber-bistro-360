# B01 gate: requirements trace

- Output: `REQUIREMENTS_TRACE.csv`: 91 rows = 42 section/contract rows + 49 screen rows (P01–P21, A01–A28). 9 rows flagged optional.
- Check run: every P## and A## ID in the master prompt is in the trace. Orphan list: empty.
- Gate requirement "split master into atomic IDs": **not met**. Rows are section- and screen-level, not one row per requirement sentence.
- Result: **B01 not passed.** Atomic split must be completed before B02 starts.
