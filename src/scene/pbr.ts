// Procedural PBR texture sets (colour + normal + roughness) generated on small canvases. No downloads, no external assets.
// Normal maps are derived from a painted height field. Colour is sRGB; normal and roughness are data textures.
import type * as T from 'three';

export type PbrKind = 'wood' | 'darkwood' | 'leather' | 'stone' | 'metal' | 'plaster';
export interface PbrSet { map: T.CanvasTexture; normalMap: T.CanvasTexture; roughnessMap: T.CanvasTexture; dispose: () => void }

function rng(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

interface Recipe { base: [number, number, number]; rough: number; normal: number; seed: number }
const RECIPES: Record<PbrKind, Recipe> = {
  wood: { base: [150, 98, 58], rough: 0.5, normal: 2.2, seed: 11 },
  darkwood: { base: [92, 58, 36], rough: 0.62, normal: 2.2, seed: 12 },
  leather: { base: [176, 76, 62], rough: 0.5, normal: 3.2, seed: 13 },
  stone: { base: [46, 54, 62], rough: 0.32, normal: 0.9, seed: 14 },
  metal: { base: [190, 150, 90], rough: 0.32, normal: 0.7, seed: 15 },
  plaster: { base: [214, 204, 190], rough: 0.92, normal: 1.2, seed: 16 },
};

/** Paints colour and height (0..255 grey) for one kind into flat arrays of size n*n. */
function paint(kind: PbrKind, n: number, r: () => number, base: [number, number, number]): { col: Uint8ClampedArray; h: Float32Array; rough: Float32Array } {
  const col = new Uint8ClampedArray(n * n * 4), h = new Float32Array(n * n), rough = new Float32Array(n * n);
  // Low-frequency tone field (bilinear from a coarse random grid) used by every kind for large-scale variation.
  const G = 8, grid = Array.from({ length: (G + 1) * (G + 1) }, () => r());
  const tone = (x: number, y: number) => {
    const fx = (x / n) * G, fy = (y / n) * G, x0 = Math.floor(fx) % G, y0 = Math.floor(fy) % G, tx = fx - Math.floor(fx), ty = fy - Math.floor(fy);
    const a = grid[y0 * (G + 1) + x0], b = grid[y0 * (G + 1) + x0 + 1], c = grid[(y0 + 1) * (G + 1) + x0], d = grid[(y0 + 1) * (G + 1) + x0 + 1];
    return a * (1 - tx) * (1 - ty) + b * tx * (1 - ty) + c * (1 - tx) * ty + d * tx * ty;
  };
  const colStreak = Array.from({ length: n }, () => r()), rowStreak = Array.from({ length: n }, () => r());
  // Pebble centres for leather: one jittered point per cell of a coarse grid, so each pixel checks only 9 cells.
  const C = Math.max(8, Math.round(n / 12)), cell = n / C;
  const pebbles = Array.from({ length: C * C }, (_, k) => ({ x: ((k % C) + 0.2 + r() * 0.6) * cell, y: (Math.floor(k / C) + 0.2 + r() * 0.6) * cell }));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, t = tone(x, y), px = r();
    let height = 128, shade = 0, ro = 0;
    if (kind === 'wood' || kind === 'darkwood') {
      const grain = Math.sin((x / n) * Math.PI * 2 * 14 + t * 6) * 0.5 + 0.5; // rings along y
      const fine = colStreak[x] * 0.6 + grain * 0.4;
      shade = (fine - 0.5) * 70 + (t - 0.5) * 30;
      height = 128 + (fine - 0.5) * 70 + (px - 0.5) * 18;
      ro = (fine - 0.5) * 0.18;
    } else if (kind === 'leather') {
      let m = 0;
      const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const q = pebbles[((cy + oy + C) % C) * C + ((cx + ox + C) % C)];
        let dx = x - q.x, dy = y - q.y;
        if (dx > n / 2) dx -= n; else if (dx < -n / 2) dx += n;
        if (dy > n / 2) dy -= n; else if (dy < -n / 2) dy += n;
        const d = Math.hypot(dx, dy), rad = cell * 0.62;
        if (d < rad) m = Math.max(m, 1 - d / rad);
      }
      height = 90 + m * 120 + (px - 0.5) * 12;
      shade = (m - 0.5) * 38 + (t - 0.5) * 28;
      ro = (0.5 - m) * 0.14;
    } else if (kind === 'stone') {
      const vein = Math.abs(Math.sin((x + y * 0.6) / n * Math.PI * 6 + t * 9));
      const v = vein < 0.06 ? 1 : 0;
      shade = (t - 0.5) * 34 + v * 46 + (px - 0.5) * 8;
      height = 128 + (t - 0.5) * 30 + (px - 0.5) * 10;
      ro = v * -0.12 + (t - 0.5) * 0.12;
    } else if (kind === 'metal') {
      const brush = rowStreak[y] * 0.7 + px * 0.3;
      shade = (brush - 0.5) * 46 + (t - 0.5) * 16;
      height = 128 + (brush - 0.5) * 40;
      ro = (brush - 0.5) * 0.22;
    } else {
      shade = (px - 0.5) * 22 + (t - 0.5) * 18;
      height = 128 + (px - 0.5) * 60 + (t - 0.5) * 30;
      ro = (px - 0.5) * 0.06;
    }
    col[i * 4] = clamp(base[0] + shade); col[i * 4 + 1] = clamp(base[1] + shade * 0.9); col[i * 4 + 2] = clamp(base[2] + shade * 0.8); col[i * 4 + 3] = 255;
    h[i] = height; rough[i] = ro;
  }
  return { col, h, rough };
}

/** Builds a tileable colour, normal and roughness set. Returns null without a 2D canvas (tests without DOM, very old browsers). */
const CANVASES = new Map<string, { c: HTMLCanvasElement; n: HTMLCanvasElement; r: HTMLCanvasElement }>();

export function pbrSet(THREE: typeof T, kind: PbrKind, repeat: [number, number], size = 128): PbrSet | null {
  if (typeof document === 'undefined') return null;
  const key = `${kind}:${size}`;
  const hit = CANVASES.get(key);
  if (hit) return build(THREE, hit, repeat);
  const rec = RECIPES[kind];
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
  const cCol = mk(), cNor = mk(), cRou = mk();
  const gC = cCol.getContext('2d'), gN = cNor.getContext('2d'), gR = cRou.getContext('2d');
  if (!gC || !gN || !gR) return null;
  const { col, h, rough } = paint(kind, size, rng(rec.seed), rec.base);
  gC.putImageData(new ImageData(col, size), 0, 0);
  const nor = new Uint8ClampedArray(size * size * 4), rou = new Uint8ClampedArray(size * size * 4);
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x;
    const dx = (at(x + 1, y) - at(x - 1, y)) / 255 * rec.normal, dy = (at(x, y + 1) - at(x, y - 1)) / 255 * rec.normal;
    const len = Math.hypot(dx, dy, 1);
    nor[i * 4] = clamp((-dx / len * 0.5 + 0.5) * 255); nor[i * 4 + 1] = clamp((dy / len * 0.5 + 0.5) * 255); nor[i * 4 + 2] = clamp((1 / len * 0.5 + 0.5) * 255); nor[i * 4 + 3] = 255;
    const rv = clamp((rec.rough + rough[i]) * 255);
    rou[i * 4] = rou[i * 4 + 1] = rou[i * 4 + 2] = rv; rou[i * 4 + 3] = 255;
  }
  gN.putImageData(new ImageData(nor, size), 0, 0);
  gR.putImageData(new ImageData(rou, size), 0, 0);
  const entry = { c: cCol, n: cNor, r: cRou };
  CANVASES.set(key, entry);
  return build(THREE, entry, repeat);
}

function build(THREE: typeof T, cv: { c: HTMLCanvasElement; n: HTMLCanvasElement; r: HTMLCanvasElement }, repeat: [number, number]): PbrSet {
  const cCol = cv.c, cNor = cv.n, cRou = cv.r;
  const tex = (c: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); t.anisotropy = 1; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    return t;
  };
  const map = tex(cCol, true), normalMap = tex(cNor, false), roughnessMap = tex(cRou, false);
  return { map, normalMap, roughnessMap, dispose: () => { map.dispose(); normalMap.dispose(); roughnessMap.dispose(); } };
}

/** Applies a set to a standard material. Colour map always; normal and roughness maps only in full detail (see setPbrDetail), because they cost a lot on weak GPUs. */
export function applyPbr(mat: T.MeshStandardMaterial, set: PbrSet | null, opts: { tint?: boolean; normalScale?: number } = {}): void {
  if (!set) return;
  mat.userData.pbr = { set, roughness: mat.roughness, normalScale: opts.normalScale ?? 1, full: false };
  mat.map = set.map;
  if (!opts.tint) mat.color.set(0xffffff);
  mat.needsUpdate = true;
}

/** Floor-style normal-only detail. */
export function applyNormalOnly(mat: T.MeshStandardMaterial, set: PbrSet | null, scale: number): void {
  if (!set) return;
  mat.userData.pbr = { set, roughness: mat.roughness, normalScale: scale, full: false, normalOnly: true };
}

/** Switches every PBR-tagged material under root between colour-only and full (normal + roughness) detail. */
export function setPbrDetail(root: T.Object3D, full: boolean): void {
  root.traverse(o => {
    const m = (o as T.Mesh).material as T.MeshStandardMaterial | undefined;
    const d = m?.userData?.pbr as { set: PbrSet; roughness: number; normalScale: number; full: boolean; normalOnly?: boolean } | undefined;
    if (!m || !d || d.full === full) return;
    d.full = full;
    m.normalMap = full ? d.set.normalMap : null;
    m.normalScale.set(d.normalScale, d.normalScale);
    if (!d.normalOnly) { m.roughnessMap = full ? d.set.roughnessMap : null; m.roughness = full ? 1 : d.roughness; }
    m.needsUpdate = true;
  });
}
