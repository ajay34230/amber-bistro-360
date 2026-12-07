// Food stage (D21): plate, pedestal and ring plus exactly one active dish. Showing a new dish disposes the previous one.
import type * as T from 'three';
import { buildDish, DISH_DIAMETER, type Dish, type DishDetail } from './factory';
import { createMaterialCache, type MaterialCache } from './materials';
import type { Recipe } from './recipe';

export interface FoodStage {
  group: T.Group;
  /** Replaces the active dish. Invalid recipes throw and leave the current dish untouched. */
  show: (recipe: Recipe, detail?: DishDetail) => Dish;
  active: () => Dish | null;
  clear: () => void;
  /** rotate the dish (not the plate) about Y, radians */
  rotate: (dy: number) => void;
  setRotation: (y: number) => void;
  dispose: () => void;
}

export function createFoodStage(THREE: typeof T, materials: MaterialCache = createMaterialCache(THREE)): FoodStage {
  const group = new THREE.Group();
  group.name = 'food-stage';
  const geometries: T.BufferGeometry[] = [];
  const stageMats = (['pedestal', 'ring', 'plate'] as const).map(k => ({ k, m: materials.acquire(k) }));
  const get = (k: string) => stageMats.find(s => s.k === k)!.m;
  const add = (g: T.BufferGeometry, mat: T.Material, y: number, name: string) => {
    geometries.push(g);
    const m = new THREE.Mesh(g, mat);
    m.position.y = y;
    m.name = name;
    group.add(m);
  };
  const R = DISH_DIAMETER / 2;
  add(new THREE.CylinderGeometry(R * 0.7, R * 0.9, 0.5, 24), get('pedestal'), -0.275, 'pedestal'); // top at y=-0.025
  add(new THREE.TorusGeometry(R * 1.02, 0.012, 8, 40).rotateX(Math.PI / 2), get('ring'), -0.02, 'ring');
  add(new THREE.CylinderGeometry(R * 1.0, R * 0.8, 0.025, 32), get('plate'), -0.0125, 'plate'); // top surface at y=0
  const holder = new THREE.Group(); // spins the dish only
  holder.name = 'dish-holder';
  group.add(holder);
  let current: Dish | null = null;
  let disposed = false;

  const stage: FoodStage = {
    group,
    show(recipe, detail = 'normal') {
      if (disposed) throw new Error('stage disposed');
      const next = buildDish(THREE, recipe, materials, detail); // throws before touching the current dish
      current?.dispose();
      current = next;
      holder.add(next.group);
      return next;
    },
    active: () => current,
    clear() { current?.dispose(); current = null; },
    rotate(dy) { holder.rotation.y += dy; },
    setRotation(y) { holder.rotation.y = y; },
    dispose() {
      if (disposed) return;
      disposed = true;
      stage.clear();
      geometries.forEach(g => g.dispose());
      stageMats.forEach(s => materials.release(s.k));
      group.removeFromParent();
    },
  };
  return stage;
}
