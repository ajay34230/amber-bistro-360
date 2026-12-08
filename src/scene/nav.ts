// Waypoint graph, routing and path following (D17). Pure, so it is unit-tested without WebGL.
// Nodes sit on aisles clear of every furniture footprint. The camera only ever travels along edges, so it cannot cross furniture or walls.
import { ROOM, TABLES, COUNTER, footprints, type Footprint } from './layout';

export interface Pt { x: number; z: number }
export interface Destination { id: string; label: string; node: string; face: Pt }

const XS = { L4: -12, L3: -9, L2: -4.5, L1: -2.25, C: 0, R1: 2.25, R2: 4.5, R3: 9, R4: 12 } as const;
const ROWS = { B: -3.75, M: 0.1, F: 4.4 } as const;

export const NODES: Record<string, Pt> = {};
for (const [r, z] of Object.entries(ROWS)) for (const [c, x] of Object.entries(XS)) NODES[`${r}-${c}`] = { x, z };
// Side-aisle nodes between the table rows, only on the two clear columns x = +-2.25.
NODES['L1-A'] = { x: XS.L1, z: -2 }; NODES['L1-B'] = { x: XS.L1, z: 2.2 };
NODES['R1-A'] = { x: XS.R1, z: -2 }; NODES['R1-B'] = { x: XS.R1, z: 2.2 };

const chain = (ids: string[]): [string, string][] => ids.slice(1).map((id, i) => [ids[i], id]);
export const EDGES: [string, string][] = [
  ...(['B', 'M', 'F'] as const).flatMap(r => chain(['L4', 'L3', 'L2', 'L1', 'C', 'R1', 'R2', 'R3', 'R4'].map(c => `${r}-${c}`))),
  ...chain(['B-L1', 'L1-A', 'M-L1', 'L1-B', 'F-L1']),
  ...chain(['B-R1', 'R1-A', 'M-R1', 'R1-B', 'F-R1']),
];

export const ENTRY = 'F-C';
export const START_POSITION: Pt = NODES[ENTRY];

export const DESTINATIONS: Destination[] = [
  { id: 'ENTRANCE', label: 'Entrance', node: ENTRY, face: { x: 0, z: 0 } },
  { id: 'HALL', label: 'Main hall', node: 'M-C', face: { x: COUNTER.x, z: COUNTER.z } },
  { id: 'COUNTER', label: 'Counter', node: 'B-C', face: { x: COUNTER.x, z: COUNTER.z } },
  { id: 'LOUNGE', label: 'Sky lounge', node: 'M-L3', face: { x: -11, z: -1.9 } },
  { id: 'TERRACE', label: 'Garden terrace', node: 'M-R3', face: { x: 11, z: -1.9 } },
  { id: 'HOLO_DISH', label: 'Dish projector', node: 'B-L3', face: { x: -11, z: -4.95 } },
  { id: 'HOLO_MENU', label: 'Menu projector', node: 'B-R3', face: { x: 11, z: -4.95 } },
  ...TABLES.map((t, i): Destination => ({
    id: t.id, label: `Table ${t.id}`, node: i < 3 ? `B-${['L2', 'C', 'R2'][i]}` : `M-${['L2', 'C', 'R2'][i - 3]}`, face: { x: t.x, z: t.z },
  })),
];

const adj: Record<string, string[]> = {};
for (const id of Object.keys(NODES)) adj[id] = [];
for (const [a, b] of EDGES) { adj[a].push(b); adj[b].push(a); }

export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);

// Dijkstra over the small graph. Returns node IDs from -> to, or null if unreachable.
export function route(from: string, to: string): string[] | null {
  if (!NODES[from] || !NODES[to]) return null;
  const d: Record<string, number> = { [from]: 0 };
  const prev: Record<string, string> = {};
  const todo = new Set(Object.keys(NODES));
  while (todo.size) {
    let u: string | null = null;
    for (const id of todo) if (d[id] !== undefined && (u === null || d[id] < d[u])) u = id;
    if (u === null) break;
    todo.delete(u);
    if (u === to) break;
    for (const v of adj[u]) {
      const alt = d[u] + dist(NODES[u], NODES[v]);
      if (d[v] === undefined || alt < d[v]) { d[v] = alt; prev[v] = u; }
    }
  }
  if (d[to] === undefined) return null;
  const out = [to];
  while (out[0] !== from) out.unshift(prev[out[0]]);
  return out;
}

// Neighbour whose direction best matches (dx, dz); null if none points within about 60 degrees.
export function neighborInDirection(id: string, dx: number, dz: number): string | null {
  const len = Math.hypot(dx, dz) || 1;
  let best: string | null = null;
  let bestDot = 0.5;
  for (const n of adj[id] ?? []) {
    const e = { x: NODES[n].x - NODES[id].x, z: NODES[n].z - NODES[id].z };
    const dot = (e.x * dx + e.z * dz) / (Math.hypot(e.x, e.z) * len);
    if (dot > bestDot) { bestDot = dot; best = n; }
  }
  return best;
}

// Forward vector for a yaw (yaw 0 looks toward -z).
export const forwardOf = (yaw: number): Pt => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });
export const yawToward = (from: Pt, to: Pt): number => Math.atan2(-(to.x - from.x), -(to.z - from.z));

export function clampToRoom(p: Pt, margin = 0.5): Pt {
  return {
    x: Math.min(ROOM.width / 2 - margin, Math.max(-ROOM.width / 2 + margin, p.x)),
    z: Math.min(ROOM.depth / 2 - margin, Math.max(-ROOM.depth / 2 + margin, p.z)),
  };
}

// Liang-Barsky: does segment a-b enter the footprint inflated by margin?
export function segmentHits(a: Pt, b: Pt, f: Footprint, margin: number): boolean {
  const min = { x: f.minX - margin, z: f.minZ - margin }, max = { x: f.maxX + margin, z: f.maxZ + margin };
  let t0 = 0, t1 = 1;
  for (const [p, q, lo, hi] of [[a.x, b.x, min.x, max.x], [a.z, b.z, min.z, max.z]] as const) {
    const d = q - p;
    if (Math.abs(d) < 1e-12) { if (p < lo || p > hi) return false; continue; }
    let ta = (lo - p) / d, tb = (hi - p) / d;
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
    if (t0 > t1) return false;
  }
  return true;
}
export function segmentClear(a: Pt, b: Pt, margin = 0.3): boolean {
  return footprints().every(f => !segmentHits(a, b, f, margin));
}

// Point at distance d along a polyline (clamped to its ends).
export function positionAlong(pts: Pt[], d: number): Pt {
  if (pts.length === 1 || d <= 0) return pts[0];
  let left = d;
  for (let i = 1; i < pts.length; i++) {
    const seg = dist(pts[i - 1], pts[i]);
    if (left <= seg) { const t = seg === 0 ? 1 : left / seg; return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, z: pts[i - 1].z + (pts[i].z - pts[i - 1].z) * t }; }
    left -= seg;
  }
  return pts[pts.length - 1];
}
export const pathLength = (pts: Pt[]) => pts.slice(1).reduce((s, p, i) => s + dist(pts[i], p), 0);
