import { test, expect } from '@playwright/test';
import { reservationSlots, RESERVATION } from '../../src/domain/reservation';

const H = { open: '11:00', close: '23:00', timeZone: 'Asia/Kolkata' };
const noon = new Date('2026-12-07T06:30:00Z'); // 12:00 IST

test('future date: 30-minute starts from opening until a full sitting still fits before closing', () => {
  const s = reservationSlots('2026-12-08', noon, H.open, H.close, H.timeZone);
  expect(s).toHaveLength(22);
  expect(s[0]).toBe('2026-12-08T05:30:00.000Z'); // 11:00 IST
  expect(s[s.length - 1]).toBe('2026-12-08T16:00:00.000Z'); // 21:30 IST + 90 min = 23:00
});

test('today: nothing sooner than the minimum notice', () => {
  const s = reservationSlots('2026-12-07', noon, H.open, H.close, H.timeZone);
  expect(s[0]).toBe('2026-12-07T07:00:00.000Z'); // 12:30 IST = now + 30 min
});

test('past dates and dates beyond the booking window have no slots', () => {
  expect(reservationSlots('2026-12-06', noon, H.open, H.close, H.timeZone)).toEqual([]);
  expect(reservationSlots('2027-02-01', noon, H.open, H.close, H.timeZone)).toEqual([]);
});

test('constants are the documented demo policy', () => {
  expect(RESERVATION).toMatchObject({ durationMinutes: 90, bufferMinutes: 15, minNoticeMinutes: 30, cancelNoticeMinutes: 60, maxPartySize: 4, windowDays: 30 });
});
