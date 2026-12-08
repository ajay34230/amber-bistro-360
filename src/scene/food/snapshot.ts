// 3D dish images: renders each procedural dish model once, off screen, and returns a transparent image (data URL).
// One shared renderer works through a queue and is released a couple of seconds after the last job. Returns null when WebGL is missing.
import type * as T from 'three';
import { RECIPES } from './recipes';
import type { FoodStage } from './stage';
import type { MaterialCache } from './materials';

interface Rig { THREE: typeof T; renderer: T.WebGLRenderer; scene: T.Scene; camera: T.PerspectiveCamera; stage: FoodStage; mats: MaterialCache; own: Array<{ dispose: () => void }> }

const W = 640, H = 420;
const cache = new Map<string, Promise<string | null>>();
let chain: Promise<unknown> = Promise.resolve();
let rig: Promise<Rig | null> | null = null;
let idle = 0;

async function setup(): Promise<Rig | null> {
  const THREE = await import('three');
  const [{ createMaterialCache }, { createFoodStage }] = await Promise.all([import('./materials'), import('./stage')]);
  let renderer: T.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' }); } catch { return null; }
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(27, W / H, 0.1, 10);
  camera.position.set(0, 0.62, 1.08);
  camera.lookAt(0, 0.07, 0);
  scene.add(new THREE.HemisphereLight(0xcfeeff, 0x1a1008, 1.3));
  const key = new THREE.DirectionalLight(0xffe2b0, 2.6); key.position.set(1, 2, 1.3); scene.add(key);
  const rim = new THREE.PointLight(0x5ff0ff, 4, 4, 2); rim.position.set(-0.9, 0.5, -0.7); scene.add(rim);
  const warm = new THREE.PointLight(0xffb454, 2.5, 3, 2); warm.position.set(0.8, 0.3, 0.6); scene.add(warm);
  const mats = createMaterialCache(THREE);
  const stage = createFoodStage(THREE, mats);
  stage.group.getObjectByName('pedestal')!.visible = false;
  scene.add(stage.group);
  // Hologram base: glowing ring and soft disc under the plate.
  const own: Array<{ dispose: () => void }> = [];
  const ringGeo = new THREE.RingGeometry(0.31, 0.318, 96).rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x5ff0ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const ring = new THREE.Mesh(ringGeo, ringMat); ring.position.y = -0.045; scene.add(ring);
  const discGeo = new THREE.CircleGeometry(0.36, 64).rotateX(-Math.PI / 2);
  const discMat = new THREE.MeshBasicMaterial({ color: 0x5ff0ff, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false });
  const disc = new THREE.Mesh(discGeo, discMat); disc.position.y = -0.046; scene.add(disc);
  own.push(ringGeo, ringMat, discGeo, discMat);
  return { THREE, renderer, scene, camera, stage, mats, own };
}

function teardown() {
  const r = rig; rig = null;
  r?.then(x => {
    if (!x) return;
    x.stage.dispose(); x.mats.disposeAll(); x.own.forEach(o => o.dispose());
    x.renderer.dispose(); x.renderer.forceContextLoss();
  });
}

async function render(slug: string): Promise<string | null> {
  clearTimeout(idle);
  rig ??= setup();
  const x = await rig;
  if (!x) return null;
  x.stage.show(RECIPES[slug], 'normal');
  x.stage.setRotation(-0.55);
  x.renderer.render(x.scene, x.camera);
  const url = x.renderer.domElement.toDataURL('image/webp', 0.9);
  idle = window.setTimeout(teardown, 2500);
  return url;
}

/** A transparent 640x420 picture of the dish, or null when it has no model or WebGL is unavailable. */
export function dishImage(slug: string): Promise<string | null> {
  if (!Object.prototype.hasOwnProperty.call(RECIPES, slug)) return Promise.resolve(null);
  let hit = cache.get(slug);
  if (!hit) {
    hit = new Promise<string | null>(resolve => { chain = chain.then(() => render(slug).then(resolve, () => resolve(null))); });
    cache.set(slug, hit);
  }
  return hit;
}
