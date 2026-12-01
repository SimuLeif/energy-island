// Placeholder station models built from soft, rounded shapes.
// Each is built at table-model size on the ground (y = MODEL_AREA.y) and scaled
// up by MODEL_SCALE where it is placed,
// and reacts to the simulation (rotors spin, windows light up, smoke rises).
// They can later be swapped for Blender GLB models with the same footprint.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { GridState } from '../sim/grid';
import { MAT, windowMaterial } from '../scene/materials';
import { fbm } from '../scene/noise';
import { MODEL_AREA, rounded } from './base';

export interface StationModel {
  group: THREE.Group;
  update: (s: GridState, dt: number, time: number) => void;
}

const Y = MODEL_AREA.y;

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** A low grassy base under the model. */
function grassPatch(w = 1.72, d = 0.86, z = -0.2) {
  const m = mesh(new RoundedBoxGeometry(w, 0.04, d, 2, 0.015), MAT.grass, 0, Y + 0.02, z);
  return m;
}

function gableHouse(w: number, d: number, h: number, wall: THREE.Material, roof: THREE.Material, win: THREE.Material) {
  const g = new THREE.Group();
  const body = mesh(new RoundedBoxGeometry(w, h, d, 2, 0.008), wall, 0, h / 2, 0);
  g.add(body);
  const rh = w * 0.45;
  const s = new THREE.Shape();
  s.moveTo(-w / 2 - 0.02, 0);
  s.lineTo(0, rh);
  s.lineTo(w / 2 + 0.02, 0);
  s.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(s, { depth: d + 0.04, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 });
  roofGeo.translate(0, 0, -(d + 0.04) / 2);
  g.add(mesh(roofGeo, roof, 0, h, 0));
  // white corner trims
  for (const sx of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.012, h, 0.012), MAT.white, sx * (w / 2 + 0.002), h / 2, d / 2 + 0.002));
  // windows on the front (+z) and the sides
  const ww = 0.05, wh = 0.065;
  const cols = Math.max(2, Math.round(w / 0.1));
  for (let i = 0; i < cols; i++) {
    const x = -w / 2 + (w / cols) * (i + 0.5);
    for (const fy of h > 0.22 ? [0.32, 0.7] : [0.5]) {
      g.add(mesh(new THREE.BoxGeometry(ww, wh, 0.01), win, x, h * fy, d / 2 + 0.004));
      g.add(mesh(new THREE.BoxGeometry(ww + 0.016, wh + 0.016, 0.006), MAT.white, x, h * fy, d / 2 + 0.001));
    }
  }
  for (const sx of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.01, wh, ww), win, sx * (w / 2 + 0.004), h * 0.5, 0));
  return g;
}

/** Windows glow with the share of demand that is delivered; flicker if short. */
function windowGlow(win: THREE.MeshStandardMaterial, s: GridState, id: 'housing' | 'factory' | 'hospital', time: number) {
  const demand = s.demand[id];
  const lit = demand > 0.05 ? s.delivered[id] / demand : 0;
  let k = demand > 0.05 ? 0.25 + 0.75 * Math.min(1, demand / 15) : 0; // more demand -> brighter
  k *= lit;
  if (s.undelivered[id] > 0.05) {
    const flick = Math.sin(time * 23) * Math.sin(time * 7.3) > 0.2 ? 0.25 : 1;
    k = Math.max(k, 0.08) * flick;
  }
  win.emissiveIntensity = k * 2.2;
}

// ------------------------------------------------------------------ wind
function wind(): StationModel {
  const g = new THREE.Group();
  // grassy hill
  const hillGeo = new THREE.SphereGeometry(0.75, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  hillGeo.scale(1.1, 0.22, 0.6);
  g.add(mesh(hillGeo, MAT.grass, 0, Y, -0.2));
  const tower = mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0.055, 0), new THREE.Vector2(0.05, 0.6), new THREE.Vector2(0.032, 1.45), new THREE.Vector2(0, 1.45),
  ], 24), MAT.white, 0, Y + 0.12, -0.25);
  g.add(tower);
  const head = new THREE.Group();
  head.position.set(0, Y + 0.12 + 1.47, -0.25);
  g.add(head);
  head.add(mesh(new THREE.CapsuleGeometry(0.05, 0.18, 6, 16).rotateX(Math.PI / 2), MAT.white, 0, 0, -0.02));
  const rotor = new THREE.Group();
  rotor.position.z = 0.13;
  head.add(rotor);
  rotor.add(mesh(new THREE.SphereGeometry(0.055, 16, 12).scale(1, 1, 1.4), MAT.offWhite));
  const blade = new THREE.Shape();
  blade.moveTo(-0.012, 0);
  blade.quadraticCurveTo(-0.05, 0.12, -0.022, 0.72);
  blade.lineTo(0.004, 0.74);
  blade.quadraticCurveTo(0.03, 0.3, 0.02, 0);
  blade.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(blade, { depth: 0.012, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 });
  for (let i = 0; i < 3; i++) {
    const b = mesh(bladeGeo, MAT.white);
    b.rotation.z = (i * Math.PI * 2) / 3;
    b.rotation.y = 0.18;
    rotor.add(b);
  }
  // small transformer box at the foot
  g.add(rounded(0.18, 0.14, 0.14, 0.015, MAT.offWhite).translateX(0.45).translateY(Y + 0.1).translateZ(-0.1));
  let angle = 0;
  return {
    group: g,
    update: (s, dt) => {
      const frac = s.output.wind / 60;
      angle += dt * (frac > 0 ? 0.6 + frac * 4.5 : 0);
      rotor.rotation.z = -angle;
    },
  };
}

// ------------------------------------------------------------------ solar
function solar(): StationModel {
  const g = new THREE.Group();
  g.add(grassPatch());
  // cell texture
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = '#1d3b78'; x.fillRect(0, 0, 256, 128);
  x.strokeStyle = '#9fb6dd'; x.lineWidth = 2;
  for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32, 128); x.stroke(); }
  for (let j = 0; j <= 4; j++) { x.beginPath(); x.moveTo(0, j * 32); x.lineTo(256, j * 32); x.stroke(); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const cellMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.25, metalness: 0.35 });
  for (const row of [-0.42, -0.02]) {
    const frame = new THREE.Group();
    frame.position.set(-0.12, Y + 0.2, row);
    frame.rotation.x = -0.55;
    const panel = mesh(new RoundedBoxGeometry(1.3, 0.025, 0.32, 2, 0.006), MAT.steel);
    frame.add(panel);
    const cells = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.29).rotateX(-Math.PI / 2), cellMat);
    cells.position.y = 0.014;
    frame.add(cells);
    g.add(frame);
    for (const lx of [-0.55, 0, 0.55]) {
      g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), MAT.darkSteel, lx - 0.12, Y + 0.13, row + 0.09));
      g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 8), MAT.darkSteel, lx - 0.12, Y + 0.08, row - 0.06));
    }
  }
  // inverter cabinet with LED
  g.add(rounded(0.16, 0.24, 0.14, 0.015, MAT.offWhite).translateX(0.72).translateY(Y + 0.16).translateZ(-0.25));
  const ledMat = new THREE.MeshBasicMaterial({ color: '#2a3a2a' });
  g.add(mesh(new THREE.SphereGeometry(0.012, 8, 6), ledMat, 0.72, Y + 0.24, -0.177));
  return {
    group: g,
    update: (s) => ledMat.color.set(s.output.solar > 0 ? '#5dff8a' : '#2a3a2a'),
  };
}

// ------------------------------------------------------------------ hydro
// Water path, readable from the front: reservoir behind a dam (left/back),
// a penstock pipe down into the turbine house, through the turbine (visible
// behind glass), and out through the tailrace channel.
function hydro(): StationModel {
  const g = new THREE.Group();
  g.add(grassPatch(1.72, 0.86, -0.2));

  // Grassy mound holding the reservoir lake (left, back). Lathe profile
  // with a raised rim and a hollow on top for the water.
  const RC = new THREE.Vector3(-0.5, 0, -0.3); // reservoir centre
  const mound = new THREE.LatheGeometry([
    new THREE.Vector2(0.0, 0.34), new THREE.Vector2(0.3, 0.34), new THREE.Vector2(0.35, 0.4),
    new THREE.Vector2(0.39, 0.4), new THREE.Vector2(0.5, 0.25), new THREE.Vector2(0.6, 0.06), new THREE.Vector2(0.64, 0),
  ], 40);
  const mp = mound.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < mp.count; i++) {
    const x = mp.getX(i), z = mp.getZ(i), r = Math.hypot(x, z);
    if (r < 0.2) continue;
    const n = 0.92 + fbm(x * 5 + 3, z * 5, 3) * 0.16;
    mp.setXYZ(i, x * n, mp.getY(i), z * n);
  }
  mound.computeVertexNormals();
  const moundMesh = mesh(mound, MAT.grass, RC.x, Y, RC.z);
  moundMesh.scale.set(0.9, 1, 0.72);
  g.add(moundMesh);
  for (const [dx, dz, sc] of [[-0.3, 0.2, 0.08], [-0.05, 0.28, 0.06], [-0.4, -0.05, 0.07]] as const) {
    g.add(mesh(new THREE.IcosahedronGeometry(sc, 2).scale(1.3, 0.7, 1), MAT.rock, RC.x + dx, Y + 0.05, RC.z + dz));
  }

  // Reservoir water.
  const waterTex = makeWaterTexture();
  const resMat = new THREE.MeshStandardMaterial({ color: '#4a9cc0', roughness: 0.1, metalness: 0.1, map: waterTex });
  const reservoir = new THREE.Mesh(new THREE.CircleGeometry(0.33, 40).rotateX(-Math.PI / 2), resMat);
  reservoir.scale.set(0.9, 1, 0.72);
  reservoir.position.set(RC.x, Y + 0.38, RC.z);
  g.add(reservoir);

  // Dam wall: a curved concrete arch on the reservoir's right edge, facing the turbine house.
  const damMat = MAT.concrete.clone();
  damMat.side = THREE.DoubleSide;
  const dam = mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.44, 32, 1, true, Math.PI * 0.3, Math.PI * 0.4), damMat, RC.x, Y + 0.22, RC.z);
  dam.scale.set(0.95, 1, 0.75);
  g.add(dam);
  g.add(mesh(new THREE.BoxGeometry(0.04, 0.025, 0.34), MAT.concrete, RC.x + 0.31, Y + 0.45, RC.z)); // crest

  // Turbine house (right), glass front facing the player.
  const hx = 0.36, hz = -0.2, hw = 0.6, hd = 0.5, hh = 0.42;
  const houseMat = MAT.white;
  g.add(mesh(new RoundedBoxGeometry(hw, 0.04, hd, 2, 0.01), MAT.concrete, hx, Y + 0.02, hz)); // floor
  g.add(mesh(new RoundedBoxGeometry(0.04, hh, hd, 2, 0.01), houseMat, hx + hw / 2 - 0.02, Y + hh / 2, hz)); // right wall
  g.add(mesh(new RoundedBoxGeometry(hw, hh, 0.04, 2, 0.01), houseMat, hx, Y + hh / 2, hz - hd / 2 + 0.02)); // back wall
  g.add(mesh(new RoundedBoxGeometry(0.04, hh, hd, 2, 0.01), houseMat, hx - hw / 2 + 0.02, Y + hh / 2, hz)); // left wall
  g.add(mesh(new RoundedBoxGeometry(hw + 0.08, 0.035, hd + 0.08, 2, 0.012), MAT.roofGray, hx, Y + hh + 0.017, hz)); // roof
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(hw - 0.08, hh - 0.04),
    new THREE.MeshStandardMaterial({ color: '#cfe8f0', transparent: true, opacity: 0.22, roughness: 0.05 }));
  glass.position.set(hx, Y + hh / 2 + 0.01, hz + hd / 2 - 0.01);
  g.add(glass);
  for (const fx of [-1, 0, 1]) g.add(mesh(new THREE.BoxGeometry(0.015, hh - 0.04, 0.015), MAT.darkSteel, hx + fx * (hw / 2 - 0.04), Y + hh / 2 + 0.01, hz + hd / 2 - 0.01));

  // Penstock: from the bottom of the dam down into the turbine's spiral casing.
  const turbineC = new THREE.Vector3(hx - 0.04, Y + 0.13, hz + 0.02);
  const pen = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.17, Y + 0.33, -0.3),
    new THREE.Vector3(-0.08, Y + 0.27, -0.27),
    new THREE.Vector3(0.02, Y + 0.16, -0.16),
    new THREE.Vector3(turbineC.x - 0.12, turbineC.y, turbineC.z - 0.1),
  ]);
  g.add(mesh(new THREE.TubeGeometry(pen, 32, 0.035, 14), MAT.steel));
  for (const t of [0.2, 0.45, 0.7]) {
    const p = pen.getPoint(t), tan = pen.getTangent(t);
    const ring = mesh(new THREE.TorusGeometry(0.04, 0.008, 8, 16), MAT.darkSteel, p.x, p.y, p.z);
    ring.lookAt(p.clone().add(tan));
    g.add(ring);
  }
  // Spiral casing (snail) around the runner, fed by the penstock.
  const casing = mesh(new THREE.TorusGeometry(0.09, 0.035, 12, 32, Math.PI * 1.7), MAT.steel, turbineC.x, turbineC.y, turbineC.z);
  casing.rotation.x = Math.PI / 2;
  casing.rotation.z = Math.PI * 0.55;
  g.add(casing);
  // Runner (spins with output), visible in the middle of the casing.
  const runner = new THREE.Group();
  runner.position.copy(turbineC);
  g.add(runner);
  const runnerMat = new THREE.MeshStandardMaterial({ color: '#d4a64a', roughness: 0.35, metalness: 0.6 });
  runner.add(mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.05, 16), runnerMat));
  for (let i = 0; i < 8; i++) {
    const b = mesh(new THREE.BoxGeometry(0.05, 0.04, 0.008), runnerMat);
    const a = (i / 8) * Math.PI * 2;
    b.position.set(Math.cos(a) * 0.04, 0, Math.sin(a) * 0.04);
    b.rotation.y = -a + 0.5;
    runner.add(b);
  }
  // Shaft up to the generator.
  g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 10), MAT.darkSteel, turbineC.x, turbineC.y + 0.08, turbineC.z));
  const gen = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.09, 24), new THREE.MeshStandardMaterial({ color: '#2f7d8c', roughness: 0.5, metalness: 0.3 }), turbineC.x, turbineC.y + 0.18, turbineC.z);
  g.add(gen);
  const genTop = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 16), runnerMat, turbineC.x, turbineC.y + 0.235, turbineC.z);
  g.add(genTop);
  // Draft tube: water leaves under the turbine toward the tailrace.
  g.add(mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.07, 16), MAT.darkSteel, turbineC.x, turbineC.y - 0.07, turbineC.z));

  // Tailrace channel from under the house out to the right edge.
  const chanMat = MAT.concrete;
  g.add(mesh(new THREE.BoxGeometry(0.5, 0.05, 0.16), chanMat, 0.62, Y + 0.025, 0.12));
  for (const sz of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.5, 0.06, 0.02), chanMat, 0.62, Y + 0.05, 0.12 + sz * 0.08));
  const outMat = new THREE.MeshStandardMaterial({ color: '#4a9cc0', roughness: 0.1, metalness: 0.1, map: waterTex.clone() });
  outMat.map!.needsUpdate = true;
  const outflow = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.13).rotateX(-Math.PI / 2), outMat);
  outflow.position.set(0.62, Y + 0.056, 0.12);
  g.add(outflow);

  let angle = 0;
  return {
    group: g,
    update: (s, dt) => {
      const frac = s.output.hydro / 30;
      angle += dt * frac * 14;
      runner.rotation.y = angle;
      genTop.rotation.y = angle;
      outMat.map!.offset.x -= dt * frac * 0.8;
      resMat.map!.offset.x += dt * 0.01;
      outMat.color.set(frac > 0 ? '#4a9cc0' : '#5d8796');
    },
  };
}

function makeWaterTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const x = c.getContext('2d')!;
  x.fillStyle = '#4b9fc4'; x.fillRect(0, 0, 128, 64);
  x.strokeStyle = 'rgba(220,245,255,0.55)'; x.lineWidth = 2;
  for (let i = 0; i < 10; i++) {
    const yy = (i * 37) % 64, xx = (i * 53) % 128;
    x.beginPath(); x.moveTo(xx, yy); x.quadraticCurveTo(xx + 10, yy - 3, xx + 22, yy); x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ------------------------------------------------------------------ bio
function bio(): StationModel {
  const g = new THREE.Group();
  g.add(grassPatch());
  // wood chip shed
  const shed = new THREE.Group();
  shed.position.set(-0.52, Y, -0.25);
  g.add(shed);
  for (const [px, pz] of [[-0.25, -0.2], [0.25, -0.2], [-0.25, 0.2], [0.25, 0.2]]) shed.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 8), MAT.woodDark, px, 0.17, pz));
  const roof = mesh(new RoundedBoxGeometry(0.62, 0.025, 0.5, 2, 0.008), MAT.wood, 0, 0.35, 0);
  roof.rotation.x = 0.12;
  shed.add(roof);
  const pile = new THREE.SphereGeometry(0.25, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const pp = pile.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pp.count; i++) { const n = 0.85 + fbm(pp.getX(i) * 9, pp.getZ(i) * 9, 2) * 0.3; pp.setY(i, pp.getY(i) * n); }
  pile.computeVertexNormals();
  pile.scale(0.95, 0.75, 0.7);
  shed.add(mesh(pile, MAT.chips, 0, 0.04, 0));

  // digester / silo with dome
  const silo = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 32), MAT.bioGreen, 0.02, Y + 0.17 + 0.04, -0.3);
  g.add(silo);
  g.add(mesh(new THREE.SphereGeometry(0.2, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1), MAT.bioGreen, 0.02, Y + 0.38, -0.3));
  // leaf emblem
  const leaf = mesh(new THREE.CircleGeometry(0.06, 20).scale(0.6, 1, 1), new THREE.MeshStandardMaterial({ color: '#3f8a3a' }), 0.02, Y + 0.22, -0.098);
  leaf.rotation.z = 0.6;
  g.add(leaf);

  // plant building with chimney
  g.add(rounded(0.38, 0.28, 0.34, 0.015, MAT.offWhite).translateX(0.55).translateY(Y + 0.18).translateZ(-0.25));
  g.add(mesh(new RoundedBoxGeometry(0.42, 0.03, 0.38, 2, 0.01), MAT.roofGray, 0.55, Y + 0.335, -0.25));
  const chimneyTop = new THREE.Vector3(0.66, Y + 0.86, -0.33);
  g.add(mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.55, 16), MAT.steel, 0.66, Y + 0.6, -0.33));
  g.add(mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.04, 16), MAT.red, 0.66, Y + 0.8, -0.33));
  // pipe from silo to building
  g.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.25, 10).rotateZ(Math.PI / 2), MAT.steel, 0.32, Y + 0.25, -0.3));

  // Steam puffs (more output -> more puffs).
  const puffMat = new THREE.MeshStandardMaterial({ color: '#f4f4f2', transparent: true, opacity: 0.6, roughness: 1, depthWrite: false });
  const puffs: { m: THREE.Mesh; age: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 2), puffMat.clone());
    m.visible = false;
    g.add(m);
    puffs.push({ m, age: 99 });
  }
  let spawn = 0;
  return {
    group: g,
    update: (s, dt) => {
      const frac = s.output.bio / 30;
      spawn += dt * frac * 6;
      for (const p of puffs) {
        if (p.age > 3 && spawn >= 1) {
          spawn -= 1;
          p.age = 0;
          p.m.position.copy(chimneyTop);
          p.m.visible = true;
        }
        if (p.age <= 3) {
          p.age += dt;
          p.m.position.y += dt * 0.25;
          p.m.position.x += dt * 0.06;
          p.m.scale.setScalar(1 + p.age * 1.6);
          (p.m.material as THREE.MeshStandardMaterial).opacity = 0.55 * (1 - p.age / 3);
        } else p.m.visible = false;
      }
      if (spawn > 2) spawn = 2;
    },
  };
}

// ------------------------------------------------------------------ housing
function housing(): StationModel {
  const g = new THREE.Group();
  g.add(grassPatch());
  const win = windowMaterial();
  const houses: [number, number, THREE.Material, number][] = [
    [-0.56, -0.28, MAT.yellowHouse, 0.36],
    [0.0, -0.3, MAT.blueHouse, 0.42],
    [0.56, -0.27, MAT.faluRed, 0.36],
  ];
  for (const [x, z, mat, h] of houses) {
    const house = gableHouse(0.46, 0.36, h, mat, MAT.roofRed, win);
    house.position.set(x, Y + 0.04, z);
    g.add(house);
    g.add(mesh(new THREE.BoxGeometry(0.05, 0.14, 0.05), MAT.roofRed, x + 0.1, Y + 0.04 + h + 0.14, z - 0.06)); // chimney
  }
  // fence along the front
  for (let i = 0; i < 18; i++) g.add(mesh(new THREE.BoxGeometry(0.012, 0.07, 0.012), MAT.wood, -0.8 + i * 0.094, Y + 0.075, 0.12));
  g.add(mesh(new THREE.BoxGeometry(1.62, 0.012, 0.01), MAT.wood, 0, Y + 0.09, 0.12));
  // small trees
  for (const [x, z] of [[-0.82, 0.02], [0.84, 0.02]]) {
    g.add(mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.12, 6), MAT.trunk, x, Y + 0.1, z));
    g.add(mesh(new THREE.IcosahedronGeometry(0.07, 2), MAT.leaf, x, Y + 0.2, z));
  }
  return { group: g, update: (s, _dt, time) => windowGlow(win, s, 'housing', time) };
}

// ------------------------------------------------------------------ factory
function factory(): StationModel {
  const g = new THREE.Group();
  g.add(grassPatch());
  const win = windowMaterial();
  const fx = -0.08, fz = -0.28, fw = 1.2, fd = 0.46, fh = 0.3;
  g.add(mesh(new RoundedBoxGeometry(fw, fh, fd, 2, 0.01), MAT.concrete, fx, Y + 0.04 + fh / 2, fz));
  // sawtooth roof
  const teeth = 4;
  for (let i = 0; i < teeth; i++) {
    const s = new THREE.Shape();
    const tw = fw / teeth;
    s.moveTo(0, 0); s.lineTo(tw * 0.75, 0.14); s.lineTo(tw * 0.75, 0); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: fd, bevelEnabled: false });
    geo.translate(-fw / 2 + i * tw, 0, -fd / 2);
    g.add(mesh(geo, MAT.roofGray, fx, Y + 0.04 + fh, fz));
    const glassGeo = new THREE.PlaneGeometry(fd - 0.02, 0.12);
    const gl = new THREE.Mesh(glassGeo, win);
    gl.rotation.y = Math.PI / 2;
    gl.position.set(fx - fw / 2 + i * tw + tw * 0.75 + 0.002, Y + 0.04 + fh + 0.07, fz);
    g.add(gl);
  }
  // window band on the front
  for (let i = 0; i < 8; i++) g.add(mesh(new THREE.BoxGeometry(0.1, 0.07, 0.01), win, fx - fw / 2 + 0.1 + i * 0.143, Y + 0.24, fz + fd / 2 + 0.004));
  // loading door
  g.add(mesh(new THREE.BoxGeometry(0.16, 0.16, 0.01), MAT.darkSteel, fx + 0.35, Y + 0.12, fz + fd / 2 + 0.004));
  // chimney with red band
  g.add(mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.75, 16), MAT.concrete, 0.68, Y + 0.415, -0.38));
  g.add(mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.06, 16), MAT.red, 0.68, Y + 0.72, -0.38));
  // tanks
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.18, 20), MAT.steel, 0.68, Y + 0.13, -0.08));
  return { group: g, update: (s, _dt, time) => windowGlow(win, s, 'factory', time) };
}

// ------------------------------------------------------------------ hospital
function hospital(): StationModel {
  const g = new THREE.Group();
  g.add(grassPatch());
  const win = windowMaterial();
  const main = new THREE.Group();
  main.position.set(-0.1, Y + 0.04, -0.3);
  g.add(main);
  main.add(mesh(new RoundedBoxGeometry(0.9, 0.42, 0.4, 2, 0.012), MAT.white, 0, 0.21, 0));
  main.add(mesh(new RoundedBoxGeometry(0.94, 0.03, 0.44, 2, 0.01), MAT.offWhite, 0, 0.43, 0));
  main.add(mesh(new RoundedBoxGeometry(0.3, 0.16, 0.18, 2, 0.01), MAT.offWhite, 0, 0.08, 0.27)); // entrance
  main.add(mesh(new RoundedBoxGeometry(0.34, 0.02, 0.22, 2, 0.006), MAT.roofGray, 0, 0.17, 0.28));
  for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) {
    if (r === 0 && Math.abs(i - 3) < 1) continue;
    main.add(mesh(new THREE.BoxGeometry(0.07, 0.07, 0.01), win, -0.36 + i * 0.12, 0.08 + r * 0.12, 0.204));
  }
  // red cross sign on the roof
  const cross = new THREE.Group();
  cross.position.set(0, 0.55, 0.05);
  main.add(cross);
  cross.add(mesh(new RoundedBoxGeometry(0.22, 0.22, 0.03, 2, 0.01), MAT.white));
  cross.add(mesh(new THREE.BoxGeometry(0.16, 0.05, 0.02), MAT.red, 0, 0, 0.015));
  cross.add(mesh(new THREE.BoxGeometry(0.05, 0.16, 0.02), MAT.red, 0, 0, 0.015));
  // side wing
  g.add(mesh(new RoundedBoxGeometry(0.34, 0.26, 0.34, 2, 0.01), MAT.offWhite, 0.62, Y + 0.17, -0.32));
  for (let i = 0; i < 2; i++) g.add(mesh(new THREE.BoxGeometry(0.07, 0.07, 0.01), win, 0.55 + i * 0.14, Y + 0.2, -0.146));
  // ambulance-ish little box
  g.add(rounded(0.16, 0.08, 0.08, 0.012, MAT.white).translateX(0.55).translateY(Y + 0.08).translateZ(0.0));
  g.add(mesh(new THREE.BoxGeometry(0.162, 0.015, 0.082), MAT.red, 0.55, Y + 0.08, 0.0));
  return { group: g, update: (s, _dt, time) => windowGlow(win, s, 'hospital', time) };
}

// ------------------------------------------------------------------ battery
function battery(): StationModel {
  const g = new THREE.Group();
  g.add(grassPatch());
  const box = rounded(1.1, 0.42, 0.5, 0.03, MAT.battery);
  box.position.set(-0.1, Y + 0.25, -0.28);
  g.add(box);
  // ribs
  for (let i = 0; i < 9; i++) g.add(mesh(new THREE.BoxGeometry(0.02, 0.38, 0.01), MAT.steel, -0.6 + i * 0.125, Y + 0.25, -0.025));
  // lightning emblem
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = '#2c3238'; x.fillRect(0, 0, 128, 128);
  x.fillStyle = '#ffc531';
  x.beginPath(); x.moveTo(72, 12); x.lineTo(34, 70); x.lineTo(60, 70); x.lineTo(50, 116); x.lineTo(94, 52); x.lineTo(66, 52); x.closePath(); x.fill();
  const em = new THREE.CanvasTexture(c);
  em.colorSpace = THREE.SRGBColorSpace;
  const emblem = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshStandardMaterial({ map: em, roughness: 0.6 }));
  emblem.position.set(-0.1, Y + 0.27, -0.018);
  g.add(emblem);
  // state of charge LED bar on the right
  const leds: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < 5; i++) {
    const m = new THREE.MeshBasicMaterial({ color: '#1c2a1c', toneMapped: false });
    leds.push(m);
    g.add(mesh(new THREE.BoxGeometry(0.05, 0.035, 0.01), m, 0.3, Y + 0.12 + i * 0.055, -0.018));
  }
  // cable and plug
  const cable = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.45, Y + 0.3, -0.28), new THREE.Vector3(0.62, Y + 0.3, -0.25),
    new THREE.Vector3(0.7, Y + 0.12, -0.1), new THREE.Vector3(0.7, Y + 0.05, 0.05),
  ]);
  g.add(mesh(new THREE.TubeGeometry(cable, 24, 0.018, 8), new THREE.MeshStandardMaterial({ color: '#222', roughness: 0.6 })));
  return {
    group: g,
    update: (s) => {
      const frac = s.battery.socMWh / 40;
      leds.forEach((m, i) => m.color.set(frac > (i + 0.5) / 5 ? (s.battery.connected ? '#58ff7a' : '#3e9c50') : '#1c2a1c'));
    },
  };
}

export const MODEL_BUILDERS = { wind, solar, hydro, bio, housing, factory, hospital, battery };
