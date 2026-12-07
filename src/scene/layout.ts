// Room layout constants (D14/D15). Pure data so tests and the 2D map reuse the same numbers. Units: metres, y-up.
export const ROOM = { width: 14, depth: 11, height: 3.6 } as const; // x -7..7, z -5.5..5.5
export const EYE_HEIGHT = 1.55;
export const TABLES: { id: string; x: number; z: number }[] = [
  { id: 'T01', x: -4.5, z: -2 }, { id: 'T02', x: 0, z: -2 }, { id: 'T03', x: 4.5, z: -2 },
  { id: 'T04', x: -4.5, z: 2.2 }, { id: 'T05', x: 0, z: 2.2 }, { id: 'T06', x: 4.5, z: 2.2 },
];
export const COUNTER = { x: 0, z: -4.7, width: 6, depth: 0.9, height: 1.05 } as const;
export const DOOR = { x: 0, z: 5.5, width: 1.6, height: 2.3 } as const;

// ---- Furniture layout (D15). Pure data: same numbers feed the 3D factory, the 2D map and collision tests. ----
export const TABLE_TOP = { radius: 0.55, height: 0.75 } as const;
export const CHAIR = { size: 0.5, seatHeight: 0.46, backHeight: 0.5, ringRadius: 0.95 } as const;
export const PENDANT_Y = 2.7;
export const PLANTERS: { id: string; x: number; z: number }[] = [
  { id: 'PL1', x: -6.3, z: -4.8 }, { id: 'PL2', x: 6.3, z: -4.8 }, { id: 'PL3', x: -6.3, z: 4.8 }, { id: 'PL4', x: 6.3, z: 4.8 },
];
export const SHELVES: { id: string; x: number; y: number; z: number; width: number }[] = [
  { id: 'SH1', x: 0, y: 1.7, z: -5.3, width: 5 }, { id: 'SH2', x: 0, y: 2.2, z: -5.3, width: 5 },
];
export const BOOTH = { id: 'BO1', x: -6.55, z: 0, length: 2, depth: 0.8 } as const; // against the left wall

export interface ChairSpot { id: string; tableId: string; x: number; z: number; rotY: number }

// Four chairs per table at 90 degree steps, each facing the table centre.
export function chairsFor(table: { id: string; x: number; z: number }): ChairSpot[] {
  return [0, 1, 2, 3].map(i => {
    const a = (i * Math.PI) / 2;
    return {
      id: `${table.id}-C${i + 1}`, tableId: table.id,
      x: table.x + Math.sin(a) * CHAIR.ringRadius, z: table.z + Math.cos(a) * CHAIR.ringRadius,
      rotY: a + Math.PI,
    };
  });
}
export const CHAIRS: ChairSpot[] = TABLES.flatMap(chairsFor);

export interface Footprint { id: string; minX: number; maxX: number; minZ: number; maxZ: number }
const box = (id: string, x: number, z: number, hx: number, hz: number): Footprint => ({ id, minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz });

// Axis-aligned floor footprints of everything solid. Chairs sit at multiples of 90 degrees so AABBs are exact.
export function footprints(): Footprint[] {
  return [
    ...TABLES.map(t => box(t.id, t.x, t.z, TABLE_TOP.radius, TABLE_TOP.radius)),
    ...CHAIRS.map(c => box(c.id, c.x, c.z, CHAIR.size / 2, CHAIR.size / 2)),
    ...PLANTERS.map(p => box(p.id, p.x, p.z, 0.35, 0.35)),
    box(BOOTH.id, BOOTH.x, BOOTH.z, BOOTH.depth / 2, BOOTH.length / 2),
    box('COUNTER', COUNTER.x, COUNTER.z, COUNTER.width / 2, COUNTER.depth / 2),
  ];
}

// ---- Table facts shown on the table card (D19). Only layout-derived facts. Anything the owner has not supplied says so. ----
export const SEAT_EYE_HEIGHT = 1.15;
export interface TableInfo { id: string; label: string; zone: string; seats: number; accessibility: string }
export const TABLE_INFO: TableInfo[] = TABLES.map(t => ({
  id: t.id,
  label: `Table ${t.id}`,
  zone: `Main hall, ${t.z < 0 ? 'back' : 'front'} row`,
  seats: 4,
  accessibility: 'Step-free access details have not been added yet. Please ask staff.',
}));
// Seat used for the seated view: the chair on the counter side of the table, so the approach from the aisle is clear.
export function seatFor(tableId: string): { x: number; z: number } | null {
  const t = TABLES.find(x => x.id === tableId);
  return t ? { x: t.x, z: t.z - CHAIR.ringRadius } : null;
}
