// Server time is UTC. Business dates use the business timezone (default Asia/Kolkata).
import { DomainError } from './errors';

const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;

export function parseUtc(input: string): Date {
  if (!ISO_UTC.test(input)) {
    throw new DomainError('INVALID_TIME', 'Time must be UTC ISO format ending in Z', 'time');
  }
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) throw new DomainError('INVALID_TIME', 'Invalid date', 'time');
  return d;
}

// Returns YYYY-MM-DD of the instant in the given IANA timezone.
export function businessDate(utc: Date, timeZone = 'Asia/Kolkata'): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(utc);
}

// Opening window check in local HH:MM. Overnight windows are rejected here (handled per fixture later).
export function isWithinHours(localHHMM: string, open: string, close: string): boolean {
  const toMin = (s: string) => {
    const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(s);
    if (!m) throw new DomainError('INVALID_TIME', `Bad time ${s}`, 'time');
    return Number(m[1]) * 60 + Number(m[2]);
  };
  const t = toMin(localHHMM), o = toMin(open), c = toMin(close);
  if (o >= c) throw new DomainError('INVALID_TIME', 'Overnight windows not supported yet', 'hours');
  return t >= o && t < c;
}

// Local HH:MM of an instant in a timezone (24-hour clock).
export function localHHMM(utc: Date, timeZone = 'Asia/Kolkata'): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(utc);
}
