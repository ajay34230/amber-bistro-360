// Food recipe schema (D21). A recipe is pure data: primitive parts with palette keys. No external assets.
// Parts are Y-up, in metres, relative to the dish origin (centre of the base, y=0 is the plate surface).

export const PALETTE = {
  plate: { color: 0xf2efe9, roughness: 0.35, metalness: 0 },
  pedestal: { color: 0x3a2a1e, roughness: 0.55, metalness: 0.2 },
  ring: { color: 0xffb45a, roughness: 0.4, metalness: 0, emissive: 0xffb45a, emissiveIntensity: 0.6 },
  dough: { color: 0xe3b66f, roughness: 0.85, metalness: 0 },
  crust: { color: 0xb9772e, roughness: 0.8, metalness: 0 },
  sauce: { color: 0xb3281e, roughness: 0.55, metalness: 0 },
  cheese: { color: 0xf3d36b, roughness: 0.6, metalness: 0 },
  leaf: { color: 0x3f7d4a, roughness: 0.8, metalness: 0 },
  meat: { color: 0x7a3a24, roughness: 0.7, metalness: 0 },
  rice: { color: 0xf1e2b8, roughness: 0.9, metalness: 0 },
  spice: { color: 0xc0651f, roughness: 0.9, metalness: 0 },
  cream: { color: 0xfff1d6, roughness: 0.5, metalness: 0 },
  chocolate: { color: 0x4a2a1a, roughness: 0.5, metalness: 0 },
  glass: { color: 0xcfe6ee, roughness: 0.1, metalness: 0, opacity: 0.45 },
  drink: { color: 0xd9822b, roughness: 0.3, metalness: 0, opacity: 0.85 },
} as const;
export type MaterialKey = keyof typeof PALETTE;
export const MATERIAL_KEYS = Object.keys(PALETTE) as MaterialKey[];

export const PART_KINDS = ['cylinder', 'sphere', 'torus', 'cone', 'box'] as const;
export type PartKind = (typeof PART_KINDS)[number];
/** Number of size values each kind needs: cylinder [rTop, rBottom, h], sphere [r], torus [r, tube], cone [r, h], box [w, h, d]. */
export const SIZE_ARITY: Record<PartKind, number> = { cylinder: 3, sphere: 1, torus: 2, cone: 2, box: 3 };

export interface RecipePart {
  kind: PartKind;
  size: number[];
  material: MaterialKey;
  position?: [number, number, number];
  /** Euler XYZ, radians */
  rotation?: [number, number, number];
  /** per-axis scale, default [1,1,1] (e.g. a squashed sphere for a bun) */
  scale?: [number, number, number];
}
export interface Recipe {
  /** catalog item slug this model represents; the cart always uses the catalog item, never the model */
  slug: string;
  family: string;
  parts: RecipePart[];
}

export const MAX_PARTS = 40;
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const vec3 = (v: unknown): boolean => Array.isArray(v) && v.length === 3 && v.every(finite);

/** Returns a list of problems; empty means valid. */
export function validateRecipe(r: Recipe): string[] {
  const errs: string[] = [];
  if (!r || typeof r !== 'object') return ['recipe is not an object'];
  if (typeof r.slug !== 'string' || !/^[a-z0-9-]+$/.test(r.slug)) errs.push('slug must be lowercase letters, digits and dashes');
  if (typeof r.family !== 'string' || !r.family) errs.push('family is required');
  if (!Array.isArray(r.parts) || r.parts.length === 0) return [...errs, 'parts must be a non-empty array'];
  if (r.parts.length > MAX_PARTS) errs.push(`too many parts (max ${MAX_PARTS})`);
  r.parts.forEach((p, i) => {
    const at = `part ${i}`;
    if (!PART_KINDS.includes(p.kind)) { errs.push(`${at}: unknown kind`); return; }
    if (!Array.isArray(p.size) || p.size.length !== SIZE_ARITY[p.kind] || !p.size.every(v => finite(v) && v >= 0 && v <= 2)) errs.push(`${at}: size needs ${SIZE_ARITY[p.kind]} finite values in 0..2 m`);
    if (!MATERIAL_KEYS.includes(p.material)) errs.push(`${at}: unknown material`);
    if (p.position && !vec3(p.position)) errs.push(`${at}: bad position`);
    if (p.rotation && !vec3(p.rotation)) errs.push(`${at}: bad rotation`);
    if (p.scale && (!vec3(p.scale) || p.scale.some(v => v <= 0))) errs.push(`${at}: scale must be positive`);
  });
  return errs;
}
