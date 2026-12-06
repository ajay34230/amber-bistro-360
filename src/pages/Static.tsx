import { useEffect } from 'react';
import { Link } from 'react-router-dom';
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

export function HomePage({ hours }: { hours: string }) {
  useDescription(SEO.home);
  return (
    <main id="main">
      <h1>Amber Bistro (demo)</h1>
      <p>{HOME_COPY.intro}</p>
      <p>Hours: {hours}</p>
      <nav aria-label="Main actions">
        <ul>
          {HOME_COPY.ctas.map(c => <li key={c.to}><Link to={c.to}>{c.label}</Link></li>)}
        </ul>
      </nav>
      <p>Demo site. Payments are simulated. No real orders are taken.</p>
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
