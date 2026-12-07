import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useMenuItems } from './useMenuItems';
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

// Tonight's favourites: a printed-menu card (name, dot leader, price) built from the same menu data as /menu.
function MenuCard() {
  const { items } = useMenuItems();
  const picks = items.filter(i => !i.soldOut).slice(0, 6);
  if (picks.length === 0) return null;
  return (
    <section className="paper menu-card" aria-labelledby="favourites">
      <h2 id="favourites">Tonight's favourites</h2>
      <ul>
        {picks.map(i => (
          <li key={i.slug}>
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

export function HomePage({ hours }: { hours: string }) {
  useDescription(SEO.home);
  return (
    <main id="main" className="home">
      <section className="hero">
        <div className="hero-copy">
          <h1>Amber Bistro <span className="demo-tag">demo</span></h1>
          <p className="lede">{HOME_COPY.intro}</p>
          <nav aria-label="Main actions">
            <ul className="cta-row">
              {HOME_COPY.ctas.map((c, i) => <li key={c.to}><Link to={c.to} className={i === 0 ? 'btn' : 'btn btn-outline'}>{c.label}</Link></li>)}
            </ul>
          </nav>
          <p className="hours">Hours: {hours}</p>
        </div>
        <MenuCard />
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
