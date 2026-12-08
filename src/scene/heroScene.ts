import * as THREE from 'three';

// Home hero: a floating holographic cloche over a plate, orbiting satellites, a particle halo and a perspective floor grid.
// Procedural geometry only (no assets). Decorative: the page text carries all meaning.
export interface HeroHandle { dispose(): void }

const ICE = 0x5ff0ff;
const EMBER = 0xffb454;
const VIOLET = 0x8b6bff;

const glow = (color: number, opacity: number) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

export function createHeroScene(canvas: HTMLCanvasElement, opts: { reduced: boolean }): HeroHandle {
  const host = canvas.parentElement as HTMLElement;
  const small = window.innerWidth < 760;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, alpha: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  camera.position.set(0, 1.6, 8);
  camera.lookAt(0, 0.1, 0);

  const root = new THREE.Group();
  scene.add(root);
  const spin = new THREE.Group();
  root.add(spin);

  // Plate and rings (flat on the table plane).
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.05, 72), new THREE.MeshBasicMaterial({ color: 0x0a1622, transparent: true, opacity: 0.92 }));
  disc.position.y = -0.03;
  spin.add(disc);
  const ringSpecs: Array<[number, number, number, number]> = [[2.2, 0.04, ICE, 0.95], [1.55, 0.022, EMBER, 0.75], [2.78, 0.022, VIOLET, 0.65], [3.4, 0.012, ICE, 0.3]];
  for (const [r, w, c, o] of ringSpecs) {
    const m = new THREE.Mesh(new THREE.RingGeometry(r, r + w, 128).rotateX(-Math.PI / 2), glow(c, o));
    m.position.y = 0.0;
    spin.add(m);
  }

  // Cloche: wireframe dome plus a faint glass shell, floating above the dish.
  const dome = new THREE.Group();
  const domeGeo = new THREE.SphereGeometry(1.45, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.add(new THREE.LineSegments(new THREE.WireframeGeometry(domeGeo), new THREE.LineBasicMaterial({ color: ICE, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })));
  dome.add(new THREE.Mesh(domeGeo, glow(ICE, 0.05)));
  spin.add(dome);

  // Core: the "dish", a faceted ember with a halo.
  const core = new THREE.Group();
  core.position.y = 0.55;
  core.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 1), new THREE.MeshBasicMaterial({ color: EMBER })));
  core.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), new THREE.MeshBasicMaterial({ color: EMBER, wireframe: true, transparent: true, opacity: 0.45 })));
  core.add(new THREE.Mesh(new THREE.SphereGeometry(0.85, 24, 16), glow(EMBER, 0.1)));
  spin.add(core);

  // Orbits with satellites.
  const orbits: Array<{ pivot: THREE.Group; speed: number }> = [];
  const orbitSpecs: Array<[number, number, number, number, number]> = [[3.0, ICE, 0.45, 0.38, 0.5], [2.5, VIOLET, -0.7, 0.2, -0.65]];
  for (const [r, c, tiltX, tiltZ, speed] of orbitSpecs) {
    const tilt = new THREE.Group();
    tilt.rotation.set(Math.PI / 2 + tiltX * 0.5, 0, tiltZ);
    const pivot = new THREE.Group();
    pivot.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.006, 6, 160), glow(c, 0.5)));
    const sat = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshBasicMaterial({ color: c === ICE ? EMBER : ICE }));
    sat.position.set(r, 0, 0);
    pivot.add(sat);
    tilt.add(pivot);
    spin.add(tilt);
    orbits.push({ pivot, speed });
  }

  // Particle halo.
  const count = small ? 260 : 620;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const palette = [new THREE.Color(ICE), new THREE.Color(EMBER), new THREE.Color(VIOLET)];
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < count; i++) {
    const r = 1.8 + rnd() * 2.2, a = rnd() * Math.PI * 2;
    pos.set([Math.cos(a) * r, (rnd() - 0.35) * 3.2, Math.sin(a) * r], i * 3);
    const c = palette[Math.floor(rnd() * 3 * 0.999)];
    col.set([c.r, c.g, c.b], i * 3);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const halo = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.045, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  spin.add(halo);

  // Floor grid.
  const grid = new THREE.GridHelper(30, 60, ICE, ICE);
  const gm = grid.material as THREE.LineBasicMaterial;
  gm.transparent = true; gm.opacity = 0.16; gm.depthWrite = false;
  grid.position.y = -1.15;
  root.add(grid);

  // Layout: scene sits on the right on wide screens, centred and smaller on tall ones.
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const aspect = w / h;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    const wide = aspect > 1.25;
    const visibleW = 2 * 8 * Math.tan((38 / 2) * (Math.PI / 180)) * aspect;
    root.scale.setScalar(wide ? 1 : Math.min(0.95, Math.max(0.5, aspect * 0.85)));
    root.position.set(wide ? visibleW * 0.2 : 0, 0, 0);
    if (opts.reduced) renderer.render(scene, camera);
  };

  let frames = 0;
  const px = { x: 0, y: 0, tx: 0, ty: 0 };
  const draw = (t: number, dt: number) => {
    spin.rotation.y += dt * 0.12;
    halo.rotation.y -= dt * 0.05;
    dome.position.y = 0.02 + (Math.sin(t * 0.9) * 0.5 + 0.5) * 0.12;
    core.rotation.y += dt * 0.8;
    core.rotation.x += dt * 0.3;
    for (const o of orbits) o.pivot.rotation.z += dt * o.speed;
    const k = 1 - Math.exp(-4 * dt);
    px.x += (px.tx - px.x) * k; px.y += (px.ty - px.y) * k;
    root.rotation.y = px.x * 0.28;
    root.rotation.x = px.y * 0.08;
    renderer.render(scene, camera);
  };

  const onMove = (e: PointerEvent) => {
    px.tx = (e.clientX / window.innerWidth) * 2 - 1;
    px.ty = (e.clientY / window.innerHeight) * 2 - 1;
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  let raf = 0, visible = true, last = performance.now(), disposed = false;
  let io: IntersectionObserver | undefined;
  const tick = (now: number) => {
    if (disposed || !visible) { raf = 0; return; }
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    draw(now / 1000, dt);
    frames += 1;
    if (frames % 5 === 1) canvas.dataset.frames = String(frames);
    raf = requestAnimationFrame(tick);
  };

  if (opts.reduced) {
    spin.rotation.y = 0.6;
    dome.position.y = 0.08;
    renderer.render(scene, camera);
    canvas.dataset.motion = 'static';
    canvas.dataset.frames = '1';
  } else {
    canvas.dataset.motion = 'live';
    window.addEventListener('pointermove', onMove, { passive: true });
    io = new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      if (visible && !raf && !disposed) { last = performance.now(); raf = requestAnimationFrame(tick); }
    });
    io.observe(host);
    draw(0, 0.016);
    frames = 1;
    canvas.dataset.frames = '1';
    raf = requestAnimationFrame(tick);
  }
  canvas.dataset.ready = '1';

  return {
    dispose() {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      ro.disconnect();
      io?.disconnect();
      scene.traverse(obj => {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach(x => x.dispose()); else mat?.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
