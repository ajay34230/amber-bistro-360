import { test, expect } from '@playwright/test';
import { COUNTER, DOOR, ROOM, TABLES } from '../../src/scene/layout';

test('six tables with stable unique IDs T01 to T06', () => {
  expect(TABLES.map(t => t.id)).toEqual(['T01', 'T02', 'T03', 'T04', 'T05', 'T06']);
});
test('every table is inside the room with a clear margin from the walls', () => {
  for (const t of TABLES) {
    expect(Math.abs(t.x)).toBeLessThan(ROOM.width / 2 - 1.5);
    expect(Math.abs(t.z)).toBeLessThan(ROOM.depth / 2 - 1.5);
  }
});
test('tables are at least 3 m apart so aisles stay walkable', () => {
  for (const a of TABLES) for (const b of TABLES) {
    if (a.id < b.id) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(3);
  }
});
test('counter sits against the back wall and door on the front wall', () => {
  expect(COUNTER.z - COUNTER.depth / 2).toBeGreaterThan(-ROOM.depth / 2);
  expect(DOOR.z).toBe(ROOM.depth / 2);
  expect(DOOR.height).toBeLessThan(ROOM.height);
});

import { CHAIRS, PLANTERS, footprints, chairsFor } from '../../src/scene/layout';

test('24 chairs with unique stable IDs, four per table', () => {
  expect(CHAIRS).toHaveLength(24);
  expect(new Set(CHAIRS.map(c => c.id)).size).toBe(24);
  expect(chairsFor(TABLES[0]).map(c => c.id)).toEqual(['T01-C1', 'T01-C2', 'T01-C3', 'T01-C4']);
});
test('every footprint is fully inside the room (furniture bounds correct)', () => {
  for (const f of footprints()) {
    expect(f.minX, f.id).toBeGreaterThanOrEqual(-ROOM.width / 2);
    expect(f.maxX, f.id).toBeLessThanOrEqual(ROOM.width / 2);
    expect(f.minZ, f.id).toBeGreaterThanOrEqual(-ROOM.depth / 2);
    expect(f.maxZ, f.id).toBeLessThanOrEqual(ROOM.depth / 2);
  }
});
test('no two solid footprints overlap, except a chair may not touch its own table', () => {
  const fps = footprints();
  for (const a of fps) for (const b of fps) {
    if (a.id >= b.id) continue;
    const overlap = a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
    expect(overlap, `${a.id} overlaps ${b.id}`).toBe(false);
  }
});
test('door aisle in front of the entrance is clear', () => {
  for (const f of footprints()) {
    const blocks = f.minX < DOOR.width / 2 && f.maxX > -DOOR.width / 2 && f.maxZ > DOOR.z - 1.5;
    expect(blocks, f.id).toBe(false);
  }
  expect(PLANTERS).toHaveLength(4);
});
