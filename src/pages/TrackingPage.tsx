import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '../design/Button';
import { formatINR, paise } from '../domain/money';

// P10 order tracking (D35). The guest token comes from the link fragment (#t=...) or from this device's storage.
// Polls while the order is open; stops when it is completed or cancelled, and while the tab is hidden.
interface OrderView {
  publicRef: string; status: string; paymentStatus: string; mode: string; tableCode: string | null; pickupAt: string | null;
  subtotalPaise: number; taxPaise: number; totalPaise: number; contact: { name: string; phoneLast4: string };
  lines: { slug: string; name: string; qty: number; linePaise: number }[];
  events: { type: string; at: string }[];
}
const LABEL: Record<string, string> = { placed: 'Order received', accepted: 'Accepted', preparing: 'Being prepared', ready: 'Ready', completed: 'Completed', cancelled: 'Cancelled' };
const label = (s: string) => LABEL[s] ?? s;
const POLL_MS = 10_000;
const key = (ref: string) => `amber.order.${ref}`;
const tz = 'Asia/Kolkata';
const clock = (iso: string) => new Intl.DateTimeFormat('en-IN', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso));

function findToken(ref: string): string | null {
  const frag = /(?:^#|&)t=([^&]+)/.exec(window.location.hash)?.[1];
  try {
    if (frag) { window.localStorage.setItem(key(ref), JSON.stringify({ token: frag })); return frag; }
    const stored = window.localStorage.getItem(key(ref));
    return stored ? (JSON.parse(stored).token as string) : null;
  } catch { return frag ?? null; }
}

export function TrackingPage() {
  const { publicRef = '' } = useParams();
  const [token] = useState(() => findToken(publicRef));
  const [order, setOrder] = useState<OrderView | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'notfound' | 'error'>(token ? 'loading' : 'notfound');
  const busy = useRef(false);

  useEffect(() => { document.title = `Order ${publicRef} · Amber Bistro (demo)`; }, [publicRef]);

  const load = useCallback(async () => {
    if (!token || busy.current) return;
    busy.current = true;
    try {
      const r = await fetch(`/api/v1/orders/${encodeURIComponent(publicRef)}`, { headers: { 'x-order-token': token } });
      if (r.status === 404) { setState('notfound'); return; }
      if (!r.ok) throw new Error('bad status');
      setOrder(await r.json() as OrderView);
      setState('ready');
    } catch { setState(s => (s === 'ready' ? s : 'error')); } finally { busy.current = false; }
  }, [token, publicRef]);

  useEffect(() => { void load(); }, [load]);

  const open = order !== null && order.status !== 'completed' && order.status !== 'cancelled';
  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => { if (!document.hidden) void load(); }, POLL_MS);
    return () => window.clearInterval(id);
  }, [open, load]);

  if (!token) {
    return <main id="main"><h1>Order {publicRef}</h1><p>We cannot open this order on this device. Open the link you were given when you placed the order, or <Link to="/menu">start a new order</Link>.</p></main>;
  }
  if (state === 'notfound') {
    return <main id="main"><h1>Order {publicRef}</h1><p role="alert">This order was not found, or the link is not valid. <Link to="/menu">Browse the menu</Link></p></main>;
  }
  if (!order) {
    return (
      <main id="main"><h1>Order {publicRef}</h1>
        {state === 'error' ? <p role="alert">We could not load this order. <Button onClick={() => { setState('loading'); void load(); }}>Try again</Button></p> : <p role="status">Loading your order…</p>}
      </main>
    );
  }
  return (
    <main id="main">
      <h1>Order {order.publicRef}</h1>
      <p aria-live="polite">Status: {label(order.status)}</p>
      <p>Payment: {order.paymentStatus}{order.paymentStatus === 'unpaid' ? '. Demo order: pay at the counter.' : ''}</p>
      <p>{order.mode === 'dine-in' ? `Table ${order.tableCode}` : order.pickupAt ? `Pickup at ${clock(order.pickupAt)}` : 'Pickup as soon as it is ready'} · {order.contact.name}, phone ending {order.contact.phoneLast4}</p>
      <Button onClick={() => void load()}>Refresh status</Button>
      {state === 'error' && <p role="alert">Could not refresh just now. Showing the last known status.</p>}

      <section aria-labelledby="items" className="bill"><h2 id="items">Items</h2>
        <ul>{order.lines.map(l => <li key={l.slug + l.linePaise}>{l.qty} × {l.name} — {formatINR(paise(l.linePaise))}</li>)}</ul>
        <p>Subtotal: {formatINR(paise(order.subtotalPaise))}</p>
        <p>Tax (demo): {formatINR(paise(order.taxPaise))}</p>
        <p className="bill-total">Total: {formatINR(paise(order.totalPaise))}</p>
      </section>

      <section aria-labelledby="history"><h2 id="history">History</h2>
        <ol>{order.events.map((e, i) => <li key={i}>{label(e.type)} · {clock(e.at)}</li>)}</ol>
      </section>
      <p><Link to="/menu">Back to the menu</Link></p>
    </main>
  );
}
