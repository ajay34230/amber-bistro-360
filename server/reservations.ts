// Reservations (D36-D38). One table per booking. All writes run under a per-branch lock; the database exclusion constraint is the backstop.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Express, Request, Response } from 'express';
import type { Pool, PoolClient } from 'pg';
import { businessDate, parseUtc } from '../src/domain/time';
import { RESERVATION, reservationSlots } from '../src/domain/reservation';
import { normalizePhone } from '../src/domain/phone';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const tokenFor = (secret: string, ref: string) => createHmac('sha256', secret).update('reservation:' + ref).digest('hex');
const sameToken = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const newRef = () => 'RS-' + Array.from(randomBytes(8), b => ALPHABET[b % ALPHABET.length]).join('');
const err = (res: Response, status: number, code: string, message: string, fields?: Record<string, string>) =>
  res.status(status).json({ error: { code, message, fields } });

interface Cfg { branchId: string; tz: string; open: string; close: string }
async function config(c: Pool | PoolClient): Promise<Cfg> {
  const r = (await c.query('SELECT b.id, b.timezone, s.opens_at, s.closes_at FROM branches b JOIN business_settings s ON s.branch_id = b.id ORDER BY b.created_at LIMIT 1')).rows[0];
  return { branchId: r.id, tz: r.timezone, open: String(r.opens_at).slice(0, 5), close: String(r.closes_at).slice(0, 5) };
}
const lockBranch = (c: PoolClient, branchId: string) => c.query("SELECT pg_advisory_xact_lock(hashtext('resv:' || $1::text))", [branchId]);

async function parseWhen(c: Pool | PoolClient, raw: unknown, cfg: Cfg, now: Date): Promise<Date | null> {
  if (typeof raw !== 'string') return null;
  let t: Date;
  try { t = parseUtc(raw); } catch { return null; }
  const date = businessDate(t, cfg.tz);
  if (!reservationSlots(date, now, cfg.open, cfg.close, cfg.tz).includes(t.toISOString())) return null;
  if ((await c.query('SELECT 1 FROM special_closures WHERE on_date = $1', [date])).rowCount) return null;
  return t;
}
const parseParty = (v: unknown) => (Number.isInteger(v) && (v as number) >= 1 && (v as number) <= RESERVATION.maxPartySize ? (v as number) : null);
const range = (t: Date) => ({
  ends: new Date(t.getTime() + RESERVATION.durationMinutes * 60_000),
  block: new Date(t.getTime() + (RESERVATION.durationMinutes + RESERVATION.bufferMinutes) * 60_000),
});

async function freeTable(c: PoolClient, branchId: string, party: number, start: Date, block: Date, selfId: string | null, preferTable: string | null) {
  return (await c.query(
    `SELECT t.id, t.code FROM dining_tables t
     WHERE t.branch_id = $1 AND t.active AND t.seats >= $2
       AND NOT EXISTS (SELECT 1 FROM reservations r WHERE r.table_id = t.id AND r.status IN ('confirmed', 'seated')
                         AND ($5::uuid IS NULL OR r.id <> $5) AND tstzrange(r.starts_at, r.block_until) && tstzrange($3::timestamptz, $4::timestamptz))
     ORDER BY COALESCE(t.id = $6::uuid, false) DESC, t.seats, t.code LIMIT 1`,
    [branchId, party, start, block, selfId, preferTable])).rows[0] as { id: string; code: string } | undefined;
}

const view = (r: Record<string, any>, code: string) => ({
  publicRef: r.public_ref as string, status: r.status as string, partySize: r.party_size as number, tableCode: code,
  startsAt: new Date(r.starts_at).toISOString(), endsAt: new Date(r.ends_at).toISOString(), note: (r.note as string | null) ?? null,
  contact: { name: r.contact_name as string, phoneLast4: String(r.contact_phone).slice(-4) }, createdAt: new Date(r.created_at).toISOString(),
});

export function registerReservations(app: Express, pool: Pool, secret: string, now: () => Date) {
  app.get('/api/v1/reservations/availability', async (req, res) => {
    const date = String(req.query.date ?? '');
    const party = Number(req.query.party ?? 2);
    const fields: Record<string, string> = {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date) fields.date = 'Use a date like 2026-12-08';
    if (parseParty(party) === null) fields.party = `Parties of 1 to ${RESERVATION.maxPartySize}. For larger groups, please call us.`;
    if (Object.keys(fields).length) return err(res, 400, 'VALIDATION', 'Check the date and party size', fields);
    const cfg = await config(pool);
    const starts = reservationSlots(date, now(), cfg.open, cfg.close, cfg.tz);
    if (starts.length === 0) return res.json({ date, slots: [] });
    const tables = (await pool.query('SELECT id FROM dining_tables WHERE branch_id = $1 AND active AND seats >= $2', [cfg.branchId, party])).rows.map(r => r.id as string);
    const first = new Date(starts[0]);
    const lastEnd = new Date(new Date(starts[starts.length - 1]).getTime() + (RESERVATION.durationMinutes + RESERVATION.bufferMinutes) * 60_000);
    const held = (await pool.query(
      "SELECT table_id, starts_at, block_until FROM reservations WHERE branch_id = $1 AND status IN ('confirmed', 'seated') AND block_until > $2 AND starts_at < $3",
      [cfg.branchId, first, lastEnd])).rows;
    const slots = starts.map(s => {
      const a = new Date(s).getTime();
      const b = a + (RESERVATION.durationMinutes + RESERVATION.bufferMinutes) * 60_000;
      const used = new Set(held.filter(h => new Date(h.starts_at).getTime() < b && new Date(h.block_until).getTime() > a).map(h => h.table_id as string));
      return { startsAt: s, tablesFree: tables.filter(t => !used.has(t)).length };
    });
    res.json({ date, slots });
  });

  app.post('/api/v1/reservations', async (req, res) => {
    const key = String(req.header('idempotency-key') ?? '');
    if (!key || key.length > 100) return err(res, 400, 'IDEMPOTENCY_REQUIRED', 'Send an Idempotency-Key header');
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const cin = (body.contact && typeof body.contact === 'object' ? body.contact : {}) as Record<string, unknown>;
    const name = String(cin.name ?? '').trim();
    const note = String(body.note ?? '').trim();
    const hash = createHash('sha256').update(JSON.stringify([body.startsAt, body.partySize, name, String(cin.phone ?? '').trim(), note])).digest('hex');
    const c = await pool.connect();
    try {
      const cfg = await config(c);
      await c.query('BEGIN');
      await lockBranch(c, cfg.branchId);
      const prior = (await c.query('SELECT r.*, t.code AS table_code FROM reservations r JOIN dining_tables t ON t.id = r.table_id WHERE r.idempotency_key = $1', [key])).rows[0];
      if (prior) {
        await c.query('COMMIT');
        if (prior.request_hash !== hash) return err(res, 422, 'IDEMPOTENCY_MISMATCH', 'This key was already used for a different booking');
        return res.status(200).json({ ...view(prior, prior.table_code), token: tokenFor(secret, prior.public_ref) });
      }
      const fields: Record<string, string> = {};
      const party = parseParty(body.partySize);
      if (party === null) fields.partySize = `Parties of 1 to ${RESERVATION.maxPartySize}. For larger groups, please call us.`;
      const when = await parseWhen(c, body.startsAt, cfg, now());
      if (!when) fields.startsAt = 'Pick one of the available times';
      if (!name || name.length > 80) fields.name = 'Enter your name';
      const phone = normalizePhone(String(cin.phone ?? ''));
      if (!phone) fields.phone = 'Enter a valid 10-digit mobile number';
      if (note.length > 140) fields.note = 'Notes can be up to 140 characters';
      if (Object.keys(fields).length || !when || party === null) { await c.query('ROLLBACK'); return err(res, 400, 'VALIDATION', 'Check the highlighted fields', fields); }
      const { ends, block } = range(when);
      const table = await freeTable(c, cfg.branchId, party, when, block, null, null);
      if (!table) { await c.query('ROLLBACK'); return err(res, 409, 'SLOT_UNAVAILABLE', 'No table is free at that time. Pick another time.'); }
      let row: Record<string, any> | undefined;
      for (let i = 0; i < 5 && !row; i++) {
        await c.query('SAVEPOINT ref');
        try {
          row = (await c.query(
            `INSERT INTO reservations (public_ref, branch_id, table_id, party_size, starts_at, ends_at, block_until, contact_name, contact_phone, note, idempotency_key, request_hash)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
            [newRef(), cfg.branchId, table.id, party, when, ends, block, name, phone, note || null, key, hash])).rows[0];
        } catch (e) {
          await c.query('ROLLBACK TO SAVEPOINT ref');
          if ((e as { constraint?: string }).constraint !== 'reservations_public_ref_key') throw e;
        }
      }
      if (!row) throw new Error('could not allocate a reservation reference');
      await c.query('COMMIT');
      res.status(201).json({ ...view(row, table.code), token: tokenFor(secret, row.public_ref) });
    } catch (e) {
      await c.query('ROLLBACK').catch(() => undefined);
      if ((e as { code?: string }).code === '23P01') return err(res, 409, 'SLOT_UNAVAILABLE', 'No table is free at that time. Pick another time.');
      throw e;
    } finally { c.release(); }
  });

  const authed = (req: Request) => {
    const t = String(req.header('x-reservation-token') ?? '');
    const ref = String(req.params.ref);
    return /^RS-[A-Z0-9]{8}$/.test(ref) && t && sameToken(t, tokenFor(secret, ref)) ? ref : null;
  };

  app.get('/api/v1/reservations/:ref', async (req, res) => {
    const ref = authed(req);
    const row = ref ? (await pool.query('SELECT r.*, t.code AS table_code FROM reservations r JOIN dining_tables t ON t.id = r.table_id WHERE r.public_ref = $1', [ref])).rows[0] : null;
    if (!row) return err(res, 404, 'NOT_FOUND', 'Reservation not found');
    res.json(view(row, row.table_code));
  });

  // Cancel and modify share the flow: token, branch lock, row lock, status and notice rules.
  async function change(req: Request, res: Response, run: (c: PoolClient, row: Record<string, any>, cfg: Cfg) => Promise<{ status: number; body: unknown }>) {
    const ref = authed(req);
    if (!ref) return err(res, 404, 'NOT_FOUND', 'Reservation not found');
    const c = await pool.connect();
    try {
      const cfg = await config(c);
      await c.query('BEGIN');
      await lockBranch(c, cfg.branchId);
      const row = (await c.query('SELECT * FROM reservations WHERE public_ref = $1 FOR UPDATE', [ref])).rows[0];
      if (!row) { await c.query('ROLLBACK'); return err(res, 404, 'NOT_FOUND', 'Reservation not found'); }
      const out = await run(c, row, cfg);
      await c.query(out.status < 300 ? 'COMMIT' : 'ROLLBACK');
      return res.status(out.status).json(out.body);
    } catch (e) {
      await c.query('ROLLBACK').catch(() => undefined);
      if ((e as { code?: string }).code === '23P01') return err(res, 409, 'SLOT_UNAVAILABLE', 'No table is free at that time. Pick another time.');
      throw e;
    } finally { c.release(); }
  }
  const e409 = (code: string, message: string) => ({ status: 409, body: { error: { code, message } } });
  const tooLate = (row: Record<string, any>) => new Date(row.starts_at).getTime() - now().getTime() < RESERVATION.cancelNoticeMinutes * 60_000;

  app.post('/api/v1/reservations/:ref/cancel', async (req, res) => {
    await change(req, res, async (c, row) => {
      if (row.status === 'cancelled') return e409('ALREADY_CANCELLED', 'This reservation was already cancelled');
      if (row.status !== 'confirmed') return e409('NOT_CANCELLABLE', 'This reservation can no longer be cancelled online');
      if (tooLate(row)) return e409('TOO_LATE', `Cancel at least ${RESERVATION.cancelNoticeMinutes} minutes before the booking, or call us`);
      await c.query("UPDATE reservations SET status = 'cancelled' WHERE id = $1", [row.id]);
      return { status: 200, body: { publicRef: row.public_ref, status: 'cancelled' } };
    });
  });

  // Nothing is changed unless a table is found for the new time, so a failed move keeps the original booking.
  app.post('/api/v1/reservations/:ref/modify', async (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    await change(req, res, async (c, row, cfg) => {
      const fields: Record<string, string> = {};
      const party = body.partySize === undefined ? (row.party_size as number) : parseParty(body.partySize);
      if (party === null) fields.partySize = `Parties of 1 to ${RESERVATION.maxPartySize}. For larger groups, please call us.`;
      const when = body.startsAt === undefined ? new Date(row.starts_at) : await parseWhen(c, body.startsAt, cfg, now());
      if (!when) fields.startsAt = 'Pick one of the available times';
      if (Object.keys(fields).length || !when || party === null) return { status: 400, body: { error: { code: 'VALIDATION', message: 'Check the highlighted fields', fields } } };
      if (row.status !== 'confirmed') return e409('NOT_MODIFIABLE', 'This reservation can no longer be changed online');
      if (tooLate(row)) return e409('TOO_LATE', `Change at least ${RESERVATION.cancelNoticeMinutes} minutes before the booking, or call us`);
      const { ends, block } = range(when);
      const table = await freeTable(c, cfg.branchId, party, when, block, row.id, row.table_id);
      if (!table) return e409('SLOT_UNAVAILABLE', 'No table is free at that time. Your original booking is unchanged.');
      const upd = (await c.query('UPDATE reservations SET table_id = $2, party_size = $3, starts_at = $4, ends_at = $5, block_until = $6 WHERE id = $1 RETURNING *',
        [row.id, table.id, party, when, ends, block])).rows[0];
      return { status: 200, body: view(upd, table.code) };
    });
  });
}
