// Holographic look for a dish (D26): additive fresnel and scan-line shader plus cyan edge lines.
// Reads like a projected hologram: translucent, rim-lit, with a slow sweep band and faint flicker.
import type * as T from 'three';
import type { Dish } from './factory';

const VERT = /* glsl */ `
varying vec3 vN; varying vec3 vV; varying float vY;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);   // view space
  vV = normalize(-mv.xyz);                 // view space, towards the camera
  vY = (modelMatrix * vec4(position, 1.0)).y; // world height for scan lines
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
uniform float uTime; uniform vec3 uColor; uniform float uMotion;
varying vec3 vN; varying vec3 vV; varying float vY;
void main() {
  float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
  float scan = 0.5 + 0.5 * sin(vY * 220.0 - uTime * 3.0 * uMotion);
  float band = pow(fract(vY * 3.0 - uTime * 0.35 * uMotion), 6.0);
  float flick = 1.0 - 0.06 * uMotion * sin(uTime * 37.0) * sin(uTime * 11.0);
  vec3 holo = mix(vec3(0.20, 0.85, 1.0), uColor, 0.62); // keep food colour readable under the cyan tint
  float a = (0.34 + 0.40 * fres + 0.10 * scan + 0.20 * band) * flick;
  gl_FragColor = vec4(holo * (0.55 + 0.55 * fres + 0.25 * band), clamp(a, 0.0, 0.9));
  #include <colorspace_fragment>
}`;

export interface Holo { update: (seconds: number) => void; dispose: () => void; materials: number }

/** Re-skins the meshes of a built dish. The dish keeps owning its geometry and palette materials; this owns only what it adds. */
export function holoize(THREE: typeof T, dish: Dish, opts: { motion: boolean } = { motion: true }): Holo {
  const uTime = { value: 0 };
  const uMotion = { value: opts.motion ? 1 : 0 };
  const byColor = new Map<number, T.ShaderMaterial>();
  const edgeGeos: T.EdgesGeometry[] = [];
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x7ff3ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  const meshes: T.Mesh[] = [];
  dish.group.traverse(o => { if ((o as T.Mesh).isMesh) meshes.push(o as T.Mesh); });
  for (const mesh of meshes) {
    const src = mesh.material as T.MeshStandardMaterial;
    const key = src.color.getHex();
    let m = byColor.get(key);
    if (!m) {
      m = new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: FRAG,
        uniforms: { uTime, uMotion, uColor: { value: src.color.clone() } },
        transparent: true, depthWrite: false, side: THREE.FrontSide, blending: THREE.NormalBlending, // normal blending keeps overlapping layers from saturating to white
      });
      byColor.set(key, m);
    }
    mesh.material = m;
    const eg = new THREE.EdgesGeometry(mesh.geometry, 30);
    edgeGeos.push(eg);
    mesh.add(new THREE.LineSegments(eg, edgeMat));
  }
  let disposed = false;
  return {
    materials: byColor.size,
    update(seconds) { uTime.value = seconds; },
    dispose() {
      if (disposed) return;
      disposed = true;
      byColor.forEach(m => m.dispose());
      edgeGeos.forEach(g => g.dispose());
      edgeMat.dispose();
    },
  };
}
