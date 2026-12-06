import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useCart } from '../cart';
import { MENU } from '../data/menu';
import { Button } from '../design/Button';
import { TextField } from '../design/TextField';
import { checkSelection, NOTE_MAX, type OptionItem, type Selection } from '../domain/options';
import { formatINR, paise } from '../domain/money';

// P04 item detail. Validates variant/modifier rules before adding; sold-out and invalid selections are rejected.
interface ApiItem extends OptionItem {
  slug: string; name: string; description: string; veg: boolean;
  nutritionText: string | null; allergenText: string | null;
}

async function loadItem(slug: string): Promise<ApiItem | null> {
  try {
    const r = await fetch('/api/v1/menu');
    if (!r.ok) throw new Error(String(r.status));
    const data = await r.json();
    for (const c of data.categories) for (const i of c.items) if (i.slug === slug) return { ...i, orderable: i.orderable, variants: i.variants, modifierGroups: i.modifierGroups };
    return null;
  } catch {
    const m = MENU.find(x => x.id === slug);
    if (!m) return null;
    return {
      slug: m.id, name: m.name, description: m.description, veg: m.veg, pricePaise: m.price * 100,
      variants: [], modifierGroups: [], orderable: true, soldOut: false, nutritionText: null, allergenText: null,
    };
  }
}

export function ItemPage() {
  const { slug = '' } = useParams();
  const { addLine } = useCart();
  const [item, setItem] = useState<ApiItem | null | undefined>(undefined);
  const [variant, setVariant] = useState<string | null>(null);
  const [mods, setMods] = useState<Record<string, string[]>>({});
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [added, setAdded] = useState('');

  useEffect(() => { loadItem(slug).then(setItem); }, [slug]);
  useEffect(() => { if (item) document.title = `${item.name} · Menu · Amber Bistro (demo)`; }, [item]);

  const sel: Selection = useMemo(() => ({ variant, mods, qty, note }), [variant, mods, qty, note]);
  const preview = useMemo(() => (item ? checkSelection(item, sel) : null), [item, sel]);

  if (item === undefined) return <main id="main"><p>Loading item…</p></main>;
  if (item === null) {
    return (
      <main id="main">
        <h1>Item not found</h1>
        <p><Link to="/menu">Back to menu</Link></p>
      </main>
    );
  }

  const toggle = (group: string, option: string, max: number) => {
    setMods(prev => {
      const cur = prev[group] ?? [];
      if (cur.includes(option)) return { ...prev, [group]: cur.filter(x => x !== option) };
      if (cur.length >= max) return prev; // cannot exceed max
      return { ...prev, [group]: [...cur, option] };
    });
  };

  const submit = () => {
    const res = checkSelection(item, sel);
    setErrors(res.errors);
    if (!res.ok) { setAdded(''); return; }
    addLine({ slug: item.slug, name: item.name, unitPaise: res.unitPaise, qty, detail: res.detail });
    setAdded(`Added ${qty} × ${item.name} to your cart.`);
    setErrors({});
  };

  const errorList = Object.entries(errors);

  return (
    <main id="main">
      <h1>{item.name}</h1>
      <p>{item.veg ? 'Vegetarian' : 'Non-vegetarian'}. {item.description}</p>
      <p>Price from {formatINR(paise(item.pricePaise))}</p>
      <section aria-labelledby="info">
        <h2 id="info">Diet, allergens and portion</h2>
        <p>Allergens: {item.allergenText ?? 'Not provided yet. Ask staff about allergies before ordering.'}</p>
        <p>Nutrition: {item.nutritionText ?? 'Not provided yet.'}</p>
        <p>Kitchen cannot guarantee that any dish is free from allergens or traces.</p>
      </section>

      {item.soldOut && <p role="status">Sold out right now. You cannot add this item.</p>}

      {errorList.length > 0 && (
        <section role="alert" aria-labelledby="err-title">
          <h2 id="err-title">Fix these to add the item</h2>
          <ul>{errorList.map(([k, msg]) => <li key={k}>{msg}</li>)}</ul>
        </section>
      )}

      {item.variants.length > 0 && (
        <fieldset disabled={item.soldOut}>
          <legend>Size or variant (required)</legend>
          {item.variants.map(v => (
            <label key={v.name} style={{ display: 'block' }}>
              <input type="radio" name="variant" value={v.name} checked={variant === v.name} onChange={() => setVariant(v.name)} />{' '}
              {v.name} {v.pricePaise > 0 ? `(+${formatINR(paise(v.pricePaise))})` : ''}
            </label>
          ))}
        </fieldset>
      )}

      {item.modifierGroups.map(g => {
        const chosen = mods[g.name] ?? [];
        return (
          <fieldset key={g.name} disabled={item.soldOut}>
            <legend>{g.name} (choose {g.minSelect} to {g.maxSelect})</legend>
            {g.options.map(o => {
              const checked = chosen.includes(o.name);
              const blocked = !checked && chosen.length >= g.maxSelect;
              return (
                <label key={o.name} style={{ display: 'block' }}>
                  <input type="checkbox" checked={checked} disabled={blocked} onChange={() => toggle(g.name, o.name, g.maxSelect)} />{' '}
                  {o.name} {o.pricePaise > 0 ? `(+${formatINR(paise(o.pricePaise))})` : ''}
                </label>
              );
            })}
          </fieldset>
        );
      })}

      <div>
        <Button onClick={() => setQty(q => Math.max(1, q - 1))} aria-label="Decrease quantity" disabled={qty <= 1}>−</Button>
        <label htmlFor="qty" className="sr-only"> Quantity</label>
        <input id="qty" type="number" min={1} max={99} value={qty} readOnly aria-live="polite" style={{ width: '4em' }} />
        <Button onClick={() => setQty(q => Math.min(99, q + 1))} aria-label="Increase quantity" disabled={qty >= 99}>+</Button>
      </div>

      <TextField label="Note for the kitchen (optional)" value={note} onChange={setNote} maxLength={NOTE_MAX}
        error={errors.note} hint="Notes are not guaranteed. Tell staff about allergies directly." />

      <p>Total for this selection: {preview && preview.ok ? formatINR(paise(preview.unitPaise * qty)) : 'Choose options to see the price'}</p>
      <Button onClick={submit} disabled={item.soldOut}>Add to cart</Button>
      {added && <p role="status">{added}</p>}
      <p><Link to="/menu">Back to menu</Link></p>
    </main>
  );
}
