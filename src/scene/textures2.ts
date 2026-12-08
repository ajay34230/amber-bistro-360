// Procedural textures for the sky-high redesign: tech floor, night sky, city windows, planet, and the holographic menu panel.
// Small canvases, generated once, owned and disposed by whoever builds them. All return null without a 2D canvas.
import type * as T from 'three';

function rng(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function make(THREE: typeof T, w: number, h: number, draw: (g: CanvasRenderingContext2D, r: () => number) => void, seed: number, repeat?: [number, number]): T.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (!g) return null;
  draw(g, rng(seed));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = 4;
  return t;
}

/** Dark glossy floor panels with fine seams and a faint cyan edge. */
export const techFloorTexture = (THREE: typeof T, repeat: [number, number]) => make(THREE, 512, 512, (g, r) => {
  g.fillStyle = '#0a121b'; g.fillRect(0, 0, 512, 512);
  const cell = 128;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const v = 14 + r() * 10; g.fillStyle = `rgb(${v},${v + 8},${v + 16})`; g.fillRect(x * cell + 2, y * cell + 2, cell - 4, cell - 4);
  }
  g.strokeStyle = 'rgba(95,240,255,0.35)'; g.lineWidth = 2;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell, 512); g.moveTo(0, i * cell); g.lineTo(512, i * cell); g.stroke(); }
}, 5, repeat);

/** Night sky: deep indigo to violet to amber horizon, with stars. Wraps a large inside-out sphere. */
export const skyTexture = (THREE: typeof T) => make(THREE, 1024, 512, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#04040f'); gr.addColorStop(0.45, '#0e1033'); gr.addColorStop(0.7, '#3a1f5c'); gr.addColorStop(0.86, '#b2487a'); gr.addColorStop(1, '#ffa05a');
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 520; i++) {
    const y = Math.pow(r(), 1.6) * 360, a = 0.25 + r() * 0.75, s = r() < 0.07 ? 2.4 : 1.1;
    g.fillStyle = `rgba(${r() < 0.3 ? '180,230,255' : '255,240,220'},${a})`; g.fillRect(r() * 1024, y, s, s);
  }
}, 9);

/** City tower facade: dark glass with lit window grid in warm, cyan and white. */
export const towerTexture = (THREE: typeof T) => make(THREE, 64, 128, (g, r) => {
  g.fillStyle = '#070b14'; g.fillRect(0, 0, 64, 128);
  for (let y = 2; y < 126; y += 4) for (let x = 3; x < 62; x += 5) {
    if (r() < 0.45) { const k = r(); g.fillStyle = k < 0.5 ? '#ffd18a' : k < 0.8 ? '#7ff3ff' : '#ffffff'; g.globalAlpha = 0.45 + r() * 0.55; g.fillRect(x, y, 3, 2); g.globalAlpha = 1; }
  }
}, 21, [1, 1]);

/** Ringed-planet body: soft horizontal bands. */
export const planetTexture = (THREE: typeof T) => make(THREE, 256, 128, (g, r) => {
  for (let y = 0; y < 128; y += 4) { const v = 120 + Math.sin(y * 0.21) * 40 + r() * 20; g.fillStyle = `rgb(${v + 60},${v * 0.7 + 30},${v * 0.5 + 50})`; g.fillRect(0, y, 256, 4); }
}, 31);

export interface PanelRow { name: string; price: string }
/** Holographic menu panel for the menu projector: title plus one row per dish, drawn in cyan and amber on a clear background. */
export const menuPanelTexture = (THREE: typeof T, title: string, rows: PanelRow[]) => make(THREE, 512, 640, (g) => {
  g.clearRect(0, 0, 512, 640);
  g.fillStyle = 'rgba(8,28,40,0.55)'; g.fillRect(0, 0, 512, 640);
  g.strokeStyle = 'rgba(95,240,255,0.9)'; g.lineWidth = 4; g.strokeRect(6, 6, 500, 628);
  g.fillStyle = '#9ff7ff'; g.font = '600 34px system-ui, sans-serif'; g.fillText(title, 32, 70);
  g.fillStyle = 'rgba(95,240,255,0.6)'; g.fillRect(32, 90, 448, 2);
  g.font = '500 26px system-ui, sans-serif';
  rows.slice(0, 10).forEach((row, i) => {
    const y = 140 + i * 60;
    g.fillStyle = '#e8f9ff'; g.fillText(row.name, 32, y);
    g.fillStyle = '#ffb454'; g.textAlign = 'right'; g.fillText(row.price, 480, y); g.textAlign = 'left';
    g.fillStyle = 'rgba(95,240,255,0.18)'; g.fillRect(32, y + 14, 448, 1);
  });
}, 41);
