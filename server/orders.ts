// Order placement and guest read (D30-D33). One order per quote and per Idempotency-Key.
// Demo orders: no payment is taken here. Every order starts as payment_status 'unpaid'.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { checkQuote } from './quotes';
import { businessDate, isWithinHours, localHHMM, parseUtc } from '../src/domain/time';
import { NOTE_MAX } from '../src/domain/options';

export const SLOT_CAPACITY = 3;
export const MIN_LEAD_MINUTES = 10;
export const MAX_AHEAD_HOURS = 24;
const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface OrderFail { ok: false; status: number; code: string; message: string; fields?: Record<string, string> }
type Fail = OrderFail;
const fail = (status: number, code: string, message: string, fields?: Record<string, string>): Fail => ({ ok: false, status, code, message, fields });

export const tokenFor = (secret: string, publicRef: string) => createHmac('sha256', secret).update(publicRef).digest('hex');
const sameToken = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/[\s\-().]/g, '');
  const m = /^(?:\+91|91|0)?([6-9]\d{9})$/.exec(digits);
  return m ? `+91${m[1]}` : null;
}

function newRef(): string {
  const bytes = randomBytes(8);
  return 'AB-' + Array.from(bytes, b => REF_ALPHABET[b % REF_ALPHABET.length]).join('');
}

interface Body { quoteId?: unknown; contact?: unknown; note?: unknown; tableCode?: unknown; pickupAt?: unknown; mode?: unknown }
const str = (v: unknown) => (typeof v === 'string' ? v : '');

async function lock(c: PoolClient, key: string) { await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [key]); }

function view(o: Record<string, unknown>) {
  return {
    publicRef: o.public_ref as string, status: o.status as string, paymentStatus: o.payment_status as string, mode: o.mode as string,
    tableCode: (o.table_code as string | null) ?? null, pickupAt: o.pickup_at ? new Date(o.pickup_at as string).toISOString() : null,
    subtotalPaise: o.subtotal_paise as number, feePaise: o.fee_paise as number, taxPaise: o.tax_paise as number, totalPaise: o.total_paise as number,
    contact: { name: o.contact_name as string, phoneLast4: String(o.contact_phone).slice(-4) },
    createdAt: new Date(o.created_at as string).toISOString(),
  };
}

export async function placeOrder(pool: Pool, secret: string, idemKey: string, raw: unknown, now: Date):
  Promise<Fail | { ok: true; replay: boolean; order: ReturnType<typeof view> & { token: string } }> {
  if (!idemKey || idemKey.length > 100) return fail(400, 'IDEMPOTENCY_REQUIRED', 'Send an Idempotency-Key header');
  const body = (raw && typeof raw === 'object' ? raw : {}) as Body;
  const contactIn = (body.contact && typeof body.contact === 'object' ? body.contact : {}) as Record<string, unknown>;
  const quoteId = str(body.quoteId);
  const canonical = JSON.stringify({ quoteId, name: str(contactIn.name).trim(), phone: str(contactIn.phone).trim(), note: str(body.note).trim(), tableCode: str(body.tableCode), pickupAt: str(body.pickupAt), mode: str(body.mode) });
  const requestHash = createHash('sha256').update(canonical).digest('hex');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await lock(client, 'idem:' + idemKey);
    const prior = (await client.query('SELECT * FROM orders WHERE idempotency_key = $1', [idemKey])).rows[0];
    if (prior) {
      await client.query('COMMIT');
      if (prior.request_hash !== requestHash) return fail(422, 'IDEMPOTENCY_MISMATCH', 'This key was already used for a different order');
      return { ok: true, replay: true, order: { ...view(prior), token: tokenFor(secret, prior.public_ref) } };
    }

    await lock(client, 'quote:' + quoteId);
    const q = await checkQuote(pool, quoteId, now);
    if (!q.ok) { await client.query('ROLLBACK'); return fail(q.status, q.code, q.message); }
    if ((await client.query('SELECT 1 FROM orders WHERE quote_id = $1', [quoteId])).rowCount) { await client.query('ROLLBACK'); return fail(409, 'QUOTE_USED', 'This quote was already used to place an order'); }

    const fields: Record<string, string> = {};
    const name = str(contactIn.name).trim();
    if (!name || name.length > 80) fields.name = 'Enter your name (up to 80 characters)';
    const phone = normalizePhone(str(contactIn.phone));
    if (!phone) fields.phone = 'Enter a valid 10-digit mobile number';
    const note = str(body.note).trim();
    if (note.length > NOTE_MAX) fields.note = `Notes can be up to ${NOTE_MAX} characters`;
    if (body.mode !== undefined && body.mode !== q.quote.mode) fields.mode = 'Order type does not match your quote';
    const tableCode = str(body.tableCode);
    if (q.quote.mode === 'dine-in' && !/^T0[1-6]$/.test(tableCode)) fields.tableCode = 'Enter a table code such as T02';
    let pickupAt: Date | null = null;
    if (body.pickupAt !== undefined && body.pickupAt !== null && body.pickupAt !== '') {
      if (q.quote.mode !== 'pickup') fields.pickupAt = 'Pickup time applies to pickup orders only';
      else {
        const s = await client.query("SELECT b.timezone, s.opens_at, s.closes_at FROM branches b JOIN business_settings s ON s.branch_id = b.id ORDER BY b.created_at LIMIT 1");
        const { timezone, opens_at, closes_at } = s.rows[0];
        try {
          const t = parseUtc(str(body.pickupAt));
          const minutes = t.getTime() / 60_000;
          if (t.getTime() < now.getTime() + MIN_LEAD_MINUTES * 60_000) fields.pickupAt = `Pick a time at least ${MIN_LEAD_MINUTES} minutes from now`;
          else if (t.getTime() > now.getTime() + MAX_AHEAD_HOURS * 3_600_000) fields.pickupAt = `Pick a time within the next ${MAX_AHEAD_HOURS} hours`;
          else if (minutes % 15 !== 0) fields.pickupAt = 'Pick a 15-minute slot';
          else if (!isWithinHours(localHHMM(t, timezone), String(opens_at).slice(0, 5), String(closes_at).slice(0, 5))) fields.pickupAt = 'That time is outside opening hours';
          else if ((await client.query('SELECT 1 FROM special_closures WHERE on_date = $1', [businessDate(t, timezone)])).rowCount) fields.pickupAt = 'We are closed on that day';
          else pickupAt = t;
        } catch { fields.pickupAt = 'Use a valid pickup time'; }
      }
    }
    if (Object.keys(fields).length) { await client.query('ROLLBACK'); return fail(400, 'VALIDATION', 'Check the highlighted fields', fields); }

    if (pickupAt) {
      await lock(client, 'slot:' + pickupAt.toISOString());
      const used = Number((await client.query("SELECT count(*) FROM orders WHERE pickup_at = $1 AND status <> 'cancelled'", [pickupAt])).rows[0].count);
      if (used >= SLOT_CAPACITY) { await client.query('ROLLBACK'); return fail(409, 'SLOT_FULL', 'That pickup time is full. Pick another time.'); }
    }

    let order: Record<string, unknown> | null = null;
    for (let attempt = 0; attempt < 5 && !order; attempt++) {
      await client.query('SAVEPOINT ref');
      try {
        order = (await client.query(
          `INSERT INTO orders (public_ref, branch_id, quote_id, idempotency_key, request_hash, mode, table_code, contact_name, contact_phone, note, pickup_at, subtotal_paise, fee_paise, tax_paise, total_paise)
           VALUES ($1, (SELECT branch_id FROM quotes WHERE id = $2), $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING *`,
          [newRef(), quoteId, idemKey, requestHash, q.quote.mode, q.quote.mode === 'dine-in' ? tableCode : null, name, phone, note || null, pickupAt,
            q.quote.subtotalPaise, q.quote.feePaise, q.quote.taxPaise, q.quote.totalPaise])).rows[0];
      } catch (e) {
        await client.query('ROLLBACK TO SAVEPOINT ref');
        if ((e as { code?: string; constraint?: string }).code !== '23505' || (e as { constraint?: string }).constraint !== 'orders_public_ref_key') throw e;
      }
    }
    if (!order) throw new Error('could not allocate an order reference');
    let pos = 0;
    for (const l of q.quote.lines) {
      await client.query('INSERT INTO order_lines (order_id, position, slug, name, detail, qty, unit_paise, line_paise) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
        [order.id, pos++, l.slug, l.name, l.detail, l.qty, l.unitPaise, l.linePaise]);
    }
    await client.query("INSERT INTO order_events (order_id, type) VALUES ($1, 'placed')", [order.id]);
    await client.query('COMMIT');
    return { ok: true, replay: false, order: { ...view(order), token: tokenFor(secret, order.public_ref as string) } };
  } catch (e) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw e;
  } finally {
    client.release();
  }
}

// Guest read. A missing order and a wrong token look identical so references cannot be probed.
export async function readOrder(pool: Pool, secret: string, publicRef: string, token: string) {
  const notFound = fail(404, 'NOT_FOUND', 'Order not found');
  if (!/^AB-[A-Z0-9]{8}$/.test(publicRef) || !token) return notFound;
  const o = (await pool.query('SELECT * FROM orders WHERE public_ref = $1', [publicRef])).rows[0];
  if (!o || !sameToken(token, tokenFor(secret, publicRef))) return notFound;
  const lines = (await pool.query('SELECT slug, name, detail, qty, unit_paise, line_paise FROM order_lines WHERE order_id = $1 ORDER BY position', [o.id])).rows
    .map(l => ({ slug: l.slug, name: l.name, detail: l.detail, qty: l.qty, unitPaise: l.unit_paise, linePaise: l.line_paise }));
  const events = (await pool.query('SELECT type, created_at FROM order_events WHERE order_id = $1 ORDER BY created_at, id', [o.id])).rows
    .map(e => ({ type: e.type as string, at: new Date(e.created_at).toISOString() }));
  return { ok: true as const, order: { ...view(o), lines, events } };
}
