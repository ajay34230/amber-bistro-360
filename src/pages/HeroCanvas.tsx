import { useEffect, useRef, useState } from 'react';
import type { HeroHandle } from '../scene/heroScene';

// True when the browser can make a WebGL context. The probe context is released straight away.
function webglAvailable(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = (probe.getContext('webgl2') || probe.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

// Decorative 3D hero. The scene loads on demand; with no WebGL, or if it fails, a CSS ring fallback shows instead.
export function HeroCanvas() {
  const host = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    if (!webglAvailable()) { setFallback(true); return; }
    let handle: HeroHandle | undefined;
    let cancelled = false;
    const canvas = document.createElement('canvas');
    canvas.className = 'hero-canvas';
    canvas.setAttribute('data-hero', '');
    canvas.setAttribute('aria-hidden', 'true');
    el.appendChild(canvas);
    const fail = () => { canvas.remove(); if (!cancelled) setFallback(true); };
    import('../scene/heroScene')
      .then(m => {
        if (cancelled) return;
        try { handle = m.createHeroScene(canvas, { reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches }); } catch { fail(); }
      })
      .catch(fail);
    return () => { cancelled = true; handle?.dispose(); canvas.remove(); };
  }, []);
  return <div className="hero-stage" ref={host} aria-hidden="true">{fallback && <div className="hero-fallback" />}</div>;
}
