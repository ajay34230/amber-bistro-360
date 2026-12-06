import { useState } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { CartProvider, useCart } from './cart';
import { MENU, RESTAURANT } from './data/menu';

function Header() {
  const { count } = useCart();
  return (
    <header>
      <Link to="/">{RESTAURANT.name}</Link>{' '}
      <nav aria-label="Main">
        <Link to="/menu">Menu</Link>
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

export default function App() {
  return (
    <CartProvider>
      <BrowserRouter>
        <Header />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/menu" element={<Menu />} />
        </Routes>
      </BrowserRouter>
    </CartProvider>
  );
}
