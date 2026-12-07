import { test, expect } from '@playwright/test';
import { DEFAULT_VIEW, FOV_MAX, FOV_MIN, PITCH_MAX, clampView, dragView, stepView, toViewKey, wrapYaw } from '../../src/scene/camera';

test('72 left steps of 5 degrees make one full rotation', () => {
  let v = { ...DEFAULT_VIEW };
  for (let i = 0; i < 72; i++) v = stepView(v, 'ArrowLeft');
  expect(Math.abs(wrapYaw(v.yaw))).toBeLessThan(1e-9);
});
test('pitch never flips past the limit however far the pointer drags', () => {
  const up = dragView(DEFAULT_VIEW, 0, 100000);
  const down = dragView(DEFAULT_VIEW, 0, -100000);
  expect(up.pitch).toBeCloseTo(PITCH_MAX);
  expect(down.pitch).toBeCloseTo(-PITCH_MAX);
});
test('yaw stays in (-pi, pi] after long drags', () => {
  const v = dragView(DEFAULT_VIEW, 123456, 0);
  expect(v.yaw).toBeLessThanOrEqual(Math.PI);
  expect(v.yaw).toBeGreaterThan(-Math.PI);
});
test('field of view is clamped to 45..80 and reset restores defaults', () => {
  let v = { ...DEFAULT_VIEW };
  for (let i = 0; i < 20; i++) v = stepView(v, 'ZoomIn');
  expect(v.fov).toBe(FOV_MIN);
  for (let i = 0; i < 20; i++) v = stepView(v, 'ZoomOut');
  expect(v.fov).toBe(FOV_MAX);
  expect(stepView(v, 'Reset')).toEqual(DEFAULT_VIEW);
});
test('non-finite values are sanitised', () => {
  expect(clampView({ yaw: NaN, pitch: Infinity, fov: NaN })).toEqual({ yaw: 0, pitch: 0, fov: DEFAULT_VIEW.fov });
});
test('only view keys are mapped; letters used in text fields are not', () => {
  expect(toViewKey('a')).toBeNull();
  expect(toViewKey(' ')).toBeNull();
  expect(toViewKey('ArrowLeft')).toBe('ArrowLeft');
});
