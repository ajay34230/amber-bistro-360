import { test, expect } from '@playwright/test';
import { DESTINATIONS, EDGES, ENTRY, NODES, clampToRoom, forwardOf, neighborInDirection, pathLength, positionAlong, route, segmentClear, yawToward } from '../../src/scene/nav';
import { footprints } from '../../src/scene/layout';

test('every waypoint is clear of furniture by at least 0.3 m', () => {
  const fps = footprints();
  for (const [id, p] of Object.entries(NODES)) {
    for (const f of fps) {
      const inside = p.x > f.minX - 0.3 && p.x < f.maxX + 0.3 && p.z > f.minZ - 0.3 && p.z < f.maxZ + 0.3;
      expect(inside, `${id} too close to ${f.id}`).toBe(false);
    }
  }
});
test('every edge crosses no furniture (0.3 m margin)', () => {
  for (const [a, b] of EDGES) expect(segmentClear(NODES[a], NODES[b]), `${a}-${b}`).toBe(true);
});
test('every node and every destination is reachable from the entrance', () => {
  for (const id of Object.keys(NODES)) expect(route(ENTRY, id), id).not.toBeNull();
  for (const d of DESTINATIONS) expect(route(ENTRY, d.node), d.id).not.toBeNull();
});
test('destinations cover the entrance, main hall, counter and all six tables', () => {
  expect(DESTINATIONS.map(d => d.id)).toEqual(['ENTRANCE', 'HALL', 'COUNTER', 'LOUNGE', 'TERRACE', 'HOLO_DISH', 'HOLO_MENU', 'T01', 'T02', 'T03', 'T04', 'T05', 'T06']);
});
test('route is a shortest path along edges', () => {
  const r = route('F-C', 'B-C')!;
  for (let i = 1; i < r.length; i++) expect(EDGES.some(([a, b]) => (a === r[i - 1] && b === r[i]) || (b === r[i - 1] && a === r[i]))).toBe(true);
  expect(route('F-C', 'F-C')).toEqual(['F-C']);
  expect(route('F-C', 'nope')).toBeNull();
});
test('a furniture-crossing straight line is detected as blocked', () => {
  expect(segmentClear(NODES['F-C'], NODES['M-C'])).toBe(false); // passes through T05
});
test('direction picking follows the view and returns null when blocked', () => {
  expect(neighborInDirection('F-C', 0, -1)).toBeNull(); // forward from the entrance is furniture
  expect(neighborInDirection('F-C', -1, 0)).toBe('F-L1');
  expect(neighborInDirection('F-L1', 0, -1)).toBe('L1-B');
});
test('yaw helpers: facing -z is yaw 0, forwardOf inverts yawToward', () => {
  expect(yawToward({ x: 0, z: 0 }, { x: 0, z: -5 })).toBeCloseTo(0);
  const y = yawToward({ x: 0, z: 0 }, { x: 3, z: 0 });
  const f = forwardOf(y);
  expect(f.x).toBeCloseTo(1); expect(f.z).toBeCloseTo(0);
});
test('positions are clamped inside the room and path follower interpolates', () => {
  expect(clampToRoom({ x: 100, z: -100 })).toEqual({ x: 13.5, z: -5 });
  const pts = [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 3 }];
  expect(pathLength(pts)).toBe(7);
  expect(positionAlong(pts, 2)).toEqual({ x: 2, z: 0 });
  expect(positionAlong(pts, 5)).toEqual({ x: 4, z: 1 });
  expect(positionAlong(pts, 99)).toEqual({ x: 4, z: 3 });
});
