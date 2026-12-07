// Shared, reference-counted food materials (D21). One material per palette key, disposed when the last user releases it.
import type * as T from 'three';
import { PALETTE, type MaterialKey } from './recipe';

export interface MaterialCache {
  acquire: (key: MaterialKey) => T.Material;
  release: (key: MaterialKey) => void;
  /** live material count, for tests and the performance audit */
  liveCount: () => number;
  disposeAll: () => void;
}

export function createMaterialCache(THREE: typeof T): MaterialCache {
  const live = new Map<MaterialKey, { material: T.Material; refs: number }>();
  const make = (key: MaterialKey): T.Material => {
    const p = PALETTE[key] as { color: number; roughness: number; metalness: number; emissive?: number; emissiveIntensity?: number; opacity?: number };
    const m = new THREE.MeshStandardMaterial({ color: p.color, roughness: p.roughness, metalness: p.metalness, flatShading: false });
    if (p.emissive !== undefined) { m.emissive = new THREE.Color(p.emissive); m.emissiveIntensity = p.emissiveIntensity ?? 1; }
    // Simple transparency only: sorted blending, no depth write, so glass and drinks never punch holes in what is behind.
    if (p.opacity !== undefined) { m.transparent = true; m.opacity = p.opacity; m.depthWrite = false; }
    m.name = `food-${key}`;
    return m;
  };
  return {
    acquire(key) {
      let e = live.get(key);
      if (!e) { e = { material: make(key), refs: 0 }; live.set(key, e); }
      e.refs++;
      return e.material;
    },
    release(key) {
      const e = live.get(key);
      if (!e) return;
      if (--e.refs <= 0) { e.material.dispose(); live.delete(key); }
    },
    liveCount: () => live.size,
    disposeAll() { live.forEach(e => e.material.dispose()); live.clear(); },
  };
}
