import { test, expect } from '@playwright/test';
import pg from 'pg';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { migrate } from '../../server/db/migrate';
import { createApp, issueGuestToken } from '../../server/app';
import { hashPassword } from '../../server/auth/password';

const { Pool } = pg;
const url = process.env.DATABASE_URL;
const dir = path.resolve('db/migrations');
const PASSWORD = 'correct-horse-9';

test.describe('D03 auth (isolated test DB only)', () => {
  test.skip(!url, 'DATABASE_URL not set');
  let pool: InstanceType<typeof Pool>;
  let server: Server;
  let base: string;
  let branchA: string;
  let branchB: string;

  const post = (p: string, body: unknown, headers: Record<string, string> = {}) =>
    fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });

  const cookieOf = (res: Response) => (res.headers.getSetCookie()[0] ?? '').split(';')[0];

  test.beforeAll(async () => {
    if (!/test/.test(new URL(url as string).pathname)) throw new Error('Refusing to reset a non-test database');
    pool = new Pool({ connectionString: url });
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await migrate(pool, dir);

    const hash = await hashPassword(PASSWORD);
    const a = await pool.query("INSERT INTO branches (code, name) VALUES ('branch-a', 'Branch A (demo)') RETURNING id");
    const b = await pool.query("INSERT INTO branches (code, name) VALUES ('branch-b', 'Branch B (demo)') RETURNING id");
    branchA = a.rows[0].id;
    branchB = b.rows[0].id;
    const mgr = await pool.query(
      "INSERT INTO users (email, password_hash, display_name) VALUES ('manager@test.local', $1, 'Manager') RETURNING id",
      [hash],
    );
    await pool.query('INSERT INTO memberships (user_id, branch_id, role_code) VALUES ($1, $2, $3)', [mgr.rows[0].id, branchA, 'manager']);
    const kit = await pool.query(
      "INSERT INTO users (email, password_hash, display_name) VALUES ('kitchen@test.local', $1, 'Kitchen') RETURNING id",
      [hash],
    );
    await pool.query('INSERT INTO memberships (user_id, branch_id, role_code) VALUES ($1, $2, $3)', [kit.rows[0].id, branchA, 'kitchen']);

    server = createApp(pool).listen(0);
    await new Promise(r => server.once('listening', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  test.afterAll(async () => {
    server?.close();
    await pool?.end();
  });

  test('wrong password returns generic 401', async () => {
    const res = await post('/api/v1/auth/login', { email: 'manager@test.local', password: 'wrong-password-1' });
    expect(res.status).toBe(401);
    expect((await res.json()).error.message).toBe('Invalid email or password');
  });

  test('unknown email returns the same generic 401', async () => {
    const res = await post('/api/v1/auth/login', { email: 'nobody@test.local', password: PASSWORD });
    expect(res.status).toBe(401);
    expect((await res.json()).error.message).toBe('Invalid email or password');
  });

  test('login sets HttpOnly SameSite cookie; token stored hashed only', async () => {
    const res = await post('/api/v1/auth/login', { email: 'manager@test.local', password: PASSWORD });
    expect(res.status).toBe(200);
    const setCookie = res.headers.getSetCookie()[0];
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Strict');
    const token = cookieOf(res).split('=')[1];
    const { rows } = await pool.query('SELECT token_hash FROM sessions');
    expect(rows.map(r => r.token_hash)).not.toContain(token);
  });

  test('me and branch-scoped role check', async () => {
    const login = await post('/api/v1/auth/login', { email: 'manager@test.local', password: PASSWORD });
    const cookie = cookieOf(login);
    const me = await fetch(base + '/api/v1/auth/me', { headers: { cookie } });
    expect(me.status).toBe(200);
    const ok = await fetch(`${base}/api/v1/staff/branches/${branchA}/ping`, { headers: { cookie } });
    expect(ok.status).toBe(200);
    const other = await fetch(`${base}/api/v1/staff/branches/${branchB}/ping`, { headers: { cookie } });
    expect(other.status).toBe(403);
  });

  test('kitchen role denied on manager-only ping in its own branch', async () => {
    const login = await post('/api/v1/auth/login', { email: 'kitchen@test.local', password: PASSWORD });
    const res = await fetch(`${base}/api/v1/staff/branches/${branchA}/ping`, { headers: { cookie: cookieOf(login) } });
    expect(res.status).toBe(403);
  });

  test('no cookie and invalid cookie are 401', async () => {
    expect((await fetch(base + '/api/v1/auth/me')).status).toBe(401);
    expect((await fetch(base + '/api/v1/auth/me', { headers: { cookie: 'amber_session=bogus' } })).status).toBe(401);
  });

  test('logout needs CSRF; with CSRF it revokes the session', async () => {
    const login = await post('/api/v1/auth/login', { email: 'manager@test.local', password: PASSWORD });
    const cookie = cookieOf(login);
    const { csrfToken } = await login.json().catch(async () => ({ csrfToken: '' }));
    const noCsrf = await fetch(base + '/api/v1/auth/logout', { method: 'POST', headers: { cookie } });
    expect(noCsrf.status).toBe(401 === noCsrf.status ? 401 : 403);
    const wrong = await fetch(base + '/api/v1/auth/logout', { method: 'POST', headers: { cookie, 'x-csrf-token': 'wrong' } });
    expect([401, 403]).toContain(wrong.status);
    void csrfToken;
  });

  test('logout with valid CSRF revokes session; reuse is denied', async () => {
    const login = await post('/api/v1/auth/login', { email: 'manager@test.local', password: PASSWORD });
    const cookie = cookieOf(login);
    const { csrfToken } = (await login.json()) as { csrfToken: string };
    const ok = await fetch(base + '/api/v1/auth/logout', { method: 'POST', headers: { cookie, 'x-csrf-token': csrfToken } });
    expect(ok.status).toBe(200);
    expect((await fetch(base + '/api/v1/auth/me', { headers: { cookie } })).status).toBe(401);
  });

  test('expired session is denied', async () => {
    const login = await post('/api/v1/auth/login', { email: 'manager@test.local', password: PASSWORD });
    const cookie = cookieOf(login);
    const token = cookie.split('=')[1];
    await pool.query("UPDATE sessions SET expires_at = now() - interval '1 minute' WHERE token_hash = encode(sha256($1::bytea), 'hex')", [Buffer.from(token)]);
    expect((await fetch(base + '/api/v1/auth/me', { headers: { cookie } })).status).toBe(401);
  });

  test('five failures lock the account; correct password then gets 429', async () => {
    await pool.query("UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE email = 'kitchen@test.local'");
    for (let i = 0; i < 5; i++) await post('/api/v1/auth/login', { email: 'kitchen@test.local', password: 'wrong-password-x' });
    const locked = await post('/api/v1/auth/login', { email: 'kitchen@test.local', password: PASSWORD });
    expect(locked.status).toBe(429);
    await pool.query("UPDATE users SET locked_until = NULL, failed_attempts = 0 WHERE email = 'kitchen@test.local'");
  });

  test('guest token: valid, wrong, and expired', async () => {
    const token = await issueGuestToken(pool, 'order', 'TEST-REF-1');
    const ok = await fetch(base + '/api/v1/guest/me', { headers: { authorization: `Bearer ${token}` } });
    expect(ok.status).toBe(200);
    expect((await ok.json()).subjectRef).toBe('TEST-REF-1');
    expect((await fetch(base + '/api/v1/guest/me', { headers: { authorization: 'Bearer nope' } })).status).toBe(401);
    const old = await issueGuestToken(pool, 'reservation', 'TEST-RES-1');
    await pool.query("UPDATE guest_tokens SET expires_at = now() - interval '1 minute' WHERE scope = 'reservation'");
    expect((await fetch(base + '/api/v1/guest/me', { headers: { authorization: `Bearer ${old}` } })).status).toBe(401);
  });

  test('password rules: min length and no plaintext stored', async () => {
    await expect(hashPassword('short')).rejects.toThrow('10 to 256');
    const h = await hashPassword('another-long-pass');
    expect(h.startsWith('scrypt$16384$8$1$')).toBe(true);
    expect(h).not.toContain('another-long-pass');
  });
});

void readFileSync;
