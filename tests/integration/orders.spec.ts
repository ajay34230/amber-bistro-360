import { test, expect } from '@playwright/test';
import pg from 'pg';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { migrate } from '../../server/db/migrate';
import { createApp } from '../../server/app';
import { seedDemoMenu } from '../../server/db/seed-demo';

const { Pool } = pg;
const url = process.env.DATABASE_URL;

// D30-D33 order placement (isolated test DB only). Demo orders: payment is never taken; every order starts unpaid.
test.describe('orders', () => {
  test.skip(!url, 'DATABASE_URL not set');
  let pool: InstanceType<typeof Pool>;
  let server: Server;
  let base: string;
  let clock = new Date('2026-12-07T06:30:00Z'); // 12:00 in Asia/Kolkata, inside 11:00-23:00

  test.beforeAll(async () => {
    if (!/test/.test(new URL(url as string).pathname)) throw new Error('Refusing to reset a non-test database');
    pool = new Pool({ connectionString: url });
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await migrate(pool, path.resolve('db/migrations'));
    await pool.query("INSERT INTO branches (code, name) VALUES ('main', 'Amber Bistro (demo)')");
    await pool.query("INSERT INTO business_settings (branch_id) SELECT id FROM branches WHERE code = 'main'");
    await seedDemoMenu(pool);
    server = createApp(pool, { now: () => clock, orderSecret: 'test-only-secret' }).listen(0);
    await new Promise(r => server.once('listening', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  test.afterAll(async () => { server?.close(); await pool?.end(); });
  test.beforeEach(() => { clock = new Date('2026-12-07T06:30:00Z'); });

  const json = { 'content-type': 'application/json' };
  const newQuote = async (mode = 'pickup', qty = 1) => {
    const r = await fetch(base + '/api/v1/quotes', { method: 'POST', headers: json, body: JSON.stringify({ mode, lines: [{ slug: 'pizza', variant: null, mods: {}, qty }] }) });
    expect(r.status).toBe(201);
    return (await r.json()) as { id: string; totalPaise: number };
  };
  const contact = { name: 'Asha Rao', phone: '+91 98765 43210' };
  const place = (body: unknown, key: string | null = randomUUID()) =>
    fetch(base + '/api/v1/orders', { method: 'POST', headers: key ? { ...json, 'idempotency-key': key } : json, body: JSON.stringify(body) });
  const orderCount = async () => Number((await pool.query('SELECT count(*) FROM orders')).rows[0].count);

  test('places an order from a quote: unique reference, unpaid, totals from the server', async () => {
    const q = await newQuote('pickup', 2);
    const res = await place({ quoteId: q.id, contact, mode: 'pickup' });
    expect(res.status).toBe(201);
    const o = await res.json();
    expect(o.publicRef).toMatch(/^AB-[A-Z0-9]{8}$/);
    expect(o.status).toBe('placed');
    expect(o.paymentStatus).toBe('unpaid');
    expect(o.totalPaise).toBe(q.totalPaise);
    expect(typeof o.token).toBe('string');
    expect(JSON.stringify(o)).not.toContain('98765');
  });

  test('read needs the order token; wrong or missing token looks like not found', async () => {
    const q = await newQuote();
    const o = await (await place({ quoteId: q.id, contact })).json();
    const ok = await fetch(`${base}/api/v1/orders/${o.publicRef}`, { headers: { 'x-order-token': o.token } });
    expect(ok.status).toBe(200);
    const body = await ok.json();
    expect(body.lines).toHaveLength(1);
    expect(body.lines[0]).toMatchObject({ slug: 'pizza', qty: 1, unitPaise: 29900 });
    expect(body.events.map((e: { type: string }) => e.type)).toEqual(['placed']);
    expect(JSON.stringify(body)).not.toContain('98765 43210');
    expect((await fetch(`${base}/api/v1/orders/${o.publicRef}`)).status).toBe(404);
    expect((await fetch(`${base}/api/v1/orders/${o.publicRef}`, { headers: { 'x-order-token': 'nope' } })).status).toBe(404);
    expect((await fetch(`${base}/api/v1/orders/AB-ZZZZZZZZ`, { headers: { 'x-order-token': o.token } })).status).toBe(404);
  });

  test('an Idempotency-Key is required', async () => {
    const q = await newQuote();
    const res = await place({ quoteId: q.id, contact }, null);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('IDEMPOTENCY_REQUIRED');
  });

  test('same key and same body returns the same order; same key with a different body is refused', async () => {
    const q = await newQuote();
    const key = randomUUID();
    const before = await orderCount();
    const first = await place({ quoteId: q.id, contact }, key);
    const again = await place({ quoteId: q.id, contact }, key);
    expect(first.status).toBe(201);
    expect(again.status).toBe(200);
    const a = await first.json(), b = await again.json();
    expect(b.publicRef).toBe(a.publicRef);
    expect(b.token).toBe(a.token);
    expect(await orderCount()).toBe(before + 1);
    const clash = await place({ quoteId: q.id, contact: { ...contact, name: 'Someone Else' } }, key);
    expect(clash.status).toBe(422);
    expect((await clash.json()).error.code).toBe('IDEMPOTENCY_MISMATCH');
  });

  test('six simultaneous posts with one key create exactly one order', async () => {
    const q = await newQuote();
    const key = randomUUID();
    const before = await orderCount();
    const results = await Promise.all(Array.from({ length: 6 }, () => place({ quoteId: q.id, contact }, key)));
    const bodies = await Promise.all(results.map(r => r.json()));
    expect(results.every(r => r.status === 201 || r.status === 200)).toBe(true);
    expect(new Set(bodies.map(b => b.publicRef)).size).toBe(1);
    expect(await orderCount()).toBe(before + 1);
  });

  test('a quote can be used once; a second attempt with a new key is refused', async () => {
    const q = await newQuote();
    expect((await place({ quoteId: q.id, contact })).status).toBe(201);
    const second = await place({ quoteId: q.id, contact });
    expect(second.status).toBe(409);
    expect((await second.json()).error.code).toBe('QUOTE_USED');
  });

  test('an expired quote is refused with 410 and creates nothing', async () => {
    const q = await newQuote();
    clock = new Date(clock.getTime() + 20 * 60_000);
    const before = await orderCount();
    const res = await place({ quoteId: q.id, contact });
    expect(res.status).toBe(410);
    expect((await res.json()).error.code).toBe('QUOTE_EXPIRED');
    expect(await orderCount()).toBe(before);
  });

  test('a price change after the quote is refused with 409 and creates nothing', async () => {
    const q = await newQuote();
    await pool.query("UPDATE menu_items SET price_paise = 30500 WHERE slug = 'pizza'");
    const before = await orderCount();
    const res = await place({ quoteId: q.id, contact });
    await pool.query("UPDATE menu_items SET price_paise = 29900 WHERE slug = 'pizza'");
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe('QUOTE_CHANGED');
    expect(await orderCount()).toBe(before);
  });

  test('order lines keep the price paid and cannot be edited afterwards', async () => {
    const q = await newQuote();
    const o = await (await place({ quoteId: q.id, contact })).json();
    await pool.query("UPDATE menu_items SET price_paise = 31000 WHERE slug = 'pizza'");
    const body = await (await fetch(`${base}/api/v1/orders/${o.publicRef}`, { headers: { 'x-order-token': o.token } })).json();
    await pool.query("UPDATE menu_items SET price_paise = 29900 WHERE slug = 'pizza'");
    expect(body.lines[0].unitPaise).toBe(29900);
    await expect(pool.query('UPDATE order_lines SET qty = 9')).rejects.toThrow(/immutable/);
    await expect(pool.query('DELETE FROM order_lines')).rejects.toThrow(/immutable/);
  });

  test('invalid contact and note are rejected with field errors and create nothing', async () => {
    const q = await newQuote();
    const before = await orderCount();
    const res = await place({ quoteId: q.id, contact: { name: ' ', phone: '12345' }, note: 'x'.repeat(141) });
    expect(res.status).toBe(400);
    const err = (await res.json()).error;
    expect(err.code).toBe('VALIDATION');
    expect(Object.keys(err.fields).sort()).toEqual(['name', 'note', 'phone']);
    expect(await orderCount()).toBe(before);
  });

  test('dine-in needs a valid table code; the quote mode must match', async () => {
    const q = await newQuote('dine-in');
    const noTable = await place({ quoteId: q.id, contact });
    expect(noTable.status).toBe(400);
    expect((await noTable.json()).error.fields.tableCode).toBeTruthy();
    const ok = await place({ quoteId: q.id, contact, tableCode: 'T02' });
    expect(ok.status).toBe(201);
    const q2 = await newQuote('pickup');
    const mismatch = await place({ quoteId: q2.id, contact, mode: 'dine-in', tableCode: 'T02' });
    expect(mismatch.status).toBe(400);
  });

  test('pickup slots: past, outside hours and too far ahead are refused', async () => {
    const q = await newQuote();
    for (const pickupAt of ['2026-12-07T06:35:00Z', '2026-12-07T17:45:00Z', '2026-12-09T07:00:00Z', 'tomorrow']) {
      const res = await place({ quoteId: q.id, contact, pickupAt });
      expect(res.status, pickupAt).toBe(400);
      expect((await res.json()).error.fields.pickupAt, pickupAt).toBeTruthy();
    }
  });

  test('a pickup slot holds at most 3 orders; the next is refused with SLOT_FULL', async () => {
    const slot = '2026-12-07T08:00:00Z'; // 13:30 local
    for (let i = 0; i < 3; i++) expect((await place({ quoteId: (await newQuote()).id, contact, pickupAt: slot })).status).toBe(201);
    const full = await place({ quoteId: (await newQuote()).id, contact, pickupAt: slot });
    expect(full.status).toBe(409);
    expect((await full.json()).error.code).toBe('SLOT_FULL');
    expect((await place({ quoteId: (await newQuote()).id, contact, pickupAt: '2026-12-07T08:15:00Z' })).status).toBe(201);
  });

  test('simultaneous orders for the last slot place never exceed capacity', async () => {
    const slot = '2026-12-07T09:00:00Z';
    const quotes = await Promise.all(Array.from({ length: 6 }, () => newQuote()));
    const results = await Promise.all(quotes.map(q => place({ quoteId: q.id, contact, pickupAt: slot })));
    expect(results.filter(r => r.status === 201)).toHaveLength(3);
    expect(results.filter(r => r.status === 409)).toHaveLength(3);
    expect(Number((await pool.query("SELECT count(*) FROM orders WHERE pickup_at = $1", [slot])).rows[0].count)).toBe(3);
  });

  test('delivery stays disabled', async () => {
    const r = await fetch(base + '/api/v1/quotes', { method: 'POST', headers: json, body: JSON.stringify({ mode: 'delivery', lines: [{ slug: 'pizza', variant: null, mods: {}, qty: 1 }] }) });
    expect(r.status).not.toBe(201);
  });
});
