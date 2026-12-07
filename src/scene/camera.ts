// First-person view state (D16). Pure and unit-tested. Angles in radians, yaw 0 looks toward -z, y-up.
export interface View { yaw: number; pitch: number; fov: number }
export const DEFAULT_VIEW: View = { yaw: 0, pitch: 0, fov: 60 };
export const PITCH_MAX = (65 * Math.PI) / 180;
export const FOV_MIN = 45;
export const FOV_MAX = 80;
export const KEY_STEP = (5 * Math.PI) / 180;
export const FOV_STEP = 5;
export const DRAG_RAD_PER_PX = 0.005;
export const DRAG_THRESHOLD_PX = 5;

export function wrapYaw(yaw: number): number {
  let y = yaw % (2 * Math.PI);
  if (y > Math.PI) y -= 2 * Math.PI;
  if (y <= -Math.PI) y += 2 * Math.PI;
  return y;
}

export function clampView(v: View): View {
  const pitch = Math.min(PITCH_MAX, Math.max(-PITCH_MAX, Number.isFinite(v.pitch) ? v.pitch : 0));
  const fov = Math.min(FOV_MAX, Math.max(FOV_MIN, Number.isFinite(v.fov) ? v.fov : DEFAULT_VIEW.fov));
  return { yaw: wrapYaw(Number.isFinite(v.yaw) ? v.yaw : 0), pitch, fov };
}

// Dragging right turns the view left (the world follows the pointer); dragging down looks up.
export function dragView(v: View, dx: number, dy: number): View {
  return clampView({ ...v, yaw: v.yaw + dx * DRAG_RAD_PER_PX, pitch: v.pitch + dy * DRAG_RAD_PER_PX });
}

export type ViewKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | 'ZoomIn' | 'ZoomOut' | 'Reset';
const KEY_ALIASES: Record<string, ViewKey> = {
  ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown',
  '+': 'ZoomIn', '=': 'ZoomIn', '-': 'ZoomOut', '0': 'Reset', Home: 'Reset',
};
export function toViewKey(key: string): ViewKey | null { return KEY_ALIASES[key] ?? null; }

export function stepView(v: View, k: ViewKey): View {
  switch (k) {
    case 'ArrowLeft': return clampView({ ...v, yaw: v.yaw + KEY_STEP });
    case 'ArrowRight': return clampView({ ...v, yaw: v.yaw - KEY_STEP });
    case 'ArrowUp': return clampView({ ...v, pitch: v.pitch + KEY_STEP });
    case 'ArrowDown': return clampView({ ...v, pitch: v.pitch - KEY_STEP });
    case 'ZoomIn': return clampView({ ...v, fov: v.fov - FOV_STEP });
    case 'ZoomOut': return clampView({ ...v, fov: v.fov + FOV_STEP });
    case 'Reset': return { ...DEFAULT_VIEW };
  }
}
