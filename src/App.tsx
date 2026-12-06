import { useState, type ComponentType } from 'react';
import { BrowserRouter, Link, Route, Routes, useParams } from 'react-router-dom';
import { CartProvider, useCart } from './cart';
import { MENU, RESTAURANT } from './data/menu';
import { ROUTES, type RouteDef } from './routes';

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
    <main>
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
  const placeOrder = () => {
    if (count === 0) return;
    setNotice(`Demo order placed (simulated). Total INR ${total}. No payment taken.`);
    clear();
  };
  return (
    <main>
      <h1>Menu</h1>
      <ul>
        {MENU.map(item => (
          <li key={item.id}>
            <strong>{item.name}</strong> ({item.veg ? 'veg' : 'non-veg'}), INR {item.price}. {item.description}{' '}
            <button type="button" onClick={() => add(item.id)} aria-label={`Add ${item.name}`}>
              Add
            </button>
          </li>
        ))}
      </ul>
      <section aria-labelledby="summary">
        <h2 id="summary">Order summary</h2>
        <p>Subtotal: INR {subtotal}</p>
        <p>Tax ({RESTAURANT.taxPercent}%, demo): INR {tax}</p>
        <p>Total: INR {total}</p>
        <button type="button" onClick={placeOrder} disabled={count === 0}>
          Place simulated order
        </button>
        <p role="status">{notice}</p>
      </section>
    </main>
  );
}

// Screens built so far. Every other route renders a labeled placeholder until its phase is built.
const IMPLEMENTED: Record<string, ComponentType> = { P01: Home, P03: Menu };

function Placeholder({ def }: { def: RouteDef }) {
  useParams();
  return (
    <main>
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
    <main>
      <h1>Page not found</h1>
      <Link to="/">Back to home</Link>
    </main>
  );
}

export default function App() {
  return (
    <CartProvider>
      <BrowserRouter>
        <Header />
        <Routes>
          {ROUTES.map(def => {
            const Built = IMPLEMENTED[def.id];
            return <Route key={def.id} path={def.path} element={Built ? <Built /> : <Placeholder def={def} />} />;
          })}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </CartProvider>
  );
}
