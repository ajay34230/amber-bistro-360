# Next task (resume here; reply CONTINUE)

- Repo HEAD: f54bc4d (CI success). Read PROGRESS.md.
- Done: D00–D06.
- Phase: D07 Home/about/contact.
- Scope: editable home/about text from business config; CTAs to /menu, /tour, /reserve; contact form (name, email, message) with server-side validation, store in `contact_messages`, visible error and no fake success; staff queue link; SEO title/description.
- Test: integration: valid POST stores row; invalid POST returns field errors; UI: invalid submit shows accessible error; no success message without 2xx.
- Gate: real form save and error, no fake submission.
