// Lounge wing (left), terrace wing (right) and the two holographic machines. Primitives only, shared materials, no people.
// The dish machine cycles rotating hologram dishes; the menu machine projects the real MENU from menu.ts.
import type * as T from 'three';
import { MENU } from '../data/menu';
import { BAR_ISLAND, LOW_TABLE, MACHINES, POOL, SOFAS, STOOLS, TREES } from './layout';
import { buildDish } from './food/factory';
import { holoize, type Holo } from './food/holo';
import { createMaterialCache } from './food/materials';
import { RECIPES } from './food/recipes';
import { menuPanelTexture } from './textures2';
import { applyPbr, pbrSet } from './pbr';
import { glowTexture } from './textures';

export interface Wings { group: T.Group; update: (t: number) => void; dispose: () => void }

const SHOW = ['pizza', 'burger', 'biryani', 'cake'];

export function buildWings(THREE: typeof T, opts: { motion: boolean }): Wings {
  const group = new THREE.Group();
  group.name = 'wings';
  const owned: Array<{ dispose: () => void }> = [];
  const own = <X extends { dispose: () => void }>(x: X): X => { owned.push(x); return x; };
  const std = (o: T.MeshStandardMaterialParameters) => own(new THREE.MeshStandardMaterial(o));
  const box = (w: number, h: number, d: number) => own(new THREE.BoxGeometry(w, h, d));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);

  const leather = std({ color: 0x3a2a22, roughness: 0.48, metalness: 0.05 });
  const brass = std({ color: 0xb98a4a, roughness: 0.28, metalness: 0.9 });
  const stone = std({ color: 0x20262c, roughness: 0.3, metalness: 0.2 });
  const darkMetal = std({ color: 0x10151b, roughness: 0.3, metalness: 0.85 });
  const wood = std({ color: 0x6b4a32, roughness: 0.6, metalness: 0 });
  const bark = std({ color: 0x4a3a2c, roughness: 0.9 });
  const leaf = std({ color: 0x2f6b3a, roughness: 0.8 });
  for (const [m, k] of [[leather, 'leather'], [wood, 'wood'], [stone, 'stone'], [bark, 'darkwood'], [brass, 'metal']] as const) { const set = pbrSet(THREE, k, [1, 1], 128); if (set) owned.push(set); applyPbr(m, set, {}); }
  const water = own(new THREE.MeshPhysicalMaterial({ color: 0x0a4a5c, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.82, clearcoat: 1, clearcoatRoughness: 0.04 }));
  const cyan = own(new THREE.MeshBasicMaterial({ color: 0x5ff0ff }));
  const amber = own(new THREE.MeshBasicMaterial({ color: 0xffd49a }));
  const beamMat = own(new THREE.MeshBasicMaterial({ color: 0x5ff0ff, transparent: true, opacity: 0.035, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const put = (geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number, name = '') => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (name) m.name = name; group.add(m); return m;
  };

  // Bar island with brass foot rail and instanced stools.
  const B = BAR_ISLAND;
  put(box(B.width, B.height - 0.05, B.depth), wood, B.x, (B.height - 0.05) / 2, B.z, 'bar-island');
  put(box(B.width + 0.2, 0.05, B.depth + 0.25), stone, B.x, B.height - 0.025, B.z, 'bar-top');
  put(own(new THREE.CylinderGeometry(0.025, 0.025, B.width, 10).rotateZ(Math.PI / 2)), brass, B.x, 0.2, B.z + B.depth / 2 + 0.16, 'bar-rail');
  put(box(B.width, 0.03, 0.03), cyan, B.x, 0.07, B.z + B.depth / 2 + 0.01, 'bar-glow');
  const stoolSeat = own(new THREE.CylinderGeometry(0.19, 0.17, 0.06, 18));
  const stoolPost = own(new THREE.CylinderGeometry(0.03, 0.04, 0.6, 8));
  const seats = new THREE.InstancedMesh(stoolSeat, leather, STOOLS.length);
  const posts = new THREE.InstancedMesh(stoolPost, darkMetal, STOOLS.length);
  seats.name = 'stool-seats';
  STOOLS.forEach((s, i) => {
    seats.setMatrixAt(i, m4.compose(new THREE.Vector3(s.x, 0.7, s.z), q.identity(), one));
    posts.setMatrixAt(i, m4.compose(new THREE.Vector3(s.x, 0.35, s.z), q.identity(), one));
  });
  seats.instanceMatrix.needsUpdate = posts.instanceMatrix.needsUpdate = true;
  seats.computeBoundingSphere(); posts.computeBoundingSphere(); group.add(seats, posts);

  // Sofas: base, seat cushion, back and two arms in one merged-looking cluster per sofa (4 boxes each).
  for (const f of SOFAS) {
    const g = new THREE.Group(); g.name = f.id; g.position.set(f.x, 0, f.z);
    const faceRight = f.x < -11 ? 1 : -1; // back toward the wall side, seat faces the low table
    const part = (w: number, h: number, d: number, x: number, y: number, z: number) => { const m = new THREE.Mesh(box(w, h, d), leather); m.position.set(x, y, z); g.add(m); };
    part(f.w, 0.22, f.d, 0, 0.14, 0);
    part(f.w * 0.62, 0.16, f.d - 0.3, faceRight * 0.1, 0.33, 0);
    part(0.2, 0.6, f.d, -faceRight * (f.w / 2 - 0.1), 0.5, 0);
    part(f.w - 0.1, 0.35, 0.2, 0, 0.42, f.d / 2 - 0.1);
    part(f.w - 0.1, 0.35, 0.2, 0, 0.42, -f.d / 2 + 0.1);
    group.add(g);
  }
  put(own(new THREE.CylinderGeometry(LOW_TABLE.radius, LOW_TABLE.radius, 0.05, 28)), stone, LOW_TABLE.x, 0.4, LOW_TABLE.z, 'low-table-top');
  put(own(new THREE.CylinderGeometry(0.06, 0.28, 0.38, 14)), darkMetal, LOW_TABLE.x, 0.19, LOW_TABLE.z);

  // Reflecting pool with stone rim and a faint glowing ring; trees with trunks and clustered canopies.
  put(own(new THREE.CylinderGeometry(POOL.radius + 0.18, POOL.radius + 0.18, 0.22, 40)), stone, POOL.x, 0.11, POOL.z, 'pool-rim');
  const pool = put(own(new THREE.CircleGeometry(POOL.radius, 40).rotateX(-Math.PI / 2)), water, POOL.x, 0.2, POOL.z, 'pool-water');
  const poolGlow = put(own(new THREE.TorusGeometry(POOL.radius - 0.05, 0.018, 6, 48).rotateX(Math.PI / 2)), cyan, POOL.x, 0.215, POOL.z, 'pool-glow');
  void pool;
  const trunk = own(new THREE.CylinderGeometry(0.07, 0.11, 2.4, 8));
  const canopy = own(new THREE.IcosahedronGeometry(0.55, 1));
  for (const t of TREES) {
    put(trunk, bark, t.x, 1.2, t.z, `${t.id}-trunk`);
    [[0, 2.7, 0, 1], [0.35, 2.3, 0.15, 0.8], [-0.3, 2.35, -0.2, 0.85], [0.05, 3.1, 0.1, 0.7]].forEach(([x, y, z, s], i) => {
      const c = put(canopy, leaf, t.x + x, y, t.z + z, `${t.id}-leaf${i}`); c.scale.setScalar(s);
    });
  }

  // Hanging glow orbs over both wings (one instanced mesh) on thin cables.
  const orbs: Array<[number, number, number]> = [[-12.4, 3.6, 0.4], [-10.4, 3.2, 3.4], [-9.4, 3.8, -0.8], [10.2, 3.4, 0.6], [12.2, 3.8, -0.4], [9.8, 3.0, 3.8]];
  const orbMesh = new THREE.InstancedMesh(own(new THREE.SphereGeometry(0.14, 14, 10)), amber, orbs.length);
  orbMesh.name = 'orbs';
  orbs.forEach(([x, y, z], i) => orbMesh.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y, z), q.identity(), one)));
  orbMesh.instanceMatrix.needsUpdate = true; orbMesh.computeBoundingSphere(); group.add(orbMesh);
  const cables = new THREE.InstancedMesh(own(new THREE.CylinderGeometry(0.004, 0.004, 1, 4)), darkMetal, orbs.length);
  orbs.forEach(([x, y, z], i) => { const len = 4.6 - y; cables.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y + 0.14 + len / 2, z), q.identity(), new THREE.Vector3(1, len, 1))); });
  cables.instanceMatrix.needsUpdate = true; cables.computeBoundingSphere(); group.add(cables);

  // Holographic machines: dark base, glowing ring, brass emitter lens, soft beam cone, hologram above.
  const cache = createMaterialCache(THREE);
  const holos: Holo[] = [];
  const dishes: T.Group[] = [];
  let panel: T.Mesh | null = null;
  const projected: T.Object3D[] = [];
  for (const mc of MACHINES) {
    const g = new THREE.Group(); g.name = mc.id; g.position.set(mc.x, 0, mc.z);
    const add = (geo: T.BufferGeometry, mat: T.Material, y: number) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; g.add(m); return m; };
    add(own(new THREE.CylinderGeometry(0.42, 0.5, 0.8, 28)), darkMetal, 0.4);
    add(own(new THREE.TorusGeometry(0.43, 0.022, 8, 40).rotateX(Math.PI / 2)), cyan, 0.78);
    add(own(new THREE.CylinderGeometry(0.28, 0.32, 0.1, 28)), brass, 0.85);
    add(own(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 28)), cyan, 0.91);
    const beam = add(own(new THREE.CylinderGeometry(0.5, 0.2, 1.3, 28, 1, true)), beamMat, 1.62); beam.name = `${mc.id}-beam`;
    if (mc.id === 'HOLO_DISH') {
      for (const slug of SHOW) {
        const d = buildDish(THREE, RECIPES[slug], cache, 'low');
        const h = holoize(THREE, d, { motion: opts.motion });
        d.group.scale.setScalar(2.7); d.group.position.y = 1.5; d.group.visible = false; d.group.name = `${mc.id}-${slug}`;
        g.add(d.group); dishes.push(d.group); holos.push(h); owned.push(d, h);
      }
      dishes[0].visible = true;
      // Soft cyan halo behind the dish so the hologram reads clearly against the room and the city outside.
      const gt = glowTexture(THREE);
      if (gt) { owned.push(gt); const halo = new THREE.Sprite(own(new THREE.SpriteMaterial({ map: gt, color: 0x5ff0ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }))); halo.scale.setScalar(2.2); halo.position.y = 1.5; halo.name = 'holo-halo'; g.add(halo); }
    } else {
      const tex = menuPanelTexture(THREE, 'Amber Bistro menu', MENU.slice(0, 8).map(i => ({ name: i.name, price: `Rs ${i.price}` })));
      const p = new THREE.Mesh(own(new THREE.PlaneGeometry(1.1, 1.375)), own(new THREE.MeshBasicMaterial({ map: tex ?? undefined, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false })));
      if (tex) owned.push(tex);
      p.position.y = 1.9; p.name = 'menu-panel'; g.add(p); panel = p; projected.push(p);
    }
    group.add(g);
  }
  owned.push({ dispose: () => cache.disposeAll() });

  let last = -1;
  return {
    group,
    update: t => {
      poolGlow.scale.setScalar(1 + (opts.motion ? Math.sin(t * 1.4) * 0.012 : 0));
      holos.forEach(h => h.update(t));
      if (!opts.motion) return;
      const i = Math.floor(t / 4) % dishes.length;
      if (i !== last) { dishes.forEach((d, k) => { d.visible = k === i; }); last = i; }
      dishes.forEach(d => { d.rotation.y = t * 0.6; d.position.y = 1.5 + Math.sin(t * 1.2) * 0.05; });
      if (panel) panel.position.y = 1.9 + Math.sin(t * 0.9) * 0.04;
      beamMat.opacity = 0.035 + Math.sin(t * 3) * 0.01;
    },
    dispose: () => owned.forEach(o => o.dispose()),
  };
}
