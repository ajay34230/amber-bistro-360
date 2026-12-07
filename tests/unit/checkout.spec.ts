import { test, expect } from '@playwright/test';
import { parseDetail, toQuoteLines, pickupSlots } from '../../src/domain/checkout';
import { normalizePhone } from '../../src/domain/phone';

test('parseDetail reads variant and modifier groups, and ignores the note', () => {
  expect(parseDetail('v=Large;m=Extra chutney=Coconut+Mint;n=no onion; please')).toEqual({ variant: 'Large', mods: { 'Extra chutney': ['Coconut', 'Mint'] } });
  expect(parseDetail('v=;m=;n=')).toEqual({ variant: null, mods: {} });
  expect(parseDetail('v=Regular;m=Cheese=Extra;Sauce=Mayo+Mint;n=')).toEqual({ variant: 'Regular', mods: { Cheese: ['Extra'], Sauce: ['Mayo', 'Mint'] } });
  expect(parseDetail('v=;m=Sauce=;n=')).toEqual({ variant: null, mods: {} });
});

test('toQuoteLines sends choices only: no prices, names or notes', () => {
  const out = toQuoteLines([{ slug: 'dosa', name: 'Masala dosa', unitPaise: 18000, qty: 2, detail: 'v=Large;m=Extra chutney=Coconut;n=hot' }]);
  expect(out).toEqual([{ slug: 'dosa', variant: 'Large', mods: { 'Extra chutney': ['Coconut'] }, qty: 2 }]);
});

test('normalizePhone accepts Indian mobiles in common formats and rejects the rest', () => {
  expect(normalizePhone('+91 98765 43210')).toBe('+919876543210');
  expect(normalizePhone('98765-43210')).toBe('+919876543210');
  expect(normalizePhone('09876543210')).toBe('+919876543210');
  expect(normalizePhone('12345')).toBeNull();
  expect(normalizePhone('5876543210')).toBeNull();
  expect(normalizePhone('')).toBeNull();
});

test('pickupSlots: 15-minute grid, at least 15 minutes ahead, only inside opening hours', () => {
  const noon = new Date('2026-12-07T06:30:00Z'); // 12:00 IST
  expect(pickupSlots(noon, '11:00', '23:00', 'Asia/Kolkata', 4)).toEqual([
    '2026-12-07T06:45:00.000Z', '2026-12-07T07:00:00.000Z', '2026-12-07T07:15:00.000Z', '2026-12-07T07:30:00.000Z']);
  expect(pickupSlots(new Date('2026-12-07T06:31:00Z'), '11:00', '23:00', 'Asia/Kolkata', 1)).toEqual(['2026-12-07T07:00:00.000Z']);
  // 22:30 IST: only 22:45 is left before closing at 23:00
  expect(pickupSlots(new Date('2026-12-07T17:00:00Z'), '11:00', '23:00', 'Asia/Kolkata', 6)).toEqual(['2026-12-07T17:15:00.000Z']);
  // 05:00 IST: first slot is at opening, 11:00 IST
  expect(pickupSlots(new Date('2026-12-06T23:30:00Z'), '11:00', '23:00', 'Asia/Kolkata', 1)).toEqual(['2026-12-07T05:30:00.000Z']);
});
