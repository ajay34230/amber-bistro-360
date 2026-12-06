# Next task (resume here; reply CONTINUE)

- Phase: D03 Auth sessions.
- Repo HEAD: df78272 (CI success). Read PROGRESS.md first.
- Scope: server/ Express app; guest token (high-entropy, hashed in DB); staff login with scrypt (node:crypto, no new dep); session table + expiry + revoke; CSRF token for cookie mutations; rate limit on login; role middleware with branch scope.
- Migration: db/migrations/0002_auth.sql (sessions, guest_tokens, credentials). Never edit 0001.
- Tests: tests/integration/auth.spec.ts (expired/invalid session denied, unauthorized branch denied, login lockout, CSRF missing denied). Run in CI with DATABASE_URL.
- Gate: expired/invalid sessions and unauthorized branch requests denied (master L, D03).
- Blocked: none. Owner data not needed (demo staff seeded in test only).
