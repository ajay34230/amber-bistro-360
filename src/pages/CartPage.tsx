import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MODES, useCart, type Mode } from '../cart';
import { RESTAURANT } from '../data/menu';
import { Button } from '../design/Button';
import { ConfirmDialog } from '../design/ConfirmDialog';
import { formatINR, paise } from '../domain/money';

const MODE_LABEL: Record<Mode, string> = { pickup: 'Pickup', 'dine-in': 'Dine-in', delivery: 'Delivery (not available in demo)' };

// Plain-language summary of a line's choices. Notes are shown only while in memory, never saved.
function describe(detail: string): string {
  const v = /v=([^;]*)/.exec(detail)?.[1] ?? '';
  const m = /m=([^;]*)/.exec(detail)?.[1] ?? '';
  const parts = [v && `Size: ${v}`, m && `Options: ${m.replace(/[=+]/g, c => (c === '=' ? ' ' : ', '))}`].filter(Boolean);
  return parts.join('. ');
}

export function CartPage() {
  const { lines, mode, setMode, setQty, removeLine, clear, subtotal, tax, total, count, notice, dismissNotice } = useCart();
  const [confirmClear, setConfirmClear] = useState(false);
  useEffect(() => { document.title = 'Cart · Amber Bistro (demo)'; }, []);

  return (
    <main id="main">
      <h1>Cart</h1>
      {notice && (
        <p role="status">{notice} <Button onClick={dismissNotice}>Dismiss</Button></p>
      )}

      {lines.length === 0 ? (
        <section aria-labelledby="empty">
          <h2 id="empty">Your cart is empty</h2>
          <p><Link to="/menu">Browse the menu</Link></p>
        </section>
      ) : (
        <>
          <ul className="cart-lines">
            {lines.map(l => (
              <li key={l.key}>
                <strong>{l.name}</strong> {describe(l.detail)} — {formatINR(paise(l.unitPaise))} each
                <div>
                  <Button onClick={() => setQty(l.key, l.qty - 1)} disabled={l.qty <= 1} aria-label={`Decrease ${l.name}`}>−</Button>{' '}
                  <span aria-live="polite">Quantity {l.qty}</span>{' '}
                  <Button onClick={() => setQty(l.key, l.qty + 1)} disabled={l.qty >= 99} aria-label={`Increase ${l.name}`}>+</Button>{' '}
                  <Button onClick={() => removeLine(l.key)} aria-label={`Remove ${l.name}`}>Remove</Button>
                </div>
              </li>
            ))}
          </ul>

          <fieldset>
            <legend>How do you want your order?</legend>
            {MODES.map(m => (
              <label key={m} className="choice">
                <input type="radio" name="mode" value={m} checked={mode === m} disabled={m === 'delivery'} onChange={() => setMode(m)} />{' '}
                {MODE_LABEL[m]}
              </label>
            ))}
          </fieldset>

          <section aria-labelledby="totals" className="bill">
            <h2 id="totals">Summary</h2>
            <p>Items: {count}</p>
            <p>Subtotal: {formatINR(paise(subtotal))}</p>
            <p>Tax ({RESTAURANT.taxPercent}%, demo): {formatINR(paise(tax))}</p>
            <p className="bill-total">Total: {formatINR(paise(total))}</p>
            <p>Payments are simulated.</p>
            {mode === 'delivery'
              ? <p>Delivery is not available in the demo. Choose pickup or dine-in to continue.</p>
              : <Link className="btn" to="/checkout">Proceed to checkout</Link>}{' '}
            <Button onClick={() => setConfirmClear(true)}>Clear cart</Button>
            <ConfirmDialog
              open={confirmClear}
              title="Clear cart?"
              consequence="All items will be removed from your cart. This cannot be undone."
              confirmLabel="Clear cart"
              onCancel={() => setConfirmClear(false)}
              onConfirm={() => { clear(); setConfirmClear(false); }}
            />
          </section>
        </>
      )}
    </main>
  );
}

