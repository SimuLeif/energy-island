// The landscape: sky, sun, island terrain with paths, sea, distant islands,
// trees, rocks and grass. Everything is generated in code.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fbm, rng } from './noise';
import { PARK_RADIUS, PATHS } from './layout';
import { buildLife } from './life';
import { buildNature } from './nature';
import { daylight } from './smoke';
import type { Light } from '../missions/types';

/** Low afternoon sun from the south-east, behind you as you enter the park. */
export const SUN_DIR = new THREE.Vector3(0.5, 0.52, 0.72).normalize();
export const SEA_LEVEL = -0.9;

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

/** Fine structure drawn by the graphics card: grass flecks, gravel and ragged path edges. */
function addGroundDetail(mat: THREE.MeshStandardMaterial): void {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGround;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vGround;
        float gHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5453); }
        float gNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(gHash(i), gHash(i + vec2(1, 0)), f.x), mix(gHash(i + vec2(0, 1)), gHash(i + vec2(1, 1)), f.x), f.y);
        }`)
      .replace('#include <color_fragment>', `
        vec2 gp = vGround.xz;
        float near = 1.0 - smoothstep(6.0, 24.0, length(vViewPosition)); // fades out before it can shimmer
        float big = gNoise(gp * 0.7) * 0.6 + gNoise(gp * 2.3) * 0.4;
        float mid = gNoise(gp * 7.0), fine = gNoise(gp * 34.0), grit = gNoise(gp * 85.0);
        // crisp detail at your feet: thin blades in two directions, and small stones.
        // Each pattern fades out before it gets finer than a pixel.
        float px = max(length(dFdx(gp)), length(dFdy(gp)));
        float crisp = 1.0 - smoothstep(0.0025, 0.009, px);
        vec2 bend = vec2(gNoise(gp * 5.0), gNoise(gp * 5.0 + 9.0)) * 0.12;
        float blades = max(gNoise((gp + bend) * vec2(260.0, 48.0)), gNoise((gp.yx + bend + 3.7) * vec2(230.0, 52.0)));
        blades = smoothstep(0.42, 0.92, blades);
        float stones = smoothstep(0.50, 0.66, gNoise(gp * 150.0)) - smoothstep(0.55, 0.75, gNoise(gp * 150.0 + 0.45));
        // how much path there is here: paths are redder than grass
        float path = clamp((vColor.r - vColor.g) * 5.5 + 0.55, 0.0, 1.0);
        float edge = smoothstep(0.38, 0.62, path + (mid - 0.5) * 0.5 + (fine - 0.5) * 0.35 * near);
        vec3 grass = mix(vec3(0.150, 0.270, 0.062), vec3(0.330, 0.430, 0.115), big);
        grass *= 0.86 + 0.28 * mid + (fine - 0.5) * 0.4 * near;
        grass *= 1.0 + (blades - 0.42) * 0.95 * crisp;
        vec3 gravel = mix(vec3(0.47, 0.36, 0.23), vec3(0.62, 0.50, 0.34), big);
        gravel *= 0.92 + 0.14 * mid + ((fine - 0.5) * 0.22 + (grit - 0.5) * 0.42) * near + stones * 0.3 * crisp;
        vec3 land = mix(grass, gravel, edge);
        diffuseColor.rgb = mix(vColor.rgb, land, smoothstep(-0.75, -0.35, vGround.y)); // sand and seabed keep their colour`);
  };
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
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  addGroundDetail(mat);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------- sea
/** Picture of the ground's height, so the sea knows where it is shallow. */
function heightMap(size: number, n = 256): THREE.DataTexture {
  const data = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const h = heightAt(((i + 0.5) / n - 0.5) * size, ((j + 0.5) / n - 0.5) * size);
    data[j * n + i] = THREE.MathUtils.clamp((h - SEA_LEVEL + 2.5) / 3, 0, 1) * 255; // -2.5 .. +0.5 m around the surface
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

function buildSea(): { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; update: (t: number) => void } {
  const geo = new THREE.PlaneGeometry(1400, 1400, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const MAP = 110;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSun: { value: SUN_DIR.clone() },
      uSunColor: { value: new THREE.Color('#ffe2b0') },
      uDeep: { value: new THREE.Color('#1d6485') },
      uShallow: { value: new THREE.Color('#3fa39b') },
      uSky: { value: new THREE.Color('#d6e8f1') },
      uTop: { value: new THREE.Color('#3f83cf') },
      uLight: { value: 1 },
      uHeight: { value: heightMap(MAP) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uLight; uniform vec3 uSun, uSunColor, uDeep, uShallow, uSky, uTop; uniform sampler2D uHeight;
      varying vec3 vWorld;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      // slope of one wave train
      vec2 wave(vec2 p, float angle, float length_, float speed, float steep) {
        vec2 d = vec2(cos(angle), sin(angle));
        float k = 6.2832 / length_;
        return d * steep * cos(dot(p, d) * k + uTime * speed * sqrt(k) * 1.6);
      }
      void main() {
        vec2 p = vWorld.xz;
        float dist = length(p - cameraPosition.xz);
        vec2 q = p + 0.7 * vec2(noise(p * 0.21 + uTime * 0.05), noise(p * 0.21 + 40.0 - uTime * 0.04));
        // small waves fade out in the distance, where they would only flicker
        float near = 1.0 - smoothstep(18.0, 90.0, dist), mid = 1.0 - smoothstep(60.0, 260.0, dist);
        vec2 g = wave(q, 1.9, 13.0, 1.0, 0.026) + wave(q, 1.2, 8.3, 1.0, 0.026) + wave(q, 2.6, 5.1, 1.0, 0.03) * mid;
        g += (wave(q, 0.6, 2.7, 1.0, 0.045) + wave(q, 2.2, 1.9, 1.0, 0.045) + wave(q, 1.5, 1.3, 1.1, 0.045)) * mid;
        g += (wave(q, 3.0, 0.83, 1.2, 0.05) + wave(q, 0.9, 0.57, 1.2, 0.045)) * near;
        vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 v = normalize(cameraPosition - vWorld);

        // depth from the island's own ground
        vec2 uv = p / ${MAP.toFixed(1)} + 0.5;
        float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
        float depth = mix(2.5, 2.5 - texture2D(uHeight, uv).r * 3.0, inside);
        vec3 body = mix(uShallow, uDeep, smoothstep(0.1, 2.3, depth));
        body = mix(body, vec3(0.62, 0.66, 0.46), (1.0 - smoothstep(0.0, 0.55, depth)) * 0.55); // the sand shows through
        body += vec3(0.02, 0.07, 0.06) * (g.x + g.y) * 4.0; // light through the wave crests

        float fres = 0.03 + 0.97 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        vec3 refl = reflect(-v, n);
        vec3 sky = mix(uSky, uTop, pow(max(refl.y, 0.0), 0.5));
        vec3 col = mix(body * uLight, sky, clamp(fres, 0.0, 0.92));
        float glint = pow(max(dot(refl, uSun), 0.0), 260.0) * 3.5 + pow(max(dot(refl, uSun), 0.0), 40.0) * 0.12;
        col += uSunColor * glint * uLight;

        // waves that roll in and break along the shore
        float ragged = noise(p * 1.6 + uTime * 0.12) * 0.5 + noise(p * 5.0 - uTime * 0.2) * 0.5;
        float roll = fract(depth * 1.15 + uTime * 0.11 + noise(p * 0.18) * 0.8);
        float line = smoothstep(0.72, 0.95, roll) * smoothstep(1.0, 0.96, roll) * (1.0 - smoothstep(0.25, 0.95, depth));
        float edge = 1.0 - smoothstep(0.0, 0.13 + 0.05 * sin(uTime * 0.7 + p.x * 0.4), depth);
        float foam = clamp(line * smoothstep(0.35, 0.65, ragged) * 1.1 + edge * smoothstep(0.2, 0.6, ragged), 0.0, 1.0);
        col = mix(col, vec3(0.95, 0.97, 0.96) * (0.12 + 0.88 * uLight), foam * 0.85 * inside);

        col = mix(col, uSky, smoothstep(110.0, 620.0, dist) * 0.92);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = SEA_LEVEL;
  mesh.userData.noShading = true;
  return { mesh, mat, update: (t) => (mat.uniforms.uTime.value = t) };
}

// ---------------------------------------------------------------- distant islands
/** Low granite islands with pine woods, seen across the water. */
function buildIslands(): THREE.Group {
  const g = new THREE.Group();
  const r = rng(7);
  const granite = new THREE.Color('#b39c8c'), heath = new THREE.Color('#6b8350'), c = new THREE.Color();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const trees: THREE.Matrix4[] = [];
  const o = new THREE.Object3D();
  for (let i = 0; i < 13; i++) {
    const a = -Math.PI * 0.8 + (i / 12) * Math.PI * 1.6 + (r() - 0.5) * 0.18; // open sea all around, except behind the park
    const d = 105 + r() * 190, w = 16 + r() * 34, l = w * (0.35 + r() * 0.35), h = 2.6 + r() * 4;
    const turn = r() * Math.PI, cx = Math.sin(a) * d, cz = -Math.cos(a) * d;
    const n = 46;
    const geo = new THREE.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2);
    const p = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(p.count * 3);
    const top = (x: number, z: number) => {
      const edge = 1 - Math.hypot(x, z) * (1.05 + 0.5 * (fbm(x * 2 + i * 9, z * 2, 3) - 0.5));
      return edge <= 0 ? -2 : h * Math.sqrt(edge) * (0.45 + 0.9 * fbm(x * 3 + i * 5, z * 3 + 2, 4)) - 0.5;
    };
    for (let k = 0; k < p.count; k++) {
      const y = top(p.getX(k), p.getZ(k));
      c.copy(granite).lerp(heath, THREE.MathUtils.smoothstep(y, 0.7, 1.9)).multiplyScalar(0.85 + 0.3 * fbm(p.getX(k) * 9, p.getZ(k) * 9, 2));
      colors.set([c.r, c.g, c.b], k * 3);
      p.setXYZ(k, p.getX(k) * w, y, p.getZ(k) * l);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const isl = new THREE.Mesh(geo, mat);
    isl.position.set(cx, SEA_LEVEL, cz);
    isl.rotation.y = turn;
    isl.updateMatrix();
    g.add(isl);
    for (let t = 0, tries = 0; t < w * 3 && tries < 900; tries++) {
      const x = (r() * 2 - 1) * 0.85, z = (r() * 2 - 1) * 0.85, y = top(x, z);
      if (y < 1.1 || fbm(x * 4 + i, z * 4, 2) < 0.42) continue;
      const s = 0.7 + r() * 0.8;
      o.position.set(x * w, y - 0.2, z * l);
      o.scale.set(s, s * (0.9 + r() * 0.5), s);
      o.updateMatrix();
      trees.push(new THREE.Matrix4().multiplyMatrices(isl.matrix, o.matrix));
      t++;
    }
  }
  const pine = mergeGeometries([new THREE.ConeGeometry(1.5, 3.4, 6).translate(0, 2.6, 0), new THREE.ConeGeometry(1.05, 2.8, 6).translate(0, 4.4, 0)])!;
  const woods = new THREE.InstancedMesh(pine, new THREE.MeshStandardMaterial({ color: '#3f6a48', roughness: 1 }), trees.length);
  trees.forEach((t, i) => woods.setMatrixAt(i, t));
  woods.frustumCulled = false;
  g.traverse((o) => { o.userData.noShading = true; });
  g.add(woods);
  return g;
}

// ---------------------------------------------------------------- public
/** Time of day: how sky, sun and sea look. */
const LIGHTS = {
  day: { dir: SUN_DIR, sun: '#ffdfae', power: 3.6, hemi: 0.55, env: 0.55, top: '#3f83cf', horizon: '#e3e9e6', fog: '#d6e8f1', cloud: '#ffffff', glow: 1, sea: 1, stars: 0 },
  morning: { dir: new THREE.Vector3(0.86, 0.3, 0.42).normalize(), sun: '#ffb676', power: 3.3, hemi: 0.5, env: 0.42, top: '#6c9ad6', horizon: '#ffdcb4', fog: '#f3dcc4', cloud: '#ffdcc0', glow: 1.5, sea: 0.85, stars: 0 },
  evening: { dir: new THREE.Vector3(-0.4, 0.62, 0.68).normalize(), sun: '#8fb0ff', power: 0.75, hemi: 0.3, env: 0.12, top: '#0b1638', horizon: '#41557f', fog: '#34466c', cloud: '#2c3a5c', glow: 0, sea: 0.22, stars: 1 },
} satisfies Record<Light, object>;

export interface World {
  sun: THREE.DirectionalLight;
  /** Change the time of day, smoothly or at once. */
  setLight: (light: Light, atOnce?: boolean) => void;
  /** Share of the grass and flowers to draw. */
  setDensity: (share: number) => void;
  update: (time: number, camera: THREE.Camera) => void;
}

export function buildWorld(scene: THREE.Scene, renderer: THREE.WebGLRenderer): World {
  // Sky dome: soft gradient from horizon haze to blue, with a sun glow.
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color('#3f83cf') },
      uHorizon: { value: new THREE.Color('#e3e9e6') },
      uSun: { value: SUN_DIR.clone() },
      uGlow: { value: 1 },
      uCloud: { value: new THREE.Color('#ffffff') },
      uStars: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop, uHorizon, uSun, uCloud; uniform float uGlow, uStars; varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
      void main() {
        vec3 dir = normalize(vDir);
        float h = max(dir.y, 0.0);
        vec3 col = mix(uHorizon, uTop, pow(h, 0.5));
        float s = max(dot(dir, uSun), 0.0);
        // fair-weather clouds on a flat layer, lit from the sun's side
        vec2 p = dir.xz / (h + 0.12) * 1.15;
        float c = smoothstep(0.50, 0.74, fbm(p));
        float shade = smoothstep(0.0, 0.35, fbm(p) - fbm(p + uSun.xz * 0.22) + 0.16);
        vec3 cloud = mix(vec3(0.70, 0.77, 0.87), vec3(1.0, 0.985, 0.95), shade) * uCloud;
        vec2 sp = dir.xz / (h + 0.3) * 90.0; // a few stars in the evening
        float star = step(0.985, hash(floor(sp))) * smoothstep(0.32, 0.0, length(fract(sp) - 0.5));
        col += star * uStars * smoothstep(0.1, 0.4, h);
        col = mix(col, cloud, c * 0.88 * smoothstep(0.03, 0.22, h));
        col += vec3(1.0, 0.86, 0.6) * (pow(s, 900.0) * 6.0 + pow(s, 8.0) * 0.16) * uGlow;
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
  scene.environmentIntensity = 0.55;

  scene.fog = new THREE.Fog('#d6e8f1', 70, 450);

  const hemi = new THREE.HemisphereLight('#cfe2ff', '#8a8a5a', 0.55);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#ffdfae', 3.6);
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
  const nature = buildNature(scene);
  const life = buildLife(scene);

  let target = LIGHTS.day as (typeof LIGHTS)[Light];
  let last = 0;
  const dir = SUN_DIR.clone(), c = new THREE.Color();
  const blend = (k: number) => {
    const sky = skyMat.uniforms, water = sea.mat.uniforms;
    const num = (a: number, b: number) => a + (b - a) * k;
    dir.lerp(target.dir, k).normalize();
    sun.position.copy(dir).multiplyScalar(40);
    sky.uSun.value.copy(dir);
    water.uSun.value.copy(dir);
    sun.color.lerp(c.set(target.sun), k);
    sun.intensity = num(sun.intensity, target.power);
    hemi.intensity = num(hemi.intensity, target.hemi);
    scene.environmentIntensity = num(scene.environmentIntensity, target.env);
    sky.uTop.value.lerp(c.set(target.top), k);
    sky.uHorizon.value.lerp(c.set(target.horizon), k);
    sky.uCloud.value.lerp(c.set(target.cloud), k);
    sky.uGlow.value = num(sky.uGlow.value, target.glow);
    sky.uStars.value = num(sky.uStars.value, target.stars);
    (scene.fog as THREE.Fog).color.lerp(c.set(target.fog), k);
    water.uSky.value.copy((scene.fog as THREE.Fog).color);
    water.uTop.value.copy(sky.uTop.value);
    water.uSunColor.value.copy(sun.color);
    daylight.value = num(daylight.value, target.sea);
    water.uLight.value = num(water.uLight.value, target.sea);
  };

  return {
    sun,
    setDensity: nature.setDensity,
    setLight: (light, atOnce) => {
      target = LIGHTS[light];
      if (atOnce) blend(1);
    },
    update: (time) => {
      const dt = Math.max(0, time - last);
      sea.update(time);
      nature.update(time);
      life(time, dt);
      blend(Math.min(1, dt * 0.6));
      last = time;
    },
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
