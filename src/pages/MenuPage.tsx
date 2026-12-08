import { DishImage } from './DishImage';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { useCart } from '../cart';
import { MENU, RESTAURANT } from '../data/menu';
import { Button } from '../design/Button';
import { ConfirmDialog } from '../design/ConfirmDialog';
import { TextField } from '../design/TextField';
import { Toast } from '../design/Toast';
import { formatINR, paise } from '../domain/money';

// P03 standard 2D menu. Uses the published API menu; falls back to the built-in demo copy when the API is unreachable.
export interface MenuView {
  slug: string;
  name: string;
  description: string;
  pricePaise: number;
  veg: boolean;
  soldOut: boolean;
  category: string;
  hasPhoto: boolean;
  configurable: boolean;
}

type Source = { kind: 'loading' } | { kind: 'live' } | { kind: 'fallback' };
const PAGE_SIZE = 12;
const DISH_HUES = [18, 32, 44, 92, 8, 352, 24, 62]; // plate colours only; no meaning
const SORTS = ['name', 'price-asc', 'price-desc'] as const;
type Sort = (typeof SORTS)[number];

interface ApiMenuItem {
  slug: string; name: string; description: string; pricePaise: number; veg: boolean; soldOut: boolean; imageRef: string | null;
  variants: unknown[]; modifierGroups: unknown[];
}
export function toViews(api: { categories: { name: string; items: ApiMenuItem[] }[] }): MenuView[] {
  return api.categories.flatMap(c => c.items.map(i => ({
    slug: i.slug, name: i.name, description: i.description, pricePaise: i.pricePaise, veg: i.veg,
    soldOut: i.soldOut, category: c.name, hasPhoto: i.imageRef !== null,
    configurable: i.variants.length > 0 || i.modifierGroups.length > 0,
  })));
}

export function fallbackViews(): MenuView[] {
  return MENU.map(m => ({
    slug: m.id, name: m.name, description: m.description, pricePaise: m.price * 100, veg: m.veg,
    soldOut: false, category: m.category, hasPhoto: false, configurable: false,
  }));
}

export function applyFilters(items: MenuView[], q: string, cat: string, sort: Sort): MenuView[] {
  const needle = q.trim().toLowerCase();
  const out = items.filter(i =>
    (cat === 'all' || i.category === cat) &&
    (needle === '' || i.name.toLowerCase().includes(needle) || i.description.toLowerCase().includes(needle)));
  if (sort === 'price-asc') out.sort((a, b) => a.pricePaise - b.pricePaise || a.name.localeCompare(b.name));
  else if (sort === 'price-desc') out.sort((a, b) => b.pricePaise - a.pricePaise || a.name.localeCompare(b.name));
  else out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}

export function MenuPage() {
  const { addLine, subtotal, tax, total, count, clear } = useCart();
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState<MenuView[]>([]);
  const [source, setSource] = useState<Source>({ kind: 'loading' });
  const [shown, setShown] = useState(PAGE_SIZE);
  const [notice, setNotice] = useState('');
  const [note, setNote] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const q = params.get('q') ?? '';
  const cat = params.get('cat') ?? 'all';
  const sortParam = params.get('sort');
  const sort: Sort = (SORTS as readonly string[]).includes(sortParam ?? '') ? (sortParam as Sort) : 'name';

  useEffect(() => {
    let cancelled = false;
    fetch('/api/v1/menu')
      .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(data => { if (!cancelled) { setItems(toViews(data)); setSource({ kind: 'live' }); } })
      .catch(() => { if (!cancelled) { setItems(fallbackViews()); setSource({ kind: 'fallback' }); } });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => { document.title = `Menu · ${RESTAURANT.name} (demo)`; }, []);

  const categories = useMemo(() => Array.from(new Set(items.map(i => i.category))), [items]);
  const results = useMemo(() => applyFilters(items, q, cat, sort), [items, q, cat, sort]);
  const visible = results.slice(0, shown);

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value === '' || value === 'all' || (key === 'sort' && value === 'name')) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
    setShown(PAGE_SIZE);
  };
  const resetFilters = () => { setParams(new URLSearchParams(), { replace: true }); setShown(PAGE_SIZE); };

  const placeOrder = () => {
    if (count === 0 || note.length > 140) return;
    setNotice(`Demo order placed (simulated). Total ${formatINR(paise(total))}. No payment taken.`);
    clear();
    setNote('');
  };

  return (
    <main id="main">
      <h1>Menu</h1>
      {source.kind === 'fallback' && (
        <p>Live menu unavailable. Showing the built-in demo menu; prices may differ.</p>
      )}
      {source.kind === 'loading' && <p>Loading menu…</p>}

      <div className="menu-tools">
        <TextField id="menu-search" label="Search dishes" type="search" value={q} onChange={v => update('q', v)} />
        <div role="group" aria-label="Categories" className="chips">
          <button type="button" aria-pressed={cat === 'all'} onClick={() => update('cat', 'all')}>All</button>
          {categories.map(c => (
            <button key={c} type="button" aria-pressed={cat === c} onClick={() => update('cat', c)}>{c}</button>
          ))}
        </div>
        <label htmlFor="menu-sort">Sort by</label>{' '}
        <select id="menu-sort" value={sort} onChange={e => update('sort', e.target.value)}>
          <option value="name">Name</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
        </select>
      </div>

      <p aria-live="polite">{results.length} {results.length === 1 ? 'dish' : 'dishes'} found</p>

      {results.length === 0 && source.kind !== 'loading' && (
        <section aria-labelledby="empty-title">
          <h2 id="empty-title">No dishes match</h2>
          <p>Try another search or category.</p>
          <Button onClick={resetFilters}>Show all dishes</Button>
        </section>
      )}

      <ul className="menu-grid">
        {visible.map((item, idx) => (
          <li key={item.slug} style={{ ['--i' as string]: Math.min(idx, 12), ['--hue' as string]: DISH_HUES[[...item.slug].reduce((a, c) => a + c.charCodeAt(0), 0) % DISH_HUES.length] }}>
            {item.hasPhoto ? null : <DishImage slug={item.slug} />}
            <strong>{item.name}</strong> <span className="meta">({item.veg ? 'veg' : 'non-veg'}), {formatINR(paise(item.pricePaise))}.</span>{' '}
            <span className="desc">{item.description}</span>{' '}
            {item.soldOut ? (
              <span>Sold out</span>
            ) : item.configurable ? (
              <Link to={`/menu/${item.slug}`} aria-label={`Choose options for ${item.name}`}>Choose options</Link>
            ) : (
              <Button onClick={() => addLine({ slug: item.slug, name: item.name, unitPaise: item.pricePaise, qty: 1, detail: '' })} aria-label={`Add ${item.name}`}>Add</Button>
            )}
          </li>
        ))}
      </ul>
      {shown < results.length && (
        <Button onClick={() => setShown(s => s + PAGE_SIZE)}>Show more ({results.length - shown} left)</Button>
      )}

      <section aria-labelledby="summary" className="bill">
        <h2 id="summary">Order summary</h2>
        <p>Subtotal: {formatINR(paise(subtotal))}</p>
        <p>Tax ({RESTAURANT.taxPercent}%, demo): {formatINR(paise(tax))}</p>
        <p className="bill-total">Total: {formatINR(paise(total))}</p>
        <TextField
          id="kitchen-note"
          label="Note for kitchen (optional)"
          value={note}
          onChange={setNote}
          maxLength={140}
          hint="Notes do not guarantee allergen-free preparation. Tell staff about allergies directly."
        />
        <Button onClick={placeOrder} disabled={count === 0 || note.length > 140}>
          Place simulated order
        </Button>{' '}
        <Button onClick={() => setConfirmClear(true)} disabled={count === 0}>
          Clear cart
        </Button>
        <ConfirmDialog
          open={confirmClear}
          title="Clear cart?"
          consequence="All items will be removed from your cart. This cannot be undone."
          confirmLabel="Clear cart"
          onCancel={() => setConfirmClear(false)}
          onConfirm={() => {
            clear();
            setConfirmClear(false);
            setNotice('Cart cleared.');
          }}
        />
        <Toast message={notice} />
      </section>
    </main>
  );
}
