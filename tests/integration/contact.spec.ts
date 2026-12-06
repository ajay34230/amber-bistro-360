import { test, expect } from '@playwright/test';
import pg from 'pg';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { migrate } from '../../server/db/migrate';
import { createApp } from '../../server/app';

const { Pool } = pg;
const url = process.env.DATABASE_URL;

test.describe('D07 contact API (isolated test DB only)', () => {
  test.skip(!url, 'DATABASE_URL not set');
  let pool: InstanceType<typeof Pool>;
  let server: Server;
  let base: string;

  test.beforeAll(async () => {
    if (!/test/.test(new URL(url as string).pathname)) throw new Error('Refusing to reset a non-test database');
    pool = new Pool({ connectionString: url });
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await migrate(pool, path.resolve('db/migrations'));
    server = createApp(pool).listen(0);
    await new Promise(r => server.once('listening', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  test.afterAll(async () => {
    server?.close();
    await pool?.end();
  });

  const post = (body: unknown) =>
    fetch(base + '/api/v1/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

  test('valid message is stored with lowercased email and returns 201', async () => {
    const res = await post({ name: ' Asha ', email: 'Asha@Example.com', message: 'Is there a table for four on Friday?' });
    expect(res.status).toBe(201);
    const { id } = await res.json();
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    const { rows } = await pool.query('SELECT name, email, status FROM contact_messages WHERE id = $1', [id]);
    expect(rows[0]).toEqual({ name: 'Asha', email: 'asha@example.com', status: 'new' });
  });

  test('invalid message returns 400 with field errors and stores nothing', async () => {
    const before = (await pool.query('SELECT count(*)::int AS n FROM contact_messages')).rows[0].n;
    const res = await post({ name: '', email: 'not-an-email', message: 'short' });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(Object.keys(body.error.fields).sort()).toEqual(['email', 'message', 'name']);
    const after = (await pool.query('SELECT count(*)::int AS n FROM contact_messages')).rows[0].n;
    expect(after).toBe(before);
  });

  test('non-object or malformed JSON body is rejected as 400, not 500', async () => {
    expect((await post('just a string')).status).toBe(400);
    const raw = await fetch(base + '/api/v1/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{bad' });
    expect(raw.status).toBe(400);
  });
});
