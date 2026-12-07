import { useEffect, type ComponentType } from 'react';
import { BrowserRouter, Link, Route, Routes, useParams } from 'react-router-dom';
import { CartProvider, useCart } from './cart';
import { RESTAURANT } from './data/menu';
import { ROUTES, type RouteDef } from './routes';
import { HomePage, About, Faq } from './pages/Static';
import { Contact } from './pages/Contact';
import { MenuPage } from './pages/MenuPage';
import { ItemPage } from './pages/ItemPage';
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

const Home = () => <HomePage hours={RESTAURANT.hours} />;
const IMPLEMENTED: Record<string, ComponentType> = { P01: Home, P02: ExplorePage, P03: MenuPage, P04: ItemPage, P07: CartPage, P14: About, P15: Contact, P18: Faq, P19: Offline };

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
