// Room geometry: tech floor with animated light lines, glass walls, barrel-vault roof with ribs, door, bar counter and lighting.
// Primitives only, no external assets, no people. Materials are shared and reused. The world outside lives in world.ts.
import type * as T from 'three';
import { COUNTER, DOOR, ROOM, TABLES, WALL_HEIGHT } from './layout';
import { glowTexture, plasterTexture, walnutTexture } from './textures';
import { techFloorTexture } from './textures2';
import { applyPbr, pbrSet, type PbrSet } from './pbr';

export interface RoomBuild { group: T.Group; update: (t: number) => void; dispose: () => void }

const FLOOR_V = `varying vec2 vXZ; void main() { vXZ = (modelMatrix * vec4(position, 1.0)).xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FLOOR_F = `
uniform float uTime; uniform vec2 uTables[6]; varying vec2 vXZ;
void main() {
  vec2 p = vXZ;
  vec2 f = abs(fract(p) - 0.5);
  float grid = max(smoothstep(0.47, 0.5, f.x), smoothstep(0.47, 0.5, f.y));
  float band = smoothstep(0.8, 1.0, sin((p.x + p.y * 0.3) * 0.32 - uTime * 1.5) * 0.5 + 0.5);
  float a = grid * (0.07 + band * 0.5);
  for (int i = 0; i < 6; i++) {
    float d = length(p - uTables[i]);
    float ph = fract(uTime * 0.22 + float(i) * 0.17);
    a += smoothstep(0.04, 0.0, abs(d - 1.45)) * 0.55;
    a += smoothstep(0.05, 0.0, abs(d - (1.6 + ph * 1.1))) * (1.0 - ph) * 0.6;
  }
  gl_FragColor = vec4(vec3(0.37, 0.94, 1.0) * a, a);
}`;

// Half-ellipse barrel vault along x: wall top at WALL_HEIGHT rising to ROOM.height in the middle.
function vaultPoint(a: number) { return { z: (-ROOM.depth / 2) * Math.cos(a), y: WALL_HEIGHT + (ROOM.height - WALL_HEIGHT) * Math.sin(a) }; }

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
  const WH = WALL_HEIGHT;
  const env = 0.7;

  const floorMat = mat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: maybe(techFloorTexture(THREE, [W / 4, D / 4])) ?? undefined, roughness: 0.2, metalness: 0.55, envMapIntensity: env }));
  const plaster = mat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: maybe(plasterTexture(THREE, [3, 1])), roughness: 0.92, envMapIntensity: 0.2 }));
  const walnut = mat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: maybe(walnutTexture(THREE, [W / 4, 1])), roughness: 0.55, envMapIntensity: 0.5 }));
  const counterTop = mat(new THREE.MeshStandardMaterial({ color: 0x1b2730, roughness: 0.2, metalness: 0.35, envMapIntensity: 0.9 }));
  const doorMat = mat(new THREE.MeshStandardMaterial({ color: 0x1b2430, roughness: 0.35, metalness: 0.6 }));
  const glassMat = mat(new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false }));
  const frameMat = mat(new THREE.MeshStandardMaterial({ color: 0x141b24, roughness: 0.4, metalness: 0.7 }));
  const coveMat = mat(new THREE.MeshBasicMaterial({ color: 0xffb35c }));
  const neonMat = mat(new THREE.MeshBasicMaterial({ color: 0xffd7a0 }));
  const iceMat = mat(new THREE.MeshBasicMaterial({ color: 0x5ff0ff }));
  const glowMat = mat(new THREE.MeshBasicMaterial({ map: maybe(glowTexture(THREE)) ?? undefined, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));

  const sets: PbrSet[] = [];
  const pbr = (m: T.MeshStandardMaterial, kind: Parameters<typeof pbrSet>[1], rep: [number, number], size = 256, opts: { tint?: boolean; normalScale?: number } = {}) => { const set = pbrSet(THREE, kind, rep, size); if (set) sets.push(set); applyPbr(m, set, opts); };
  pbr(plaster, 'plaster', [3, 1]); pbr(walnut, 'darkwood', [W / 5, 1]); pbr(counterTop, 'stone', [3, 1], 256);
  { const set = pbrSet(THREE, 'stone', [W / 3, D / 3]); if (set) { sets.push(set); floorMat.normalMap = set.normalMap; floorMat.normalScale.set(0.35, 0.35); floorMat.needsUpdate = true; } }
  const floor = new THREE.Mesh(geo(new THREE.PlaneGeometry(W, D)), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.name = 'floor';
  group.add(floor);

  // Animated light lines and table ripples on the floor (additive overlay, one draw call).
  const uTime = { value: 0 };
  const floorFx = new THREE.Mesh(geo(new THREE.PlaneGeometry(W, D)), mat(new THREE.ShaderMaterial({
    vertexShader: FLOOR_V, fragmentShader: FLOOR_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime, uTables: { value: TABLES.map(t => new THREE.Vector2(t.x, t.z)) } },
  })));
  floorFx.rotation.x = -Math.PI / 2; floorFx.position.y = 0.006; floorFx.name = 'floor-lines';
  group.add(floorFx);

  // Walls: back wall is walnut up to the vault; front and side walls are a low plaster knee wall under floor-to-ceiling glass.
  const KNEE = 0.9;
  const panel = (w: number, h: number, x: number, y: number, z: number, ry: number, name: string, m: T.Material) => {
    const mesh = new THREE.Mesh(geo(new THREE.PlaneGeometry(w, h)), m);
    mesh.position.set(x, y, z); mesh.rotation.y = ry; mesh.name = name; group.add(mesh);
  };
  panel(W, WH, 0, WH / 2, -D / 2, 0, 'wall-back', walnut);
  panel(W, KNEE, 0, KNEE / 2, D / 2, Math.PI, 'wall-front', plaster);
  panel(D, KNEE, -W / 2, KNEE / 2, 0, Math.PI / 2, 'wall-left', plaster);
  panel(D, KNEE, W / 2, KNEE / 2, 0, -Math.PI / 2, 'wall-right', plaster);
  panel(W, WH - KNEE, 0, (WH + KNEE) / 2, D / 2, Math.PI, 'glass-front', glassMat);
  panel(D, WH - KNEE, -W / 2, (WH + KNEE) / 2, 0, Math.PI / 2, 'glass-left', glassMat);
  panel(D, WH - KNEE, W / 2, (WH + KNEE) / 2, 0, -Math.PI / 2, 'glass-right', glassMat);

  // Barrel vault: glass shell, gable glass at both ends, instanced ribs and glowing purlins.
  const N = 24;
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) { const p = vaultPoint((Math.PI * i) / N); pos.push(-W / 2, p.y, p.z, W / 2, p.y, p.z); }
  for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const vg = geo(new THREE.BufferGeometry());
  vg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); vg.setIndex(idx); vg.computeVertexNormals();
  const vault = new THREE.Mesh(vg, glassMat); vault.name = 'vault-glass'; group.add(vault);
  const gableGeo = geo(new THREE.CircleGeometry(1, 40, 0, Math.PI));
  for (const sx of [-1, 1]) {
    const g = new THREE.Mesh(gableGeo, glassMat);
    g.scale.set(D / 2, H - WH, 1); g.position.set((sx * W) / 2, WH, 0); g.rotation.y = sx * Math.PI / 2; g.name = 'vault-gable'; group.add(g);
  }
  const RIBS = 15;
  const rib = new THREE.InstancedMesh(geo(new THREE.BoxGeometry(0.12, 1, 0.12)), frameMat, RIBS * N);
  rib.name = 'vault-ribs';
  const m4 = new THREE.Matrix4(), qa = new THREE.Quaternion(), ax = new THREE.Vector3(1, 0, 0), one = new THREE.Vector3(1, 1, 1);
  let k = 0;
  for (let r = 0; r < RIBS; r++) {
    const x = -W / 2 + (r * W) / (RIBS - 1);
    for (let i = 0; i < N; i++) {
      const p0 = vaultPoint((Math.PI * i) / N), p1 = vaultPoint((Math.PI * (i + 1)) / N);
      const dy = p1.y - p0.y, dz = p1.z - p0.z, len = Math.hypot(dy, dz);
      qa.setFromAxisAngle(ax, Math.atan2(dz, dy));
      m4.compose(new THREE.Vector3(x, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2), qa, new THREE.Vector3(1, len, 1));
      rib.setMatrixAt(k++, m4);
    }
  }
  rib.instanceMatrix.needsUpdate = true; rib.computeBoundingSphere(); group.add(rib);
  const purlin = new THREE.InstancedMesh(geo(new THREE.BoxGeometry(W, 0.05, 0.05)), iceMat, 7);
  purlin.name = 'vault-purlins';
  for (let i = 0; i < 7; i++) { const p = vaultPoint((Math.PI * (i + 1)) / 8); m4.compose(new THREE.Vector3(0, p.y - 0.03, p.z), qa.identity(), one); purlin.setMatrixAt(i, m4); }
  purlin.instanceMatrix.needsUpdate = true; purlin.computeBoundingSphere(); group.add(purlin);

  // Window frames: vertical mullions and two transoms along the glass walls (one instanced mesh).
  const frames: Array<[number, number, number, number, number, number]> = []; // x, y, z, sx, sy, sz
  for (let z = -D / 2 + 1; z < D / 2; z += 1.25) for (const sx of [-1, 1]) frames.push([(sx * W) / 2, (WH + KNEE) / 2, z, 0.08, WH - KNEE, 0.08]);
  for (let x = -W / 2 + 0.9; x < W / 2; x += 1.75) if (Math.abs(x) > 1.4) frames.push([x, (WH + KNEE) / 2, D / 2, 0.08, WH - KNEE, 0.08]);
  for (const y of [KNEE, WH - 0.04]) {
    frames.push([0, y, D / 2, W, 0.08, 0.08], [-W / 2, y, 0, 0.08, 0.08, D], [W / 2, y, 0, 0.08, 0.08, D]);
  }
  const mull = new THREE.InstancedMesh(geo(new THREE.BoxGeometry(1, 1, 1)), frameMat, frames.length);
  mull.name = 'window-frames';
  frames.forEach(([x, y, z, sx, sy, sz], i) => { m4.compose(new THREE.Vector3(x, y, z), qa.identity(), new THREE.Vector3(sx, sy, sz)); mull.setMatrixAt(i, m4); });
  mull.instanceMatrix.needsUpdate = true; mull.computeBoundingSphere(); group.add(mull);

  const cove = new THREE.Mesh(geo(new THREE.BoxGeometry(W - 0.4, 0.05, 0.08)), coveMat);
  cove.position.set(0, WH - 0.34, -D / 2 + 0.9); cove.name = 'cove-strip'; group.add(cove);

  // Door on the front wall (entrance), set slightly inside the wall plane.
  const door = new THREE.Mesh(geo(new THREE.BoxGeometry(DOOR.width, DOOR.height, 0.08)), doorMat);
  door.position.set(DOOR.x, DOOR.height / 2, DOOR.z - 0.05); door.name = 'door'; group.add(door);

  // Bar counter: slatted walnut front, dark polished top, glowing under-lip strip, neon-style sign above.
  const counter = new THREE.Mesh(geo(new THREE.BoxGeometry(COUNTER.width, COUNTER.height - 0.06, COUNTER.depth)), walnut);
  counter.position.set(COUNTER.x, (COUNTER.height - 0.06) / 2, COUNTER.z); counter.name = 'counter';
  const top = new THREE.Mesh(geo(new THREE.BoxGeometry(COUNTER.width + 0.2, 0.06, COUNTER.depth + 0.25)), counterTop);
  top.position.set(COUNTER.x, COUNTER.height - 0.03, COUNTER.z + 0.06); top.name = 'counter-top';
  const lip = new THREE.Mesh(geo(new THREE.BoxGeometry(COUNTER.width, 0.035, 0.04)), iceMat);
  lip.position.set(COUNTER.x, 0.12, COUNTER.z + COUNTER.depth / 2 + 0.02); lip.name = 'counter-glow';
  const sign = new THREE.Mesh(geo(new THREE.TorusGeometry(0.4, 0.03, 8, 40)), neonMat);
  sign.position.set(COUNTER.x, 2.9, -D / 2 + 0.05); sign.name = 'sign-ring';
  group.add(counter, top, lip, sign);

  // Warm light pools under the pendants (cheap additive decals).
  const poolGeo = geo(new THREE.PlaneGeometry(3.2, 3.2));
  for (const x of [-4.5, 0, 4.5]) {
    const pool = new THREE.Mesh(poolGeo, glowMat);
    pool.rotation.x = -Math.PI / 2; pool.position.set(x, 0.012, 0.1); pool.name = 'light-pool'; group.add(pool);
  }

  // Lighting: constant count of 6 (cool hemisphere, 2 aisle lights, bar light, 2 wing lights). Changing the count recompiles shaders.
  group.add(new THREE.HemisphereLight(0xbfe9ff, 0x1c1410, 0.6));
  for (const x of [-3.5, 3.5]) { const l = new THREE.PointLight(0xffc27a, 20, 11, 2); l.position.set(x, 2.4, 0.1); group.add(l); }
  const barLight = new THREE.PointLight(0xffb060, 8, 8, 2); barLight.position.set(COUNTER.x, 2.5, COUNTER.z + 1.2); group.add(barLight);
  const lounge = new THREE.PointLight(0x8b6bff, 16, 9, 2); lounge.position.set(-11, 2.8, -0.5); group.add(lounge);
  const terrace = new THREE.PointLight(0x5ff0ff, 16, 9, 2); terrace.position.set(11, 2.8, -0.5); group.add(terrace);

  return {
    group,
    update: t => { uTime.value = t; },
    dispose: () => { for (const g of geometries) g.dispose(); for (const m of materials) m.dispose(); for (const x of textures) x.dispose(); sets.forEach(x => x.dispose()); },
  };
}
