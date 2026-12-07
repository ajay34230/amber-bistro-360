import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../cart';
import { formatINR, paise } from '../domain/money';
import { useMenuItems } from './useMenuItems';

// Holographic digital menu shown inside the 3D tour. It uses the same menu data and the same cart as the standard menu.
// Items with options send you to the item page, so a price never differs between 2D and 3D.
const HUES = [28, 8, 140, 330, 200, 48];
export function HoloMenu() {
  const { addLine, count } = useCart();
  const { items, loading, fallback } = useMenuItems();
  const [cat, setCat] = useState('all');
  const [open, setOpen] = useState(true);
  const [added, setAdded] = useState('');
  const categories = useMemo(() => Array.from(new Set(items.map(i => i.category))), [items]);
  const shown = useMemo(() => items.filter(i => cat === 'all' || i.category === cat), [items, cat]);
  const hue = (c: string) => HUES[Math.max(0, categories.indexOf(c)) % HUES.length];

  return (
    <section className="holo holo-menu" aria-label="Digital menu">
      <div className="holo-head">
        <h2>Digital Menu</h2>
        <button type="button" className="holo-toggle" aria-expanded={open} onClick={() => setOpen(o => !o)}>{open ? 'Hide digital menu' : 'Show digital menu'}</button>
      </div>
      {open && (
        <>
          {loading && <p className="holo-note">Loading menu…</p>}
          {fallback && <p className="holo-note">Live menu unavailable. Showing demo copy.</p>}
          <div role="group" aria-label="Menu categories" className="holo-tabs">
            {['all', ...categories].map(c => (
              <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}>{c === 'all' ? 'All' : c}</button>
            ))}
          </div>
          <ul className="holo-items">
            {shown.slice(0, 12).map(it => (
              <li key={it.slug} style={{ ['--hue' as string]: hue(it.category) }}>
                <span className="holo-plate" aria-hidden="true" />
                <span className="holo-name">{it.name}</span>
                <span className="holo-price">{formatINR(paise(it.pricePaise))}</span>
                {it.soldOut ? <span className="holo-sold">Sold out</span>
                  : it.configurable ? <Link className="holo-add" to={`/menu/${it.slug}`} aria-label={`Choose options for ${it.name}`}>+</Link>
                  : <button type="button" className="holo-add" aria-label={`Add ${it.name}`}
                      onClick={() => { addLine({ slug: it.slug, name: it.name, unitPaise: it.pricePaise, qty: 1, detail: '' }); setAdded(`${it.name} added to your order`); }}>+</button>}
              </li>
            ))}
          </ul>
          <p className="holo-note" aria-live="polite">{added}</p>
          <Link to="/cart" className="holo-cta">Order now ({count})</Link>
        </>
      )}
    </section>
  );
}
