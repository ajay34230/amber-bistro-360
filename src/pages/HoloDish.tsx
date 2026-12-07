import { useEffect, useRef, useState } from 'react';
import { detectWebGL } from '../scene/runtime';
import { RECIPES } from '../scene/food/recipes';

// Holographic dish viewer: own small WebGL canvas, loaded only when a dish is inspected. Disposes everything on change or unmount.
// Drag or Left/Right arrows rotate. Reduced motion: no auto-spin, no flicker. Without WebGL it shows a labelled 2D placeholder.
type Status = 'loading' | 'running' | 'unsupported';

export function HoloDish({ slug, label }: { slug: string; label: string }) {
  const host = useRef<HTMLDivElement>(null);
  const spin = useRef({ angle: 0, drag: false, lastX: 0 });
  const redraw = useRef<(() => void) | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [tris, setTris] = useState(0);
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

  useEffect(() => {
    const el = host.current;
    const recipe = RECIPES[slug];
    if (!el || !recipe || !detectWebGL()) { setStatus('unsupported'); return; }
    let cancelled = false;
    let cleanup: (() => void) | null = null;
    (async () => {
      const THREE = await import('three');
      const [{ createMaterialCache }, { buildDish }, { holoize }] = await Promise.all([
        import('../scene/food/materials'), import('../scene/food/factory'), import('../scene/food/holo'),
      ]);
      if (cancelled) return;
      let renderer: import('three').WebGLRenderer;
      try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' }); }
      catch { if (!cancelled) setStatus('unsupported'); return; }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      el.appendChild(renderer.domElement);
      renderer.domElement.setAttribute('aria-hidden', 'true');
      renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;touch-action:none';

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 10);
      camera.position.set(0, 0.55, 0.95);
      camera.lookAt(0, 0.1, 0);
      const mats = createMaterialCache(THREE);
      const dish = buildDish(THREE, recipe, mats, 'normal');
      const holo = holoize(THREE, dish, { motion: !reduced });
      const pivot = new THREE.Group();
      pivot.add(dish.group);
      scene.add(pivot);
      // Projector base: two thin rings and a soft disc, additive cyan.
      const ownGeo: import('three').BufferGeometry[] = [];
      const ringMat = new THREE.MeshBasicMaterial({ color: 0x58dce7, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const rings = [0.34, 0.42].map((r, i) => {
        const g = new THREE.RingGeometry(r, r + 0.008 + i * 0.004, 64).rotateX(-Math.PI / 2);
        ownGeo.push(g);
        const m = new THREE.Mesh(g, ringMat);
        m.position.y = -0.005;
        scene.add(m);
        return m;
      });
      const discGeo = new THREE.CircleGeometry(0.34, 48).rotateX(-Math.PI / 2); ownGeo.push(discGeo);
      const discMat = new THREE.MeshBasicMaterial({ color: 0x58dce7, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false });
      const disc = new THREE.Mesh(discGeo, discMat); disc.position.y = -0.006; scene.add(disc);

      setTris(dish.triangles);
      setStatus('running');
      const size = () => { const w = el.clientWidth || 200, h = el.clientHeight || 160; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
      size();
      const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { size(); draw(); }) : null;
      ro?.observe(el);
      const clock = new THREE.Clock();
      let raf = 0;
      const draw = () => {
        const t = clock.getElapsedTime();
        pivot.rotation.y = spin.current.angle;
        rings[0].rotation.y = t * 0.5; rings[1].rotation.y = -t * 0.3;
        holo.update(t);
        renderer.render(scene, camera);
      };
      redraw.current = draw;
      const loop = () => {
        raf = requestAnimationFrame(loop);
        if (document.hidden) return;
        if (!reduced && !spin.current.drag) spin.current.angle += 0.012;
        draw();
      };
      if (reduced) draw(); else loop();
      cleanup = () => {
        cancelAnimationFrame(raf); ro?.disconnect(); redraw.current = null;
        holo.dispose(); dish.dispose(); mats.disposeAll();
        ownGeo.forEach(g => g.dispose()); ringMat.dispose(); discMat.dispose();
        renderer.dispose(); renderer.domElement.remove();
      };
      if (cancelled) cleanup();
    })().catch(() => { if (!cancelled) setStatus('unsupported'); });
    return () => { cancelled = true; cleanup?.(); };
  }, [slug, reduced]);

  const turn = (d: number) => { spin.current.angle += d; redraw.current?.(); };
  return (
    <div
      ref={host}
      className="holo-dish"
      tabIndex={0}
      role="group"
      aria-label={`Rotating 3D hologram of ${label}. Left and right arrow keys turn it.`}
      data-holo={status}
      data-holo-slug={slug}
      data-holo-triangles={tris}
      data-holo-motion={reduced ? 'off' : 'on'}
      onKeyDown={e => { if (e.key === 'ArrowLeft') { e.preventDefault(); turn(-0.3); } else if (e.key === 'ArrowRight') { e.preventDefault(); turn(0.3); } }}
      onPointerDown={e => { spin.current.drag = true; spin.current.lastX = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={e => { if (!spin.current.drag) return; spin.current.angle += (e.clientX - spin.current.lastX) * 0.012; spin.current.lastX = e.clientX; redraw.current?.(); }}
      onPointerUp={() => { spin.current.drag = false; }}
      onPointerCancel={() => { spin.current.drag = false; }}
    >
      {status === 'unsupported' && <span className="holo-dish-fallback">3D hologram unavailable on this device</span>}
    </div>
  );
}
