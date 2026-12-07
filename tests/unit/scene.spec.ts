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
