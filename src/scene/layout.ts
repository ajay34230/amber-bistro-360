// Room layout constants (D14/D15). Pure data so tests and the 2D map reuse the same numbers. Units: metres, y-up.
export const ROOM = { width: 14, depth: 11, height: 3.6 } as const; // x -7..7, z -5.5..5.5
export const EYE_HEIGHT = 1.55;
export const TABLES: { id: string; x: number; z: number }[] = [
  { id: 'T01', x: -4.5, z: -2 }, { id: 'T02', x: 0, z: -2 }, { id: 'T03', x: 4.5, z: -2 },
  { id: 'T04', x: -4.5, z: 2.2 }, { id: 'T05', x: 0, z: 2.2 }, { id: 'T06', x: 4.5, z: 2.2 },
];
export const COUNTER = { x: 0, z: -4.7, width: 6, depth: 0.9, height: 1.05 } as const;
export const DOOR = { x: 0, z: 5.5, width: 1.6, height: 2.3 } as const;
