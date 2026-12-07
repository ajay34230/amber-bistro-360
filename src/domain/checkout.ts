// Pure helpers for the checkout page (D31). The server prices everything; the browser sends choices only.
import { businessDate, isWithinHours, localHHMM } from './time';

export interface Choices { variant: string | null; mods: Record<string, string[]> }

// Cart detail format: "v=<variant>;m=<group>=<opt>+<opt>;<group>=...;n=<note>". The note is never sent in a quote line.
export function parseDetail(detail: string): Choices {
  const variant = /^v=([^;]*)/.exec(detail)?.[1] || null;
  const modPart = /;m=(.*?);n=/s.exec(detail)?.[1] ?? '';
  const mods: Record<string, string[]> = {};
  for (const seg of modPart.split(';')) {
    const eq = seg.indexOf('=');
    if (eq < 1) continue;
    const opts = seg.slice(eq + 1).split('+').filter(Boolean);
    if (opts.length) mods[seg.slice(0, eq)] = opts;
  }
  return { variant, mods };
}

export function toQuoteLines(lines: { slug: string; qty: number; detail: string }[]) {
  return lines.map(l => ({ slug: l.slug, ...parseDetail(l.detail), qty: l.qty }));
}

const SLOT_MS = 15 * 60_000;
export const PICKUP_LEAD_MINUTES = 15; // the server accepts 10; the page asks for 15 so a slow connection still passes

// Pickup times on a 15-minute grid, later today (business timezone) and inside opening hours.
export function pickupSlots(now: Date, open: string, close: string, timeZone: string, count: number): string[] {
  const out: string[] = [];
  const today = businessDate(now, timeZone);
  let t = Math.ceil((now.getTime() + PICKUP_LEAD_MINUTES * 60_000) / SLOT_MS) * SLOT_MS;
  for (let i = 0; i < 96 && out.length < count; i++, t += SLOT_MS) {
    const d = new Date(t);
    if (businessDate(d, timeZone) !== today) break;
    if (isWithinHours(localHHMM(d, timeZone), open, close)) out.push(d.toISOString());
  }
  return out;
}

export const DEMO_HOURS = { open: '11:00', close: '23:00', timeZone: 'Asia/Kolkata' };
