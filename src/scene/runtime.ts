// Scene runtime (D13). Three.js is imported lazily so ordinary pages never load it.
// Exactly one renderer may exist at a time. dispose() stops the loop and releases the GL context.
import { qualityFor, type QualityLevel } from './quality';
import { buildRoom } from './room';
import { buildFurniture } from './furniture';
import { EYE_HEIGHT } from './layout';
import { DEFAULT_VIEW, DRAG_THRESHOLD_PX, clampView, dragView, stepView, type View, type ViewKey } from './camera';

export function detectWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export interface ViewApi { get: () => View; nudge: (k: ViewKey) => void }
export interface SceneHandle { dispose: () => void; view: ViewApi; /** true when the last pointer gesture travelled past the click threshold */ wasDrag: () => boolean }

let active = 0;
export function activeRenderers(): number { return active; }

// isCancelled lets the caller abort between the async import and renderer creation (React StrictMode runs effects twice).
export async function startScene(container: HTMLElement, level: QualityLevel, isCancelled: () => boolean): Promise<SceneHandle | null> {
  const THREE = await import('three');
  if (isCancelled()) return null;
  if (active > 0) throw new Error('A scene renderer is already active');
  const q = qualityFor(level, window.devicePixelRatio);

  const renderer = new THREE.WebGLRenderer({ antialias: q.antialias, alpha: false, powerPreference: 'high-performance' });
  active++;
  renderer.setPixelRatio(q.pixelRatio);
  renderer.shadowMap.enabled = q.shadows;
  const canvas = renderer.domElement;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', '3D restaurant view');
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x111318);
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 100);
  camera.position.set(0, EYE_HEIGHT, 4.5);
  const room = buildRoom(THREE);
  scene.add(room.group);
  const furniture = buildFurniture(THREE);
  scene.add(furniture.group);
  let measured = false;

  // View state and look controls. touch-action pan-y keeps vertical page scrolling free on touch screens.
  let view: View = { ...DEFAULT_VIEW };
  camera.rotation.order = 'YXZ';
  const applyView = (v: View) => {
    view = clampView(v);
    camera.rotation.set(view.pitch, view.yaw, 0);
    camera.fov = view.fov;
    camera.updateProjectionMatrix();
    canvas.dataset.yaw = ((view.yaw * 180) / Math.PI).toFixed(1);
    canvas.dataset.pitch = ((view.pitch * 180) / Math.PI).toFixed(1);
    canvas.dataset.fov = view.fov.toFixed(0);
  };
  applyView(view);
  canvas.style.touchAction = 'pan-y';

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let travel = 0;
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    dragging = true; lastX = e.clientX; lastY = e.clientY; travel = 0;
    canvas.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    travel += Math.hypot(dx, dy);
    applyView(dragView(view, dx, dy));
  };
  const endDrag = (e: PointerEvent) => {
    dragging = false;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
  };
  const onLost = () => { dragging = false; };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', onLost);

  const resize = () => {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  let raf = 0;
  let stopped = false;
  const frame = () => {
    if (stopped) return;
    renderer.render(scene, camera);
    if (!measured) {
      measured = true;
      canvas.dataset.triangles = String(renderer.info.render.triangles);
      canvas.dataset.drawCalls = String(renderer.info.render.calls);
      canvas.dataset.chairs = String(furniture.counts.chairs);
      canvas.dataset.tables = String(furniture.counts.tables);
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return {
    view: { get: () => view, nudge: k => applyView(stepView(view, k)) },
    wasDrag: () => travel > DRAG_THRESHOLD_PX,
    dispose: () => {
      if (stopped) return;
      stopped = true;
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', endDrag);
      canvas.removeEventListener('pointercancel', endDrag);
      canvas.removeEventListener('lostpointercapture', onLost);
      cancelAnimationFrame(raf);
      ro.disconnect();
      scene.clear();
      room.dispose();
      furniture.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      active--;
    },
  };
}
