import { test, expect } from '@playwright/test';
import * as THREE from 'three';
import { validateRecipe, MAX_PARTS, type Recipe } from '../../src/scene/food/recipe';
import { createMaterialCache } from '../../src/scene/food/materials';
import { buildDish, DISH_DIAMETER, DISH_MAX_HEIGHT } from '../../src/scene/food/factory';
import { createFoodStage } from '../../src/scene/food/stage';

const lopsided: Recipe = {
  slug: 'test-dish', family: 'test',
  parts: [
    { kind: 'cylinder', size: [0.3, 0.3, 0.05], material: 'dough', position: [1, 5, -2] }, // deliberately off-centre
    { kind: 'sphere', size: [0.1], material: 'cheese', position: [1.2, 5.1, -2], scale: [1, 0.5, 1] },
  ],
};
const tall: Recipe = { slug: 'tall', family: 'test', parts: [{ kind: 'cylinder', size: [0.05, 0.05, 1.5], material: 'glass' }] };

test('valid recipe passes; bad kind, size arity, material, scale, count and slug are all reported', () => {
  expect(validateRecipe(lopsided)).toEqual([]);
  const bad: Recipe = { slug: 'Bad Slug', family: '', parts: [
    { kind: 'blob' as never, size: [1], material: 'dough' },
    { kind: 'sphere', size: [1, 2], material: 'dough' },
    { kind: 'sphere', size: [0.1], material: 'unobtainium' as never },
    { kind: 'sphere', size: [0.1], material: 'dough', scale: [0, 1, 1] },
    { kind: 'sphere', size: [NaN], material: 'dough' },
  ] };
  const errs = validateRecipe(bad).join('|');
  for (const s of ['slug', 'family', 'part 0: unknown kind', 'part 1: size', 'part 2: unknown material', 'part 3: scale', 'part 4: size']) expect(errs).toContain(s);
  expect(validateRecipe({ slug: 'many', family: 'f', parts: Array(MAX_PARTS + 1).fill({ kind: 'sphere', size: [0.1], material: 'dough' }) })).toContain(`too many parts (max ${MAX_PARTS})`);
  expect(validateRecipe({ slug: 'none', family: 'f', parts: [] })).toEqual(['parts must be a non-empty array']);
});

test('dish is centred on X/Z, sits on y=0 and fits the standard footprint', () => {
  const mats = createMaterialCache(THREE);
  const d = buildDish(THREE, lopsided, mats);
  const size = d.bounds.getSize(new THREE.Vector3());
  const c = d.bounds.getCenter(new THREE.Vector3());
  expect(c.x).toBeCloseTo(0, 5);
  expect(c.z).toBeCloseTo(0, 5);
  expect(d.bounds.min.y).toBeCloseTo(0, 5);
  expect(Math.max(size.x, size.z)).toBeLessThanOrEqual(DISH_DIAMETER + 1e-6);
  expect(d.triangles).toBeGreaterThan(0);
  d.dispose();
});

test('a tall model is capped by height instead of the footprint', () => {
  const mats = createMaterialCache(THREE);
  const d = buildDish(THREE, tall, mats);
  expect(d.bounds.getSize(new THREE.Vector3()).y).toBeLessThanOrEqual(DISH_MAX_HEIGHT + 1e-6);
  d.dispose();
});

test('low detail has fewer triangles than normal for the same recipe', () => {
  const mats = createMaterialCache(THREE);
  const lo = buildDish(THREE, lopsided, mats, 'low'), hi = buildDish(THREE, lopsided, mats, 'normal');
  expect(lo.triangles).toBeLessThan(hi.triangles);
  lo.dispose(); hi.dispose();
});

test('materials are shared by palette key and released when the last dish goes', () => {
  const mats = createMaterialCache(THREE);
  const a = buildDish(THREE, lopsided, mats), b = buildDish(THREE, lopsided, mats);
  expect(mats.liveCount()).toBe(2); // dough + cheese, not 4
  const matOf = (d: typeof a) => (d.group.children[0].children[0] as THREE.Mesh).material;
  expect(matOf(a)).toBe(matOf(b));
  let disposed = 0;
  (matOf(a) as THREE.Material).addEventListener('dispose', () => disposed++);
  a.dispose();
  expect(mats.liveCount()).toBe(2); // b still uses them
  expect(disposed).toBe(0);
  b.dispose();
  expect(mats.liveCount()).toBe(0);
  expect(disposed).toBe(1);
});

test('dish dispose is idempotent and frees its geometry', () => {
  const mats = createMaterialCache(THREE);
  const d = buildDish(THREE, lopsided, mats);
  const geo = (d.group.children[0].children[0] as THREE.Mesh).geometry;
  let n = 0; geo.addEventListener('dispose', () => n++);
  d.dispose(); d.dispose();
  expect(n).toBe(1);
  expect(mats.liveCount()).toBe(0);
});

test('invalid recipe throws and leaks nothing', () => {
  const mats = createMaterialCache(THREE);
  expect(() => buildDish(THREE, { ...lopsided, parts: [{ kind: 'sphere', size: [9], material: 'dough' }] }, mats)).toThrow(/invalid recipe/);
  expect(mats.liveCount()).toBe(0);
});

test('stage holds one active dish; swapping disposes the old one; a bad recipe keeps the old one', () => {
  const mats = createMaterialCache(THREE);
  const stage = createFoodStage(THREE, mats);
  const first = stage.show(lopsided);
  expect(stage.active()).toBe(first);
  const holder = stage.group.getObjectByName('dish-holder')!;
  expect(holder.children.length).toBe(1);
  let geoFreed = 0;
  (first.group.children[0].children[0] as THREE.Mesh).geometry.addEventListener('dispose', () => geoFreed++);
  const second = stage.show(tall);
  expect(holder.children.length).toBe(1);
  expect(holder.children[0]).toBe(second.group);
  expect(geoFreed).toBe(1);
  expect(() => stage.show({ slug: 'x', family: 'f', parts: [] })).toThrow();
  expect(stage.active()).toBe(second);
  expect(holder.children[0]).toBe(second.group);
});

test('rotating spins the dish, not the plate; the plate top is at y=0', () => {
  const stage = createFoodStage(THREE);
  stage.show(lopsided);
  stage.rotate(0.5);
  expect(stage.group.getObjectByName('dish-holder')!.rotation.y).toBeCloseTo(0.5);
  expect(stage.group.getObjectByName('plate')!.rotation.y).toBe(0);
  const plateTop = new THREE.Box3().setFromObject(stage.group.getObjectByName('plate')!).max.y;
  expect(plateTop).toBeCloseTo(0, 5);
  stage.dispose();
});

test('stage dispose frees everything and cannot show again', () => {
  const mats = createMaterialCache(THREE);
  const stage = createFoodStage(THREE, mats);
  stage.show(lopsided);
  stage.dispose(); stage.dispose();
  expect(mats.liveCount()).toBe(0);
  expect(stage.active()).toBeNull();
  expect(() => stage.show(lopsided)).toThrow('stage disposed');
});

test('glass and drink are the only transparent materials and do not write depth', () => {
  const mats = createMaterialCache(THREE);
  for (const k of ['glass', 'drink'] as const) { const m = mats.acquire(k) as THREE.MeshStandardMaterial; expect(m.transparent).toBe(true); expect(m.depthWrite).toBe(false); }
  const opaque = mats.acquire('dough') as THREE.MeshStandardMaterial;
  expect(opaque.transparent).toBe(false);
  mats.disposeAll();
});
