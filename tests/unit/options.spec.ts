import { test, expect } from '@playwright/test';
import { checkSelection, unitPricePaise, NOTE_MAX, type OptionItem } from '../../src/domain/options';

const dosa: OptionItem = {
  pricePaise: 18000, orderable: true, soldOut: false,
  variants: [{ name: 'Regular', pricePaise: 0 }, { name: 'Large', pricePaise: 5000 }],
  modifierGroups: [{ name: 'Extra chutney', minSelect: 0, maxSelect: 2, options: [
    { name: 'Coconut', pricePaise: 2000 }, { name: 'Mint', pricePaise: 2000 }, { name: 'Tamarind', pricePaise: 0 },
  ] }],
};
const base = { variant: 'Large', mods: {}, qty: 1, note: '' };

test('a required variant must be chosen', () => {
  const r = checkSelection(dosa, { ...base, variant: null });
  expect(r.ok).toBe(false);
  expect(r.errors.variant).toBeTruthy();
  expect(checkSelection(dosa, base).ok).toBe(true);
});

test('an unknown variant (tampered value) is rejected', () => {
  const r = checkSelection(dosa, { ...base, variant: 'Jumbo' });
  expect(r.ok).toBe(false);
  expect(r.errors.variant).toBeTruthy();
});

test('modifier max is enforced', () => {
  const r = checkSelection(dosa, { ...base, mods: { 'Extra chutney': ['Coconut', 'Mint', 'Tamarind'] } });
  expect(r.ok).toBe(false);
  expect(r.errors['Extra chutney']).toContain('at most 2');
});

test('modifier min is enforced', () => {
  const item: OptionItem = { ...dosa, modifierGroups: [{ ...dosa.modifierGroups[0], minSelect: 1 }] };
  const r = checkSelection(item, base);
  expect(r.ok).toBe(false);
  expect(r.errors['Extra chutney']).toContain('at least 1');
});

test('unknown modifier option and duplicate choices are rejected', () => {
  expect(checkSelection(dosa, { ...base, mods: { 'Extra chutney': ['Cheese'] } }).errors['Extra chutney']).toContain('Unknown');
  expect(checkSelection(dosa, { ...base, mods: { 'Extra chutney': ['Mint', 'Mint'] } }).errors['Extra chutney']).toContain('duplicate');
});

test('sold-out and unorderable items are rejected', () => {
  expect(checkSelection({ ...dosa, soldOut: true }, base).errors.item).toContain('sold out');
  expect(checkSelection({ ...dosa, orderable: false }, base).ok).toBe(false);
});

test('quantity outside 1 to 99 and notes over the limit are rejected', () => {
  expect(checkSelection(dosa, { ...base, qty: 0 }).errors.qty).toBeTruthy();
  expect(checkSelection(dosa, { ...base, qty: 100 }).errors.qty).toBeTruthy();
  expect(checkSelection(dosa, { ...base, note: 'x'.repeat(NOTE_MAX + 1) }).errors.note).toBeTruthy();
  expect(checkSelection(dosa, { ...base, note: 'x'.repeat(NOTE_MAX) }).ok).toBe(true);
});

test('price is base plus variant plus chosen option deltas, in integer paise', () => {
  const sel = { ...base, mods: { 'Extra chutney': ['Coconut', 'Tamarind'] } };
  expect(unitPricePaise(dosa, sel)).toBe(18000 + 5000 + 2000 + 0);
  expect(Number.isInteger(unitPricePaise(dosa, sel))).toBe(true);
  expect(checkSelection(dosa, sel).unitPaise).toBe(25000);
});

test('detail string differs when options or notes differ (line identity)', () => {
  const a = checkSelection(dosa, base).detail;
  const b = checkSelection(dosa, { ...base, note: 'extra spicy' }).detail;
  const c = checkSelection(dosa, { ...base, variant: 'Regular' }).detail;
  expect(new Set([a, b, c]).size).toBe(3);
});
