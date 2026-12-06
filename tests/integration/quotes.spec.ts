import { test, expect } from '@playwright/test';
import pg from 'pg';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { migrate } from '../../server/db/migrate';
import { createApp } from '../../server/app';
import { seedDemoMenu } from '../../server/db/seed-demo';

const { Pool } = pg;
const url = process.env.DATABASE_URL;

test.describe('D12 server pricing and quotes (isolated test DB only)', () => {
  test.skip(!url, 'DATABASE_URL not set');
  let pool: InstanceType<typeof Pool>;
  let server: Server;
  let base: string;
  let clock = new Date('2026-12-07T06:30:00Z');

  test.beforeAll(async () => {
    if (!/test/.test(new URL(url as string).pathname)) throw new Error('Refusing to reset a non-test database');
    pool = new Pool({ connectionString: url });
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await migrate(pool, path.resolve('db/migrations'));
    await pool.query("INSERT INTO branches (code, name) VALUES ('main', 'Amber Bistro (demo)')");
    await pool.query("INSERT INTO business_settings (branch_id) SELECT id FROM branches WHERE code = 'main'");
    await seedDemoMenu(pool);
    server = createApp(pool, { now: () => clock }).listen(0);
    await new Promise(r => server.once('listening', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  test.afterAll(async () => { server?.close(); await pool?.end(); });

  const post = (body: unknown) => fetch(base + '/api/v1/quotes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const get = (id: string) => fetch(base + '/api/v1/quotes/' + id);

  test('independent arithmetic: 2 pizza (29900) + 1 cake (15000) with 5% tax', async () => {
    const res = await post({ mode: 'pickup', lines: [{ slug: 'pizza', variant: null, mods: {}, qty: 2 }, { slug: 'cake', variant: null, mods: {}, qty: 1 }] });
    expect(res.status).toBe(201);
    const q = await res.json();
    expect(q.subtotalPaise).toBe(74800);
    expect(q.taxPaise).toBe(3740); // 748.00 * 5% = 37.40
    expect(q.totalPaise).toBe(78540);
    expect(q.feePaise).toBe(0);
    expect(q.coupon).toBeNull();
  });

  test('variant and modifier deltas are priced by the server', async () => {
    const res = await post({ mode: 'dine-in', lines: [{ slug: 'dosa', variant: 'Large', mods: { 'Extra chutney': ['Coconut', 'Mint'] }, qty: 1 }] });
    const q = await res.json();
    expect(q.lines[0].unitPaise).toBe(18000 + 5000 + 2000 + 2000);
    expect(q.subtotalPaise).toBe(27000);
  });

  test('tampered client totals and prices are ignored', async () => {
    const res = await post({ mode: 'pickup', total: 1, subtotal: 1, lines: [{ slug: 'coffee', variant: null, mods: {}, qty: 1, unitPaise: 1, name: 'Free coffee' }] });
    const q = await res.json();
    expect(q.lines[0].unitPaise).toBe(14000);
    expect(q.lines[0].name).toBe('Cold coffee');
    expect(q.totalPaise).toBe(14700);
  });

  test('sold-out and draft items are rejected', async () => {
    const soldOut = await post({ mode: 'pickup', lines: [{ slug: 'paneer', variant: null, mods: {}, qty: 1 }] });
    expect(soldOut.status).toBe(422);
    expect((await soldOut.json()).error.code).toBe('SOLD_OUT');
    const draft = await post({ mode: 'pickup', lines: [{ slug: 'pasta', variant: null, mods: {}, qty: 1 }] });
    expect(draft.status).toBe(422);
    expect((await draft.json()).error.code).toBe('ITEM_UNAVAILABLE');
  });

  test('invalid variant, quantity, mode and empty lines are rejected', async () => {
    expect((await post({ mode: 'pickup', lines: [{ slug: 'dosa', variant: null, mods: {}, qty: 1 }] })).status).toBe(400);
    expect((await post({ mode: 'pickup', lines: [{ slug: 'pizza', variant: null, mods: {}, qty: 100 }] })).status).toBe(400);
    expect((await post({ mode: 'drive-thru', lines: [{ slug: 'pizza', variant: null, mods: {}, qty: 1 }] })).status).toBe(400);
    expect((await post({ mode: 'delivery', lines: [{ slug: 'pizza', variant: null, mods: {}, qty: 1 }] })).status).toBe(422);
    expect((await post({ mode: 'pickup', lines: [] })).status).toBe(400);
  });

  test('quote expires after 15 minutes', async () => {
    clock = new Date('2026-12-07T07:00:00Z');
    const created = await (await post({ mode: 'pickup', lines: [{ slug: 'burger', variant: null, mods: {}, qty: 1 }] })).json();
    expect(created.expiresAt).toBe('2026-12-07T07:15:00.000Z');
    expect((await get(created.id)).status).toBe(200);
    clock = new Date('2026-12-07T07:16:00Z');
    const expired = await get(created.id);
    expect(expired.status).toBe(410);
    clock = new Date('2026-12-07T06:30:00Z');
  });

  test('a price change after quoting makes the quote stale (409) with the latest quote', async () => {
    const created = await (await post({ mode: 'pickup', lines: [{ slug: 'burger', variant: null, mods: {}, qty: 1 }] })).json();
    await pool.query("UPDATE menu_items SET price_paise = 26000 WHERE slug = 'burger'");
    const stale = await get(created.id);
    expect(stale.status).toBe(409);
    const body = await stale.json();
    expect(body.latest.totalPaise).toBe(27300); // 260.00 + 5% tax (13.00)
    await pool.query("UPDATE menu_items SET price_paise = 24900 WHERE slug = 'burger'");
  });

  test('an item sold out after quoting makes the quote stale', async () => {
    const created = await (await post({ mode: 'pickup', lines: [{ slug: 'cake', variant: null, mods: {}, qty: 1 }] })).json();
    await pool.query("UPDATE menu_items SET sold_out = true WHERE slug = 'cake'");
    expect((await get(created.id)).status).toBe(409);
    await pool.query("UPDATE menu_items SET sold_out = false WHERE slug = 'cake'");
  });

  test('unknown or malformed quote ids are 404', async () => {
    expect((await get('nope')).status).toBe(404);
    expect((await get('00000000-0000-0000-0000-000000000000')).status).toBe(404);
  });
});
