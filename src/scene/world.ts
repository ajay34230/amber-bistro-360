// The world outside the glass: night sky and stars, ringed planet, aurora, a city of lit towers, and flying traffic.
// Everything is procedural. Towers and vehicles are single instanced meshes; the whole world is a handful of draw calls.
import type * as T from 'three';
import { planetTexture, skyTexture, towerTexture } from './textures2';

export interface Animated { group: T.Group; update: (t: number) => void; dispose: () => void }
export interface World extends Animated { fog: T.FogExp2 }

const AURORA_V = `
uniform float uTime; varying vec2 vUv;
void main() {
  vUv = uv; vec3 p = position;
  p.y += sin(p.x * 0.05 + uTime * 0.4) * 6.0 + sin(p.x * 0.11 - uTime * 0.3) * 3.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const AURORA_F = `
uniform float uTime; varying vec2 vUv;
void main() {
  float streak = 0.55 + 0.45 * sin(vUv.x * 46.0 + uTime * 0.8 + sin(vUv.x * 9.0) * 2.0);
  float edge = pow(vUv.y, 1.4) * (1.0 - vUv.y) * 4.0;
  vec3 col = mix(vec3(0.2, 1.0, 0.6), vec3(0.55, 0.35, 1.0), vUv.y);
  gl_FragColor = vec4(col, edge * streak * 0.55);
}`;

export function buildWorld(THREE: typeof T): World {
  const group = new THREE.Group();
  group.name = 'world';
  const owned: Array<{ dispose: () => void }> = [];
  const own = <X extends { dispose: () => void }>(x: X): X => { owned.push(x); return x; };
  const maybe = <X extends { dispose: () => void } | null>(x: X): X => { if (x) owned.push(x); return x; };
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  // Sky sphere and stars.
  const sky = new THREE.Mesh(own(new THREE.SphereGeometry(300, 32, 16)), own(new THREE.MeshBasicMaterial({ map: maybe(skyTexture(THREE)) ?? undefined, color: 0x1a1640, side: THREE.BackSide, fog: false, depthWrite: false })));
  sky.name = 'sky'; sky.renderOrder = -10; group.add(sky);
  const starPos = new Float32Array(700 * 3);
  for (let i = 0; i < 700; i++) {
    const a = rnd() * Math.PI * 2, e = Math.acos(1 - rnd() * 0.95), r = 280;
    starPos.set([Math.sin(e) * Math.cos(a) * r, Math.cos(e) * r, Math.sin(e) * Math.sin(a) * r], i * 3);
  }
  const starGeo = own(new THREE.BufferGeometry()); starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = own(new THREE.PointsMaterial({ color: 0xdff6ff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.9, fog: false, depthWrite: false }));
  const stars = new THREE.Points(starGeo, starMat); stars.name = 'stars'; group.add(stars);

  // Ringed planet.
  const planet = new THREE.Group(); planet.position.set(-90, 70, -200); planet.rotation.z = 0.35;
  planet.add(new THREE.Mesh(own(new THREE.SphereGeometry(18, 32, 16)), own(new THREE.MeshBasicMaterial({ map: maybe(planetTexture(THREE)) ?? undefined, color: 0xffffff, fog: false }))));
  const ring = new THREE.Mesh(own(new THREE.RingGeometry(26, 42, 64).rotateX(-Math.PI / 2.4)), own(new THREE.MeshBasicMaterial({ color: 0xd9b98a, transparent: true, opacity: 0.5, side: THREE.DoubleSide, fog: false, depthWrite: false })));
  planet.add(ring); group.add(planet);

  // Aurora curtains.
  const auroraMat = own(new THREE.ShaderMaterial({ vertexShader: AURORA_V, fragmentShader: AURORA_F, uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  const auroraGeo = own(new THREE.PlaneGeometry(260, 50, 60, 1));
  const a1 = new THREE.Mesh(auroraGeo, auroraMat); a1.position.set(0, 85, -170); a1.rotation.x = -0.2;
  const a2 = new THREE.Mesh(auroraGeo, auroraMat); a2.position.set(150, 100, -60); a2.rotation.set(-0.2, -1.1, 0);
  a1.name = 'aurora'; group.add(a1, a2);

  // City: lit towers around the building, some reaching above eye level so the skyline shows through the glass.
  const N = 170;
  const tex = maybe(towerTexture(THREE));
  if (tex) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 14); tex.needsUpdate = true; }
  const towers = new THREE.InstancedMesh(own(new THREE.BoxGeometry(1, 1, 1)), own(new THREE.MeshBasicMaterial({ map: tex ?? undefined, color: 0xffffff })), N);
  towers.name = 'city';
  const m = new THREE.Matrix4(); const q = new THREE.Quaternion(); const tint = new THREE.Color();
  const TINTS = [0x9fe8ff, 0xc9a8ff, 0xffd9a0, 0xffffff];
  const beacons: number[] = [];
  for (let i = 0; i < N; i++) {
    const ang = rnd() * Math.PI * 2, rad = 34 + rnd() * 120;
    const top = -25 + Math.pow(rnd(), 1.5) * 75, bottom = -140, w = 4 + rnd() * 7, d = 4 + rnd() * 7;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * Math.PI);
    m.compose(new THREE.Vector3(Math.cos(ang) * rad, (top + bottom) / 2, Math.sin(ang) * rad), q, new THREE.Vector3(w, top - bottom, d));
    towers.setMatrixAt(i, m); towers.setColorAt(i, tint.setHex(TINTS[i % TINTS.length]));
    if (top > 30 && beacons.length < 60) beacons.push(Math.cos(ang) * rad, top + 1, Math.sin(ang) * rad);
  }
  towers.instanceMatrix.needsUpdate = true; if (towers.instanceColor) towers.instanceColor.needsUpdate = true;
  towers.computeBoundingSphere(); group.add(towers);
  const bGeo = own(new THREE.BufferGeometry()); bGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(beacons), 3));
  const bMat = own(new THREE.PointsMaterial({ color: 0xff5a5a, size: 5, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
  group.add(new THREE.Points(bGeo, bMat));

  // Flying traffic: instanced light bars on circular lanes.
  const V = 54;
  const cars = new THREE.InstancedMesh(own(new THREE.BoxGeometry(2.4, 0.18, 0.18)), own(new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })), V);
  cars.name = 'traffic';
  const lane = Array.from({ length: V }, (_, i) => ({ r: 30 + rnd() * 50, y: -8 + rnd() * 48, a0: rnd() * Math.PI * 2, w: (rnd() < 0.5 ? -1 : 1) * (0.05 + rnd() * 0.08) }));
  const CAR = [0xffb454, 0x5ff0ff, 0xff6ad5, 0xffffff];
  lane.forEach((_, i) => cars.setColorAt(i, tint.setHex(CAR[i % CAR.length])));
  if (cars.instanceColor) cars.instanceColor.needsUpdate = true;
  cars.frustumCulled = false; group.add(cars);
  const dummy = new THREE.Object3D();

  return {
    group,
    fog: new THREE.FogExp2(0x0b1022, 0.0055),
    update(t) {
      auroraMat.uniforms.uTime.value = t;
      starMat.opacity = 0.75 + Math.sin(t * 1.3) * 0.2;
      bMat.opacity = 0.5 + Math.max(0, Math.sin(t * 2.4)) * 0.5;
      planet.rotation.y = t * 0.02;
      lane.forEach((l, i) => {
        const a = l.a0 + l.w * t;
        dummy.position.set(Math.cos(a) * l.r, l.y, Math.sin(a) * l.r);
        dummy.rotation.set(0, -a + (l.w > 0 ? Math.PI / 2 : -Math.PI / 2), 0);
        dummy.updateMatrix(); cars.setMatrixAt(i, dummy.matrix);
      });
      cars.instanceMatrix.needsUpdate = true;
    },
    dispose: () => owned.forEach(o => o.dispose()),
  };
}
