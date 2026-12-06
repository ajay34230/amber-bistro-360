import { useEffect, useState, type ComponentType } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { CartProvider, useCart } from './cart';
import { Button } from './design/Button';
import { ConfirmDialog } from './design/ConfirmDialog';
import { TextField } from './design/TextField';
import { Toast } from './design/Toast';
import { MENU, RESTAURANT } from './data/menu';
import { ROUTES, type RouteDef } from './routes';

function SkipLink() {
  return <a href="#main" className="skip-link">Skip to content</a>;
}

function Footer() {
  return (
    <footer>
      <p>
        {RESTAURANT.name} (demo) · Open {RESTAURANT.hours}
      </p>
      <nav aria-label="Footer">
        <Link to="/faq">FAQ and policies</Link> <Link to="/about">About</Link> <Link to="/contact">Contact</Link>
      </nav>
      <p>Contact details appear here once the owner provides them.</p>
    </footer>
  );
}

// Sets the document title per route so each screen has a distinct title.
function RouteTitle({ title }: { title: string }) {
  useEffect(() => {
    document.title = `${title} · ${RESTAURANT.name} (demo)`;
  }, [title]);
  return null;
}

function Header() {
  const { count } = useCart();
  return (
    <header>
      <Link to="/">{RESTAURANT.name}</Link>{' '}
      <nav aria-label="Main">
        <Link to="/explore">Virtual tour</Link> <Link to="/menu">Menu</Link>{' '}
        <Link to="/cart">Order</Link> <Link to="/reserve">Reserve</Link> <Link to="/contact">Contact</Link>{' '}
        <Link to="/account">Account</Link>
      </nav>
      <span aria-live="polite">Cart: {count} items</span>
    </header>
  );
}

function Home() {
  return (
    <main id="main">
      <h1>{RESTAURANT.name}</h1>
      <p>Hours: {RESTAURANT.hours}</p>
      <p>Demo site. Payments are simulated. No real orders are taken.</p>
      <Link to="/menu">Browse menu</Link>
    </main>
  );
}

function Menu() {
  const { add, subtotal, tax, total, count, clear } = useCart();
  const [notice, setNotice] = useState('');
  const [note, setNote] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const placeOrder = () => {
    if (count === 0 || note.length > 140) return;
    setNotice(`Demo order placed (simulated). Total INR ${total}. No payment taken.`);
    clear();
    setNote('');
  };
  return (
    <main id="main">
      <h1>Menu</h1>
      <ul>
        {MENU.map(item => (
          <li key={item.id}>
            <strong>{item.name}</strong> ({item.veg ? 'veg' : 'non-veg'}), INR {item.price}. {item.description}{' '}
            <Button onClick={() => add(item.id)} aria-label={`Add ${item.name}`}>
              Add
            </Button>
          </li>
        ))}
      </ul>
      <section aria-labelledby="summary">
        <h2 id="summary">Order summary</h2>
        <p>Subtotal: INR {subtotal}</p>
        <p>Tax ({RESTAURANT.taxPercent}%, demo): INR {tax}</p>
        <p>Total: INR {total}</p>
        <TextField
          id="kitchen-note"
          label="Note for kitchen (optional)"
          value={note}
          onChange={setNote}
          maxLength={140}
          hint="Notes do not guarantee allergen-free preparation. Tell staff about allergies directly."
        />
        <Button onClick={placeOrder} disabled={count === 0 || note.length > 140}>
          Place simulated order
        </Button>{' '}
        <Button onClick={() => setConfirmClear(true)} disabled={count === 0}>
          Clear cart
        </Button>
        <ConfirmDialog
          open={confirmClear}
          title="Clear cart?"
          consequence="All items will be removed from your cart. This cannot be undone."
          confirmLabel="Clear cart"
          onCancel={() => setConfirmClear(false)}
          onConfirm={() => {
            clear();
            setConfirmClear(false);
            setNotice('Cart cleared.');
          }}
        />
        <Toast message={notice} />
      </section>
    </main>
  );
}

// Screens built so far. Every other route renders a labeled placeholder until its phase is built.
const IMPLEMENTED: Record<string, ComponentType> = { P01: Home, P03: Menu, P19: Offline };

function Offline() {
  return (
    <main id="main">
      <h1>Something went wrong or you are offline</h1>
      <p>Your cart is kept on this device. Try again, or browse the menu.</p>
      <button type="button" onClick={() => window.location.reload()}>
        Try again
      </button>{' '}
      <Link to="/menu">Browse menu</Link> <Link to="/">Home</Link>
    </main>
  );
}

function Placeholder({ def }: { def: RouteDef }) {
  useParams();
  return (
    <main id="main">
      <h1>{def.title}</h1>
      <p>
        Screen {def.id}: not built yet (planned phase {def.phase}). Access: {def.access}
        {def.optional ? ' (optional feature, off by default)' : ''}.
      </p>
      <Link to="/">Back to home</Link>
    </main>
  );
}

function NotFound() {
  return (
    <main id="main">
      <h1>Page not found</h1>
      <Link to="/">Back to home</Link>
    </main>
  );
}

export default function App() {
  return (
    <CartProvider>
      <BrowserRouter>
        <SkipLink />
        <Header />
        <Routes>
          {ROUTES.map(def => {
            const Built = IMPLEMENTED[def.id];
            return (
              <Route
                key={def.id}
                path={def.path}
                element={
                  <>
                    <RouteTitle title={def.title} />
                    {Built ? <Built /> : <Placeholder def={def} />}
                  </>
                }
              />
            );
          })}
          <Route path="*" element={<NotFound />} />
        </Routes>
        <Footer />
      </BrowserRouter>
    </CartProvider>
  );
}
