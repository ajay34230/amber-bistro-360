// Demo dish recipes (D22-D25): lightweight procedural models for the eight demo-menu items. No external assets.
// Keys are catalog slugs. A model never carries price or name; the cart always uses the catalog item.
import type { Recipe, RecipePart } from './recipe';

const P = Math.PI;
const ring = (n: number, r: number, y: number, make: (a: number, x: number, z: number, i: number) => RecipePart): RecipePart[] =>
  Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * P; return make(a, Math.cos(a) * r, Math.sin(a) * r, i); });

export const RECIPES: Record<string, Recipe> = {
  pizza: { slug: 'pizza', family: 'pizza', parts: [
    { kind: 'cylinder', size: [0.25, 0.25, 0.03], material: 'dough', position: [0, 0.015, 0] },
    { kind: 'torus', size: [0.245, 0.022], material: 'crust', position: [0, 0.035, 0], rotation: [P / 2, 0, 0] },
    { kind: 'cylinder', size: [0.22, 0.22, 0.01], material: 'sauce', position: [0, 0.036, 0] },
    { kind: 'cylinder', size: [0.2, 0.2, 0.012], material: 'cheese', position: [0, 0.043, 0] },
    ...ring(6, 0.12, 0.055, (a, x, z) => ({ kind: 'cylinder', size: [0.035, 0.035, 0.012], material: 'sauce', position: [x, 0.052, z], rotation: [0, a, 0] })),
    ...ring(5, 0.07, 0.06, (a, x, z) => ({ kind: 'sphere', size: [0.03], material: 'leaf', position: [x, 0.058, z], rotation: [0, a, 0], scale: [1.6, 0.25, 1] })),
  ] },
  burger: { slug: 'burger', family: 'burger', parts: [
    { kind: 'sphere', size: [0.17], material: 'crust', position: [0, 0.05, 0], scale: [1, 0.4, 1] },
    { kind: 'cylinder', size: [0.17, 0.17, 0.05], material: 'meat', position: [0, 0.11, 0] },
    { kind: 'box', size: [0.36, 0.012, 0.36], material: 'cheese', position: [0, 0.145, 0], rotation: [0, P / 4, 0] },
    { kind: 'torus', size: [0.17, 0.025], material: 'leaf', position: [0, 0.165, 0], rotation: [P / 2, 0, 0] },
    { kind: 'cylinder', size: [0.15, 0.15, 0.022], material: 'sauce', position: [0, 0.19, 0] },
    { kind: 'sphere', size: [0.18], material: 'crust', position: [0, 0.205, 0], scale: [1, 0.7, 1] },
    ...ring(6, 0.07, 0, (_a, x, z) => ({ kind: 'sphere', size: [0.008], material: 'cream', position: [x, 0.31, z], scale: [1, 0.5, 1.6] })),
  ] },
  paneer: { slug: 'paneer', family: 'bowl', parts: [
    { kind: 'cylinder', size: [0.24, 0.16, 0.1], material: 'cream', position: [0, 0.05, 0] },
    { kind: 'cylinder', size: [0.215, 0.215, 0.012], material: 'spice', position: [0, 0.098, 0] },
    ...ring(6, 0.1, 0, (a, x, z, i) => ({ kind: 'box', size: [0.07, 0.07, 0.07], material: 'cheese', position: [x, 0.13 + (i % 2) * 0.02, z], rotation: [0.3, a, 0.2] })),
    { kind: 'box', size: [0.07, 0.07, 0.07], material: 'cheese', position: [0, 0.16, 0], rotation: [0.4, 0.6, 0.1] },
    ...ring(4, 0.15, 0, (a, x, z) => ({ kind: 'torus', size: [0.035, 0.008], material: 'sauce', position: [x, 0.115, z], rotation: [P / 2, 0, a] })),
    ...ring(3, 0.05, 0, (a, x, z) => ({ kind: 'sphere', size: [0.025], material: 'leaf', position: [x, 0.17, z], scale: [1.4, 0.4, 1], rotation: [0, a, 0] })),
  ] },
  biryani: { slug: 'biryani', family: 'bowl', parts: [
    { kind: 'cylinder', size: [0.26, 0.18, 0.11], material: 'crust', position: [0, 0.055, 0] },
    { kind: 'sphere', size: [0.23], material: 'rice', position: [0, 0.1, 0], scale: [1, 0.62, 1] },
    ...ring(7, 0.12, 0, (a, x, z, i) => ({ kind: 'sphere', size: [0.028], material: i % 2 ? 'spice' : 'sauce', position: [x, 0.19, z], rotation: [0, a, 0], scale: [1, 0.7, 1] })),
    ...ring(5, 0.05, 0, (a, x, z) => ({ kind: 'sphere', size: [0.03], material: 'leaf', position: [x, 0.23, z], scale: [1.5, 0.3, 1], rotation: [0, a, 0] })),
  ] },
  dosa: { slug: 'dosa', family: 'dosa', parts: [
    { kind: 'cylinder', size: [0.035, 0.1, 0.55], material: 'dough', position: [0, 0.1, 0], rotation: [0, 0, P / 2], scale: [1, 1, 0.8] },
    { kind: 'cylinder', size: [0.105, 0.105, 0.04], material: 'crust', position: [0.27, 0.1, 0], rotation: [0, 0, P / 2], scale: [1, 1, 0.8] },
    { kind: 'sphere', size: [0.06], material: 'spice', position: [0.3, 0.1, 0] },
    { kind: 'cylinder', size: [0.07, 0.05, 0.05], material: 'cream', position: [-0.1, 0.025, 0.2] },
    { kind: 'cylinder', size: [0.06, 0.06, 0.012], material: 'leaf', position: [-0.1, 0.052, 0.2] },
    { kind: 'cylinder', size: [0.07, 0.05, 0.05], material: 'cream', position: [0.1, 0.025, 0.2] },
    { kind: 'cylinder', size: [0.06, 0.06, 0.012], material: 'sauce', position: [0.1, 0.052, 0.2] },
  ] },
  pasta: { slug: 'pasta', family: 'pasta', parts: [
    { kind: 'torus', size: [0.14, 0.05], material: 'cream', position: [0, 0.05, 0], rotation: [P / 2, 0, 0] },
    { kind: 'torus', size: [0.1, 0.05], material: 'cream', position: [0, 0.09, 0], rotation: [P / 2, 0.2, 0] },
    { kind: 'torus', size: [0.06, 0.045], material: 'cream', position: [0, 0.125, 0], rotation: [P / 2, 0.4, 0] },
    { kind: 'sphere', size: [0.12], material: 'cheese', position: [0, 0.14, 0], scale: [1, 0.35, 1] },
    ...ring(4, 0.04, 0, (a, x, z) => ({ kind: 'sphere', size: [0.03], material: 'leaf', position: [x, 0.185, z], scale: [1.5, 0.3, 1], rotation: [0, a, 0] })),
  ] },
  cake: { slug: 'cake', family: 'dessert', parts: [
    { kind: 'cylinder', size: [0.2, 0.2, 0.1], material: 'chocolate', position: [0, 0.05, 0] },
    { kind: 'cylinder', size: [0.205, 0.205, 0.02], material: 'cream', position: [0, 0.06, 0] },
    { kind: 'cylinder', size: [0.2, 0.2, 0.014], material: 'chocolate', position: [0, 0.107, 0] },
    { kind: 'sphere', size: [0.035], material: 'sauce', position: [0, 0.14, 0] },
    { kind: 'sphere', size: [0.085], material: 'cream', position: [0.26, 0.085, 0.05] },
  ] },
  coffee: { slug: 'coffee', family: 'drink', parts: [
    { kind: 'cylinder', size: [0.08, 0.065, 0.2], material: 'glass', position: [0, 0.1, 0] },
    { kind: 'cylinder', size: [0.075, 0.06, 0.15], material: 'drink', position: [0, 0.085, 0] },
    { kind: 'cylinder', size: [0.076, 0.076, 0.03], material: 'cream', position: [0, 0.17, 0] },
    { kind: 'box', size: [0.035, 0.035, 0.035], material: 'cream', position: [0.03, 0.2, 0.01], rotation: [0.4, 0.5, 0.2] },
    { kind: 'box', size: [0.035, 0.035, 0.035], material: 'cream', position: [-0.03, 0.195, -0.02], rotation: [0.2, 0.9, 0.5] },
    { kind: 'cylinder', size: [0.006, 0.006, 0.3], material: 'spice', position: [0.02, 0.2, 0], rotation: [0, 0, 0.12] },
  ] },
};

export const hasRecipe = (slug: string): boolean => Object.prototype.hasOwnProperty.call(RECIPES, slug);
