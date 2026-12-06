// Server-side pricing (D12). Client sends item choices only. Prices, availability, tax and totals come from the database.
import { createHash } from 'node:crypto';
import type { Pool } from 'pg';
import { checkSelection, type OptionItem, type Selection } from '../src/domain/options';
import { taxHalfUp, paise } from '../src/domain/money';

export const QUOTE_TTL_MINUTES = 15;
export const MODES = ['pickup', 'dine-in', 'delivery'] as const;
export type QuoteMode = (typeof MODES)[number];

export interface QuoteLineInput { slug: string; variant: string | null; mods: Record<string, string[]>; qty: number; note?: string }
export interface PricedLine { slug: string; name: string; qty: number; unitPaise: number; linePaise: number; detail: string }
export interface Quote {
  id: string;
  mode: QuoteMode;
  lines: PricedLine[];
  subtotalPaise: number;
  feePaise: number;
  taxPaise: number;
  totalPaise: number;
  coupon: null;
  expiresAt: string;
  pricingHash: string;
}

type Failure = { ok: false; status: number; code: string; message: string; fields?: Record<string, string> };

async function loadBusiness(pool: Pool) {
  const { rows } = await pool.query(
    `SELECT b.id, s.tax_basis_points, s.dine_in_enabled, s.pickup_enabled, s.delivery_enabled
     FROM branches b JOIN business_settings s ON s.branch_id = b.id ORDER BY b.created_at LIMIT 1`);
  return rows[0] ?? null;
}

// Loads the live item definition for a slug from published data only.
async function loadItem(pool: Pool, branchId: string, slug: string): Promise<(OptionItem & { name: string }) | null> {
  const { rows } = await pool.query(
    `SELECT i.id, i.name, i.price_paise, i.orderable, i.sold_out FROM menu_items i
     JOIN menu_categories c ON c.id = i.category_id
     WHERE i.branch_id = $1 AND i.slug = $2 AND i.status = 'published' AND c.status = 'published'`, [branchId, slug]);
  const r = rows[0];
  if (!r) return null;
  const variants = (await pool.query('SELECT name, price_delta_paise FROM item_variants WHERE item_id = $1 ORDER BY sort_order', [r.id])).rows;
  const groups = (await pool.query('SELECT id, name, min_select, max_select FROM modifier_groups WHERE item_id = $1 ORDER BY sort_order', [r.id])).rows;
  const options = groups.length ? (await pool.query('SELECT group_id, name, price_delta_paise FROM modifier_options WHERE group_id = ANY($1) ORDER BY sort_order', [groups.map(g => g.id)])).rows : [];
  return {
    name: r.name,
    pricePaise: r.price_paise,
    orderable: r.orderable,
    soldOut: r.sold_out,
    variants: variants.map(v => ({ name: v.name, pricePaise: v.price_delta_paise })),
    modifierGroups: groups.map(g => ({
      name: g.name, minSelect: g.min_select, maxSelect: g.max_select,
      options: options.filter(o => o.group_id === g.id).map(o => ({ name: o.name, pricePaise: o.price_delta_paise })),
    })),
  };
}

export function pricingHash(lines: PricedLine[], taxBp: number): string {
  const canonical = JSON.stringify({ taxBp, lines: lines.map(l => [l.slug, l.detail, l.unitPaise, l.qty]) });
  return createHash('sha256').update(canonical).digest('hex');
}

export async function priceQuote(pool: Pool, input: { mode: unknown; lines: unknown }, now: Date): Promise<{ ok: true; quote: Omit<Quote, 'id' | 'expiresAt'> } | Failure> {
  const biz = await loadBusiness(pool);
  if (!biz) return { ok: false, status: 404, code: 'NOT_FOUND', message: 'Business not configured' };
  if (typeof input.mode !== 'string' || !(MODES as readonly string[]).includes(input.mode)) {
    return { ok: false, status: 400, code: 'VALIDATION', message: 'Choose a valid order mode', fields: { mode: 'Choose a valid order mode.' } };
  }
  const mode = input.mode as QuoteMode;
  const modeOn = mode === 'pickup' ? biz.pickup_enabled : mode === 'dine-in' ? biz.dine_in_enabled : biz.delivery_enabled;
  if (!modeOn) return { ok: false, status: 422, code: 'MODE_UNAVAILABLE', message: 'That order mode is not available right now.' };
  if (!Array.isArray(input.lines) || input.lines.length < 1 || input.lines.length > 30) {
    return { ok: false, status: 400, code: 'VALIDATION', message: 'Add 1 to 30 items', fields: { lines: 'Add 1 to 30 items.' } };
  }

  const priced: PricedLine[] = [];
  for (const raw of input.lines as Record<string, unknown>[]) {
    // Only these fields are read. Any price, total or name the client sends is ignored.
    const slug = typeof raw?.slug === 'string' ? raw.slug : '';
    const item = await loadItem(pool, biz.id, slug);
    if (!item) return { ok: false, status: 422, code: 'ITEM_UNAVAILABLE', message: `Item not on the menu: ${slug || '(missing)'}` };
    const sel: Selection = {
      variant: typeof raw.variant === 'string' ? raw.variant : null,
      mods: (raw.mods && typeof raw.mods === 'object' ? raw.mods : {}) as Record<string, string[]>,
      qty: typeof raw.qty === 'number' ? raw.qty : NaN,
      note: '',
    };
    const checked = checkSelection(item, sel);
    if (!checked.ok) {
      const sold = Object.values(checked.errors).some(e => e.includes('sold out'));
      return { ok: false, status: sold ? 422 : 400, code: sold ? 'SOLD_OUT' : 'INVALID_SELECTION', message: Object.values(checked.errors)[0], fields: checked.errors };
    }
    priced.push({ slug, name: item.name, qty: sel.qty, unitPaise: checked.unitPaise, linePaise: checked.unitPaise * sel.qty, detail: checked.detail });
  }

  const subtotal = priced.reduce((s, l) => s + l.linePaise, 0);
  const fee = 0; // no delivery or service fees in the demo; configured fees arrive in D30
  const tax = taxHalfUp(paise(subtotal), biz.tax_basis_points);
  return {
    ok: true,
    quote: {
      mode, lines: priced, subtotalPaise: subtotal, feePaise: fee, taxPaise: tax, totalPaise: subtotal + fee + tax,
      coupon: null, pricingHash: pricingHash(priced, biz.tax_basis_points),
    },
  };
}
