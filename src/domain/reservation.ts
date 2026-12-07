// Reservation policy and slot rules (D36). Demo values; the owner will edit them in settings later.
import { businessDate, localHHMM } from './time';

export const RESERVATION = { durationMinutes: 90, bufferMinutes: 15, minNoticeMinutes: 30, cancelNoticeMinutes: 60, maxPartySize: 4, windowDays: 30, gridMinutes: 30 } as const;

const toMin = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

// UTC start times on the 30-minute grid for one business date: inside the booking window, at least the minimum notice away,
// and with a whole sitting finishing before closing.
export function reservationSlots(date: string, now: Date, open: string, close: string, timeZone: string): string[] {
  const today = businessDate(now, timeZone);
  const last = businessDate(new Date(now.getTime() + RESERVATION.windowDays * 86_400_000), timeZone);
  if (date < today || date > last) return [];
  const o = toMin(open), c = toMin(close);
  const step = RESERVATION.gridMinutes * 60_000;
  const base = Date.parse(`${date}T00:00:00Z`) - 24 * 3_600_000;
  const earliest = now.getTime() + RESERVATION.minNoticeMinutes * 60_000;
  const out: string[] = [];
  for (let t = base; t < base + 72 * 3_600_000; t += step) {
    if (t < earliest) continue;
    const d = new Date(t);
    if (businessDate(d, timeZone) !== date) continue;
    const m = toMin(localHHMM(d, timeZone));
    if (m >= o && m + RESERVATION.durationMinutes <= c) out.push(d.toISOString());
  }
  return out;
}
