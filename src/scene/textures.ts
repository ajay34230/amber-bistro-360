// Procedural textures (D14 redesign). Small power-of-two canvases, generated once, owned and disposed by the room.
// Colour maps are sRGB; nothing here is read back as data. Falls back to null when 2D canvas is unavailable.
import type * as T from 'three';

function rng(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function paint(THREE: typeof T, size: number, draw: (g: CanvasRenderingContext2D, r: () => number, n: number) => void, seed: number, repeat: [number, number], anisotropy = 4): T.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  if (!g) return null;
  draw(g, rng(seed), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = anisotropy;
  return t;
}

const jitter = (base: number[], amt: number, r: () => number) => `rgb(${base.map(v => Math.max(0, Math.min(255, Math.round(v + (r() - 0.5) * amt)))).join(',')})`;

/** Polished stone tile: 4x4 tiles per texture, soft veining, thin grout. */
export const floorTexture = (THREE: typeof T, repeat: [number, number]) => paint(THREE, 512, (g, r, n) => {
  const cell = n / 4;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    g.fillStyle = jitter([196, 176, 150], 14, r); g.fillRect(x * cell, y * cell, cell, cell);
    g.strokeStyle = 'rgba(120,96,70,0.18)'; g.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x * cell + r() * cell, y * cell); g.bezierCurveTo(x * cell + r() * cell, y * cell + cell * 0.3, x * cell + r() * cell, y * cell + cell * 0.7, x * cell + r() * cell, y * cell + cell); g.stroke(); }
  }
  g.strokeStyle = 'rgba(70,52,36,0.55)'; g.lineWidth = 2;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell, n); g.moveTo(0, i * cell); g.lineTo(n, i * cell); g.stroke(); }
}, 11, repeat);

/** Warm plaster: low-frequency blotches plus fine speckle. */
export const plasterTexture = (THREE: typeof T, repeat: [number, number]) => paint(THREE, 512, (g, r, n) => {
  g.fillStyle = 'rgb(214,176,132)'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 90; i++) { const x = r() * n, y = r() * n, rad = 30 + r() * 90; const gr = g.createRadialGradient(x, y, 0, x, y, rad); const a = 0.05 + r() * 0.07; gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,226,180' : '150,108,70'},${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,240,215' : '90,60,36'},0.06)`; g.fillRect(r() * n, r() * n, 2, 2); }
}, 23, repeat);

/** Dark walnut slats (counter front, wainscot, beams). Vertical grain lines. */
export const walnutTexture = (THREE: typeof T, repeat: [number, number]) => paint(THREE, 512, (g, r, n) => {
  const slats = 16, w = n / slats;
  for (let i = 0; i < slats; i++) {
    g.fillStyle = jitter([96, 58, 34], 18, r); g.fillRect(i * w, 0, w, n);
    for (let k = 0; k < 14; k++) { g.strokeStyle = `rgba(30,16,8,${0.08 + r() * 0.12})`; g.lineWidth = 1; const x = i * w + r() * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (r() - 0.5) * 6, n); g.stroke(); }
    g.fillStyle = 'rgba(20,10,4,0.65)'; g.fillRect(i * w, 0, 2, n);
  }
}, 37, repeat);

/** Night view for the windows: dusk gradient, tree silhouettes, warm and violet bokeh lights. */
export const nightViewTexture = (THREE: typeof T) => paint(THREE, 512, (g, r, n) => {
  const sky = g.createLinearGradient(0, 0, 0, n); sky.addColorStop(0, '#1d2250'); sky.addColorStop(0.55, '#5a3a7a'); sky.addColorStop(1, '#e49a58');
  g.fillStyle = sky; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 9; i++) { const x = (i + r() * 0.6) * (n / 8), y = n * (0.45 + r() * 0.2); g.fillStyle = `rgba(${40 + r() * 50},${22 + r() * 30},${70 + r() * 60},0.9)`; g.beginPath(); g.arc(x, y, 46 + r() * 36, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = 'rgba(18,14,22,0.95)'; g.fillRect(0, n * 0.78, n, n * 0.22);
  for (let i = 0; i < 70; i++) { const x = r() * n, y = n * (0.4 + r() * 0.55), rad = 2 + r() * 6; const gr = g.createRadialGradient(x, y, 0, x, y, rad * 2.5); const warm = r() > 0.35; gr.addColorStop(0, warm ? 'rgba(255,200,110,0.95)' : 'rgba(190,140,255,0.9)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rad * 3, y - rad * 3, rad * 6, rad * 6); }
}, 51, [1, 1], 2);

/** Soft radial glow sprite texture, used for warm light pools on the floor. */
export const glowTexture = (THREE: typeof T) => paint(THREE, 128, (g, _r, n) => {
  const gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  gr.addColorStop(0, 'rgba(255,196,110,0.55)'); gr.addColorStop(0.5, 'rgba(255,170,80,0.18)'); gr.addColorStop(1, 'rgba(255,150,60,0)');
  g.fillStyle = gr; g.fillRect(0, 0, n, n);
}, 7, [1, 1], 1);
