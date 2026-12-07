// Furniture factory (D15). Repeated pieces are InstancedMesh with a stable instance-index to application-ID map.
// Geometry and materials are created once and reused. No external assets, no people.
import type * as T from 'three';
import { BOOTH, CHAIR, CHAIRS, PENDANT_Y, PLANTERS, ROOM, SHELVES, TABLES, TABLE_TOP } from './layout';

export interface FurnitureBuild {
  group: T.Group;
  /** instanced mesh name -> application ID per instance index (stable, in layout order) */
  idMap: Record<string, string[]>;
  counts: { tables: number; chairs: number; pendants: number; planters: number; shelves: number };
  dispose: () => void;
}

export function buildFurniture(THREE: typeof T): FurnitureBuild {
  const group = new THREE.Group();
  group.name = 'furniture';
  const geometries: T.BufferGeometry[] = [];
  const materials: T.Material[] = [];
  const geo = <G extends T.BufferGeometry>(g: G): G => { geometries.push(g); return g; };
  const mat = <M extends T.Material>(m: M): M => { materials.push(m); return m; };
  const idMap: Record<string, string[]> = {};

  const wood = mat(new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.6 }));
  const darkWood = mat(new THREE.MeshStandardMaterial({ color: 0x5b3a22, roughness: 0.7 }));
  const fabric = mat(new THREE.MeshStandardMaterial({ color: 0xa8432f, roughness: 0.9 }));
  const metal = mat(new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.4, metalness: 0.5 }));
  const glow = mat(new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb45a, emissiveIntensity: 0.9, roughness: 0.5 }));
  const leaf = mat(new THREE.MeshStandardMaterial({ color: 0x3f7d4a, roughness: 0.9, flatShading: true }));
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

  // Tables: round top plus pedestal.
  const tableIds = TABLES.map(t => t.id);
  instanced('table-top', geo(new THREE.CylinderGeometry(TABLE_TOP.radius, TABLE_TOP.radius, 0.06, 20)), wood, tableIds,
    i => [TABLES[i].x, TABLE_TOP.height, TABLES[i].z]);
  instanced('table-base', geo(new THREE.CylinderGeometry(0.08, 0.22, TABLE_TOP.height, 10)), darkWood, tableIds,
    i => [TABLES[i].x, TABLE_TOP.height / 2, TABLES[i].z]);

  // Chairs: seat plus back, instanced separately, sharing one ID list (T01-C1 ...).
  const chairIds = CHAIRS.map(c => c.id);
  const s = CHAIR.size;
  instanced('chair-seat', geo(new THREE.BoxGeometry(s, 0.06, s)), fabric, chairIds,
    i => [CHAIRS[i].x, CHAIR.seatHeight, CHAIRS[i].z, CHAIRS[i].rotY]);
  const backGeo = geo(new THREE.BoxGeometry(s, CHAIR.backHeight, 0.05));
  // Back sits on the outer side of the seat (away from the table), so offset along the chair's local +z after rotation.
  instanced('chair-back', backGeo, fabric, chairIds, i => {
    const c = CHAIRS[i];
    const off = -(s / 2 - 0.025);
    return [c.x + Math.sin(c.rotY) * off, CHAIR.seatHeight + CHAIR.backHeight / 2, c.z + Math.cos(c.rotY) * off, c.rotY];
  });

  // Hotspot markers above each table: small glowing diamonds, also pickable.
  const hot = mat(new THREE.MeshStandardMaterial({ color: 0x58dce7, emissive: 0x58dce7, emissiveIntensity: 1, roughness: 0.4 }));
  instanced('table-hotspot', geo(new THREE.OctahedronGeometry(0.12, 0)), hot, tableIds, i => [TABLES[i].x, 1.25, TABLES[i].z]);

  // Pendants: one glowing shade above each table.
  instanced('pendant', geo(new THREE.ConeGeometry(0.28, 0.3, 14, 1, true)), glow, tableIds.map(id => `${id}-PD`),
    i => [TABLES[i].x, PENDANT_Y, TABLES[i].z]);
  instanced('pendant-cable', geo(new THREE.CylinderGeometry(0.01, 0.01, ROOM.height - PENDANT_Y, 4)), metal, tableIds.map(id => `${id}-PC`),
    i => [TABLES[i].x, PENDANT_Y + (ROOM.height - PENDANT_Y) / 2, TABLES[i].z]);

  // Planters: pot plus low-poly foliage.
  const planterIds = PLANTERS.map(p => p.id);
  instanced('planter-pot', geo(new THREE.CylinderGeometry(0.3, 0.22, 0.5, 10)), pot, planterIds, i => [PLANTERS[i].x, 0.25, PLANTERS[i].z]);
  instanced('planter-leaves', geo(new THREE.IcosahedronGeometry(0.42, 0)), leaf, planterIds, i => [PLANTERS[i].x, 0.95, PLANTERS[i].z]);

  // Shelves on the back wall above the counter.
  instanced('shelf', geo(new THREE.BoxGeometry(SHELVES[0].width, 0.05, 0.3)), darkWood, SHELVES.map(sh => sh.id),
    i => [SHELVES[i].x, SHELVES[i].y, SHELVES[i].z]);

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
    dispose: () => { for (const g of geometries) g.dispose(); for (const x of materials) x.dispose(); },
  };
}
