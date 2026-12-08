// Furniture factory (D15). Repeated pieces are InstancedMesh with a stable instance-index to application-ID map.
// Geometry and materials are created once and reused. No external assets, no people.
import type * as T from 'three';
import { applyPbr, pbrSet, type PbrSet } from './pbr';
import { BOOTH, CHAIR, CHAIRS, COUNTER, PENDANT_Y, PLANTERS, SHELVES, TABLES, TABLE_TOP } from './layout';

const CABLE_TOP = 5.4; // below the vault at every pendant position
export interface FurnitureBuild {
  group: T.Group;
  /** instanced mesh name -> application ID per instance index (stable, in layout order) */
  idMap: Record<string, string[]>;
  counts: { tables: number; chairs: number; pendants: number; planters: number; shelves: number };
  dispose: () => void;
}


// Merges geometries into one non-indexed BufferGeometry (position, normal, uv) so a multi-part piece is still one draw call.
function mergeGeos(THREE: typeof T, parts: T.BufferGeometry[]): T.BufferGeometry {
  const flat = parts.map(g => (g.index ? g.toNonIndexed() : g));
  const total = flat.reduce((n, g) => n + g.getAttribute('position').count, 0);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
  let o = 0;
  for (const g of flat) {
    const n = g.getAttribute('position').count;
    pos.set(g.getAttribute('position').array as ArrayLike<number>, o * 3);
    nor.set(g.getAttribute('normal').array as ArrayLike<number>, o * 3);
    const u = g.getAttribute('uv');
    if (u) uv.set(u.array as ArrayLike<number>, o * 2);
    o += n;
  }
  flat.forEach((g, i) => { if (g !== parts[i]) g.dispose(); });
  parts.forEach(g => g.dispose());
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}

// Rounded rectangle outline in XY, centred on the origin.
function roundedRect(THREE: typeof T, w: number, h: number, r: number): T.Shape {
  const x = -w / 2, y = -h / 2, sh = new THREE.Shape();
  sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r);
  sh.lineTo(x + w, y + h - r); sh.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  sh.lineTo(x + r, y + h); sh.quadraticCurveTo(x, y + h, x, y + h - r);
  sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y);
  return sh;
}

export function buildFurniture(THREE: typeof T): FurnitureBuild {
  const group = new THREE.Group();
  group.name = 'furniture';
  const geometries: T.BufferGeometry[] = [];
  const materials: T.Material[] = [];
  const geo = <G extends T.BufferGeometry>(g: G): G => { geometries.push(g); return g; };
  const mat = <M extends T.Material>(m: M): M => { materials.push(m); return m; };
  const idMap: Record<string, string[]> = {};

  const sets: PbrSet[] = [];
  const pbr = (m: T.MeshStandardMaterial, kind: Parameters<typeof pbrSet>[1], rep: [number, number] = [1, 1], tint = false) => { const set = pbrSet(THREE, kind, rep); if (set) sets.push(set); applyPbr(m, set, { tint }); return m; };
  const wood = mat(new THREE.MeshStandardMaterial({ color: 0x9a6439, roughness: 0.38, metalness: 0.02 }));
  const darkWood = mat(new THREE.MeshStandardMaterial({ color: 0x5b3a22, roughness: 0.7 }));
  const fabric = mat(new THREE.MeshStandardMaterial({ color: 0xb4493c, roughness: 0.55, metalness: 0.02 })); // terracotta leather
  const brass = mat(new THREE.MeshStandardMaterial({ color: 0xc9964a, roughness: 0.3, metalness: 0.85 }));
  pbr(wood, 'wood'); pbr(darkWood, 'darkwood'); pbr(fabric, 'leather');
  const ceramic = mat(new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.25 }));
  const candleMat = mat(new THREE.MeshBasicMaterial({ color: 0xffcf8a })); // glows without a light
  const lantern = mat(new THREE.MeshBasicMaterial({ color: 0xffc67a }));
  const glassCase = mat(new THREE.MeshStandardMaterial({ color: 0xcfe6ee, roughness: 0.1, transparent: true, opacity: 0.28, depthWrite: false }));
  const caseGlow = mat(new THREE.MeshBasicMaterial({ color: 0xffb35c }));
  const bottleMat = mat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.1 })); // tinted per instance
  const metal = mat(new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.4, metalness: 0.5 }));
  const glow = mat(new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb45a, emissiveIntensity: 0.9, roughness: 0.5 }));
  const leaf = mat(new THREE.MeshStandardMaterial({ color: 0x3f7d4a, roughness: 0.9, flatShading: false }));
  const pot = mat(new THREE.MeshStandardMaterial({ color: 0xb06a45, roughness: 0.8 }));

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const place = (mesh: T.InstancedMesh, i: number, x: number, y: number, z: number, rotY = 0) => {
    q.setFromAxisAngle(up, rotY);
    m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1));
    mesh.setMatrixAt(i, m4);
  };
  // Allocates the instances up front, fills them from layout data, then refreshes bounds for culling and picking.
  const instanced = (name: string, g: T.BufferGeometry, m: T.Material, ids: string[], pose: (i: number) => [number, number, number, number?]) => {
    const mesh = new THREE.InstancedMesh(g, m, ids.length);
    mesh.name = name;
    ids.forEach((_, i) => { const [x, y, z, r] = pose(i); place(mesh, i, x, y, z, r ?? 0); });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.computeBoundingBox();
    idMap[name] = ids;
    group.add(mesh);
    return mesh;
  };

  // Tables: bevelled lathe top, tapered pedestal, brass foot ring, candle and place settings (all instanced per table).
  const tableIds = TABLES.map(t => t.id);
  const R = TABLE_TOP.radius;
  const topProfile = [[0, -0.03], [R - 0.06, -0.03], [R - 0.015, -0.02], [R, 0], [R - 0.015, 0.02], [R - 0.05, 0.03], [0, 0.03]].map(([x, y]) => new THREE.Vector2(x, y));
  instanced('table-top', geo(new THREE.LatheGeometry(topProfile, 32)), wood, tableIds, i => [TABLES[i].x, TABLE_TOP.height, TABLES[i].z]);
  const baseProfile = [[0.0, 0], [0.26, 0], [0.26, 0.02], [0.1, 0.06], [0.07, TABLE_TOP.height * 0.5], [0.09, TABLE_TOP.height - 0.04], [0, TABLE_TOP.height - 0.04]].map(([x, y]) => new THREE.Vector2(x, y));
  instanced('table-base', geo(new THREE.LatheGeometry(baseProfile, 20)), darkWood, tableIds, i => [TABLES[i].x, 0, TABLES[i].z]);
  instanced('table-foot', geo(new THREE.TorusGeometry(0.26, 0.012, 6, 24).rotateX(Math.PI / 2)), brass, tableIds, i => [TABLES[i].x, 0.03, TABLES[i].z]);
  instanced('table-candle', geo(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 12)), candleMat, tableIds.map(id => `${id}-CD`), i => [TABLES[i].x, TABLE_TOP.height + 0.08, TABLES[i].z]);
  const plateIds = TABLES.flatMap(t => [0, 1, 2, 3].map(k => `${t.id}-PL${k + 1}`));
  instanced('table-plate', geo(new THREE.CylinderGeometry(0.13, 0.1, 0.02, 20)), ceramic, plateIds, i => {
    const t = TABLES[Math.floor(i / 4)], a = ((i % 4) * Math.PI) / 2;
    return [t.x + Math.sin(a) * 0.32, TABLE_TOP.height + 0.04, t.z + Math.cos(a) * 0.32];
  });

  // Chairs: seat plus back, instanced separately, sharing one ID list (T01-C1 ...).
  const chairIds = CHAIRS.map(c => c.id);
  const s = CHAIR.size;
  // Seat cushion: rounded rectangle extruded with a soft bevel, laid flat (extrusion along Y).
  const seatGeo = new THREE.ExtrudeGeometry(roundedRect(THREE, s, s, 0.09), { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 4 });
  seatGeo.rotateX(-Math.PI / 2);
  seatGeo.translate(0, 0.0, 0); // top of the cushion lands at seatHeight + ~0.07, matching the previous box height closely
  instanced('chair-seat', geo(seatGeo), fabric, chairIds, i => [CHAIRS[i].x, CHAIR.seatHeight - 0.02, CHAIRS[i].z, CHAIRS[i].rotY]);
  // Back: curved-top panel, thickness along local z, tilted slightly by baking the rotation into the geometry.
  const backGeo = new THREE.ExtrudeGeometry(roundedRect(THREE, s, CHAIR.backHeight, 0.14), { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 6 });
  backGeo.translate(0, 0, -0.02);
  backGeo.rotateX(-0.12);
  // Back sits on the outer side of the seat (away from the table), so offset along the chair's local +z after rotation.
  instanced('chair-back', geo(backGeo), fabric, chairIds, i => {
    const c = CHAIRS[i];
    const off = -(s / 2 - 0.025);
    return [c.x + Math.sin(c.rotY) * off, CHAIR.seatHeight + CHAIR.backHeight / 2, c.z + Math.cos(c.rotY) * off, c.rotY];
  });
  // Four tapered legs merged into one geometry: one draw call for all 24 chairs.
  const legs: T.BufferGeometry[] = [];
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const leg = new THREE.CylinderGeometry(0.022, 0.014, CHAIR.seatHeight, 6);
    leg.translate(lx * (s / 2 - 0.05), CHAIR.seatHeight / 2, lz * (s / 2 - 0.05));
    legs.push(leg);
  }
  instanced('chair-leg', geo(mergeGeos(THREE, legs)), darkWood, chairIds, i => [CHAIRS[i].x, 0, CHAIRS[i].z, CHAIRS[i].rotY]);

  // Hotspot markers above each table: small glowing diamonds, also pickable.
  const hot = mat(new THREE.MeshStandardMaterial({ color: 0x58dce7, emissive: 0x58dce7, emissiveIntensity: 1, roughness: 0.4 }));
  instanced('table-hotspot', geo(new THREE.OctahedronGeometry(0.12, 0)), hot, tableIds, i => [TABLES[i].x, 1.25, TABLES[i].z]);

  // Pendants: glowing lantern box with a brass cap above each table.
  instanced('pendant', geo(new THREE.BoxGeometry(0.3, 0.4, 0.3)), lantern, tableIds.map(id => `${id}-PD`),
    i => [TABLES[i].x, PENDANT_Y, TABLES[i].z]);
  instanced('pendant-cap', geo(new THREE.CylinderGeometry(0.1, 0.2, 0.06, 4)), brass, tableIds.map(id => `${id}-PK`),
    i => [TABLES[i].x, PENDANT_Y + 0.23, TABLES[i].z, Math.PI / 4]);
  instanced('pendant-cable', geo(new THREE.CylinderGeometry(0.01, 0.01, CABLE_TOP - PENDANT_Y, 4)), metal, tableIds.map(id => `${id}-PC`),
    i => [TABLES[i].x, PENDANT_Y + (CABLE_TOP - PENDANT_Y) / 2, TABLES[i].z]);

  // Planters: pot plus low-poly foliage.
  const planterIds = PLANTERS.map(p => p.id);
  instanced('planter-pot', geo(new THREE.CylinderGeometry(0.3, 0.22, 0.5, 10)), pot, planterIds, i => [PLANTERS[i].x, 0.25, PLANTERS[i].z]);
  const bush: T.BufferGeometry[] = [];
  for (const [bx, by, bz, br] of [[0, 0.55, 0, 0.34], [0.2, 0.8, 0.05, 0.26], [-0.2, 0.85, -0.05, 0.28], [0.02, 1.15, 0.1, 0.24], [-0.05, 1.3, -0.1, 0.18]]) {
    const g = new THREE.IcosahedronGeometry(br, 1); g.translate(bx, by, bz); bush.push(g);
  }
  instanced('planter-leaves', geo(mergeGeos(THREE, bush)), leaf, planterIds, i => [PLANTERS[i].x, 0.5, PLANTERS[i].z]);

  // Shelves on the back wall above the counter.
  instanced('shelf', geo(new THREE.BoxGeometry(SHELVES[0].width, 0.05, 0.3)), darkWood, SHELVES.map(sh => sh.id),
    i => [SHELVES[i].x, SHELVES[i].y, SHELVES[i].z]);

  // Back bar: tinted bottles on both shelves (instanced, per-instance colour), a lit display case and an espresso machine on the counter.
  const bottleG: T.BufferGeometry[] = [];
  const body = new THREE.CylinderGeometry(0.04, 0.04, 0.2, 8); body.translate(0, 0.1, 0);
  const neck = new THREE.CylinderGeometry(0.015, 0.025, 0.09, 8); neck.translate(0, 0.245, 0);
  bottleG.push(body, neck);
  const BOTTLE_COLORS = [0x8a4b1e, 0x3c6b3a, 0xb8862b, 0x7a2a2a, 0x2b5a6b];
  const bottleIds: string[] = [];
  const bottlePose: [number, number, number][] = [];
  for (const sh of SHELVES) for (let k = 0; k < 12; k++) { bottleIds.push(`${sh.id}-B${k + 1}`); bottlePose.push([sh.x - sh.width / 2 + 0.3 + k * ((sh.width - 0.6) / 11), sh.y + 0.025, sh.z]); }
  const bottles = instanced('bottle', geo(mergeGeos(THREE, bottleG)), bottleMat, bottleIds, i => bottlePose[i]);
  const tint = new THREE.Color();
  bottleIds.forEach((_, i) => { tint.setHex(BOTTLE_COLORS[i % BOTTLE_COLORS.length]); bottles.setColorAt(i, tint); });
  if (bottles.instanceColor) bottles.instanceColor.needsUpdate = true;

  const caseBase = new THREE.Mesh(geo(new THREE.BoxGeometry(0.95, 0.06, 0.5)), caseGlow);
  caseBase.position.set(COUNTER.x - 1.8, COUNTER.height + 0.03, COUNTER.z - 0.05);
  const caseGlass = new THREE.Mesh(geo(new THREE.BoxGeometry(0.95, 0.42, 0.5)), glassCase);
  caseGlass.position.set(COUNTER.x - 1.8, COUNTER.height + 0.27, COUNTER.z - 0.05);
  const machine = new THREE.Mesh(geo(new THREE.BoxGeometry(0.55, 0.42, 0.4)), metal);
  machine.position.set(COUNTER.x + 1.8, COUNTER.height + 0.21, COUNTER.z - 0.1);
  const machineTop = new THREE.Mesh(geo(new THREE.BoxGeometry(0.57, 0.03, 0.42)), brass);
  machineTop.position.set(COUNTER.x + 1.8, COUNTER.height + 0.435, COUNTER.z - 0.1);
  caseBase.name = 'display-case'; machine.name = 'espresso-machine';
  group.add(caseBase, caseGlass, machine, machineTop);

  // Booth: a single bench and back against the left wall.
  const seat = new THREE.Mesh(geo(new THREE.BoxGeometry(BOOTH.depth, 0.45, BOOTH.length)), fabric);
  seat.position.set(BOOTH.x, 0.225, BOOTH.z);
  seat.name = 'booth-seat';
  const back = new THREE.Mesh(geo(new THREE.BoxGeometry(0.12, 0.9, BOOTH.length)), fabric);
  back.position.set(BOOTH.x - BOOTH.depth / 2 + 0.06, 0.9, BOOTH.z);
  back.name = 'booth-back';
  group.add(seat, back);

  return {
    group,
    idMap,
    counts: { tables: tableIds.length, chairs: chairIds.length, pendants: tableIds.length, planters: planterIds.length, shelves: SHELVES.length },
    dispose: () => { for (const g of geometries) g.dispose(); for (const x of materials) x.dispose(); sets.forEach(x => x.dispose()); },
  };
}
