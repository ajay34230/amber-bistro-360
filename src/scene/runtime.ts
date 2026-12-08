// Scene runtime (D13). Three.js is imported lazily so ordinary pages never load it.
// Exactly one renderer may exist at a time. dispose() stops the loop and releases the GL context.
import { qualityFor, type QualityLevel } from './quality';
import { buildRoom } from './room';
import { buildFurniture } from './furniture';
import { buildWorld } from './world';
import { buildWings } from './wings';
import { buildContactShadows } from './shadows';
import { setPbrDetail } from './pbr';
import { EYE_HEIGHT } from './layout';
import { SEAT_EYE_HEIGHT, seatFor, TABLES } from './layout';
import { ENTRY, NODES, START_POSITION, DESTINATIONS, route, neighborInDirection, forwardOf, yawToward, positionAlong, pathLength, dist, clampToRoom, type Pt } from './nav';
import { DEFAULT_VIEW, DRAG_THRESHOLD_PX, clampView, dragView, stepView, type View, type ViewKey } from './camera';

export function detectWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export type MoveDir = 'forward' | 'back' | 'left' | 'right';
export interface ViewApi { get: () => View; nudge: (k: ViewKey) => void }
export interface NavApi {
  goTo: (destinationId: string) => boolean;
  /** walk to the table's aisle anchor, then to its seat at seated eye height */
  sit: (tableId: string) => boolean;
  move: (d: MoveDir) => boolean;
  node: () => string;
  moving: () => boolean;
}
export interface Snapshot { x: number; z: number; yaw: number; node: string; moving: boolean; seated: boolean }
export interface SceneHandle {
  /** live quality change: pixel ratio and shadows (antialias is fixed when the renderer is created) */
  setQuality: (level: QualityLevel) => void;
  /** fires once if the WebGL context is lost */
  onContextLost: (cb: () => void) => () => void;
  subscribe: (cb: (s: Snapshot) => void) => () => void;
  /** called with the table ID when a still click lands on a table or its hotspot marker */
  onPick: (cb: (tableId: string) => void) => () => void; dispose: () => void; view: ViewApi; nav: NavApi; /** true when the last pointer gesture travelled past the click threshold */ wasDrag: () => boolean; /** screen position (px inside the canvas), distance and visibility of a world point */ projectPoint: (x: number, y: number, z: number) => { x: number; y: number; distance: number; visible: boolean } }

let active = 0;
export function activeRenderers(): number { return active; }

// isCancelled lets the caller abort between the async import and renderer creation (React StrictMode runs effects twice).
export async function startScene(container: HTMLElement, level: QualityLevel, isCancelled: () => boolean): Promise<SceneHandle | null> {
  const THREE = await import('three');
  if (isCancelled()) return null;
  if (active > 0) throw new Error('A scene renderer is already active');
  let q = qualityFor(level, window.devicePixelRatio);

  const renderer = new THREE.WebGLRenderer({ antialias: q.antialias, alpha: false, powerPreference: 'high-performance' });
  active++;
  renderer.setPixelRatio(q.pixelRatio);
  renderer.shadowMap.enabled = q.shadows;
  const canvas = renderer.domElement;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', '3D restaurant view');
  canvas.dataset.quality = level;
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070a14);
  // Colour pipeline: linear lighting, ACES tone mapping, one sRGB conversion at output.
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.8;
  // Soft interior reflections from a generated room environment. The PMREM generator and its target are owned here and freed on dispose.
  const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js');
  if (isCancelled()) { renderer.dispose(); active--; return null; }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  const envTarget = pmrem.fromScene(envScene, 0.04);
  envScene.traverse(o => { const m = o as import('three').Mesh; if (m.geometry) m.geometry.dispose(); const mm = m.material as import('three').Material | undefined; if (mm) mm.dispose(); });
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 600);
  camera.position.set(START_POSITION.x, EYE_HEIGHT, START_POSITION.z);
  const room = buildRoom(THREE);
  scene.add(room.group);
  // Reflections only on the polished floor and bar top: a scene-wide environment makes every pixel pay for PMREM lookups.
  for (const name of ['floor', 'counter-top']) {
    const mesh = room.group.getObjectByName(name) as import('three').Mesh | undefined;
    const m = mesh?.material as import('three').MeshStandardMaterial | undefined;
    if (m) { m.envMap = envTarget.texture; m.needsUpdate = true; }
  }
  const furniture = buildFurniture(THREE);
  scene.add(furniture.group);
  // Ambient animation (world, floor lines, holograms) is off for reduced motion and for automation unless ?ambient=1, so tests stay deterministic.
  const ambientOn = !window.matchMedia('(prefers-reduced-motion: reduce)').matches && (!navigator.webdriver || new URLSearchParams(location.search).has('ambient'));
  const world = buildWorld(THREE);
  scene.add(world.group);
  scene.fog = world.fog;
  const wings = buildWings(THREE, { motion: ambientOn });
  scene.add(wings.group);
  const shadows = buildContactShadows(THREE);
  scene.add(shadows.group);
  // Image-based light on every standard material at modest strength so wood, leather, brass and stone pick up believable reflections.
  scene.traverse(o => {
    const mesh = o as import('three').Mesh;
    const mat = mesh.material as import('three').MeshStandardMaterial | undefined;
    if (mesh.isMesh && mat && (mat as { isMeshStandardMaterial?: boolean }).isMeshStandardMaterial && !mat.envMap && mesh.name !== 'world') {
      mat.envMap = envTarget.texture; mat.envMapIntensity = Math.min(mat.envMapIntensity, 0.45); mat.needsUpdate = true;
    }
  });
  setPbrDetail(scene, level === 'high');
  const animators = [room.update, world.update, wings.update];
  let ambientFrames = 0, lastTick = -1;
  let measured = false;

  // View state and look controls. touch-action pan-y keeps vertical page scrolling free on touch screens.
  let view: View = { ...DEFAULT_VIEW };
  camera.rotation.order = 'YXZ';
  let viewDirty = true;
  // Portrait screens get a wider vertical field of view so the picture is not a narrow slit.
  const effFov = () => (camera.aspect < 1 ? Math.min(100, view.fov / Math.sqrt(camera.aspect)) : view.fov);
  const applyView = (v: View) => {
    viewDirty = true;
    view = clampView(v);
    camera.rotation.set(view.pitch, view.yaw, 0);
    camera.fov = effFov();
    camera.updateProjectionMatrix();
    canvas.dataset.yaw = ((view.yaw * 180) / Math.PI).toFixed(1);
    canvas.dataset.pitch = ((view.pitch * 180) / Math.PI).toFixed(1);
    canvas.dataset.fov = view.fov.toFixed(0);
  };
  applyView(view);
  canvas.style.touchAction = 'pan-y';

  // Movement: follows a polyline of waypoints at a fixed speed using clamped frame deltas.
  // Reduced motion jumps straight to the destination. A new command mid-move re-routes from the next waypoint.
  const SPEED = 4; // metres per second
  const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let node = ENTRY;
  let pos: Pt = { ...START_POSITION };
  let path: Pt[] = [];
  let pathIds: (string | null)[] = [];
  let travelled = 0;
  let total = 0;
  let faceYaw: number | null = null;
  let seated = false;
  let seatedNext = false;
  let eyeY = EYE_HEIGHT;
  let eyeTarget = EYE_HEIGHT;
  const lastNodeId = (): string => { for (let i = pathIds.length - 1; i >= 0; i--) { const id = pathIds[i]; if (id) return id; } return node; };
  const listeners = new Set<(s: Snapshot) => void>();
  let dirty = true;
  const snapshot = (): Snapshot => ({ x: pos.x, z: pos.z, yaw: view.yaw, node, moving: path.length > 0, seated });
  const setPos = (p: Pt) => {
    dirty = true;
    pos = clampToRoom(p);
    camera.position.set(pos.x, eyeY, pos.z);
    canvas.dataset.x = pos.x.toFixed(2);
    canvas.dataset.z = pos.z.toFixed(2);
  };
  const finish = () => {
    path = []; pathIds = []; total = 0; travelled = 0;
    canvas.dataset.node = node;
    canvas.dataset.moving = 'false';
    seated = seatedNext;
    canvas.dataset.seated = String(seated);
    if (faceYaw !== null) { applyView({ ...view, yaw: faceYaw }); faceYaw = null; }
  };
  const startPath = (ids: string[], face: Pt | null, extra: Pt | null = null): boolean => {
    if (!ids.length) return false;
    const last = ids[ids.length - 1];
    const pts: Pt[] = [{ ...pos }, ...ids.map(id => NODES[id]), ...(extra ? [extra] : [])];
    faceYaw = face ? yawToward(extra ?? NODES[last], face) : null;
    seatedNext = extra !== null;
    eyeTarget = seatedNext ? SEAT_EYE_HEIGHT : EYE_HEIGHT;
    if (reduce()) {
      node = last;
      eyeY = eyeTarget;
      setPos(extra ?? NODES[node]);
      finish();
      return true;
    }
    path = pts; pathIds = [null, ...ids, ...(extra ? [null] : [])]; travelled = 0; total = pathLength(pts);
    canvas.dataset.moving = 'true';
    return true;
  };
  // Waypoint the camera is heading to next (or the current node when idle).
  const nextNode = (): string => {
    if (!path.length) return node;
    let d = travelled;
    for (let i = 1; i < path.length; i++) { const seg = dist(path[i - 1], path[i]); if (d <= seg) return pathIds[i] ?? lastNodeId(); d -= seg; }
    return lastNodeId();
  };
  const goNode = (target: string, face: Pt | null, extra: Pt | null = null): boolean => {
    const from = nextNode();
    const r = route(from, target);
    if (!r) return false;
    const atNode = dist(pos, NODES[from]) < 0.01;
    const ids = path.length || !atNode ? r : r.slice(1);
    if (!ids.length) { // already standing at the target node
      if (extra) { return startPath([target], face, extra); }
      faceYaw = face ? yawToward(NODES[target], face) : null;
      seatedNext = false; eyeTarget = EYE_HEIGHT;
      if (reduce()) eyeY = eyeTarget;
      finish();
      return true;
    }
    if (path.length) { pos = positionAlong(path, travelled); node = from; }
    return startPath(ids, face, extra);
  };
  const nav: NavApi = {
    goTo: id => { const d = DESTINATIONS.find(x => x.id === id); return d ? goNode(d.node, d.face) : false; },
    sit: id => {
      const d = DESTINATIONS.find(x => x.id === id);
      const seat = seatFor(id);
      const t = TABLES.find(x => x.id === id);
      return d && seat && t ? goNode(d.node, { x: t.x, z: t.z }, seat) : false;
    },
    move: dir => {
      const f = forwardOf(view.yaw);
      const v = dir === 'forward' ? f : dir === 'back' ? { x: -f.x, z: -f.z } : dir === 'left' ? { x: f.z, z: -f.x } : { x: -f.z, z: f.x };
      const n = neighborInDirection(nextNode(), v.x, v.z);
      return n ? goNode(n, null) : false;
    },
    node: () => node,
    moving: () => path.length > 0,
  };
  setPos(pos);
  canvas.dataset.node = node;
  canvas.dataset.moving = 'false';
  let lastT = performance.now();
  const advance = () => {
    const now = performance.now();
    const dt = Math.min(0.5, (now - lastT) / 1000); // clamp after tab resume; generous so slow devices still travel at real speed
    lastT = now;
    if (Math.abs(eyeY - eyeTarget) > 0.001) { eyeY += (eyeTarget - eyeY) * (1 - Math.exp(-8 * dt)); camera.position.y = eyeY; dirty = true; }
    else if (eyeY !== eyeTarget) { eyeY = eyeTarget; camera.position.y = eyeY; dirty = true; }
    if (!path.length) return;
    travelled = Math.min(total, travelled + SPEED * dt);
    setPos(positionAlong(path, travelled));
    let d = travelled;
    for (let i = 1; i < path.length; i++) { const seg = dist(path[i - 1], path[i]); if (d >= seg - 1e-9) { d -= seg; if (pathIds[i]) node = pathIds[i] as string; } else break; }
    if (faceYaw !== null) {
      let diff = faceYaw - view.yaw;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      applyView({ ...view, yaw: view.yaw + diff * (1 - Math.exp(-6 * dt)) });
    }
    if (travelled >= total) { const end = path[path.length - 1]; node = lastNodeId(); setPos(end); finish(); }
  };

  // Context loss: stop drawing and tell the page so it can show the fallback. Tab hidden: reset the clock so no jump on return.
  const lostCbs = new Set<() => void>();
  const onLostContext = (e: Event) => { e.preventDefault(); lostCbs.forEach(cb => cb()); };
  const onVisibility = () => { lastT = performance.now(); };
  canvas.addEventListener('webglcontextlost', onLostContext);
  document.addEventListener('visibilitychange', onVisibility);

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
  // Picking: only instanced table tops and hotspot markers, converted with the canvas's own rectangle. Never on a drag.
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pickers = new Set<(id: string) => void>();
  const pickTable = (clientX: number, clientY: number): string | null => {
    const r = canvas.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    ndc.set((2 * (clientX - r.left)) / r.width - 1, 1 - (2 * (clientY - r.top)) / r.height);
    raycaster.setFromCamera(ndc, camera);
    const targets = ['table-top', 'table-hotspot'].map(n => furniture.group.getObjectByName(n)).filter((o): o is import('three').InstancedMesh => Boolean(o));
    const hits = raycaster.intersectObjects(targets, false);
    for (const h of hits) {
      if (h.instanceId === undefined) continue;
      const ids = furniture.idMap[h.object.name];
      if (ids?.[h.instanceId]) return ids[h.instanceId];
    }
    return null;
  };
  const projectHotspots = () => {
    camera.updateMatrixWorld();
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const v = new THREE.Vector3();
    const out: { id: string; x: number; y: number }[] = [];
    for (const t of TABLES) {
      v.set(t.x, 0.75, t.z).project(camera);
      if (v.z > -1 && v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1) out.push({ id: t.id, x: Math.round(((v.x + 1) / 2) * w), y: Math.round(((1 - v.y) / 2) * h) });
    }
    canvas.dataset.hotspots = JSON.stringify(out);
  };
  const endDrag = (e: PointerEvent) => {
    if (e.type === 'pointerup' && travel <= DRAG_THRESHOLD_PX) {
      const id = pickTable(e.clientX, e.clientY);
      canvas.dataset.pick = `${id ?? 'none'}@${Math.round(e.clientX)},${Math.round(e.clientY)}`;
      if (id) pickers.forEach(cb => cb(id));
    }
    canvas.dataset.gesture = travel > DRAG_THRESHOLD_PX ? 'drag' : 'click';
    dragging = false;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
  };
  const onLost = () => { dragging = false; };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', onLost);

  // Render on demand: draw only when the view, position, size or quality changed (saves GPU and battery; the room is static).
  let force = 3;
  const resize = () => {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    renderer.setSize(w, h, false);
    force = 3;
    camera.aspect = w / h;
    camera.fov = effFov();
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  let raf = 0;
  let stopped = false;
  const frame = () => {
    if (stopped) return;
    if (renderer.getContext().isContextLost()) { raf = requestAnimationFrame(frame); return; }
    advance();
    const nowS = performance.now() / 1000;
    const tick = ambientOn && nowS - lastTick > 1 / 30;
    if (tick) { lastTick = nowS; animators.forEach(a => a(nowS)); ambientFrames++; canvas.dataset.ambientFrames = String(ambientFrames); }
    const redraw = dirty || viewDirty || force > 0 || tick;
    if (dirty || viewDirty) { dirty = false; viewDirty = false; projectHotspots(); const snap = snapshot(); listeners.forEach(cb => cb(snap)); }
    if (force > 0) force--;
    if (redraw || !measured) renderer.render(scene, camera);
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
    onPick: cb => { pickers.add(cb); return () => { pickers.delete(cb); }; },
    setQuality: l => {
      q = qualityFor(l, window.devicePixelRatio);
      renderer.setPixelRatio(q.pixelRatio);
      force = 3;
      renderer.shadowMap.enabled = q.shadows;
      setPbrDetail(scene, l === 'high');
      renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight), false);
      canvas.dataset.quality = l;
    },
    onContextLost: cb => { lostCbs.add(cb); return () => { lostCbs.delete(cb); }; },
    subscribe: cb => { listeners.add(cb); cb(snapshot()); return () => { listeners.delete(cb); }; },
    view: { get: () => view, nudge: k => applyView(stepView(view, k)) },
    nav,
    wasDrag: () => travel > DRAG_THRESHOLD_PX,
    projectPoint: (x, y, z) => {
      camera.updateMatrixWorld();
      const v = new THREE.Vector3(x, y, z);
      const distance = v.distanceTo(camera.position);
      v.project(camera);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, distance, visible: v.z > -1 && v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95 };
    },
    dispose: () => {
      if (stopped) return;
      stopped = true;
      listeners.clear();
      lostCbs.clear();
      canvas.removeEventListener('webglcontextlost', onLostContext);
      document.removeEventListener('visibilitychange', onVisibility);
      pickers.clear();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', endDrag);
      canvas.removeEventListener('pointercancel', endDrag);
      canvas.removeEventListener('lostpointercapture', onLost);
      cancelAnimationFrame(raf);
      ro.disconnect();
      scene.clear();
      room.dispose();
      world.dispose();
      wings.dispose();
      shadows.dispose();
      envTarget.dispose();
      furniture.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      active--;
    },
  };
}
