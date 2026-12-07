import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '../design/Button';
import { TextField } from '../design/TextField';
import { RESERVATION } from '../domain/reservation';
import { businessDate, localHHMM } from '../domain/time';
import { normalizePhone } from '../domain/phone';
import { newKey } from '../domain/idempotency';

// P09 reserve a table (D37) and guest manage view (D38, opened with ?ref=). Demo: no deposit, no payment.
const TZ = 'Asia/Kolkata';
interface Slot { startsAt: string; tablesFree: number }
interface Booking { publicRef: string; status: string; partySize: number; tableCode: string; startsAt: string; endsAt: string; contact: { name: string; phoneLast4: string }; token?: string }
type Errors = Partial<Record<'startsAt' | 'partySize' | 'name' | 'phone' | 'note', string>>;
const STATUS: Record<string, string> = { confirmed: 'Confirmed', cancelled: 'Cancelled', seated: 'Seated', completed: 'Completed', no_show: 'No show' };
const key = (ref: string) => `amber.reservation.${ref}`;

const t12 = (iso: string) => { const [h, m] = localHHMM(new Date(iso), TZ).split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const dayText = (iso: string) => new Intl.DateTimeFormat('en-IN', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(iso));
const when = (b: { startsAt: string; endsAt: string }) => `${dayText(b.startsAt)}, ${t12(b.startsAt)} to ${t12(b.endsAt)}`;

interface PickerProps { date: string; setDate: (d: string) => void; party: number; setParty: (n: number) => void; value: string; onPick: (iso: string) => void; refresh: number; error?: string }
function TimePicker({ date, setDate, party, setParty, value, onPick, refresh, error }: PickerProps) {
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tick, setTick] = useState(0);
  const today = businessDate(new Date(), TZ);
  const last = businessDate(new Date(Date.now() + RESERVATION.windowDays * 86_400_000), TZ);

  useEffect(() => {
    if (!date) return;
    const ctl = new AbortController();
    setSlots(null); setFailed(false);
    fetch(`/api/v1/reservations/availability?date=${encodeURIComponent(date)}&party=${party}`, { signal: ctl.signal })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error('bad status'))))
      .then(b => setSlots((b as { slots: Slot[] }).slots))
      .catch(() => { if (!ctl.signal.aborted) setFailed(true); });
    return () => ctl.abort();
  }, [date, party, refresh, tick]);

  return (
    <>
      <div className="field">
        <label htmlFor="rdate">Date</label>
        <input id="rdate" type="date" min={today} max={last} value={date} onChange={e => setDate(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="rparty">Party size</label>
        <select id="rparty" value={party} onChange={e => setParty(Number(e.target.value))}>
          {Array.from({ length: RESERVATION.maxPartySize }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n}</option>)}
        </select>
        <p>Larger groups: please call us.</p>
      </div>
      <fieldset>
        <legend>Time</legend>
        {slots === null && !failed && <p role="status">Loading times…</p>}
        {failed && <p role="alert">We could not load times. <Button onClick={() => setTick(n => n + 1)}>Try again</Button></p>}
        {slots?.length === 0 && <p>No times on this date. Pick another date.</p>}
        {slots?.map(s => {
          const full = s.tablesFree === 0;
          return (
            <label key={s.startsAt} style={{ display: 'inline-flex', gap: 6, marginRight: 14 }}>
              <input type="radio" name="time" value={s.startsAt} checked={value === s.startsAt} disabled={full} onChange={() => onPick(s.startsAt)} />
              {t12(s.startsAt)}{full ? ' (full)' : ''}
            </label>
          );
        })}
        {error && <p role="alert">{error}</p>}
      </fieldset>
    </>
  );
}

function BookView() {
  const [params] = useSearchParams();
  const pref = /^T0[1-6]$/.test(params.get('table') ?? '') ? (params.get('table') as string) : null;
  const [date, setDate] = useState(() => businessDate(new Date(), TZ));
  const [party, setParty] = useState(2);
  const [startsAt, setStartsAt] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState(pref ? `Table preference: ${pref}` : '');
  const [errors, setErrors] = useState<Errors>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Booking | null>(null);
  const attempt = useRef({ sig: '', key: '' });
  const inFlight = useRef(false);

  useEffect(() => { document.title = 'Reserve a table · Amber Bistro (demo)'; }, []);

  async function submit() {
    if (inFlight.current) return;
    const found: Errors = {};
    if (!startsAt) found.startsAt = 'Pick a time';
    if (!name.trim()) found.name = 'Enter your name';
    if (!normalizePhone(phone)) found.phone = 'Enter a valid 10-digit mobile number';
    if (note.trim().length > 140) found.note = 'Notes can be up to 140 characters';
    setErrors(found);
    if (Object.keys(found).length) { setBanner(null); return; }
    const body: Record<string, unknown> = { startsAt, partySize: party, contact: { name: name.trim(), phone: phone.trim() } };
    if (note.trim()) body.note = note.trim();
    const sig = JSON.stringify(body);
    if (attempt.current.sig !== sig) attempt.current = { sig, key: newKey() };
    inFlight.current = true; setBusy(true); setBanner(null);
    try {
      let res: Response;
      try {
        res = await fetch('/api/v1/reservations', { method: 'POST', headers: { 'content-type': 'application/json', 'idempotency-key': attempt.current.key }, body: sig });
      } catch {
        setBanner('We could not reach the server. Your booking was not confirmed. Press Book table to try again; you will not be booked twice.');
        return;
      }
      const data = await res.json().catch(() => null);
      if (res.ok && data) {
        try { window.localStorage.setItem(key(data.publicRef), JSON.stringify({ token: data.token })); } catch { /* the reference is still shown */ }
        setDone(data as Booking);
        return;
      }
      const e = data?.error as { code?: string; message?: string; fields?: Errors } | undefined;
      if (res.status === 400 && e?.fields) { setErrors(e.fields); setBanner('Check the highlighted fields.'); }
      else if (e?.code === 'SLOT_UNAVAILABLE') { setBanner(e.message ?? 'No table is free at that time. Pick another time.'); setStartsAt(''); setRefresh(n => n + 1); }
      else setBanner(e?.message ?? 'Something went wrong. Your booking was not made. Please try again.');
    } finally { inFlight.current = false; setBusy(false); }
  }

  if (done) {
    return (
      <main id="main">
        <h1 tabIndex={-1}>Table booked</h1>
        <p>Your reference: <strong>{done.publicRef}</strong></p>
        <p>{when(done)} · Table {done.tableCode} · party of {done.partySize}. Demo booking: no deposit.</p>
        <p><Link to={`/reserve?ref=${done.publicRef}`}>Manage this booking</Link> · <Link to="/menu">See the menu</Link></p>
      </main>
    );
  }
  return (
    <main id="main">
      <h1>Reserve a table</h1>
      {pref && <p>You asked about {pref}. We cannot promise a specific table online; your preference is added to the note and the host will try to seat you there.</p>}
      {banner && <p role="alert">{banner}</p>}
      <form onSubmit={e => { e.preventDefault(); void submit(); }} noValidate>
        <TimePicker date={date} setDate={d => { setDate(d); setStartsAt(''); }} party={party} setParty={n => { setParty(n); setStartsAt(''); }} value={startsAt} onPick={setStartsAt} refresh={refresh} error={errors.startsAt} />
        <TextField label="Your name" name="name" value={name} onChange={setName} error={errors.name} autoComplete="name" />
        <TextField label="Mobile number" name="phone" type="tel" value={phone} onChange={setPhone} error={errors.phone} autoComplete="tel" hint="Used only to reach you about this booking." />
        <TextField label="Note (optional)" name="note" multiline maxLength={140} value={note} onChange={setNote} error={errors.note} />
        <Button type="submit" disabled={busy}>{busy ? 'Booking…' : 'Book table'}</Button>
      </form>
    </main>
  );
}

function ManageView({ refCode }: { refCode: string }) {
  const [token] = useState(() => {
    const frag = /(?:^#|&)t=([^&]+)/.exec(window.location.hash)?.[1];
    try {
      if (frag) { window.localStorage.setItem(key(refCode), JSON.stringify({ token: frag })); return frag; }
      const s = window.localStorage.getItem(key(refCode));
      return s ? (JSON.parse(s).token as string) : null;
    } catch { return frag ?? null; }
  });
  const [b, setB] = useState<Booking | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'notfound' | 'error'>(token ? 'loading' : 'notfound');
  const [banner, setBanner] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [changing, setChanging] = useState(false);
  const [date, setDate] = useState('');
  const [party, setParty] = useState(2);
  const [startsAt, setStartsAt] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => { document.title = `Booking ${refCode} · Amber Bistro (demo)`; }, [refCode]);
  useEffect(() => {
    if (!token) return;
    fetch(`/api/v1/reservations/${encodeURIComponent(refCode)}`, { headers: { 'x-reservation-token': token } })
      .then(async r => { if (r.status === 404) return setState('notfound'); if (!r.ok) throw new Error('bad'); setB(await r.json() as Booking); setState('ready'); })
      .catch(() => setState('error'));
  }, [token, refCode]);

  async function act(what: 'cancel' | 'modify', body: object) {
    if (!token || busy) return;
    setBusy(true); setBanner(null);
    try {
      const r = await fetch(`/api/v1/reservations/${encodeURIComponent(refCode)}/${what}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-reservation-token': token }, body: JSON.stringify(body) });
      const data = await r.json().catch(() => null);
      if (r.ok) {
        if (what === 'cancel') {
          const fresh = await fetch(`/api/v1/reservations/${encodeURIComponent(refCode)}`, { headers: { 'x-reservation-token': token } });
          if (fresh.ok) setB(await fresh.json() as Booking);
          setConfirming(false);
        } else { setB(data as Booking); setChanging(false); setStartsAt(''); }
        return;
      }
      setBanner(data?.error?.message ?? 'Something went wrong. Nothing was changed.');
      setConfirming(false);
      if (what === 'modify') setRefresh(n => n + 1);
    } catch { setBanner('We could not reach the server. Nothing was changed. Please try again.'); } finally { setBusy(false); }
  }

  const head = <h1>Booking {refCode}</h1>;
  if (!token) return <main id="main">{head}<p>We cannot open this booking on this device. Use the link you were given when you booked, or <Link to="/reserve">make a new booking</Link>.</p></main>;
  if (state === 'notfound') return <main id="main">{head}<p role="alert">This booking was not found, or the link is not valid. <Link to="/reserve">Make a new booking</Link></p></main>;
  if (!b) return <main id="main">{head}{state === 'error' ? <p role="alert">We could not load this booking. Please reload the page.</p> : <p role="status">Loading your booking…</p>}</main>;

  const live = b.status === 'confirmed';
  return (
    <main id="main">
      {head}
      <p aria-live="polite">Status: {STATUS[b.status] ?? b.status}</p>
      <p>{when(b)} · Table {b.tableCode} · party of {b.partySize} · {b.contact.name}, phone ending {b.contact.phoneLast4}</p>
      {banner && <p role="alert">{banner}</p>}
      {live && !changing && !confirming && (
        <p>
          <Button onClick={() => { setDate(businessDate(new Date(b.startsAt), TZ)); setParty(b.partySize); setChanging(true); }}>Change time or party</Button>{' '}
          <Button onClick={() => setConfirming(true)}>Cancel booking</Button>
        </p>
      )}
      {confirming && (
        <p>Cancel this booking? <Button onClick={() => void act('cancel', {})} disabled={busy}>Yes, cancel booking</Button>{' '}<Button onClick={() => setConfirming(false)}>Keep booking</Button></p>
      )}
      {changing && (
        <section aria-labelledby="chg">
          <h2 id="chg">Change your booking</h2>
          <TimePicker date={date} setDate={d => { setDate(d); setStartsAt(''); }} party={party} setParty={n => { setParty(n); setStartsAt(''); }} value={startsAt} onPick={setStartsAt} refresh={refresh} />
          <Button onClick={() => (startsAt ? void act('modify', { startsAt, partySize: party }) : setBanner('Pick a new time first.'))} disabled={busy}>Move booking</Button>{' '}
          <Button onClick={() => { setChanging(false); setBanner(null); }}>Keep my booking as it is</Button>
        </section>
      )}
      <p><Link to="/reserve">Make another booking</Link> · <Link to="/menu">See the menu</Link></p>
    </main>
  );
}

export function ReservePage() {
  const [params] = useSearchParams();
  const ref = params.get('ref');
  return ref && /^RS-[A-Z0-9]{8}$/.test(ref) ? <ManageView refCode={ref} key={ref} /> : <BookView />;
}
