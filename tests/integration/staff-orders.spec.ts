import { test, expect } from '@playwright/test';
import pg from 'pg';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { migrate } from '../../server/db/migrate';
import { createApp } from '../../server/app';
import { seedDemoMenu } from '../../server/db/seed-demo';
import { hashPassword } from '../../server/auth/password';

const { Pool } = pg;
const url = process.env.DATABASE_URL;
const PASSWORD = 'correct-horse-9';

// D42-D44 staff order handling: role-gated, CSRF-protected, audited, race-safe transitions.
test.describe('staff orders', () => {
  test.skip(!url, 'DATABASE_URL not set');
  let pool: InstanceType<typeof Pool>;
  let server: Server;
  let base: string;
  type Who = { cookie: string; csrf: string };
  const staff: Record<string, Who> = {};
  const json = { 'content-type': 'application/json' };

  async function addUser(email: string, role: string, branchCode: string) {
    const u = await pool.query("INSERT INTO users (email, password_hash, display_name) VALUES ($1, $2, $3) RETURNING id", [email, await hashPassword(PASSWORD), role]);
    await pool.query('INSERT INTO memberships (user_id, branch_id, role_code) SELECT $1, id, $3 FROM branches WHERE code = $2', [u.rows[0].id, branchCode, role]);
    const r = await fetch(base + '/api/v1/auth/login', { method: 'POST', headers: json, body: JSON.stringify({ email, password: PASSWORD }) });
    expect(r.status).toBe(200);
    staff[email] = { cookie: (r.headers.getSetCookie()[0] ?? '').split(';')[0], csrf: (await r.json()).csrfToken };
  }
  const as = (email: string, csrf = true) => ({ ...json, cookie: staff[email].cookie, ...(csrf ? { 'x-csrf-token': staff[email].csrf } : {}) });

  test.beforeAll(async () => {
    if (!/test/.test(new URL(url as string).pathname)) throw new Error('Refusing to reset a non-test database');
    pool = new Pool({ connectionString: url });
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await migrate(pool, path.resolve('db/migrations'));
    await pool.query("INSERT INTO branches (code, name) VALUES ('main', 'Amber Bistro (demo)')");
    await pool.query("INSERT INTO business_settings (branch_id) SELECT id FROM branches WHERE code = 'main'");
    await pool.query("INSERT INTO branches (code, name) VALUES ('other', 'Other branch')");
    await seedDemoMenu(pool);
    server = createApp(pool, { now: () => new Date('2026-12-07T06:30:00Z'), orderSecret: 'test-only-secret' }).listen(0);
    await new Promise(r => server.once('listening', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    await addUser('manager@t.local', 'manager', 'main');
    await addUser('cashier@t.local', 'cashier', 'main');
    await addUser('kitchen@t.local', 'kitchen', 'main');
    await addUser('waiter@t.local', 'waiter', 'main');
    await addUser('other@t.local', 'manager', 'other');
  });
  test.afterAll(async () => { server?.close(); await pool?.end(); });

  const newOrder = async () => {
    const q = await (await fetch(base + '/api/v1/quotes', { method: 'POST', headers: json, body: JSON.stringify({ mode: 'pickup', lines: [{ slug: 'pizza', variant: null, mods: {}, qty: 1 }] }) })).json();
    const r = await fetch(base + '/api/v1/orders', { method: 'POST', headers: { ...json, 'idempotency-key': randomUUID() }, body: JSON.stringify({ quoteId: q.id, contact: { name: 'Asha Rao', phone: '9876543210' } }) });
    expect(r.status).toBe(201);
    return (await r.json()) as { publicRef: string; token: string };
  };
  const move = (email: string, ref: string, to: string, extra: object = {}, csrf = true) =>
    fetch(`${base}/api/v1/staff/orders/${ref}/transition`, { method: 'POST', headers: as(email, csrf), body: JSON.stringify({ to, ...extra }) });
  const cash = (email: string, ref: string) => fetch(`${base}/api/v1/staff/orders/${ref}/cash-paid`, { method: 'POST', headers: as(email) });
  const guestStatus = async (o: { publicRef: string; token: string }) =>
    (await (await fetch(`${base}/api/v1/orders/${o.publicRef}`, { headers: { 'x-order-token': o.token } })).json()).status;

  test('the list needs a staff session and is limited to the staff member\'s branch', async () => {
    const o = await newOrder();
    expect((await fetch(base + '/api/v1/staff/orders')).status).toBe(401);
    const mine = await (await fetch(base + '/api/v1/staff/orders', { headers: as('manager@t.local') })).json();
    const row = mine.orders.find((x: { publicRef: string }) => x.publicRef === o.publicRef);
    expect(row).toMatchObject({ status: 'placed', paymentStatus: 'unpaid', mode: 'pickup', contact: { name: 'Asha Rao', phone: '+919876543210' } });
    expect(row.lines).toHaveLength(1);
    const theirs = await fetch(base + '/api/v1/staff/orders', { headers: as('other@t.local') });
    expect((await theirs.json()).orders).toHaveLength(0);
    expect((await fetch(`${base}/api/v1/staff/orders/${o.publicRef}/transition`, { method: 'POST', headers: as('other@t.local'), body: JSON.stringify({ to: 'accepted' }) })).status).toBe(404);
  });

  test('the list can be filtered by status', async () => {
    const o = await newOrder();
    await move('manager@t.local', o.publicRef, 'accepted');
    const accepted = (await (await fetch(base + '/api/v1/staff/orders?status=accepted', { headers: as('manager@t.local') })).json()).orders;
    expect(accepted.every((x: { status: string }) => x.status === 'accepted')).toBe(true);
    expect(accepted.some((x: { publicRef: string }) => x.publicRef === o.publicRef)).toBe(true);
    expect((await fetch(base + '/api/v1/staff/orders?status=bogus', { headers: as('manager@t.local') })).status).toBe(400);
  });

  test('full lifecycle with the right roles; guest sees each status; events record who acted', async () => {
    const o = await newOrder();
    expect((await move('manager@t.local', o.publicRef, 'accepted')).status).toBe(200);
    expect(await guestStatus(o)).toBe('accepted');
    expect((await move('kitchen@t.local', o.publicRef, 'preparing')).status).toBe(200);
    expect((await move('kitchen@t.local', o.publicRef, 'ready')).status).toBe(200);
    expect((await cash('cashier@t.local', o.publicRef)).status).toBe(200);
    expect((await move('cashier@t.local', o.publicRef, 'completed')).status).toBe(200);
    expect(await guestStatus(o)).toBe('completed');
    const g = await (await fetch(`${base}/api/v1/orders/${o.publicRef}`, { headers: { 'x-order-token': o.token } })).json();
    expect(g.paymentStatus).toBe('paid');
    expect(g.events.map((e: { type: string }) => e.type)).toEqual(['placed', 'accepted', 'preparing', 'ready', 'paid_cash', 'completed']);
    const actors = (await pool.query("SELECT e.type, u.email FROM order_events e LEFT JOIN users u ON u.id = e.actor_id JOIN orders o ON o.id = e.order_id WHERE o.public_ref = $1 ORDER BY e.created_at, e.id", [o.publicRef])).rows;
    expect(actors.map(a => a.email)).toEqual([null, 'manager@t.local', 'kitchen@t.local', 'kitchen@t.local', 'cashier@t.local', 'cashier@t.local']);
  });

  test('roles are enforced: waiter cannot change orders, kitchen cannot accept or take cash', async () => {
    const o = await newOrder();
    expect((await move('waiter@t.local', o.publicRef, 'accepted')).status).toBe(403);
    expect((await move('kitchen@t.local', o.publicRef, 'accepted')).status).toBe(403);
    expect((await cash('kitchen@t.local', o.publicRef)).status).toBe(403);
    expect(await guestStatus(o)).toBe('placed');
  });

  test('a change without the CSRF token is refused', async () => {
    const o = await newOrder();
    expect((await move('manager@t.local', o.publicRef, 'accepted', {}, false)).status).toBe(403);
    expect(await guestStatus(o)).toBe('placed');
  });

  test('steps cannot be skipped or repeated', async () => {
    const o = await newOrder();
    const skip = await move('manager@t.local', o.publicRef, 'ready');
    expect(skip.status).toBe(409);
    expect((await skip.json()).error.code).toBe('INVALID_TRANSITION');
    await move('manager@t.local', o.publicRef, 'accepted');
    expect((await move('manager@t.local', o.publicRef, 'accepted')).status).toBe(409);
    expect((await move('manager@t.local', o.publicRef, 'nonsense')).status).toBe(400);
  });

  test('an order cannot be completed until payment is recorded; cash can be recorded once', async () => {
    const o = await newOrder();
    for (const to of ['accepted', 'preparing', 'ready']) await move('manager@t.local', o.publicRef, to);
    const early = await move('manager@t.local', o.publicRef, 'completed');
    expect(early.status).toBe(409);
    expect((await early.json()).error.code).toBe('PAYMENT_REQUIRED');
    expect((await cash('manager@t.local', o.publicRef)).status).toBe(200);
    const again = await cash('manager@t.local', o.publicRef);
    expect(again.status).toBe(409);
    expect((await again.json()).error.code).toBe('ALREADY_PAID');
  });

  test('rejecting needs a reason, is recorded, and ends the order', async () => {
    const o = await newOrder();
    const noReason = await move('manager@t.local', o.publicRef, 'cancelled');
    expect(noReason.status).toBe(400);
    expect((await move('manager@t.local', o.publicRef, 'cancelled', { reason: 'Out of stock' })).status).toBe(200);
    expect(await guestStatus(o)).toBe('cancelled');
    expect((await move('manager@t.local', o.publicRef, 'accepted')).status).toBe(409);
    expect((await cash('manager@t.local', o.publicRef)).status).toBe(409);
    const ev = (await pool.query("SELECT e.detail FROM order_events e JOIN orders o ON o.id = e.order_id WHERE o.public_ref = $1 AND e.type = 'cancelled'", [o.publicRef])).rows;
    expect(ev[0].detail).toBe('Out of stock');
  });

  test('five simultaneous accepts: one wins, the rest are refused, one event is written', async () => {
    const o = await newOrder();
    const res = await Promise.all(Array.from({ length: 5 }, () => move('manager@t.local', o.publicRef, 'accepted')));
    expect(res.filter(r => r.status === 200)).toHaveLength(1);
    expect(res.filter(r => r.status === 409)).toHaveLength(4);
    const n = (await pool.query("SELECT count(*) FROM order_events e JOIN orders o ON o.id = e.order_id WHERE o.public_ref = $1 AND e.type = 'accepted'", [o.publicRef])).rows[0].count;
    expect(Number(n)).toBe(1);
  });

  test('unknown order reference is 404', async () => {
    expect((await move('manager@t.local', 'AB-ZZZZZZZZ', 'accepted')).status).toBe(404);
  });
});
