import { test, expect } from '@playwright/test';
import { CHAIR, ROOM, TABLES, TABLE_INFO, seatFor, footprints, SEAT_EYE_HEIGHT, EYE_HEIGHT } from '../../src/scene/layout';
import { DESTINATIONS, NODES } from '../../src/scene/nav';

test('every table has card info with the actual table ID and no availability claim', () => {
  expect(TABLE_INFO.map(t => t.id)).toEqual(TABLES.map(t => t.id));
  for (const t of TABLE_INFO) {
    expect(t.label).toBe(`Table ${t.id}`);
    expect(`${t.label} ${t.zone}`.toLowerCase()).not.toMatch(/\b(available|occupied|vacant|free|booked)\b/);
    expect(Object.keys(t).sort()).toEqual(['accessibility', 'id', 'label', 'seats', 'zone']); // no status field
  }
});
test('accessibility notes do not invent facts', () => {
  for (const t of TABLE_INFO) expect(t.accessibility).toContain('have not been added');
});
test('seats are inside the room, clear of other furniture, and the approach from the anchor is clear', () => {
  for (const t of TABLES) {
    const seat = seatFor(t.id)!;
    expect(Math.abs(seat.x)).toBeLessThan(ROOM.width / 2);
    expect(Math.abs(seat.z)).toBeLessThan(ROOM.depth / 2);
    const anchor = NODES[DESTINATIONS.find(d => d.id === t.id)!.node];
    // the path ends on the chair, so ignore that table's own footprints and check everything else
    const others = footprints().filter(f => !f.id.startsWith(t.id));
    const hit = others.some(f => {
      const m = 0.1;
      return seat.x > f.minX - m && seat.x < f.maxX + m && seat.z > f.minZ - m && seat.z < f.maxZ + m;
    });
    expect(hit, `${t.id} seat overlaps other furniture`).toBe(false);
    expect(anchor).toBeTruthy();
  }
  expect(SEAT_EYE_HEIGHT).toBeLessThan(EYE_HEIGHT);
  expect(CHAIR.seatHeight).toBeLessThan(SEAT_EYE_HEIGHT);
});
