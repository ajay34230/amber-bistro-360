import { useMemo, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useCart } from '../cart';
import { formatINR, paise } from '../domain/money';
import { useMenuItems } from './useMenuItems';
import { HoloDish } from './HoloDish';
import { DishImage } from './DishImage';
import { hasRecipe } from '../scene/food/recipes';

// Holographic digital menu shown inside the 3D tour. It uses the same menu data and the same cart as the standard menu.
// Items with options send you to the item page, so a price never differs between 2D and 3D.
const HUES = [28, 8, 140, 330, 200, 48];
export interface HoloAnchor { x: number; y: number; distance: number; visible: boolean }
/** anchor: screen position of the dish projector in the 3D view (null on narrow screens, where the viewer stays in the panel flow). onInspect fires when a dish is opened. */
export function HoloMenu({ anchor = null, onInspect }: { anchor?: HoloAnchor | null; onInspect?: () => void } = {}) {
  const { addLine, count } = useCart();
  const { items, loading, fallback } = useMenuItems();
  const [cat, setCat] = useState('all');
  const [open, setOpen] = useState(true);
  const [added, setAdded] = useState('');
  const [inspect, setInspect] = useState<string | null>(null);
  const inspected = items.find(i => i.slug === inspect) ?? null;
  const addItem = (it: (typeof items)[number]) => { addLine({ slug: it.slug, name: it.name, unitPaise: it.pricePaise, qty: 1, detail: '' }); setAdded(`${it.name} added to your order`); };
  const categories = useMemo(() => Array.from(new Set(items.map(i => i.category))), [items]);
  const shown = useMemo(() => items.filter(i => cat === 'all' || i.category === cat), [items, cat]);
  const hue = (c: string) => HUES[Math.max(0, categories.indexOf(c)) % HUES.length];

  // The hologram floats in the middle of the 3D view (portal target in the tour), not inside the narrow list panel.
  const slot = typeof document !== 'undefined' ? document.getElementById(anchor !== null ? 'tour-world' : 'tour-center') : null;
  const viewer = inspected && slot ? createPortal(
            <div className={`holo holo-viewer${anchor?.visible ? ' in-world' : ''}`} style={anchor ? anchorStyle(anchor) : undefined} role="group" aria-label={`Hologram: ${inspected.name}`}>
              <span className="hud-corner tl" aria-hidden="true" /><span className="hud-corner tr" aria-hidden="true" /><span className="hud-corner bl" aria-hidden="true" /><span className="hud-corner br" aria-hidden="true" />
              <HoloDish slug={inspected.slug} label={inspected.name} />
              <div className="holo-readout">
                <strong>{inspected.name}</strong>
                <span>{inspected.veg ? 'VEG' : 'NON-VEG'} · {formatINR(paise(inspected.pricePaise))}</span>
                <span className="holo-desc">{inspected.description}</span>
              </div>
              <div className="holo-actions">
                {inspected.soldOut ? <span className="holo-sold">Sold out</span>
                  : inspected.configurable ? <Link className="holo-cta-sm" to={`/menu/${inspected.slug}`}>Choose options</Link>
                  : <button type="button" className="holo-cta-sm" aria-label={`Order ${inspected.name}`} onClick={() => addItem(inspected)}>Order</button>}
                <button type="button" onClick={() => setInspect(null)}>Close hologram</button>
              </div>
              <div className="holo-machine" aria-hidden="true"><span className="holo-lens" /></div>
            </div>,
    slot) : null;

  return (
    <section className="holo holo-menu" aria-label="Digital menu">
      <div className="holo-head">
        <h2>Digital Menu</h2>
        <button type="button" className="holo-toggle" aria-expanded={open} onClick={() => setOpen(o => !o)}>{open ? 'Hide digital menu' : 'Show digital menu'}</button>
      </div>
      {viewer}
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
                {hasRecipe(it.slug)
                  ? <button type="button" className="holo-plate" aria-label={`Inspect ${it.name} in 3D`} aria-pressed={inspect === it.slug} onClick={() => { setInspect(it.slug); onInspect?.(); }}><DishImage slug={it.slug} size="thumb" /></button>
                  : <span className="holo-plate" aria-hidden="true" />}
                <span className="holo-name">{it.name}</span>
                <span className="holo-price">{formatINR(paise(it.pricePaise))}</span>
                {it.soldOut ? <span className="holo-sold">Sold out</span>
                  : it.configurable ? <Link className="holo-add" to={`/menu/${it.slug}`} aria-label={`Choose options for ${it.name}`}>+</Link>
                  : <button type="button" className="holo-add" aria-label={`Add ${it.name}`}
                      onClick={() => addItem(it)}>+</button>}
              </li>
            ))}
          </ul>
          <p className="holo-note" aria-live="polite">{added}</p>
          <Link to="/cart" className="holo-cta">Order now ({count})</Link>
        </>
      )}
      <div className="holo-machine" aria-hidden="true"><span className="holo-lens" /></div>
    </section>
  );
}

// World-anchored viewer: bottom centre sits on the projector's screen position and scales with distance, so the hologram stays put in the room.
// When the projector is out of view the viewer centres in the picture so it is never lost.
function anchorStyle(a: HoloAnchor): CSSProperties {
  if (!a.visible) return { left: '50%', top: '50%', transform: 'translate(-50%, -50%)' };
  const s = Math.min(1.05, Math.max(0.5, 4.2 / Math.max(a.distance, 0.1)));
  return { left: a.x, top: a.y, transform: `translate(-50%, -100%) scale(${s.toFixed(3)})`, transformOrigin: '50% 100%' };
}
