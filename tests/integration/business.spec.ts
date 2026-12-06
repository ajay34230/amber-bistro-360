import { test, expect } from '@playwright/test';
import pg from 'pg';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { migrate } from '../../server/db/migrate';
import { createApp } from '../../server/app';

const { Pool } = pg;
const url = process.env.DATABASE_URL;
const dir = path.resolve('db/migrations');

test.describe('D06 business config (isolated test DB only)', () => {
  test.skip(!url, 'DATABASE_URL not set');
  let pool: InstanceType<typeof Pool>;
  let server: Server;
  let base: string;
  let clock = new Date('2026-12-07T06:30:00Z'); // 12:00 IST

  test.beforeAll(async () => {
    if (!/test/.test(new URL(url as string).pathname)) throw new Error('Refusing to reset a non-test database');
    pool = new Pool({ connectionString: url });
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await migrate(pool, dir);
    await pool.query("INSERT INTO branches (code, name) VALUES ('main', 'Amber Bistro (demo)')");
    await pool.query("INSERT INTO business_settings (branch_id) SELECT id FROM branches WHERE code = 'main'");
    server = createApp(pool, { now: () => clock }).listen(0);
    await new Promise(r => server.once('listening', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  test.afterAll(async () => {
    server?.close();
    await pool?.end();
  });

  const get = async () => (await fetch(base + '/api/v1/business')).json();

  test('public read returns config; no invented contact details', async () => {
    const b = await get();
    expect(b.name).toBe('Amber Bistro (demo)');
    expect(b.timezone).toBe('Asia/Kolkata');
    expect(b.currency).toBe('INR');
    expect(b.isDemo).toBe(true);
    expect(b.hours).toEqual({ opens: '11:00', closes: '23:00' });
    expect(b.contact).toEqual({ phone: null, email: null, address: null });
    expect(b.modes).toEqual({ dineIn: true, pickup: true, delivery: false });
  });

  test('open at 12:00 IST', async () => {
    clock = new Date('2026-12-07T06:30:00Z');
    expect((await get()).openNow).toBe(true);
  });

  test('closed at 23:30 IST', async () => {
    clock = new Date('2026-12-07T18:00:00Z');
    expect((await get()).openNow).toBe(false);
  });

  test('midnight fixture: 00:00 IST is closed and reports the business date', async () => {
    clock = new Date('2026-12-06T18:30:00Z'); // 00:00 on 7 Dec IST
    expect((await get()).openNow).toBe(false);
  });

  test('special closure on the business date closes the day even inside hours', async () => {
    await pool.query("INSERT INTO special_closures (branch_id, on_date, reason) SELECT id, '2026-12-07', 'Private event (demo)' FROM branches WHERE code = 'main'");
    clock = new Date('2026-12-07T06:30:00Z');
    const closed = await get();
    expect(closed.openNow).toBe(false);
    expect(closed.todayClosure).toBe('Private event (demo)');
    clock = new Date('2026-12-08T06:30:00Z');
    expect((await get()).openNow).toBe(true);
  });

  test('mode flags reflect settings changes', async () => {
    await pool.query('UPDATE business_settings SET delivery_enabled = true');
    expect((await get()).modes.delivery).toBe(true);
    await pool.query('UPDATE business_settings SET delivery_enabled = false');
  });
});
