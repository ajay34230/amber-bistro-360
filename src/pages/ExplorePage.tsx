import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { detectWebGL, startScene, type SceneHandle } from '../scene/runtime';
import { toViewKey, type ViewKey } from '../scene/camera';
import { Button } from '../design/Button';

type State = 'checking' | 'running' | 'fallback';

// P02 Explore 360. The 3D scene exists only on this route. Without WebGL (or on any scene error) the standard menu is offered.
export function ExplorePage() {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<State>('checking');
  const handleRef = useRef<SceneHandle | null>(null);
  const nudge = (k: ViewKey) => handleRef.current?.view.nudge(k);

  useEffect(() => {
    document.title = 'Explore 360 · Amber Bistro (demo)';
    let cancelled = false;
    let handle: SceneHandle | null = null;
    if (!detectWebGL() || !box.current) { setState('fallback'); return; }
    startScene(box.current, 'medium', () => cancelled)
      .then(h => {
        if (!h) return;
        if (cancelled) { h.dispose(); return; }
        handle = h;
        handleRef.current = h;
        setState('running');
      })
      .catch(() => { if (!cancelled) setState('fallback'); });
    return () => { cancelled = true; handleRef.current = null; handle?.dispose(); };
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
      <div
        role="group"
        aria-label="3D view. Arrow keys look around, plus and minus zoom, 0 resets."
        tabIndex={state === 'running' ? 0 : -1}
        onKeyDown={e => {
          if (e.target !== e.currentTarget) return; // only when the viewport itself has focus
          const k = toViewKey(e.key);
          if (k) { e.preventDefault(); nudge(k); }
        }}
        style={{ display: state === 'running' ? 'block' : 'none' }}
      >
        <div ref={box} data-scene={state} style={{ height: state === 'running' ? '70vh' : 0, minHeight: state === 'running' ? 320 : 0 }} />
      </div>
      {state === 'running' && (
        <div role="toolbar" aria-label="Camera controls">
          <Button onClick={() => nudge('ArrowLeft')}>Look left</Button>{' '}
          <Button onClick={() => nudge('ArrowRight')}>Look right</Button>{' '}
          <Button onClick={() => nudge('ArrowUp')}>Look up</Button>{' '}
          <Button onClick={() => nudge('ArrowDown')}>Look down</Button>{' '}
          <Button onClick={() => nudge('ZoomIn')}>Zoom in</Button>{' '}
          <Button onClick={() => nudge('ZoomOut')}>Zoom out</Button>{' '}
          <Button onClick={() => nudge('Reset')}>Reset view</Button>
        </div>
      )}
    </main>
  );
}
