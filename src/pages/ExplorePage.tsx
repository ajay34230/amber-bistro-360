import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { detectWebGL, startScene, type SceneHandle } from '../scene/runtime';
import { toViewKey, type ViewKey } from '../scene/camera';
import { Button } from '../design/Button';
import { DESTINATIONS } from '../scene/nav';
import type { MoveDir, Snapshot } from '../scene/runtime';
import { MiniMap } from './MiniMap';
import { TableCard } from './TableCard';
import { TABLE_INFO } from '../scene/layout';

type State = 'checking' | 'running' | 'fallback';

// P02 Explore 360. The 3D scene exists only on this route. Without WebGL (or on any scene error) the standard menu is offered.
export function ExplorePage() {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<State>('checking');
  const handleRef = useRef<SceneHandle | null>(null);
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [mapOpen, setMapOpen] = useState(true);
  const [announce, setAnnounce] = useState('');
  const wasMoving = useRef(false);
  const [selected, setSelected] = useState<string | null>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const closeCard = () => { setSelected(null); viewport.current?.focus(); };
  const nudge = (k: ViewKey) => handleRef.current?.view.nudge(k);
  const move = (d: MoveDir) => handleRef.current?.nav.move(d);
  const goTo = (id: string) => handleRef.current?.nav.goTo(id);

  useEffect(() => {
    document.title = 'Explore 360 · Amber Bistro (demo)';
    let cancelled = false;
    let handle: SceneHandle | null = null;
    let unsub: (() => void) | null = null;
    let unPick: (() => void) | null = null;
    if (!detectWebGL() || !box.current) { setState('fallback'); return; }
    startScene(box.current, 'medium', () => cancelled)
      .then(h => {
        if (!h) return;
        if (cancelled) { h.dispose(); return; }
        handle = h;
        handleRef.current = h;
        unPick = h.onPick(id => setSelected(id));
        unsub = h.subscribe(next => {
          setSnap(next);
          // Announce once per arrival, never per frame.
          if (wasMoving.current && !next.moving) {
            const label = DESTINATIONS.find(d => d.node === next.node)?.label ?? 'the aisle';
            setAnnounce(`Now at ${label}`);
          }
          wasMoving.current = next.moving;
        });
        setState('running');
      })
      .catch(() => { if (!cancelled) setState('fallback'); });
    return () => { cancelled = true; handleRef.current = null; unsub?.(); unPick?.(); handle?.dispose(); };
  }, []);

  return (
    <main id="main">
      <h1>Explore 360</h1>
      {state === 'fallback' && (
        <section aria-labelledby="fb">
          <h2 id="fb">3D view is not available</h2>
          <p>Your browser or device cannot show the 3D room. You can still order from the standard menu.</p>
          <p><Link to="/menu">Open the standard menu</Link> · <Link to="/reserve">Reserve a table</Link></p>
          <h3>Zones</h3>
          <MiniMap />
          <ul>
            <li>Entrance at the front of the room</li>
            <li>Main hall: tables T01 to T06 in two rows</li>
            <li>Counter at the back wall</li>
          </ul>
        </section>
      )}
      {state === 'checking' && <p>Loading 3D view…</p>}
      <div
        ref={viewport}
        role="group"
        aria-label="3D view. Arrow keys look around, plus and minus zoom, 0 resets."
        tabIndex={state === 'running' ? 0 : -1}
        onKeyDown={e => {
          if (e.target !== e.currentTarget) return; // only when the viewport itself has focus
          const walk: Record<string, MoveDir> = { w: 'forward', s: 'back', a: 'left', d: 'right' };
          const m = walk[e.key.toLowerCase()];
          if (m) { e.preventDefault(); move(m); return; }
          const k = toViewKey(e.key);
          if (k) { e.preventDefault(); nudge(k); }
        }}
        style={{ display: state === 'running' ? 'block' : 'none' }}
      >
        <div ref={box} data-scene={state} style={{ height: state === 'running' ? '70vh' : 0, minHeight: state === 'running' ? 320 : 0 }} />
      </div>
      {state === 'running' && (
        <div role="toolbar" aria-label="Move around">
          <Button onClick={() => move('forward')}>Move forward</Button>{' '}
          <Button onClick={() => move('back')}>Move back</Button>{' '}
          <Button onClick={() => move('left')}>Move left</Button>{' '}
          <Button onClick={() => move('right')}>Move right</Button>
        </div>
      )}
      <p id="explore-live" role="status" aria-live="polite">{state === 'running' ? announce : ''}</p>
      {state === 'running' && selected && (
        <TableCard tableId={selected} onClose={closeCard} onSit={id => handleRef.current?.nav.sit(id)} />
      )}
      {state === 'running' && (
        <section aria-label="Tables">
          <h2>Tables</h2>
          <ul>
            {TABLE_INFO.map(t => <li key={t.id}><Button onClick={() => setSelected(t.id)}>{`${t.label} details`}</Button></li>)}
          </ul>
        </section>
      )}
      {state === 'running' && (
        <section aria-label="Floor plan">
          <Button onClick={() => setMapOpen(o => !o)} aria-expanded={mapOpen}>{mapOpen ? 'Hide map' : 'Show map'}</Button>
          {mapOpen && <MiniMap player={snap ?? undefined} onSelect={goTo} />}
        </section>
      )}
      {state === 'running' && (
        <nav aria-label="Go to">
          <ul>
            {DESTINATIONS.map(d => <li key={d.id}><Button onClick={() => goTo(d.id)}>{`Go to ${d.label}`}</Button></li>)}
          </ul>
        </nav>
      )}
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
