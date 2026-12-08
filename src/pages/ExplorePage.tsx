import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { detectWebGL, startScene, type SceneHandle } from '../scene/runtime';
import { toViewKey, type ViewKey } from '../scene/camera';
import { Button } from '../design/Button';
import { DESTINATIONS } from '../scene/nav';
import type { MoveDir, Snapshot } from '../scene/runtime';
import { MiniMap } from './MiniMap';
import { HoloMenu } from './HoloMenu';
import { Icon } from '../design/Icon';
import { TableCard } from './TableCard';
import { Modal } from '../design/Modal';
import { QUALITY_KEY, isQualityLevel, loadQuality, type QualityLevel } from '../scene/quality';
import { TABLE_INFO } from '../scene/layout';

type State = 'checking' | 'running' | 'fallback' | 'lost';

// P02 Explore 360. The 3D scene exists only on this route. Without WebGL (or on any scene error) the standard menu is offered.
export function ExplorePage() {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<State>('checking');
  const handleRef = useRef<SceneHandle | null>(null);
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [mapOpen, setMapOpen] = useState(true);
  const [announce, setAnnounce] = useState('');
  const wasMoving = useRef(false);
  const [quality, setQualityState] = useState<QualityLevel>(() => loadQuality(typeof window !== 'undefined' ? window.localStorage : null));
  const [helpOpen, setHelpOpen] = useState(false);
  const [isFull, setIsFull] = useState(false);
  const fullSupported = typeof document !== 'undefined' && document.fullscreenEnabled === true;
  const [selected, setSelected] = useState<string | null>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLElement>(null);
  const closeCard = () => { setSelected(null); viewport.current?.focus(); };
  const wide = typeof window !== 'undefined' && window.matchMedia('(min-width: 901px) and (orientation: landscape)').matches;
  const nudge = (k: ViewKey) => handleRef.current?.view.nudge(k);
  const move = (d: MoveDir) => handleRef.current?.nav.move(d);
  const goTo = (id: string) => handleRef.current?.nav.goTo(id);

  useEffect(() => {
    document.title = 'Explore 360 · Amber Bistro (demo)';
    let cancelled = false;
    let handle: SceneHandle | null = null;
    let unsub: (() => void) | null = null;
    let unPick: (() => void) | null = null;
    let unLost: (() => void) | null = null;
    if (!detectWebGL() || !box.current) { setState('fallback'); return; }
    startScene(box.current, quality, () => cancelled)
      .then(h => {
        if (!h) return;
        if (cancelled) { h.dispose(); return; }
        handle = h;
        handleRef.current = h;
        unPick = h.onPick(id => setSelected(id));
        unLost = h.onContextLost(() => { if (!cancelled) { setState('lost'); } });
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
    return () => { cancelled = true; handleRef.current = null; unsub?.(); unPick?.(); unLost?.(); handle?.dispose(); };
  }, []);

  useEffect(() => {
    const onChange = () => setIsFull(document.fullscreenElement !== null);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const changeQuality = (v: string) => {
    if (!isQualityLevel(v)) return;
    setQualityState(v);
    handleRef.current?.setQuality(v);
    try { window.localStorage.setItem(QUALITY_KEY, v); } catch { /* storage unavailable: applies for this visit only */ }
  };
  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await page.current?.requestFullscreen(); // whole tour area, so controls stay reachable
    } catch { /* refused by the browser: stay windowed */ }
  };
  const returnToStart = () => { handleRef.current?.view.nudge('Reset'); handleRef.current?.nav.goTo('ENTRANCE'); };

  return (
    <main id="main" ref={page} style={{ background: 'var(--bg, #111318)', overflow: 'auto' }}>
      <h1>Explore 360</h1>
      {state === 'lost' && (
        <section aria-labelledby="lost-title" role="alert">
          <h2 id="lost-title">3D view stopped</h2>
          <p>The graphics context was lost. Your cart is safe. Reload this page to try again, or use the standard menu.</p>
          <p><Link to="/menu">Open the standard menu</Link> · <Link to="/reserve">Reserve a table</Link></p>
        </section>
      )}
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
      <div className="tour-stage" style={{ display: state === 'running' ? undefined : 'none' }}>
      <div
        ref={viewport}
        role="group"
        aria-label="3D view. Arrow keys look around, plus and minus zoom, 0 resets."
        tabIndex={state === 'running' ? 0 : -1}
        className="tour-viewport"
        onKeyDown={e => {
          if (e.target !== e.currentTarget) return; // only when the viewport itself has focus
          const walk: Record<string, MoveDir> = { w: 'forward', s: 'back', a: 'left', d: 'right' };
          const m = walk[e.key.toLowerCase()];
          if (m) { e.preventDefault(); move(m); return; }
          const k = toViewKey(e.key);
          if (k) { e.preventDefault(); nudge(k); }
        }}
      >
        <div ref={box} data-scene={state} className="tour-canvas" />
      </div>
      {state === 'running' && (
        <div className="tour-ui">
          <div className="tour-top">
            <div role="toolbar" aria-label="Tour controls" className="glass tour-bar">
              <span className="field-inline">
                <label htmlFor="quality">Graphics quality</label>
                <select id="quality" value={quality} onChange={e => changeQuality(e.target.value)}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </span>
              {fullSupported ? (
                <Button className="btn-glass" onClick={toggleFull} aria-pressed={isFull}>{isFull ? 'Exit full screen' : 'Full screen'}</Button>
              ) : (
                <span className="tour-note">Full screen is not supported on this device.</span>
              )}
              <Button className="btn-glass" onClick={returnToStart}>Return to entrance</Button>
              <Button className="btn-glass" onClick={() => setHelpOpen(true)}>Help</Button>
              <Link to="/" className="btn btn-glass">Exit tour</Link>
              <span className="tour-note">Sound: this demo has no audio, so there is nothing to mute.</span>
            </div>
          </div>
          <div id="tour-center" className="tour-center" />
          <div id="tour-world" className="tour-world" />
          <div className="tour-left">
            {selected && <TableCard tableId={selected} onClose={closeCard} onSit={id => handleRef.current?.nav.sit(id)} />}
            <section aria-label="Tables" className="holo holo-list">
              <h2>Tables</h2>
              <ul>
                {TABLE_INFO.map(t => (
                  <li key={t.id}>
                    <Button className="holo-chip" onClick={() => setSelected(t.id)}>
                      <span aria-hidden="true">{t.id}</span><span className="sr-only">{`${t.label} details`}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
            <section aria-label="Floor plan" className="holo holo-map">
              <Button className="holo-toggle" onClick={() => setMapOpen(o => !o)} aria-expanded={mapOpen}>{mapOpen ? 'Hide map' : 'Show map'}</Button>
              {mapOpen && <MiniMap player={snap ?? undefined} onSelect={goTo} />}
            </section>
          </div>
          <div className="tour-right">
            <HoloMenu anchor={wide && snap && handleRef.current ? handleRef.current.projectPoint(-11, 1.1, -4.95) : null} onInspect={() => goTo('HOLO_DISH')} />
          </div>
          <div className="tour-bottom">
            <div role="toolbar" aria-label="Move around" className="glass dpad">
              <Button className="dp dp-up" onClick={() => move('forward')}><Icon name="up" /><span className="sr-only">Move forward</span></Button>
              <Button className="dp dp-left" onClick={() => move('left')}><Icon name="left" /><span className="sr-only">Move left</span></Button>
              <span className="dp-core" aria-hidden="true">360°</span>
              <Button className="dp dp-right" onClick={() => move('right')}><Icon name="right" /><span className="sr-only">Move right</span></Button>
              <Button className="dp dp-down" onClick={() => move('back')}><Icon name="down" /><span className="sr-only">Move back</span></Button>
            </div>
            <nav aria-label="Go to" className="glass goto">
              <ul>
                {DESTINATIONS.map(d => (
                  <li key={d.id}>
                    <Button className="goto-chip" onClick={() => goTo(d.id)}>
                      <span aria-hidden="true">{d.label}</span><span className="sr-only">{`Go to ${d.label}`}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            </nav>
            <div role="toolbar" aria-label="Camera controls" className="glass cam">
              <Button className="btn-icon" onClick={() => nudge('ArrowLeft')}><Icon name="left" /><span className="sr-only">Look left</span></Button>
              <Button className="btn-icon" onClick={() => nudge('ArrowUp')}><Icon name="up" /><span className="sr-only">Look up</span></Button>
              <Button className="btn-icon" onClick={() => nudge('ArrowDown')}><Icon name="down" /><span className="sr-only">Look down</span></Button>
              <Button className="btn-icon" onClick={() => nudge('ArrowRight')}><Icon name="right" /><span className="sr-only">Look right</span></Button>
              <Button className="btn-icon" onClick={() => nudge('ZoomIn')}><Icon name="plus" /><span className="sr-only">Zoom in</span></Button>
              <Button className="btn-icon" onClick={() => nudge('ZoomOut')}><Icon name="minus" /><span className="sr-only">Zoom out</span></Button>
              <Button className="btn-icon" onClick={() => nudge('Reset')}><Icon name="reset" /><span className="sr-only">Reset view</span></Button>
            </div>
          </div>
        </div>
      )}
      </div>
      <Modal open={helpOpen} title="Tour help" onClose={() => setHelpOpen(false)}>
        <ul>
          <li>Drag to look around, or focus the 3D view and use the arrow keys.</li>
          <li>Plus and minus change zoom. 0 resets the view.</li>
          <li>W, A, S, D walk. Or use the Move buttons and the Go to list.</li>
          <li>Click a table or its blue marker for details, or use the Tables list.</li>
          <li>The standard menu always works without the 3D view.</li>
        </ul>
        <Button onClick={() => setHelpOpen(false)}>Close help</Button>
      </Modal>
      <p id="explore-live" role="status" aria-live="polite" className="sr-only">{state === 'running' ? announce : ''}</p>
    </main>
  );
}
