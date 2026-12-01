// The landscape: sky, sun, island terrain with paths, sea, distant islands,
// trees, rocks and grass. Everything is generated in code.

import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MAT } from './materials';
import { fbm, rng } from './noise';
import { PARK_RADIUS, PATHS, PLACEMENTS } from './layout';

export const SUN_DIR = new THREE.Vector3(-0.55, 0.62, -0.56).normalize();
const SEA_LEVEL = -0.9;

// ---------------------------------------------------------------- terrain
function distToSegment(px: number, pz: number, a: [number, number], b: [number, number]) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2));
  return Math.hypot(px - (a[0] + dx * t), pz - (a[1] + dz * t));
}

export function pathDistance(x: number, z: number): number {
  let d = Infinity;
  for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) d = Math.min(d, distToSegment(x, z, p[i], p[i + 1]));
  return d;
}

/** Island shoreline radius in a given direction (irregular, sea open to the north). */
function shoreRadius(angle: number): number {
  const north = Math.max(0, -Math.cos(angle)); // 1 when looking toward -z
  return 34 - north * 9 + (fbm(Math.cos(angle) * 2 + 5, Math.sin(angle) * 2 + 5, 3) - 0.5) * 16;
}

/** Ground height at (x, z). Flat-ish inside the park, rolling outside, sloping into the sea. */
export function heightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const a = Math.atan2(x, z);
  const gentle = (fbm(x * 0.08 + 10, z * 0.08 + 3, 3) - 0.5) * 0.35;
  if (r < PARK_RADIUS + 1) return gentle * 0.4;
  const shore = shoreRadius(a);
  const hills = (fbm(x * 0.05, z * 0.05, 4) - 0.35) * 5;
  const t = Math.min(1, (r - PARK_RADIUS - 1) / 8);
  let h = gentle * 0.4 + hills * t * t;
  // slope down into the sea beyond the shore
  const s = (r - shore) / 6;
  if (s > -1) h = THREE.MathUtils.lerp(h, SEA_LEVEL - 2.5, THREE.MathUtils.smoothstep(s, -1, 1.2));
  return h;
}

function buildTerrain(): THREE.Mesh {
  const size = 110, seg = 220;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const grassA = new THREE.Color('#6f9a4e'), grassB = new THREE.Color('#93b160');
  const dirt = new THREE.Color('#b59e78'), sand = new THREE.Color('#d6c69a'), rock = new THREE.Color('#9a8c80');
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    c.copy(grassA).lerp(grassB, fbm(x * 0.15, z * 0.15, 3));
    const pd = pathDistance(x, z);
    if (pd < 1.0) c.lerp(dirt, THREE.MathUtils.smoothstep(1.0 - pd, 0, 0.45) * 0.95);
    if (h < SEA_LEVEL + 0.6) c.lerp(sand, THREE.MathUtils.smoothstep(SEA_LEVEL + 0.6 - h, 0, 0.5));
    if (h < SEA_LEVEL - 0.3) c.lerp(rock, 0.6);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------- sea
function buildSea(): { mesh: THREE.Mesh; update: (t: number) => void } {
  const geo = new THREE.PlaneGeometry(1400, 1400, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSun: { value: SUN_DIR.clone() },
      uDeep: { value: new THREE.Color('#1f5f80') },
      uShallow: { value: new THREE.Color('#3e8fa6') },
      uSky: { value: new THREE.Color('#d6e8f1') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uSun, uDeep, uShallow, uSky;
      varying vec3 vWorld;
      vec2 wave(vec2 p, vec2 d, float f, float s) {
        float ph = dot(p, d) * f + uTime * s;
        return d * cos(ph) * f;
      }
      void main() {
        vec2 p = vWorld.xz;
        vec2 g = wave(p, normalize(vec2(1.0, 0.3)), 0.35, 1.1) * 0.05
               + wave(p, normalize(vec2(-0.4, 1.0)), 0.6, 1.6) * 0.035
               + wave(p, normalize(vec2(0.8, -0.7)), 1.3, 2.3) * 0.02
               + wave(p, normalize(vec2(-1.0, -0.2)), 2.7, 3.1) * 0.012;
        vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 v = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
        float dist = length(vWorld.xz - cameraPosition.xz);
        vec3 col = mix(uShallow, uDeep, smoothstep(30.0, 140.0, dist));
        col = mix(col, uSky, clamp(fres * 0.85, 0.0, 1.0));
        vec3 h = normalize(uSun + v);
        float spec = pow(max(dot(n, h), 0.0), 220.0) * 1.6;
        col += vec3(1.0, 0.95, 0.85) * spec;
        col = mix(col, uSky, smoothstep(120.0, 650.0, dist));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = SEA_LEVEL;
  return { mesh, update: (t) => (mat.uniforms.uTime.value = t) };
}

// ---------------------------------------------------------------- distant islands
function buildIslands(): THREE.Group {
  const g = new THREE.Group();
  const r = rng(7);
  const mat = new THREE.MeshStandardMaterial({ color: '#557a55', roughness: 1, flatShading: false });
  const rockMat = new THREE.MeshStandardMaterial({ color: '#8f857c', roughness: 1 });
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * 0.75 + (i / 8) * Math.PI * 1.5 + (r() - 0.5) * 0.2; // mostly north/east/west
    const d = 90 + r() * 160;
    const geo = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), z = p.getZ(k), y = p.getY(k);
      const n = fbm(x * 2 + i * 10, z * 2, 3);
      p.setY(k, y * (0.6 + n * 0.9));
    }
    geo.computeVertexNormals();
    const isl = new THREE.Mesh(geo, mat);
    const w = 10 + r() * 30;
    isl.scale.set(w, 2 + r() * 5, w * (0.35 + r() * 0.4));
    isl.position.set(Math.sin(a) * d, SEA_LEVEL - 0.4, -Math.cos(a) * d);
    isl.rotation.y = r() * Math.PI;
    g.add(isl);
    const shore = new THREE.Mesh(new THREE.CylinderGeometry(1.03, 1.08, 0.08, 24), rockMat);
    shore.scale.set(w, 6, isl.scale.z);
    shore.position.copy(isl.position).setY(SEA_LEVEL - 0.05);
    shore.rotation.y = isl.rotation.y;
    g.add(shore);
  }
  return g;
}

// ---------------------------------------------------------------- vegetation & rocks
function isFree(x: number, z: number, margin: number): boolean {
  if (pathDistance(x, z) < 1.2 + margin) return false;
  if (Math.hypot(x, z) < 2.5 + margin) return false;
  for (const p of PLACEMENTS) if (Math.hypot(x - p.x, z - p.z) < 2.2 + margin) return false;
  return true;
}

function scatter(count: number, seed: number, minR: number, maxR: number, margin: number, aboveSea = 0.2) {
  const r = rng(seed);
  const out: { x: number; z: number; y: number; s: number; rot: number }[] = [];
  let tries = 0;
  while (out.length < count && tries++ < count * 40) {
    const a = r() * Math.PI * 2, d = minR + Math.sqrt(r()) * (maxR - minR);
    const x = Math.sin(a) * d, z = Math.cos(a) * d;
    const y = heightAt(x, z);
    if (y < SEA_LEVEL + aboveSea) continue;
    if (!isFree(x, z, margin)) continue;
    out.push({ x, z, y, s: 0.7 + r() * 0.6, rot: r() * Math.PI * 2 });
  }
  return out;
}

function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, items: { x: number; y: number; z: number; s: number; rot: number }[], yOffset = 0, shadows = true) {
  const m = new THREE.InstancedMesh(geo, mat, items.length);
  const o = new THREE.Object3D();
  items.forEach((it, i) => {
    o.position.set(it.x, it.y + yOffset * it.s, it.z);
    o.rotation.set(0, it.rot, 0);
    o.scale.setScalar(it.s);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  });
  m.castShadow = shadows;
  m.receiveShadow = true;
  return m;
}

/** Smooth, organic blob: merge vertices (for smooth normals) and push them in/out with noise. */
export function lumpy(geo: THREE.BufferGeometry, amount: number, seed: number): THREE.BufferGeometry {
  geo.deleteAttribute('normal');
  geo.deleteAttribute('uv');
  const g = mergeVertices(geo);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + (fbm(x * 2.2 + seed, y * 2.2 + z * 1.7, 3) - 0.5) * amount;
    p.setXYZ(i, x * n, y * n, z * n);
  }
  g.computeVertexNormals();
  return g;
}

function buildVegetation(): THREE.Group {
  const g = new THREE.Group();

  // Pines: stacked soft cones.
  const pineGeo = mergeGeometries([
    new THREE.ConeGeometry(1.5, 2.6, 10).translate(0, 2.4, 0),
    new THREE.ConeGeometry(1.2, 2.2, 10).translate(0, 3.6, 0),
    new THREE.ConeGeometry(0.85, 1.8, 10).translate(0, 4.7, 0),
  ])!;
  const pines = scatter(55, 11, PARK_RADIUS + 1.5, 36, 0.5, 0.6);
  g.add(instanced(new THREE.CylinderGeometry(0.14, 0.2, 1.6, 8).translate(0, 0.8, 0), MAT.trunk, pines));
  g.add(instanced(pineGeo, MAT.pine, pines));

  // Leafy trees (birch-like): lumpy rounded crowns.
  const crown = lumpy(new THREE.IcosahedronGeometry(1.25, 4), 0.45, 3).translate(0, 3.1, 0);
  const crown2 = lumpy(new THREE.IcosahedronGeometry(0.9, 4), 0.5, 9).translate(0.6, 3.9, 0.2);
  const leafy = scatter(30, 23, PARK_RADIUS - 2, 30, 0.9, 0.6);
  g.add(instanced(new THREE.CylinderGeometry(0.09, 0.14, 3.2, 8).translate(0, 1.6, 0), MAT.birchTrunk, leafy));
  g.add(instanced(mergeGeometries([crown, crown2])!, MAT.leaf, leafy));

  // Bushes inside and around the park.
  const bushes = scatter(70, 31, 3, PARK_RADIUS + 6, 0.2, 0.3);
  g.add(instanced(lumpy(new THREE.IcosahedronGeometry(0.55, 3), 0.5, 4).scale(1, 0.7, 1).translate(0, 0.25, 0), MAT.leaf2, bushes));

  // Granite rocks: some in the park, many along the shore.
  const rockGeo = lumpy(new THREE.IcosahedronGeometry(0.7, 3), 0.7, 1).scale(1.3, 0.55, 1);
  const parkRocks = scatter(10, 41, 4, PARK_RADIUS - 1, 0.6, 0.1).map((r) => ({ ...r, s: r.s * 0.55 }));
  const shoreRocks = scatter(90, 43, 22, 40, 0, -1.2);
  g.add(instanced(rockGeo, MAT.rockRed, [...parkRocks, ...shoreRocks], 0.05));

  // Grass tufts and flowers (no shadows, cheap).
  const tuftGeo = mergeGeometries([0, 1, 2, 3, 4, 5, 6].map((i) => {
    const b = new THREE.ConeGeometry(0.012, 0.16 + (i % 3) * 0.05, 3);
    b.translate(0, 0.08, 0);
    b.rotateZ((i - 3) * 0.12);
    return b.translate(Math.cos(i * 2.1) * 0.05, 0, Math.sin(i * 2.1) * 0.05);
  }))!;
  const tufts = scatter(1600, 51, 1.5, PARK_RADIUS + 8, -0.6, 0.3);
  g.add(instanced(tuftGeo, new THREE.MeshStandardMaterial({ color: '#6f9c48', roughness: 1 }), tufts, 0, false));
  // Lupines: a stem with a tapering spike of small blossoms, in three colours.
  const spike = mergeGeometries([
    new THREE.CylinderGeometry(0.008, 0.01, 0.3, 5).translate(0, 0.15, 0),
    ...[0, 1, 2, 3, 4, 5].map((i) => new THREE.SphereGeometry(0.03 - i * 0.004, 7, 5).translate(0, 0.2 + i * 0.035, 0)),
  ].map((x) => { x.deleteAttribute('uv'); return x; }))!;
  ['#8b6fc4', '#d785b8', '#efe9f4'].forEach((col, i) => {
    const items = scatter(45, 61 + i, 3, PARK_RADIUS + 6, -0.3, 0.3);
    g.add(instanced(spike, new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 }), items, 0, false));
  });
  const daisies = scatter(300, 71, 1.5, PARK_RADIUS + 4, -0.5, 0.3);
  g.add(instanced(new THREE.SphereGeometry(0.03, 6, 4).scale(1, 0.5, 1).translate(0, 0.1, 0), new THREE.MeshStandardMaterial({ color: '#f4f1e4', roughness: 1 }), daisies, 0, false));

  return g;
}

// ---------------------------------------------------------------- public
export interface World {
  sun: THREE.DirectionalLight;
  update: (time: number, camera: THREE.Camera) => void;
}

export function buildWorld(scene: THREE.Scene, renderer: THREE.WebGLRenderer): World {
  // Sky dome: soft gradient from horizon haze to blue, with a sun glow.
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color('#4f8fd0') },
      uHorizon: { value: new THREE.Color('#d6e8f1') },
      uSun: { value: SUN_DIR.clone() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop, uHorizon, uSun; varying vec3 vDir;
      void main() {
        float h = max(vDir.y, 0.0);
        vec3 col = mix(uHorizon, uTop, pow(h, 0.55));
        float s = max(dot(normalize(vDir), uSun), 0.0);
        col += vec3(1.0, 0.92, 0.75) * (pow(s, 600.0) * 4.0 + pow(s, 12.0) * 0.18);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2500, 32, 16), skyMat);
  sky.renderOrder = -1;
  scene.add(sky);

  // Image-based light from the same sky, for soft natural shading.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat));
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(49, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#5d7a4c', side: THREE.BackSide })));
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  scene.environmentIntensity = 0.6;

  scene.fog = new THREE.Fog('#d6e8f1', 70, 450);

  const hemi = new THREE.HemisphereLight('#dceeff', '#5f7d4a', 0.9);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#fff1d6', 2.6);
  sun.position.copy(SUN_DIR).multiplyScalar(40);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 100;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 4;
  scene.add(sun, sun.target);

  scene.add(buildTerrain());
  const sea = buildSea();
  scene.add(sea.mesh);
  scene.add(buildIslands());
  scene.add(buildVegetation());

  return {
    sun,
    update: (time) => sea.update(time),
  };
}

/** Soft round shadow decal placed under objects so they sit on the ground. */
export function contactShadow(w: number, d: number, opacity = 0.45): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 10, 64, 64, 64);
  grd.addColorStop(0, `rgba(0,0,0,${opacity})`);
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }),
  );
  m.renderOrder = 1;
  return m;
}
