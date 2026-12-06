// Quote storage and re-check (D12). A quote expires; a changed menu price invalidates it.
import type { Pool } from 'pg';
import { priceQuote, QUOTE_TTL_MINUTES, type Quote, type QuoteLineInput } from './pricing';

// Keeps only the choice fields. Anything else the client sent (prices, names, totals) is dropped.
function sanitize(lines: unknown): QuoteLineInput[] {
  return (lines as Record<string, unknown>[]).map(l => ({
    slug: typeof l.slug === 'string' ? l.slug : '',
    variant: typeof l.variant === 'string' ? l.variant : null,
    mods: (l.mods && typeof l.mods === 'object' ? l.mods : {}) as Record<string, string[]>,
    qty: typeof l.qty === 'number' ? l.qty : NaN,
  })) as unknown as QuoteLineInput[];
}

export async function createQuote(pool: Pool, body: unknown, now: Date) {
  const input = (body && typeof body === 'object' ? body : {}) as { mode?: unknown; lines?: unknown };
  const clean = Array.isArray(input.lines) ? sanitize(input.lines) : input.lines;
  const priced = await priceQuote(pool, { mode: input.mode, lines: clean }, now);
  if (!priced.ok) return priced;
  const expiresAt = new Date(now.getTime() + QUOTE_TTL_MINUTES * 60_000);
  const { rows } = await pool.query(
    `INSERT INTO quotes (branch_id, mode, lines, priced, subtotal_paise, fee_paise, tax_paise, total_paise, pricing_hash, expires_at)
     VALUES ((SELECT id FROM branches ORDER BY created_at LIMIT 1), $1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    [priced.quote.mode, JSON.stringify(clean), JSON.stringify(priced.quote.lines), priced.quote.subtotalPaise, priced.quote.feePaise,
      priced.quote.taxPaise, priced.quote.totalPaise, priced.quote.pricingHash, expiresAt]);
  return { ok: true as const, quote: { id: rows[0].id, ...priced.quote, expiresAt: expiresAt.toISOString() } as Quote };
}

// Re-prices the stored lines. Returns 410 when expired, 409 when prices or availability changed, else the stored quote.
export async function checkQuote(pool: Pool, id: string, now: Date) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return { ok: false as const, status: 404, code: 'NOT_FOUND', message: 'Quote not found' };
  const { rows } = await pool.query('SELECT * FROM quotes WHERE id = $1', [id]);
  const q = rows[0];
  if (!q) return { ok: false as const, status: 404, code: 'NOT_FOUND', message: 'Quote not found' };
  if (new Date(q.expires_at) <= now) return { ok: false as const, status: 410, code: 'QUOTE_EXPIRED', message: 'This quote has expired. Review your cart again.' };
  const repriced = await priceQuote(pool, { mode: q.mode, lines: q.lines }, now);
  if (!repriced.ok) return { ok: false as const, status: 409, code: 'QUOTE_CHANGED', message: 'Items or prices changed. Review your cart again.' };
  if (repriced.quote.pricingHash !== q.pricing_hash) {
    return { ok: false as const, status: 409, code: 'QUOTE_CHANGED', message: 'Prices changed since this quote. Review your cart again.', latest: repriced.quote };
  }
  return { ok: true as const, quote: { id, ...repriced.quote, expiresAt: new Date(q.expires_at).toISOString() } };
}
