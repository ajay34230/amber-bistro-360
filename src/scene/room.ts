// Room geometry (D14): floor, walls, ceiling, door, windows, counter and basic lighting.
// Primitives only, no external assets, no people. Materials are shared and reused.
import type * as T from 'three';
import { COUNTER, DOOR, ROOM } from './layout';
import { floorTexture, glowTexture, nightViewTexture, plasterTexture, walnutTexture } from './textures';

export interface RoomBuild { group: T.Group; dispose: () => void }

export function buildRoom(THREE: typeof T): RoomBuild {
  const group = new THREE.Group();
  group.name = 'room';
  const geometries: T.BufferGeometry[] = [];
  const materials: T.Material[] = [];
  const textures: T.Texture[] = [];
  const mat = <M extends T.Material>(m: M): M => { materials.push(m); return m; };
  const geo = <G extends T.BufferGeometry>(g: G): G => { geometries.push(g); return g; };

  const maybe = <X extends T.Texture | null>(t: X): X => { if (t) textures.push(t); return t; };
  const { width: W, depth: D, height: H } = ROOM;
  const env = 0.45; // reflected-environment strength on shared PBR materials (r160 has no scene.environmentIntensity)

  const floorMat = mat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: maybe(floorTexture(THREE, [W / 3.2, D / 3.2])), roughness: 0.38, metalness: 0.05, envMapIntensity: env }));
  const wallMat = mat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: maybe(plasterTexture(THREE, [3, 1])), roughness: 0.92, envMapIntensity: 0.2 }));
  const ceilMat = mat(new THREE.MeshStandardMaterial({ color: 0x3a281d, roughness: 0.9, envMapIntensity: 0.15 }));
  const walnut = mat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: maybe(walnutTexture(THREE, [2, 1])), roughness: 0.55, envMapIntensity: env }));
  const walnutPlain = mat(new THREE.MeshStandardMaterial({ color: 0x4a2c1c, roughness: 0.5, envMapIntensity: env }));
  const counterTop = mat(new THREE.MeshStandardMaterial({ color: 0x2a2220, roughness: 0.25, metalness: 0.2, envMapIntensity: 0.8 }));
  const doorMat = mat(new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.7 }));
  const night = maybe(nightViewTexture(THREE));
  const glassMat = mat(new THREE.MeshBasicMaterial({ color: 0xffffff, map: night ?? undefined })); // unlit: the view outside is its own light
  if (!night) glassMat.color.set(0x5a4a7a);
  const frameMat = mat(new THREE.MeshStandardMaterial({ color: 0x1b1410, roughness: 0.6 }));
  const coveMat = mat(new THREE.MeshBasicMaterial({ color: 0xffb35c })); // warm cove strip, emissive look without a light
  const neonMat = mat(new THREE.MeshBasicMaterial({ color: 0xffd7a0 }));
  const glowMat = mat(new THREE.MeshBasicMaterial({ map: maybe(glowTexture(THREE)) ?? undefined, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));

  const floor = new THREE.Mesh(geo(new THREE.PlaneGeometry(W, D)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.name = 'floor';
  const ceiling = new THREE.Mesh(geo(new THREE.PlaneGeometry(W, D)), ceilMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  ceiling.name = 'ceiling';
  group.add(floor, ceiling);

  // Walls face inward. Back (z=-D/2), front (z=+D/2), left (x=-W/2), right (x=+W/2).
  const wall = (w: number, x: number, z: number, ry: number, name: string, m: T.Material = wallMat) => {
    const mesh = new THREE.Mesh(geo(new THREE.PlaneGeometry(w, H)), m);
    mesh.position.set(x, H / 2, z);
    mesh.rotation.y = ry;
    mesh.name = name;
    group.add(mesh);
  };
  wall(W, 0, -D / 2, 0, 'wall-back', walnut); // dark walnut feature wall behind the bar, like the reference
  wall(W, 0, D / 2, Math.PI, 'wall-front');
  wall(D, -W / 2, 0, Math.PI / 2, 'wall-left');
  wall(D, W / 2, 0, -Math.PI / 2, 'wall-right');

  // Exposed ceiling beams (one geometry, instanced as separate meshes: 5 across) and a glowing cove strip.
  const beamGeo = geo(new THREE.BoxGeometry(0.22, 0.3, D));
  const beams = new THREE.InstancedMesh(beamGeo, walnutPlain, 5);
  beams.name = 'ceiling-beams';
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 5; i++) { m4.makeTranslation(-W / 2 + (i + 0.5) * (W / 5), H - 0.15, 0); beams.setMatrixAt(i, m4); }
  beams.instanceMatrix.needsUpdate = true;
  beams.computeBoundingSphere();
  group.add(beams);
  const cove = new THREE.Mesh(geo(new THREE.BoxGeometry(W - 0.4, 0.05, 0.08)), coveMat);
  cove.position.set(0, H - 0.34, -D / 2 + 0.9);
  cove.name = 'cove-strip';
  group.add(cove);

  // Door on the front wall (entrance), set slightly inside the wall plane.
  const door = new THREE.Mesh(geo(new THREE.BoxGeometry(DOOR.width, DOOR.height, 0.08)), doorMat);
  door.position.set(DOOR.x, DOOR.height / 2, DOOR.z - 0.05);
  door.name = 'door';
  group.add(door);

  // Windows: night view panes with dark frames on both side walls.
  const pane = geo(new THREE.PlaneGeometry(2.6, 1.9));
  const frameH = geo(new THREE.BoxGeometry(0.06, 0.06, 2.7));
  const frameV = geo(new THREE.BoxGeometry(0.06, 2.0, 0.06));
  for (const [x, ry, name, dir] of [[-W / 2 + 0.02, Math.PI / 2, 'window-left', 1], [W / 2 - 0.02, -Math.PI / 2, 'window-right', -1]] as const) {
    for (const z of [-2.7, 2.7]) {
      const w = new THREE.Mesh(pane, glassMat);
      w.position.set(x, 1.75, z);
      w.rotation.y = ry;
      w.name = name;
      group.add(w);
      for (const dy of [-0.97, 0.97]) { const f = new THREE.Mesh(frameH, frameMat); f.position.set(x + dir * 0.01, 1.75 + dy, z); group.add(f); }
      for (const dz of [-1.3, 0, 1.3]) { const f = new THREE.Mesh(frameV, frameMat); f.position.set(x + dir * 0.01, 1.75, z + dz); group.add(f); }
    }
  }

  // Bar counter: slatted walnut front, dark polished top, glowing under-lip strip, neon-style chef sign above.
  const counter = new THREE.Mesh(geo(new THREE.BoxGeometry(COUNTER.width, COUNTER.height - 0.06, COUNTER.depth)), walnut);
  counter.position.set(COUNTER.x, (COUNTER.height - 0.06) / 2, COUNTER.z);
  counter.name = 'counter';
  const top = new THREE.Mesh(geo(new THREE.BoxGeometry(COUNTER.width + 0.2, 0.06, COUNTER.depth + 0.25)), counterTop);
  top.position.set(COUNTER.x, COUNTER.height - 0.03, COUNTER.z + 0.06);
  top.name = 'counter-top';
  const lip = new THREE.Mesh(geo(new THREE.BoxGeometry(COUNTER.width, 0.035, 0.04)), coveMat);
  lip.position.set(COUNTER.x, 0.12, COUNTER.z + COUNTER.depth / 2 + 0.02);
  lip.name = 'counter-glow';
  const sign = new THREE.Mesh(geo(new THREE.TorusGeometry(0.28, 0.025, 8, 28)), neonMat);
  sign.position.set(COUNTER.x, 2.45, -D / 2 + 0.05);
  sign.name = 'sign-ring';
  group.add(counter, top, lip, sign);

  // Warm light pools on the floor under the pendants (cheap additive decals, no extra lights).
  const poolGeo = geo(new THREE.PlaneGeometry(3.2, 3.2));
  for (const x of [-4.5, 0, 4.5]) {
    const pool = new THREE.Mesh(poolGeo, glowMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, 0.012, 0.1);
    pool.name = 'light-pool';
    group.add(pool);
  }

  // Lighting: constant count of 5 (hemisphere + 3 aisle pendants' point lights + 1 over the bar). Changing the count recompiles shaders.
  // Shadows are not cast by these lights; the quality level only toggles the renderer shadow map for future use.
  const hemi = new THREE.HemisphereLight(0xffe2b8, 0x2a1c12, 0.55);
  group.add(hemi);
  for (const x of [-4.5, 0, 4.5]) {
    const l = new THREE.PointLight(0xffc27a, 16, 10, 2);
    l.position.set(x, 2.4, 0.1);
    group.add(l);
  }
  const barLight = new THREE.PointLight(0xffb060, 8, 8, 2);
  barLight.position.set(COUNTER.x, 2.5, COUNTER.z + 1.2);
  group.add(barLight);

  return {
    group,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
