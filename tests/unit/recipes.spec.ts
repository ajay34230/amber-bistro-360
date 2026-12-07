import { test, expect } from '@playwright/test';
import * as THREE from 'three';
import { RECIPES, hasRecipe } from '../../src/scene/food/recipes';
import { validateRecipe } from '../../src/scene/food/recipe';
import { createMaterialCache } from '../../src/scene/food/materials';
import { buildDish, DISH_DIAMETER } from '../../src/scene/food/factory';
import { holoize } from '../../src/scene/food/holo';

const DEMO_SLUGS = ['pizza', 'burger', 'paneer', 'biryani', 'dosa', 'pasta', 'cake', 'coffee'];

test('every demo menu item has a valid recipe keyed by its slug', () => {
  expect(Object.keys(RECIPES).sort()).toEqual([...DEMO_SLUGS].sort());
  for (const [key, r] of Object.entries(RECIPES)) { expect(r.slug).toBe(key); expect(validateRecipe(r), key).toEqual([]); expect(hasRecipe(key)).toBe(true); }
  expect(hasRecipe('constructor')).toBe(false);
  expect(hasRecipe('unknown-dish')).toBe(false);
});

test('each dish fits the standard footprint, sits on the plate and stays light', () => {
  const mats = createMaterialCache(THREE);
  for (const r of Object.values(RECIPES)) {
    const d = buildDish(THREE, r, mats);
    const size = d.bounds.getSize(new THREE.Vector3());
    expect(Math.max(size.x, size.z), r.slug).toBeLessThanOrEqual(DISH_DIAMETER + 1e-6);
    expect(d.bounds.min.y, r.slug).toBeCloseTo(0, 5);
    expect(d.triangles, r.slug).toBeLessThan(6000); // per-dish budget: one dish is shown at a time (pizza measured 4080 at normal detail)
    d.dispose();
  }
  expect(mats.liveCount()).toBe(0);
});

test('holoize swaps in shader materials per colour, adds edge lines, and frees only what it owns', () => {
  const mats = createMaterialCache(THREE);
  const dish = buildDish(THREE, RECIPES.burger, mats);
  const meshes: THREE.Mesh[] = [];
  dish.group.traverse(o => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  const holo = holoize(THREE, dish);
  expect(meshes.every(m => (m.material as THREE.ShaderMaterial).isShaderMaterial)).toBe(true);
  expect(holo.materials).toBeGreaterThan(1);
  expect(holo.materials).toBeLessThan(meshes.length);          // shared by colour, not one per mesh
  expect(meshes.every(m => m.children.some(c => (c as THREE.LineSegments).isLineSegments))).toBe(true);
  holo.update(1.5);
  expect((meshes[0].material as THREE.ShaderMaterial).uniforms.uTime.value).toBe(1.5);
  let freed = 0;
  (meshes[0].material as THREE.ShaderMaterial).addEventListener('dispose', () => freed++);
  holo.dispose(); holo.dispose();
  expect(freed).toBe(1);
  expect(mats.liveCount()).toBeGreaterThan(0);                  // the dish still owns its palette materials
  dish.dispose();
  expect(mats.liveCount()).toBe(0);
});

test('reduced motion turns the shader animation off', () => {
  const mats = createMaterialCache(THREE);
  const dish = buildDish(THREE, RECIPES.pizza, mats);
  const holo = holoize(THREE, dish, { motion: false });
  let m: THREE.ShaderMaterial | null = null;
  dish.group.traverse(o => { if (!m && (o as THREE.Mesh).isMesh) m = (o as THREE.Mesh).material as THREE.ShaderMaterial; });
  expect(m!.uniforms.uMotion.value).toBe(0);
  holo.dispose(); dish.dispose();
});
