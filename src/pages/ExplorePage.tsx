import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { detectWebGL, startScene } from '../scene/runtime';

type State = 'checking' | 'running' | 'fallback';

// P02 Explore 360. The 3D scene exists only on this route. Without WebGL (or on any scene error) the standard menu is offered.
export function ExplorePage() {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<State>('checking');

  useEffect(() => {
    document.title = 'Explore 360 · Amber Bistro (demo)';
    let cancelled = false;
    let handle: { dispose: () => void } | null = null;
    if (!detectWebGL() || !box.current) { setState('fallback'); return; }
    startScene(box.current, 'medium', () => cancelled)
      .then(h => {
        if (!h) return;
        if (cancelled) { h.dispose(); return; }
        handle = h;
        setState('running');
      })
      .catch(() => { if (!cancelled) setState('fallback'); });
    return () => { cancelled = true; handle?.dispose(); };
  }, []);

  return (
    <main id="main">
      <h1>Explore 360</h1>
      {state === 'fallback' && (
        <section aria-labelledby="fb">
          <h2 id="fb">3D view is not available</h2>
          <p>Your browser or device cannot show the 3D room. You can still order from the standard menu.</p>
          <p><Link to="/menu">Open the standard menu</Link></p>
        </section>
      )}
      {state === 'checking' && <p>Loading 3D view…</p>}
      <div ref={box} data-scene={state} style={{ height: state === 'running' ? '70vh' : 0, minHeight: state === 'running' ? 320 : 0 }} />
    </main>
  );
}
