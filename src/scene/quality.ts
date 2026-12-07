// Quality presets for the 3D scene (D13). Pure, so it is unit-tested without WebGL.
export type QualityLevel = 'low' | 'medium' | 'high';
export interface QualityConfig { pixelRatio: number; antialias: boolean; shadows: boolean }

export function qualityFor(level: QualityLevel, devicePixelRatio: number): QualityConfig {
  const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  if (level === 'low') return { pixelRatio: 1, antialias: false, shadows: false };
  if (level === 'medium') return { pixelRatio: Math.min(dpr, 1.5), antialias: true, shadows: false };
  return { pixelRatio: Math.min(dpr, 2), antialias: true, shadows: true };
}

export const QUALITY_KEY = 'amber.quality.v1';
export const isQualityLevel = (v: unknown): v is QualityLevel => v === 'low' || v === 'medium' || v === 'high';
// Reads the saved level; invalid or missing values fall back to medium. Storage failures are ignored.
export function loadQuality(storage: Pick<Storage, 'getItem'> | null): QualityLevel {
  try { const v = storage?.getItem(QUALITY_KEY); return isQualityLevel(v) ? v : 'medium'; } catch { return 'medium'; }
}
