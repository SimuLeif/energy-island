// The eight station models. Shapes come from Blender (assets/blender/*.py);
// this file makes them react to the simulation: rotors turn, the fire burns,
// gears run and windows light up.

import * as THREE from 'three';
import type { GridState } from '../sim/grid';
import { H2_CAPACITY_MWH, STATIONS, type ConsumerId } from '../sim/stations';
import { Smoke } from '../scene/smoke';
import { catchGlow, glow, GLOW } from '../scene/shared';
import { loadModel, type Loaded } from './glb';
import batteryUrl from '../models/battery.glb?url';
import bioUrl from '../models/bio.glb?url';
import factoryUrl from '../models/factory.glb?url';
import hospitalUrl from '../models/hospital.glb?url';
import housingUrl from '../models/housing.glb?url';
import hydrogenUrl from '../models/hydrogen.glb?url';
import solarUrl from '../models/solar.glb?url';
import windUrl from '../models/wind.glb?url';

type Update = (s: GridState, dt: number, time: number) => void;
export interface StationModel {
  group: THREE.Group;
  update: Update;
}
type Mats = Loaded['materials'];

/** A station that starts reacting as soon as its model has been loaded. */
function station(url: string, parts: string[], wire: (m: Loaded, group: THREE.Group) => Update): StationModel {
  const group = new THREE.Group();
  let update: Update | null = null;
  loadModel(url, parts).then((m) => {
    group.add(m.root);
    update = wire(m, group);
  }).catch((e) => console.error('Could not load model', url, e));
  return { group, update: (s, dt, time) => update?.(s, dt, time) };
}

const WARM = '#ffb552';
/** Warm light around a station; returns a function that sets its strength. */
function shine(m: Loaded, g: THREE.Group, which: number, at: THREE.Vector3, reach: number, color: string): (power: number) => void {
  g.updateWorldMatrix(true, false);
  const p = g.localToWorld(at);
  glow.place.value[which].set(p.x, p.y, p.z, reach);
  m.merged.forEach((mat) => catchGlow(mat, which));
  const c = new THREE.Color(color);
  return (power) => { glow.light.value[which].copy(c).multiplyScalar(power); };
}
/** Prepare a material that can shine; returns a function that sets how much. */
function light(mats: Mats, name: string, color = WARM): (power: number, speed?: number) => void {
  const mat = mats[name];
  mat.emissive.set(color);
  mat.emissiveIntensity = 0;
  return (power, speed = 0.25) => { mat.emissiveIntensity += (power - mat.emissiveIntensity) * speed; };
}

/**
 * Windows in groups that light up one after the other as more power arrives.
 * Windows that should be lit but get no power flicker weakly.
 */
function windows(mats: Mats, id: ConsumerId, stepsMW: number[]): Update {
  const groups = stepsMW.map((_, i) => {
    mats[`window_${i}`].envMapIntensity = 1.6;
    return light(mats, `window_${i}`);
  });
  return (s, _dt, time) => {
    const flicker = Math.sin(time * 23) * Math.sin(time * 7.3) > 0.2 ? 0.5 : 0.08;
    groups.forEach((set, i) => set(s.delivered[id] >= stepsMW[i] ? 2.6 : s.demand[id] >= stepsMW[i] ? flicker : 0));
  };
}

/** Speeds up and slows down smoothly. */
class Spinner {
  speed = 0;
  constructor(private part: THREE.Object3D, private axis: 'x' | 'y' | 'z', private ratio = 1) {}
  update(dt: number, wanted: number) {
    this.speed += (wanted - this.speed) * Math.min(1, dt * 1.1);
    this.part.rotation[this.axis] += this.speed * this.ratio * dt;
  }
}

const wind = () => station(windUrl, ['rotor_0', 'rotor_1', 'rotor_2'], (m) => {
  const rotors = [0, 1, 2].map((i) => new Spinner(m.node(`rotor_${i}`), 'z', -1));
  const beacon = light(m.materials, 'beacon', '#ff2a1a');
  return (s, dt, time) => {
    // stronger wind turns them faster
    rotors.forEach((r, i) => r.update(dt, s.turbines[i] ? 0.6 + s.windiness * 3.2 : 0));
    beacon(Math.sin(time * 2.2) > 0.6 ? 3 : 0.1);
  };
});

const solar = () => station(solarUrl, [], (m) => {
  const led = light(m.materials, 'led', '#4dff7a');
  m.materials.cell.envMapIntensity = 2.2;
  return (s) => led(s.output.solar > 0.05 ? 3 : 0);
});

const bio = () => station(bioUrl, [], (m, g) => {
  const fire = light(m.materials, 'fire', '#ff6a18');
  const office = light(m.materials, 'window_1'), lamp = light(m.materials, 'lamp');
  const warmth = shine(m, g, GLOW.fire, new THREE.Vector3(-0.03, 0.2, 0.12), 2.6, '#ff7a2a');
  const smoke = new Smoke(g, new THREE.Vector3(0.29, 0.94, -0.32), { color: '#f1efec', size: 0.3, life: 5, rise: 0.13, count: 22, opacity: 0.75, wind: 0.42 } /* blown aside, so it never hides the tower's needle */);
  // wood chips riding up the conveyor
  const from = new THREE.Vector3(-0.355, 0.096, -0.162), to = new THREE.Vector3(-0.06, 0.434, -0.241);
  const N = 26, one = new THREE.Object3D();
  const chips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.017, 0.007, 0.012), new THREE.MeshStandardMaterial({ color: '#c99a62', roughness: 0.9 }), N);
  chips.frustumCulled = false;
  g.add(chips);
  let ride = 0;
  return (s, dt, time) => {
    const f = s.output.bio / STATIONS.bio.maxMW;
    const flicker = 0.82 + 0.18 * Math.sin(time * 11) * Math.sin(time * 6.1 + 1);
    fire(f > 0.01 ? (0.9 + 3.2 * f) * flicker : 0, 0.3);
    warmth(f > 0.01 ? (0.3 + 1.1 * f) * flicker : 0);
    office(f > 0.01 ? 2.2 : 0);
    lamp(f > 0.01 ? 1.6 : 0);
    smoke.update(dt, f);
    ride += dt * f * 0.55;
    chips.visible = f > 0.01;
    if (!chips.visible) return;
    for (let i = 0; i < N; i++) {
      one.position.lerpVectors(from, to, (ride + i / N) % 1);
      one.position.z += ((i * 7) % 5 - 2) * 0.006;
      one.rotation.set(i * 1.3, i * 2.1, i * 0.7);
      one.updateMatrix();
      chips.setMatrixAt(i, one.matrix);
    }
    chips.instanceMatrix.needsUpdate = true;
  };
});

const housing = () => station(housingUrl, [], (m, g) => {
  for (const [name, mat] of Object.entries(m.materials)) if (name.startsWith('flag_')) mat.side = THREE.DoubleSide;
  const glass = windows(m.materials, 'housing', [0.5, 4, 8, 14, 22, 32]);
  const lamp = light(m.materials, 'lamp');
  // Warm light that spills out over the garden; you see it in the evening.
  const spill = shine(m, g, GLOW.village, new THREE.Vector3(0, 0.55, 0.35), 6, WARM);
  let warm = 0;
  return (s, dt, time) => {
    glass(s, dt, time);
    lamp(s.delivered.housing >= 0.5 ? 2 : 0);
    warm += (Math.min(1, s.delivered.housing / 12) * 0.9 - warm) * 0.1;
    spill(warm);
  };
});

const factory = () => station(factoryUrl, ['gear_0', 'gear_1', 'gear_2', 'fan_0', 'fan_1'], (m, g) => {
  const glass = windows(m.materials, 'factory', [0.5, 6, 14, 26]);
  const glow = light(m.materials, 'glow', '#ff8a3a'), lamp = light(m.materials, 'lamp');
  // neighbouring gears turn opposite ways, small ones faster
  const gears = [16, 12, 14].map((teeth, i) => new Spinner(m.node(`gear_${i}`), 'z', (i % 2 ? -1 : 1) * 16 / teeth));
  const fans = [0, 1].map((i) => new Spinner(m.node(`fan_${i}`), 'y', 9));
  const smoke = [[0.36, 0.83], [0.5, 0.67]].map(([x, y]) =>
    new Smoke(g, new THREE.Vector3(x, y, -0.47), { color: '#cfcac4', size: 0.24, life: 4.5, rise: 0.22, count: 12, opacity: 0.6 }));
  return (s, dt, time) => {
    glass(s, dt, time);
    const f = s.delivered.factory / STATIONS.factory.maxMW;
    for (const w of [...gears, ...fans]) w.update(dt, f > 0.005 ? 0.35 + 1.5 * f : 0);
    glow(f > 0.005 ? 0.7 + 1.6 * f : 0);
    lamp(f > 0.005 ? 1.8 : 0);
    smoke.forEach((k) => k.update(dt, f));
  };
});

const hospital = () => station(hospitalUrl, [], (m) => {
  const glass = windows(m.materials, 'hospital', [0.3, 2, 4, 7]);
  const cross = light(m.materials, 'cross', '#ff2a1e'), siren = light(m.materials, 'siren', '#3f7bff'), lamp = light(m.materials, 'lamp');
  return (s, dt, time) => {
    glass(s, dt, time);
    const on = s.delivered.hospital > 0.3;
    cross(on ? 1.3 : 0);
    lamp(on ? 1.8 : 0);
    // the ambulances flash when the hospital is short of power
    siren(s.undelivered.hospital > 0.05 && Math.floor(time * 5) % 2 === 0 ? 5 : 0, 0.7);
  };
});

const battery = () => station(batteryUrl, ['fan_0', 'fan_1', 'fan_2', 'fan_3'], (m) => {
  const levels = [0, 1, 2, 3, 4].map((i) => light(m.materials, `soc_${i}`, '#3dff6a'));
  const fans = [0, 1, 2, 3].map((i) => new Spinner(m.node(`fan_${i}`), 'y', i % 2 ? -1 : 1));
  return (s, dt, time) => {
    const full = s.battery.socMWh / 40, p = s.battery.powerMW;
    levels.forEach((set, i) => {
      const lit = full > (i + 0.5) / 5;
      // while it works, the light at the edge of the charge pulses
      const edge = Math.abs(p) > 0.05 && Math.round(full * 5) - 1 === i;
      set(!lit ? 0 : s.battery.connected ? (edge ? 1.6 + 1.2 * Math.sin(time * 5) : 2.4) : 0.5);
    });
    fans.forEach((f) => f.update(dt, s.battery.connected ? 2 + Math.abs(p) * 0.7 : 0));
  };
});

function label(text: string, w: number, h: number, bg: string, fg: string): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 640; c.height = Math.round(640 * h / w);
  const x = c.getContext('2d')!;
  x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `800 ${Math.round(c.height * 0.72)}px "Segoe UI", Roboto, Arial, sans-serif`;
  const k = Math.min(1, c.width * 0.92 / x.measureText(text).width);
  x.translate(c.width / 2, c.height / 2 + c.height * 0.04);
  x.scale(k, k);
  x.fillText(text, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
}

// Read left to right: water -> electrolyser (uses electricity) -> hydrogen
// tank -> fuel cell (makes electricity, lets out water vapour). Small balls
// in the yellow pipes show which way the hydrogen moves.
const hydrogen = () => station(hydrogenUrl, ['fan_0'], (m, g) => {
  const at = (o: THREE.Object3D, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };
  at(label('ELEKTROLYS', 0.26, 0.034, '#f0f1ef', '#39434d'), -0.46, 0.243, -0.1685);
  at(label('BRÄNSLECELL', 0.26, 0.034, '#f0f1ef', '#39434d'), 0.6, 0.226, -0.1685);
  at(label('H₂', 0.1, 0.07, '#fbfbf8', '#2a6db0'), -0.09, 0.305, -0.2175).rotation.x = -0.3;

  const pipe = (pts: number[][]) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'catmullrom', 0.25);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.013, 12), new THREE.MeshStandardMaterial({ color: '#edc62f', roughness: 0.45 }));
    mesh.castShadow = true;
    g.add(mesh);
    const balls = Array.from({ length: 7 }, () => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.0195, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      g.add(b);
      return b;
    });
    return (show: boolean, t: number) => balls.forEach((b, i) => {
      b.visible = show;
      if (show) b.position.copy(curve.getPointAt((t + i / balls.length) % 1));
    });
  };
  const into = pipe([[-0.37, 0.31, -0.3], [-0.37, 0.43, -0.3], [-0.33, 0.46, -0.31], [-0.03, 0.46, -0.34], [0.01, 0.44, -0.34], [0.01, 0.39, -0.34]]);
  const out = pipe([[0.12, 0.39, -0.34], [0.12, 0.44, -0.34], [0.16, 0.47, -0.34], [0.43, 0.47, -0.37], [0.47, 0.44, -0.38], [0.47, 0.3, -0.38]]);
  const level = new THREE.Mesh(new THREE.BoxGeometry(1, 0.024, 0.006), new THREE.MeshBasicMaterial({ color: '#4fd1ff' }));
  at(level, 0.12, 0.237, -0.2075);
  const cells = light(m.materials, 'cells', '#35d0ff'), power = light(m.materials, 'power', '#3dff6a');
  const fan = new Spinner(m.node('fan_0'), 'y');
  const vapour = new Smoke(g, new THREE.Vector3(0.68, 0.49, -0.35), { color: '#ffffff', size: 0.16, life: 2.6, rise: 0.22, count: 12, opacity: 0.6 });
  let t = 0;
  return (s, dt, time) => {
    const p = s.hydrogen.powerMW, f = Math.min(1, Math.abs(p) / STATIONS.hydrogen.maxMW);
    const full = s.hydrogen.tankMWh / H2_CAPACITY_MWH;
    level.scale.x = Math.max(0.0001, 0.31 * full);
    level.position.x = 0.12 - 0.155 * (1 - full);
    t += dt * (0.1 + f * 0.35);
    into(p < -0.05, t);
    out(p > 0.05, t);
    cells(p < -0.05 ? 1.2 + 2 * f + 0.4 * Math.sin(time * 8) : 0);
    power(p > 0.05 ? 1 + 2.5 * f : 0);
    fan.update(dt, p > 0.05 ? 4 + 14 * f : 0);
    vapour.update(dt, p > 0.05 ? f : 0);
  };
});

export const MODEL_BUILDERS = { wind, solar, hydrogen, bio, housing, factory, hospital, battery };
