import { test, expect } from '@playwright/test';
import { qualityFor } from '../../src/scene/quality';

test('low quality is cheap regardless of device pixel ratio', () => {
  expect(qualityFor('low', 3)).toEqual({ pixelRatio: 1, antialias: false, shadows: false });
});
test('pixel ratio is capped per level', () => {
  expect(qualityFor('medium', 3).pixelRatio).toBe(1.5);
  expect(qualityFor('high', 3).pixelRatio).toBe(2);
  expect(qualityFor('high', 1).pixelRatio).toBe(1);
});
test('invalid device pixel ratio falls back to 1', () => {
  expect(qualityFor('high', NaN).pixelRatio).toBe(1);
  expect(qualityFor('high', 0).pixelRatio).toBe(1);
});

import { loadQuality, QUALITY_KEY } from '../../src/scene/quality';
const store = (v: string | null) => ({ getItem: (k: string) => (k === QUALITY_KEY ? v : null) });
test('saved quality is restored; junk, missing or failing storage falls back to medium', () => {
  expect(loadQuality(store('low'))).toBe('low');
  expect(loadQuality(store('high'))).toBe('high');
  expect(loadQuality(store('ultra'))).toBe('medium');
  expect(loadQuality(store(null))).toBe('medium');
  expect(loadQuality(null)).toBe('medium');
  expect(loadQuality({ getItem: () => { throw new Error('denied'); } })).toBe('medium');
});
