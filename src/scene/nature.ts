// Trees, bushes, stones, flowers and swaying grass. The shapes come from
// assets/blender/nature.py; here they are planted in many copies.

import * as THREE from 'three';
import { loadModel, pieces } from '../stations/glb';
import { fbm, rng } from './noise';
import { facingOutward, PARK_RADIUS, PLACEMENTS } from './layout';
import { heightAt, pathDistance, SEA_LEVEL } from './world';
import natureUrl from '../models/nature.glb?url';

interface Spot { x: number; y: number; z: number; s: number; rot: number; tilt?: number }

/** True on a station's plot or where you stand at its sign. */
function onStation(x: number, z: number, margin: number): boolean {
  return PLACEMENTS.some((p) => {
    const a = facingOutward(p), dx = x - p.x, dz = z - p.z;
    const lx = dx * Math.cos(a) - dz * Math.sin(a), lz = dx * Math.sin(a) + dz * Math.cos(a);
    return Math.abs(lx) < 1.62 + margin && lz > -1.5 - margin && lz < 0.22 + margin
      || Math.abs(lx - 0.95) < 0.8 + margin && lz > 0 && lz < 1.6 + margin;
  });
}

/** Distance to the straight line between a station and the tower (the energy lines run near it). */
const lineDistance = (x: number, z: number) => Math.min(...PLACEMENTS.map((p) => {
  const t = THREE.MathUtils.clamp((x * p.x + z * p.z) / (p.x * p.x + p.z * p.z), 0, 1);
  return Math.hypot(x - p.x * t, z - p.z * t);
}));

interface Rules { from: number; to: number; path: number; station: number; line?: number; low?: number; high?: number; size?: [number, number]; keep?: (x: number, z: number) => boolean }

function scatter(count: number, seed: number, o: Rules): Spot[] {
  const r = rng(seed);
  const out: Spot[] = [];
  const [s0, s1] = o.size ?? [0.75, 1.25];
  for (let tries = 0; out.length < count && tries < count * 30; tries++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(o.from ** 2 + r() * (o.to ** 2 - o.from ** 2));
    const x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (o.keep && !o.keep(x, z)) continue;
    if (pathDistance(x, z) < o.path || onStation(x, z, o.station)) continue;
    if (o.line && Math.hypot(x, z) < 9 && lineDistance(x, z) < o.line) continue;
    const y = heightAt(x, z);
    if (y < SEA_LEVEL + (o.low ?? 0.35) || y > SEA_LEVEL + (o.high ?? 99)) continue;
    out.push({ x, y, z, s: s0 + r() * (s1 - s0), rot: r() * Math.PI * 2, tilt: (r() - 0.5) * 0.1 });
  }
  return out;
}

export interface Nature {
  update: (time: number) => void;
  /** Share of the grass and flowers to draw (Fast mode uses fewer). */
  setDensity: (share: number) => void;
}

export function buildNature(scene: THREE.Scene): Nature {
  const time = { value: 0 };
  const thin: { mesh: THREE.InstancedMesh; all: number }[] = [];
  let density = 1;

  /** Let the top of a plant move with the wind, in slow gusts across the park. */
  const sway = (mat: THREE.MeshStandardMaterial, amount: number) => {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = time;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
          vec3 root = instanceMatrix[3].xyz;
          float gust = sin(uTime * 1.1 + root.x * 0.35 + root.z * 0.22) * 0.6 + sin(uTime * 2.7 + root.x * 1.7 + root.z * 1.1) * 0.4;
          float bend = (0.35 + gust) * ${amount.toFixed(3)} * position.y * position.y;
          transformed.x += bend * instanceMatrix[0].x - bend * 0.5 * instanceMatrix[0].z;
          transformed.z += bend * instanceMatrix[2].x + bend * 0.5 * instanceMatrix[2].z;
          #endif`);
    };
    // each amount needs its own program
    mat.customProgramCacheKey = () => `sway${amount}`;
  };

  loadModel(natureUrl).then((m) => {
    const o = new THREE.Object3D(), c = new THREE.Color();
    const plant = (kind: string, spots: Spot[], opt: { shadow?: boolean; sway?: number; tones?: string[]; vary?: number; thin?: boolean } = {}) => {
      const r = rng(kind.length * 77 + spots.length);
      for (const { geometry, material } of pieces(m.node(kind))) {
        const mat = material.clone();
        if (opt.sway) sway(mat, opt.sway);
        // grass blades are lit like the ground they stand on, from both sides
        if (opt.thin || material.name.includes('leaf')) mat.side = THREE.DoubleSide;
        const mesh = new THREE.InstancedMesh(geometry, mat, spots.length);
        spots.forEach((p, i) => {
          o.position.set(p.x, p.y, p.z);
          o.rotation.set(p.tilt ?? 0, p.rot, 0);
          o.scale.setScalar(p.s);
          o.updateMatrix();
          mesh.setMatrixAt(i, o.matrix);
          const v = 1 + (r() - 0.5) * (opt.vary ?? 0.24);
          if (material.name === 'petal' && opt.tones) c.set(opt.tones[i % opt.tones.length]);
          else if (kind.startsWith('grass')) {
            const g = fbm(p.x * 0.7, p.z * 0.7, 2); // follows the ground's light and dark patches
            c.setRGB(0.82 + 0.75 * g, 0.88 + 0.45 * g, 0.75 + 0.3 * g).multiplyScalar(v);
          } else c.setRGB(v * (1 + (r() - 0.5) * 0.12), v, v * 0.97);
          mesh.setColorAt(i, c);
        });
        mesh.castShadow = opt.shadow ?? true;
        mesh.receiveShadow = true;
        mesh.computeBoundingSphere();
        scene.add(mesh);
        mesh.userData.noShading = opt.thin;
        if (opt.thin) {
          mesh.count = Math.round(spots.length * density);
          thin.push({ mesh, all: spots.length });
        }
      }
    };

    const wood = { path: 1.7, station: 1.6, low: 0.75 };
    // the view to the sea in the north stays open
    const notNorth = (x: number, z: number) => !(z < -8 && Math.abs(x) < -z * 0.55);
    plant('pine_a', scatter(46, 11, { from: PARK_RADIUS + 1, to: 37, ...wood, size: [0.8, 1.35], keep: notNorth }));
    plant('pine_b', scatter(40, 13, { from: PARK_RADIUS + 0.5, to: 38, ...wood, size: [0.7, 1.3], keep: notNorth }));
    plant('birch', scatter(30, 23, { from: PARK_RADIUS - 2, to: 32, ...wood, size: [0.8, 1.2], keep: notNorth }));
    plant('bush_a', scatter(46, 31, { from: 11.5, to: PARK_RADIUS + 9, path: 1.6, station: 1.2, size: [0.7, 1.3] }));
    plant('bush_b', scatter(36, 33, { from: 12, to: PARK_RADIUS + 12, path: 1.6, station: 1.2, size: [0.7, 1.4] }));
    const shore = { path: 1.6, station: 1.5, low: -0.7, high: 1.1 };
    plant('rock_a', [...scatter(9, 41, { from: 3.4, to: 14, path: 1.4, station: 0.6, line: 1.1, size: [0.35, 0.7] }), ...scatter(60, 43, { from: 20, to: 44, ...shore, size: [0.7, 2.2] })]);
    plant('rock_b', [...scatter(9, 45, { from: 3.4, to: 14, path: 1.4, station: 0.6, line: 1.1, size: [0.3, 0.7] }), ...scatter(70, 47, { from: 20, to: 44, ...shore, size: [0.6, 1.9] })]);
    plant('reeds', scatter(90, 49, { from: 20, to: 44, path: 1.6, station: 1.5, low: -0.35, high: 0.12, size: [0.7, 1.2] }), { shadow: false, sway: 0.07, thin: true });

    // the lawn: thick in the park, thinner toward the woods
    const lawn = { path: 1.02, station: 0.04, line: 0.62 };
    plant('grass_b', scatter(8500, 51, { from: 1.6, to: 16, ...lawn, size: [0.6, 1.15] }), { shadow: false, sway: 1.1, thin: true });
    plant('grass_a', scatter(3400, 53, { from: 1.9, to: 25, ...lawn, line: 0.9, size: [0.6, 1.35] }), { shadow: false, sway: 0.9, thin: true });
    const meadow = (x: number, z: number) => fbm(x * 0.3 + 9, z * 0.3, 2) > 0.52; // flowers grow in patches
    plant('lupin', scatter(95, 61, { from: 4, to: 21, path: 1.3, station: 0.5, line: 0.9, size: [0.75, 1.25], keep: meadow }),
      { shadow: false, sway: 0.16, thin: true, tones: ['#7d63c6', '#8f78d6', '#d678ae', '#6a58c0', '#f0e6f4'] });
    plant('daisy', scatter(260, 71, { from: 2, to: 18, path: 1.05, station: 0.15, line: 0.65, keep: (x, z) => fbm(x * 0.4, z * 0.4 + 5, 2) > 0.48 }), { shadow: false, sway: 0.9, thin: true });
  }).catch((e) => console.error('Could not load the plants', e));

  return {
    update: (t) => { time.value = t; },
    setDensity: (share) => {
      density = share;
      for (const { mesh, all } of thin) mesh.count = Math.round(all * share);
    },
  };
}
