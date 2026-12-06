// Item configuration rules (D10). Pure functions so the server can reuse them when it prices orders (D12).
export interface OptionItem {
  pricePaise: number;
  variants: { name: string; pricePaise: number }[];
  modifierGroups: { name: string; minSelect: number; maxSelect: number; options: { name: string; pricePaise: number }[] }[];
  orderable: boolean;
  soldOut: boolean;
}
export interface Selection {
  variant: string | null;
  mods: Record<string, string[]>; // group name -> chosen option names
  qty: number;
  note: string;
}
export interface Checked { ok: boolean; errors: Record<string, string>; unitPaise: number; detail: string }

export const NOTE_MAX = 140;

export function checkSelection(item: OptionItem, sel: Selection): Checked {
  const errors: Record<string, string> = {};
  if (item.soldOut || !item.orderable) errors.item = 'This item is sold out right now.';
  if (item.variants.length > 0) {
    const v = item.variants.find(x => x.name === sel.variant);
    if (!v) errors.variant = 'Choose one size or variant.';
  }
  for (const g of item.modifierGroups) {
    const chosen = sel.mods[g.name] ?? [];
    const valid = new Set(g.options.map(o => o.name));
    if (chosen.some(c => !valid.has(c))) errors[g.name] = `Unknown option in ${g.name}.`;
    else if (new Set(chosen).size !== chosen.length) errors[g.name] = `Remove duplicate choices in ${g.name}.`;
    else if (chosen.length < g.minSelect) errors[g.name] = `Choose at least ${g.minSelect} in ${g.name}.`;
    else if (chosen.length > g.maxSelect) errors[g.name] = `Choose at most ${g.maxSelect} in ${g.name}.`;
  }
  if (!Number.isInteger(sel.qty) || sel.qty < 1 || sel.qty > 99) errors.qty = 'Quantity must be 1 to 99.';
  if (sel.note.length > NOTE_MAX) errors.note = `Notes must be ${NOTE_MAX} characters or fewer.`;

  const unitPaise = Object.keys(errors).length ? 0 : unitPricePaise(item, sel);
  const mods = Object.keys(sel.mods).sort().map(g => `${g}=${[...(sel.mods[g] ?? [])].sort().join('+')}`).join(';');
  const detail = `v=${sel.variant ?? ''};m=${mods};n=${sel.note.trim()}`;
  return { ok: Object.keys(errors).length === 0, errors, unitPaise, detail };
}

export function unitPricePaise(item: OptionItem, sel: Selection): number {
  let total = item.pricePaise;
  const v = item.variants.find(x => x.name === sel.variant);
  if (v) total += v.pricePaise;
  for (const g of item.modifierGroups) {
    for (const name of sel.mods[g.name] ?? []) {
      const o = g.options.find(x => x.name === name);
      if (o) total += o.pricePaise;
    }
  }
  return total;
}
