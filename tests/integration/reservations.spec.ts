import { test, expect } from '@playwright/test';
import pg from 'pg';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { migrate } from '../../server/db/migrate';
import { createApp } from '../../server/app';
import { seedDemoTables } from '../../server/db/seed-demo';

const { Pool } = pg;
const url = process.env.DATABASE_URL;

// D36-D38 reservations: availability, atomic booking, no double booking, cancel policy, modify that keeps the original on failure.
test.describe('reservations', () => {
  test.skip(!url, 'DATABASE_URL not set');
  let pool: InstanceType<typeof Pool>;
  let server: Server;
  let base: string;
  let clock = new Date('2026-12-07T06:30:00Z'); // 12:00 IST
  const json = { 'content-type': 'application/json' };
  const contact = { name: 'Asha Rao', phone: '+91 98765 43210' };
  const S = '2026-12-08T07:00:00.000Z'; // 12:30 IST tomorrow

  test.beforeAll(async () => {
    if (!/test/.test(new URL(url as string).pathname)) throw new Error('Refusing to reset a non-test database');
    pool = new Pool({ connectionString: url });
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await migrate(pool, path.resolve('db/migrations'));
    await pool.query("INSERT INTO branches (code, name) VALUES ('main', 'Amber Bistro (demo)')");
    await pool.query("INSERT INTO business_settings (branch_id) SELECT id FROM branches WHERE code = 'main'");
    await seedDemoTables(pool);
    server = createApp(pool, { now: () => clock, orderSecret: 'test-only-secret' }).listen(0);
    await new Promise(r => server.once('listening', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  test.afterAll(async () => { server?.close(); await pool?.end(); });
  test.beforeEach(() => { clock = new Date('2026-12-07T06:30:00Z'); });

  const book = (body: Record<string, unknown>, key: string | null = randomUUID()) =>
    fetch(base + '/api/v1/reservations', { method: 'POST', headers: key ? { ...json, 'idempotency-key': key } : json, body: JSON.stringify({ partySize: 2, contact, ...body }) });
  const read = (r: { publicRef: string; token: string }) => fetch(`${base}/api/v1/reservations/${r.publicRef}`, { headers: { 'x-reservation-token': r.token } });
  const act = (r: { publicRef: string; token: string }, what: 'cancel' | 'modify', body: object = {}) =>
    fetch(`${base}/api/v1/reservations/${r.publicRef}/${what}`, { method: 'POST', headers: { ...json, 'x-reservation-token': r.token }, body: JSON.stringify(body) });
  const free = async (date: string, party = 2) => (await (await fetch(`${base}/api/v1/reservations/availability?date=${date}&party=${party}`)).json()).slots as { startsAt: string; tablesFree: number }[];

  test('availability lists every slot with how many tables are free', async () => {
    const slots = await free('2026-12-08');
    expect(slots).toHaveLength(22);
    expect(slots[0]).toEqual({ startsAt: '2026-12-08T05:30:00.000Z', tablesFree: 6 });
    expect((await fetch(`${base}/api/v1/reservations/availability?date=nope&party=2`)).status).toBe(400);
    expect((await fetch(`${base}/api/v1/reservations/availability?date=2026-12-08&party=9`)).status).toBe(400);
  });

  test('a booking gets a reference, a table, a 90 minute sitting and a private token', async () => {
    const res = await book({ startsAt: '2026-12-08T09:00:00.000Z' });
    expect(res.status).toBe(201);
    const r = await res.json();
    expect(r.publicRef).toMatch(/^RS-[A-Z0-9]{8}$/);
    expect(r).toMatchObject({ status: 'confirmed', partySize: 2, startsAt: '2026-12-08T09:00:00.000Z', endsAt: '2026-12-08T10:30:00.000Z' });
    expect(r.tableCode).toMatch(/^T0[1-6]$/);
    expect(JSON.stringify(r)).not.toContain('98765');
  });

  test('reading needs the token; the phone is masked; wrong token looks like not found', async () => {
    const r = await (await book({ startsAt: '2026-12-08T09:30:00.000Z' })).json();
    const ok = await read(r);
    expect(ok.status).toBe(200);
    expect((await ok.json()).contact).toEqual({ name: 'Asha Rao', phoneLast4: '3210' });
    expect((await fetch(`${base}/api/v1/reservations/${r.publicRef}`)).status).toBe(404);
    expect((await read({ publicRef: r.publicRef, token: 'bad' })).status).toBe(404);
  });

  test('Idempotency-Key: required; replay returns the same booking; a different body is refused', async () => {
    expect((await book({ startsAt: '2026-12-08T10:00:00.000Z' }, null)).status).toBe(400);
    const key = randomUUID();
    const a = await book({ startsAt: '2026-12-08T10:00:00.000Z' }, key);
    const b = await book({ startsAt: '2026-12-08T10:00:00.000Z' }, key);
    expect(a.status).toBe(201);
    expect(b.status).toBe(200);
    expect((await b.json()).publicRef).toBe((await a.json()).publicRef);
    expect((await book({ startsAt: '2026-12-08T10:30:00.000Z' }, key)).status).toBe(422);
  });

  test('a slot sells out at the table count; sitting plus 15 minute buffer blocks nearby starts; later starts stay free', async () => {
    for (let i = 0; i < 6; i++) expect((await book({ startsAt: S })).status).toBe(201);
    const full = await book({ startsAt: S });
    expect(full.status).toBe(409);
    expect((await full.json()).error.code).toBe('SLOT_UNAVAILABLE');
    const slots = await free('2026-12-08');
    const at = (iso: string) => slots.find(x => x.startsAt === iso)?.tablesFree;
    expect(at(S)).toBe(0);
    expect(at('2026-12-08T08:30:00.000Z')).toBe(0); // still inside sitting + buffer (ends 08:45Z)
    expect(at('2026-12-08T09:00:00.000Z')).toBeGreaterThan(0);
  });

  test('eight simultaneous bookings for one slot: exactly six succeed', async () => {
    const slot = '2026-12-08T13:00:00.000Z';
    const res = await Promise.all(Array.from({ length: 8 }, () => book({ startsAt: slot })));
    expect(res.filter(r => r.status === 201)).toHaveLength(6);
    expect(res.filter(r => r.status === 409)).toHaveLength(2);
    const tables = (await pool.query("SELECT count(DISTINCT table_id) FROM reservations WHERE starts_at = $1", [slot])).rows[0].count;
    expect(Number(tables)).toBe(6);
  });

  test('the database itself refuses two overlapping sittings on one table', async () => {
    const t = (await pool.query("SELECT id, branch_id FROM dining_tables WHERE code = 'T01'")).rows[0];
    const ins = (start: string) => pool.query(
      `INSERT INTO reservations (public_ref, branch_id, table_id, party_size, starts_at, ends_at, block_until, contact_name, contact_phone, idempotency_key, request_hash)
       VALUES ($1, $2, $3, 2, $4::timestamptz, $4::timestamptz + interval '90 minutes', $4::timestamptz + interval '105 minutes', 'X', '+919876543210', $5, 'h')`,
      ['RS-' + randomUUID().slice(0, 8).toUpperCase(), t.branch_id, t.id, start, randomUUID()]);
    await ins('2026-12-20T05:30:00Z');
    await expect(ins('2026-12-20T06:30:00Z')).rejects.toThrow();
  });

  test('party size must be 1 to 4 (bigger groups need staff); contact and time rules give field errors', async () => {
    const cases: [Record<string, unknown>, string][] = [
      [{ startsAt: S, partySize: 5 }, 'partySize'], [{ startsAt: S, partySize: 0 }, 'partySize'],
      [{ startsAt: '2026-12-07T06:35:00.000Z' }, 'startsAt'],      // in the past / too soon
      [{ startsAt: '2026-12-08T07:10:00.000Z' }, 'startsAt'],      // off the 30 minute grid
      [{ startsAt: '2026-12-08T17:00:00.000Z' }, 'startsAt'],      // 22:30 IST: sitting would pass closing
      [{ startsAt: '2026-12-08T04:00:00.000Z' }, 'startsAt'],      // before opening
      [{ startsAt: '2027-03-01T07:00:00.000Z' }, 'startsAt'],      // beyond 30 days
      [{ startsAt: 'tomorrow' }, 'startsAt'],
      [{ startsAt: S, contact: { name: ' ', phone: '123' } }, 'name'],
    ];
    for (const [body, field] of cases) {
      const res = await book(body);
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect((await res.json()).error.fields[field], JSON.stringify(body)).toBeTruthy();
    }
  });

  test('cancel frees the slot; cancelling twice is refused; late cancellation is refused', async () => {
    const r = await (await book({ startsAt: '2026-12-09T07:00:00.000Z' })).json();
    expect((await act(r, 'cancel')).status).toBe(200);
    expect((await (await read(r)).json()).status).toBe('cancelled');
    expect((await free('2026-12-09')).find(x => x.startsAt === '2026-12-09T07:00:00.000Z')?.tablesFree).toBe(6);
    const again = await act(r, 'cancel');
    expect(again.status).toBe(409);
    expect((await again.json()).error.code).toBe('ALREADY_CANCELLED');

    const soon = await (await book({ startsAt: '2026-12-07T07:00:00.000Z' })).json(); // 30 minutes from now
    const late = await act(soon, 'cancel');
    expect(late.status).toBe(409);
    expect((await late.json()).error.code).toBe('TOO_LATE');
    expect((await (await read(soon)).json()).status).toBe('confirmed');
  });

  test('modify moves the booking, keeping the reference; a failed move keeps the original', async () => {
    const r = await (await book({ startsAt: '2026-12-10T07:00:00.000Z' })).json();
    const moved = await act(r, 'modify', { startsAt: '2026-12-10T09:00:00.000Z', partySize: 4 });
    expect(moved.status).toBe(200);
    expect(await (await read(r)).json()).toMatchObject({ publicRef: r.publicRef, startsAt: '2026-12-10T09:00:00.000Z', partySize: 4, status: 'confirmed' });

    for (let i = 0; i < 6; i++) await book({ startsAt: '2026-12-10T12:00:00.000Z' });
    const failed = await act(r, 'modify', { startsAt: '2026-12-10T12:00:00.000Z' });
    expect(failed.status).toBe(409);
    expect((await failed.json()).error.code).toBe('SLOT_UNAVAILABLE');
    expect(await (await read(r)).json()).toMatchObject({ startsAt: '2026-12-10T09:00:00.000Z', partySize: 4, status: 'confirmed' });

    expect((await act(r, 'modify', { startsAt: '2026-12-10T09:00:00.000Z', partySize: 9 })).status).toBe(400);
    await act(r, 'cancel');
    expect((await act(r, 'modify', { startsAt: '2026-12-10T10:00:00.000Z' })).status).toBe(409);
  });

  test('the booking can be moved onto its own slot with a different party size', async () => {
    const r = await (await book({ startsAt: '2026-12-11T07:00:00.000Z', partySize: 2 })).json();
    for (let i = 0; i < 5; i++) await book({ startsAt: '2026-12-11T07:00:00.000Z' });
    const same = await act(r, 'modify', { startsAt: '2026-12-11T07:00:00.000Z', partySize: 3 });
    expect(same.status).toBe(200);
  });
});
