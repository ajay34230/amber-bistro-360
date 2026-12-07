// Scene runtime (D13). Three.js is imported lazily so ordinary pages never load it.
// Exactly one renderer may exist at a time. dispose() stops the loop and releases the GL context.
import { qualityFor, type QualityLevel } from './quality';
import { buildRoom } from './room';
import { buildFurniture } from './furniture';
import { EYE_HEIGHT } from './layout';

export function detectWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export interface SceneHandle { dispose: () => void }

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
    dispose: () => {
      if (stopped) return;
      stopped = true;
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
