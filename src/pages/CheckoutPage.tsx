import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../cart';
import { Button } from '../design/Button';
import { TextField } from '../design/TextField';
import { formatINR, paise } from '../domain/money';
import { NOTE_MAX } from '../domain/options';
import { normalizePhone } from '../domain/phone';
import { DEMO_HOURS, pickupSlots, toQuoteLines } from '../domain/checkout';

// P08 checkout (D31). The server prices the cart and creates the order; this page sends choices and contact details only.
// Demo: no payment is taken. Every order is placed unpaid, to be settled at the counter.
interface QuoteView { id: string; mode: string; lines: { slug: string; name: string; qty: number; unitPaise: number; linePaise: number }[]; subtotalPaise: number; taxPaise: number; totalPaise: number }
interface PlacedOrder { publicRef: string; token: string; paymentStatus: string; mode: string; tableCode: string | null; pickupAt: string | null; totalPaise: number; contact: { name: string; phoneLast4: string } }
type Errors = Partial<Record<'name' | 'phone' | 'note' | 'tableCode' | 'pickupAt', string>>;

function newKey(): string {
  const c: Crypto = crypto;
  if (typeof c.randomUUID === 'function') return c.randomUUID();
  return Array.from(c.getRandomValues(new Uint8Array(16)), (x: number) => x.toString(16).padStart(2, '0')).join('');
}
const time = (iso: string) => new Intl.DateTimeFormat('en-IN', { timeZone: DEMO_HOURS.timeZone, hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso));

export function CheckoutPage() {
  const { lines, mode, clear, count } = useCart();
  const [quote, setQuote] = useState<QuoteView | null>(null);
  const [quoteState, setQuoteState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [refresh, setRefresh] = useState(0);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [tableCode, setTableCode] = useState('');
  const [pickupAt, setPickupAt] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [banner, setBanner] = useState<{ kind: 'status' | 'alert'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [placed, setPlaced] = useState<PlacedOrder | null>(null);
  const inFlight = useRef(false);
  const idemKey = useRef(newKey());
  const slots = useMemo(() => pickupSlots(new Date(), DEMO_HOURS.open, DEMO_HOURS.close, DEMO_HOURS.timeZone, 12), [refresh]);

  useEffect(() => { document.title = 'Checkout · Amber Bistro (demo)'; }, []);

  const quoteLines = useMemo(() => JSON.stringify(toQuoteLines(lines)), [lines]);
  useEffect(() => {
    if (placed || lines.length === 0 || mode === 'delivery') return;
    const ctl = new AbortController();
    setQuoteState('loading');
    fetch('/api/v1/quotes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode, lines: JSON.parse(quoteLines) }), signal: ctl.signal })
      .then(async r => {
        const body = await r.json().catch(() => null);
        if (!r.ok || !body) throw new Error(body?.error?.message ?? 'quote failed');
        idemKey.current = newKey(); // a new quote is a new order attempt
        setQuote(body as QuoteView);
        setQuoteState('ready');
      })
      .catch(e => { if (!ctl.signal.aborted) { setQuote(null); setQuoteState('error'); setBanner(b => b ?? { kind: 'alert', text: `We could not price your cart (${(e as Error).message}). Go back to the cart and try again.` }); } });
    return () => ctl.abort();
  }, [quoteLines, mode, refresh, placed, lines.length]);

  const place = useCallback(async (e: FormEvent) => {
    e.preventDefault();
    if (inFlight.current || !quote) return;
    const found: Errors = {};
    if (!name.trim()) found.name = 'Enter your name';
    if (!normalizePhone(phone)) found.phone = 'Enter a valid 10-digit mobile number';
    if (note.trim().length > NOTE_MAX) found.note = `Notes can be up to ${NOTE_MAX} characters`;
    if (mode === 'dine-in' && !/^T0[1-6]$/.test(tableCode.trim().toUpperCase())) found.tableCode = 'Enter a table code such as T02';
    setErrors(found);
    if (Object.keys(found).length) { setBanner(null); return; }

    inFlight.current = true; setSubmitting(true); setBanner(null);
    try {
      const body: Record<string, unknown> = { quoteId: quote.id, mode, contact: { name: name.trim(), phone: phone.trim() } };
      if (note.trim()) body.note = note.trim();
      if (mode === 'dine-in') body.tableCode = tableCode.trim().toUpperCase();
      if (mode === 'pickup' && pickupAt) body.pickupAt = pickupAt;
      let res: Response;
      try {
        res = await fetch('/api/v1/orders', { method: 'POST', headers: { 'content-type': 'application/json', 'idempotency-key': idemKey.current }, body: JSON.stringify(body) });
      } catch {
        setBanner({ kind: 'alert', text: 'We could not reach the server. Your order was not confirmed. Press Place order to try again; you will not be charged twice.' });
        return;
      }
      const data = await res.json().catch(() => null);
      if (res.ok && data) {
        try { window.localStorage.setItem(`amber.order.${data.publicRef}`, JSON.stringify({ token: data.token })); } catch { /* storage unavailable: the reference is still shown */ }
        setPlaced(data as PlacedOrder);
        clear();
        return;
      }
      const err = data?.error as { code?: string; message?: string; fields?: Errors } | undefined;
      if (res.status === 400 && err?.fields) { setErrors(err.fields); setBanner({ kind: 'alert', text: 'Check the highlighted fields.' }); }
      else if (err?.code === 'SLOT_FULL') setErrors({ pickupAt: err.message ?? 'That pickup time is full. Pick another time.' });
      else if (err?.code === 'QUOTE_CHANGED') { setBanner({ kind: 'status', text: 'Prices changed since you opened checkout. Review the new total, then place the order again.' }); setRefresh(n => n + 1); }
      else if (err?.code === 'QUOTE_EXPIRED') { setBanner({ kind: 'status', text: 'Your price quote expired, so we priced your cart again. Review the total and place the order again.' }); setRefresh(n => n + 1); }
      else if (err?.code === 'QUOTE_USED') setBanner({ kind: 'alert', text: 'This order was already placed. Check your order reference or start a new order from the menu.' });
      else setBanner({ kind: 'alert', text: err?.message ?? 'Something went wrong. Your order was not placed. Please try again.' });
    } finally {
      inFlight.current = false; setSubmitting(false);
    }
  }, [quote, name, phone, note, tableCode, pickupAt, mode, clear]);

  if (placed) {
    return (
      <main id="main">
        <h1 tabIndex={-1}>Order placed</h1>
        <p>Your reference: <strong>{placed.publicRef}</strong></p>
        <p>Payment: {placed.paymentStatus}. This is a demo, so no payment was taken. Pay at the counter.</p>
        <p>
          {placed.mode === 'dine-in' ? `Table ${placed.tableCode}.` : placed.pickupAt ? `Pickup at ${time(placed.pickupAt)}.` : 'Pickup as soon as it is ready.'}{' '}
          Total: {formatINR(paise(placed.totalPaise))}. Name: {placed.contact.name}, phone ending {placed.contact.phoneLast4}.
        </p>
        <p><Link to={`/orders/${placed.publicRef}`}>Track this order</Link> · <Link to="/menu">Back to the menu</Link></p>
      </main>
    );
  }

  if (lines.length === 0) {
    return (
      <main id="main">
        <h1>Checkout</h1>
        <section aria-labelledby="empty">
          <h2 id="empty">Your cart is empty</h2>
          <p><Link to="/menu">Browse the menu</Link></p>
        </section>
      </main>
    );
  }

  if (mode === 'delivery') {
    return (
      <main id="main">
        <h1>Checkout</h1>
        <p>Delivery is not available in the demo. <Link to="/cart">Choose pickup or dine-in in your cart.</Link></p>
      </main>
    );
  }

  return (
    <main id="main">
      <h1>Checkout</h1>
      <p><Link to="/cart">Back to cart</Link> · {count} items · {mode === 'dine-in' ? 'Dine-in' : 'Pickup'}</p>
      {banner && <p role={banner.kind}>{banner.text}</p>}

      <div className="checkout-grid">
      <section aria-labelledby="summary" className="bill">
        <h2 id="summary">Your order</h2>
        {quote ? (
          <>
            <ul>{quote.lines.map(l => <li key={l.slug + l.unitPaise}>{l.qty} × {l.name} — {formatINR(paise(l.linePaise))}</li>)}</ul>
            <p>Subtotal: {formatINR(paise(quote.subtotalPaise))}</p>
            <p>Tax (demo): {formatINR(paise(quote.taxPaise))}</p>
            <p className="bill-total">Total: {formatINR(paise(quote.totalPaise))}</p>
          </>
        ) : <p role="status">{quoteState === 'loading' ? 'Pricing your cart…' : 'Prices are not available right now.'}</p>}
      </section>

      <form onSubmit={place} noValidate aria-labelledby="details">
        <h2 id="details">Your details</h2>
        <TextField label="Your name" name="name" value={name} onChange={setName} error={errors.name} autoComplete="name" />
        <TextField label="Mobile number" name="phone" type="tel" value={phone} onChange={setPhone} error={errors.phone} autoComplete="tel" hint="Used only to reach you about this order." />
        {mode === 'dine-in' && <TextField label="Table code" name="tableCode" value={tableCode} onChange={setTableCode} error={errors.tableCode} hint="Printed on your table, for example T02." />}
        {mode === 'pickup' && (
          <div className="field">
            <label htmlFor="pickupAt">Pickup time</label>
            <select id="pickupAt" value={pickupAt} onChange={e => setPickupAt(e.target.value)} aria-invalid={Boolean(errors.pickupAt)} aria-describedby={errors.pickupAt ? 'pickupAt-error' : undefined}>
              <option value="">As soon as possible</option>
              {slots.map(s => <option key={s} value={s}>{time(s)}</option>)}
            </select>
            {errors.pickupAt && <p id="pickupAt-error" role="alert">{errors.pickupAt}</p>}
          </div>
        )}
        <TextField label="Note for the kitchen (optional)" name="note" multiline maxLength={NOTE_MAX} value={note} onChange={setNote} error={errors.note} />
        <p>Payments are simulated. You pay at the counter; nothing is charged online.</p>
        <Button type="submit" disabled={submitting || !quote}>{submitting ? 'Placing order…' : 'Place order'}</Button>
      </form>
      </div>
    </main>
  );
}
