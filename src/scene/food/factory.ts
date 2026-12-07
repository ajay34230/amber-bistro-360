// Food factory (D21): builds one dish from a recipe, fits it to a standard footprint, and owns its disposal.
import type * as T from 'three';
import type { MaterialCache } from './materials';
import { validateRecipe, type MaterialKey, type Recipe, type RecipePart } from './recipe';

/** Every dish is scaled so its widest horizontal extent fits this diameter (m) and sits on the plate at y=0. */
export const DISH_DIAMETER = 0.5;
export const DISH_MAX_HEIGHT = 0.4;

export type DishDetail = 'low' | 'normal';
export interface Dish {
  slug: string;
  group: T.Group;
  /** bounds after fitting, in the dish group's local space */
  bounds: T.Box3;
  triangles: number;
  dispose: () => void;
}

const segs = (detail: DishDetail) => (detail === 'low' ? { r: 10, t: 6 } : { r: 24, t: 12 });

function partGeometry(THREE: typeof T, p: RecipePart, detail: DishDetail): T.BufferGeometry {
  const s = segs(detail);
  const [a, b, c] = p.size;
  switch (p.kind) {
    case 'cylinder': return new THREE.CylinderGeometry(a, b, c, s.r);
    // Small garnish spheres (herbs, spice, sauce dots) need far fewer segments to read as round at this size.
    case 'sphere': return a < 0.05 ? new THREE.SphereGeometry(a, Math.max(8, s.r / 2), Math.max(5, s.r / 4)) : new THREE.SphereGeometry(a, s.r, Math.max(6, s.r / 2));
    case 'torus': return new THREE.TorusGeometry(a, b, s.t, s.r);
    case 'cone': return new THREE.ConeGeometry(a, b, s.r);
    case 'box': return new THREE.BoxGeometry(a, b, c);
  }
}

const countTriangles = (g: T.BufferGeometry) => (g.index ? g.index.count : g.getAttribute('position').count) / 3;

/** Throws for an invalid recipe so a bad model is never half-built. */
export function buildDish(THREE: typeof T, recipe: Recipe, materials: MaterialCache, detail: DishDetail = 'normal'): Dish {
  const errs = validateRecipe(recipe);
  if (errs.length) throw new Error(`invalid recipe "${recipe?.slug}": ${errs.join('; ')}`);

  const group = new THREE.Group();
  group.name = `dish-${recipe.slug}`;
  const inner = new THREE.Group(); // recipe space; fitted (scaled/centred) as a whole
  group.add(inner);
  const geometries: T.BufferGeometry[] = [];
  const used: MaterialKey[] = [];
  let triangles = 0;
  try {
    for (const p of recipe.parts) {
      const g = partGeometry(THREE, p, detail);
      geometries.push(g);
      const mat = materials.acquire(p.material);
      used.push(p.material);
      const mesh = new THREE.Mesh(g, mat);
      if (p.position) mesh.position.set(...p.position);
      if (p.rotation) mesh.rotation.set(...p.rotation);
      if (p.scale) mesh.scale.set(...p.scale);
      inner.add(mesh);
      triangles += countTriangles(g);
    }
  } catch (e) {
    geometries.forEach(g => g.dispose());
    used.forEach(k => materials.release(k));
    throw e;
  }
  fitToPlate(THREE, group, inner);
  const bounds = new THREE.Box3().setFromObject(group);
  let disposed = false;
  return {
    slug: recipe.slug, group, bounds, triangles,
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      geometries.forEach(g => g.dispose());
      used.forEach(k => materials.release(k));
    },
  };
}

/** Centre on X/Z, put the lowest point on y=0, scale uniformly to the standard footprint (never enlarge past the height cap). */
export function fitToPlate(THREE: typeof T, group: T.Group, inner: T.Group): void {
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  if (box.isEmpty()) return;
  const size = box.getSize(new THREE.Vector3());
  const width = Math.max(size.x, size.z, 1e-6);
  const k = Math.min(DISH_DIAMETER / width, DISH_MAX_HEIGHT / Math.max(size.y, 1e-6));
  const c = box.getCenter(new THREE.Vector3());
  inner.position.set(-c.x * k, -box.min.y * k, -c.z * k);
  inner.scale.setScalar(k);
  group.updateMatrixWorld(true);
}
