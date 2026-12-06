# Test report

- Commit e0edcda, CI run 47697323325 (GitHub Actions, ubuntu-latest, Node 22): success.
- Steps: npm install, npm run typecheck, Playwright Chromium install, npm test (build + preview + 6 tests).
- Tests: demo.spec.mjs (3, file:// demo prototype), app.spec.mjs (3, React app).
- Not run: Firefox, WebKit, real mobile devices, backend, payment sandbox.
