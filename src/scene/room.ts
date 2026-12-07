// Room geometry (D14): floor, walls, ceiling, door, windows, counter and basic lighting.
// Primitives only, no external assets, no people. Materials are shared and reused.
import type * as T from 'three';
import { COUNTER, DOOR, ROOM } from './layout';

export interface RoomBuild { group: T.Group; dispose: () => void }

export function buildRoom(THREE: typeof T): RoomBuild {
  const group = new THREE.Group();
  group.name = 'room';
  const geometries: T.BufferGeometry[] = [];
  const materials: T.Material[] = [];
  const mat = <M extends T.Material>(m: M): M => { materials.push(m); return m; };
  const geo = <G extends T.BufferGeometry>(g: G): G => { geometries.push(g); return g; };

  const floorMat = mat(new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.85 }));
  const wallMat = mat(new THREE.MeshStandardMaterial({ color: 0xf8f3ea, roughness: 0.95, side: THREE.FrontSide }));
  const ceilMat = mat(new THREE.MeshStandardMaterial({ color: 0xe9e2d4, roughness: 1 }));
  const woodMat = mat(new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.6 }));
  const doorMat = mat(new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.7 }));
  const glassMat = mat(new THREE.MeshStandardMaterial({ color: 0x9fd8e8, roughness: 0.1, transparent: true, opacity: 0.45 }));

  const { width: W, depth: D, height: H } = ROOM;

  const floor = new THREE.Mesh(geo(new THREE.PlaneGeometry(W, D)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.name = 'floor';
  const ceiling = new THREE.Mesh(geo(new THREE.PlaneGeometry(W, D)), ceilMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  ceiling.name = 'ceiling';
  group.add(floor, ceiling);

  // Walls face inward. Back (z=-D/2), front (z=+D/2), left (x=-W/2), right (x=+W/2).
  const wall = (w: number, x: number, z: number, ry: number, name: string) => {
    const m = new THREE.Mesh(geo(new THREE.PlaneGeometry(w, H)), wallMat);
    m.position.set(x, H / 2, z);
    m.rotation.y = ry;
    m.name = name;
    group.add(m);
  };
  wall(W, 0, -D / 2, 0, 'wall-back');
  wall(W, 0, D / 2, Math.PI, 'wall-front');
  wall(D, -W / 2, 0, Math.PI / 2, 'wall-left');
  wall(D, W / 2, 0, -Math.PI / 2, 'wall-right');

  // Door on the front wall (entrance), set slightly inside the wall plane.
  const door = new THREE.Mesh(geo(new THREE.BoxGeometry(DOOR.width, DOOR.height, 0.08)), doorMat);
  door.position.set(DOOR.x, DOOR.height / 2, DOOR.z - 0.05);
  door.name = 'door';
  group.add(door);

  // Windows: glass panes on the left and right walls.
  const pane = geo(new THREE.PlaneGeometry(2.4, 1.4));
  for (const [x, ry, name] of [[-W / 2 + 0.02, Math.PI / 2, 'window-left'], [W / 2 - 0.02, -Math.PI / 2, 'window-right']] as const) {
    for (const z of [-2.5, 2.5]) {
      const w = new THREE.Mesh(pane, glassMat);
      w.position.set(x, 1.9, z);
      w.rotation.y = ry;
      w.name = name;
      group.add(w);
    }
  }

  // Counter along the back wall.
  const counter = new THREE.Mesh(geo(new THREE.BoxGeometry(COUNTER.width, COUNTER.height, COUNTER.depth)), woodMat);
  counter.position.set(COUNTER.x, COUNTER.height / 2, COUNTER.z);
  counter.name = 'counter';
  group.add(counter);

  // Basic lighting: soft ambient plus a warm key light. Shadows are enabled later by the quality level.
  const ambient = new THREE.HemisphereLight(0xfff4e0, 0x3a2f26, 0.9);
  const key = new THREE.PointLight(0xffd9a0, 28, 20, 2);
  key.position.set(0, H - 0.4, 0);
  group.add(ambient, key);

  return {
    group,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
