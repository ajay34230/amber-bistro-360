// Soft contact shadows: one instanced quad under every solid footprint, drawn with a radial gradient. One draw call.
// Cheap grounding that works at every quality level and needs no shadow maps.
import type * as T from 'three';
import { footprints } from './layout';

export interface ContactShadows { group: T.Group; dispose: () => void }

export function buildContactShadows(THREE: typeof T): ContactShadows {
  const group = new THREE.Group();
  group.name = 'contact-shadows';
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d');
  let tex: T.CanvasTexture | null = null;
  if (g) {
    const grad = g.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0, 'rgba(0,0,0,0.62)'); grad.addColorStop(0.55, 'rgba(0,0,0,0.32)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    tex = new THREE.CanvasTexture(canvas);
  }
  const fps = footprints();
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: tex ?? undefined, transparent: true, depthWrite: false, opacity: tex ? 1 : 0 });
  const mesh = new THREE.InstancedMesh(geo, mat, fps.length);
  mesh.name = 'contact-shadow-quads';
  const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  fps.forEach((f, i) => {
    const w = f.maxX - f.minX + 0.7, d = f.maxZ - f.minZ + 0.7;
    mesh.setMatrixAt(i, m.compose(new THREE.Vector3((f.minX + f.maxX) / 2, 0.013, (f.minZ + f.maxZ) / 2), q.identity(), new THREE.Vector3(w, 1, d)));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.renderOrder = 1;
  group.add(mesh);
  return { group, dispose: () => { geo.dispose(); mat.dispose(); tex?.dispose(); } };
}
