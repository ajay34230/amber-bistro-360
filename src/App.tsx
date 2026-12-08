import { useEffect, useRef, type ComponentType } from 'react';
import { BrowserRouter, Link, NavLink, Route, Routes, useParams } from 'react-router-dom';
import { CartProvider, useCart } from './cart';
import { RESTAURANT } from './data/menu';
import { ROUTES, type RouteDef } from './routes';
import { HomePage, About, Faq } from './pages/Static';
import { Contact } from './pages/Contact';
import { MenuPage } from './pages/MenuPage';
import { ItemPage } from './pages/ItemPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { TrackingPage } from './pages/TrackingPage';
import { ReservePage } from './pages/ReservePage';
import { CartPage } from './pages/CartPage';
import { ExplorePage } from './pages/ExplorePage';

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
  const pill = useRef<HTMLSpanElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const el = pill.current;
    if (!el) return;
    el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
    const t = window.setTimeout(() => el.classList.remove('bump'), 700);
    return () => window.clearTimeout(t);
  }, [count]);
  return (
    <header className="site-header">
      <Link to="/" className="brand">
        <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7 14a4 4 0 1 1 1-7.8A4 4 0 0 1 16 6a4 4 0 0 1 1 8v5H7z" /><path d="M7 17h10" /></svg>
        {RESTAURANT.name}
      </Link>
      <nav aria-label="Main">
        <NavLink to="/explore">Virtual tour</NavLink><NavLink to="/menu">Menu</NavLink>
        <NavLink to="/cart">Order</NavLink><NavLink to="/reserve">Reserve</NavLink><NavLink to="/contact">Contact</NavLink>
        <NavLink to="/account">Account</NavLink>
      </nav>
      <span className="cart-pill" aria-live="polite" ref={pill}>Cart: {count} items</span>
    </header>
  );
}

const Home = () => <HomePage hours={RESTAURANT.hours} />;
const IMPLEMENTED: Record<string, ComponentType> = { P01: Home, P02: ExplorePage, P03: MenuPage, P04: ItemPage, P07: CartPage, P08: CheckoutPage, P09: ReservePage, P10: TrackingPage, P14: About, P15: Contact, P18: Faq, P19: Offline };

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
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || undefined}>
        <SkipLink />
        {import.meta.env.VITE_STATIC_DEMO && (
          <p role="note" style={{ margin: 0, padding: '8px 16px', textAlign: 'center' }}>
            Static preview: the menu, 3D room and cart work. Checkout, reservations and order tracking need the server, which is not hosted yet.
          </p>
        )}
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
