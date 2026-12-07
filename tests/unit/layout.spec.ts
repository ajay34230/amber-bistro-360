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
