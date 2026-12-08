import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useMenuItems } from './useMenuItems';
import { HeroCanvas } from './HeroCanvas';
import { DishImage } from './DishImage';
import { formatINR, paise } from '../domain/money';
import { ABOUT_COPY, FAQ_COPY, HOME_COPY, SEO } from '../data/content';

// Sets the meta description for the page (D07 SEO text).
export function useDescription(text: string) {
  useEffect(() => {
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'description');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', text);
  }, [text]);
}

// Tonight's favourites: a HUD panel (name, leader line, price) built from the same menu data as /menu.
function Favourites() {
  const { items } = useMenuItems();
  const picks = items.filter(i => !i.soldOut).slice(0, 6);
  if (picks.length === 0) return null;
  return (
    <section className="hud fav" aria-labelledby="favourites">
      <h2 id="favourites">Tonight's favourites</h2>
      <ul>
        {picks.map(i => (
          <li key={i.slug}>
            <DishImage slug={i.slug} size="thumb" />
            <span className="dish">{i.name}<span className="diet">{i.veg ? 'veg' : 'non-veg'}</span></span>
            <span className="leader" aria-hidden="true" />
            <span className="price">{formatINR(paise(i.pricePaise))}</span>
          </li>
        ))}
      </ul>
      <Link to="/menu">See the full menu</Link>
    </section>
  );
}

const STEPS = [
  { title: 'Walk the room', text: 'Look around in 3D and tap any table.' },
  { title: 'Pick dishes', text: 'Open a dish as a hologram, then choose size and extras.' },
  { title: 'Choose pickup', text: 'Take the next free 15-minute slot. The demo payment is simulated.' },
  { title: 'Follow it', text: 'A private link tracks the order until it is ready.' },
];

export function HomePage({ hours }: { hours: string }) {
  useDescription(SEO.home);
  return (
    <main id="main" className="home">
      <section className="hero" aria-labelledby="hero-title">
        <HeroCanvas />
        <div className="hero-copy">
          <h1 id="hero-title">Amber Bistro <span className="demo-tag">demo</span></h1>
          <p className="lede">{HOME_COPY.intro}</p>
          <nav aria-label="Main actions">
            <ul className="cta-row">
              {HOME_COPY.ctas.map((c, i) => <li key={c.to}><Link to={c.to} className={i === 0 ? 'btn' : 'btn btn-outline'}>{c.label}</Link></li>)}
            </ul>
          </nav>
          <p className="hours">Hours: {hours}</p>
        </div>
      </section>
      <Favourites />
      <section className="path" aria-labelledby="path-title">
        <h2 id="path-title">From the door to your table</h2>
        <ol className="path-steps" aria-label="How ordering works">
          {STEPS.map(s => <li key={s.title}><strong>{s.title}</strong><span>{s.text}</span></li>)}
        </ol>
        <p className="no3d">No 3D needed: <Link to="/menu">Order without 3D</Link>. The menu, cart and checkout also work as plain pages.</p>
      </section>
      <p className="demo-note">Demo site. Payments are simulated. No real orders are taken.</p>
    </main>
  );
}

export function About() {
  useDescription(SEO.about);
  return (
    <main id="main">
      <h1>{ABOUT_COPY.title}</h1>
      <p>{ABOUT_COPY.body}</p>
    </main>
  );
}

export function Faq() {
  useDescription(SEO.faq);
  return (
    <main id="main">
      <h1>FAQ and policies</h1>
      <dl>
        {FAQ_COPY.map(item => (
          <div key={item.q}><dt><strong>{item.q}</strong></dt><dd>{item.a}</dd></div>
        ))}
      </dl>
    </main>
  );
}
