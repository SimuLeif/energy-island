// One station = a model standing on the ground + a small control sign beside it
// (slider or battery switch, display and name plate).

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { GridState } from '../sim/grid';
import { STATIONS, type ConsumerId, type SliderId, type StationId } from '../sim/stations';
import { fmt, t } from '../i18n/sv';
import { contactShadow } from '../scene/world';
import { facingOutward, type Placement } from '../scene/layout';
import { MAT } from '../scene/materials';
import { buildBase, buildSlider, drawReadout, MODEL_OFFSET_Z, MODEL_SCALE, SIGN_POS, type Interactable } from './base';
import { MODEL_BUILDERS } from './models';

export interface StationView {
  id: StationId;
  group: THREE.Group;
  /** Where the energy line attaches, in world space (on the ground). */
  anchor: THREE.Vector3;
  /** Circles the player cannot walk into (world space). */
  obstacles: { x: number; z: number; r: number }[];
  /** Meshes the crosshair can hit. */
  interactables: THREE.Object3D[];
  /** Convert a hit on the track to a set point in MW (sliders only). */
  mwFromHit?: (p: THREE.Vector3) => number;
  setHover: (on: boolean) => void;
  update: (s: GridState, dt: number, time: number) => void;
}

export function buildStation(p: Placement, groundY: number): StationView {
  const spec = STATIONS[p.id];
  const name = t.stations[p.id];
  const base = buildBase(name);
  const model = MODEL_BUILDERS[p.id]();

  const group = new THREE.Group();
  // The model stands on the ground, a bit toward the tower.
  model.group.scale.setScalar(MODEL_SCALE);
  model.group.position.z = MODEL_OFFSET_Z;
  group.add(model.group);
  const modelCentreZ = MODEL_OFFSET_Z - 0.19 * MODEL_SCALE; // middle of the model's footprint
  const shadow = contactShadow(3.6, 2.2, 0.45);
  shadow.position.set(0, 0.015, modelCentreZ);
  group.add(shadow);
  // The control sign stands beside it, on the outer side.
  base.group.position.set(SIGN_POS.x, 0, SIGN_POS.z);
  group.add(base.group);
  const signShadow = contactShadow(1.6, 0.8, 0.35);
  signShadow.position.set(SIGN_POS.x, 0.015, SIGN_POS.z);
  group.add(signShadow);

  group.position.set(p.x, groundY, p.z);
  group.rotation.y = facingOutward(p);
  group.updateMatrixWorld(true);
  const world = (x: number, z: number) => group.localToWorld(new THREE.Vector3(x, 0, z));
  // Energy lines attach at the model's back edge, facing the tower.
  const anchor = world(0, MODEL_OFFSET_Z - 0.6 * MODEL_SCALE - 0.25);
  const obstacles = [
    ...[-0.8, 0.8].map((x) => { const w = world(x, modelCentreZ); return { x: w.x, z: w.z, r: 0.85 }; }),
    ...[-0.45, 0.45].map((x) => { const w = world(SIGN_POS.x + x, SIGN_POS.z - 0.02); return { x: w.x, z: w.z, r: 0.12 }; }),
  ];

  if (p.id === 'battery') return batteryStation(p.id, group, base, model, anchor, obstacles);

  const id = p.id as SliderId;
  const min = spec.minMW ?? 0, range = spec.maxMW - min;
  const slider = buildSlider(base, p.id, -min / range);
  const isConsumer = spec.kind === 'consumption';
  const isHydrogen = id === 'hydrogen';
  let hover = false;

  return {
    id: p.id,
    group,
    anchor,
    obstacles,
    interactables: [slider.handle, slider.track],
    mwFromHit: (pt) => Math.round((min + slider.fracFromWorld(pt) * range) * 2) / 2,
    setHover: (on) => (hover = on),
    update: (s, dt, time) => {
      const sp = s.setpoint[id];
      slider.set((sp - min) / range, isHydrogen ? (sp < 0 ? '#ffb04a' : '#6dff9a') : undefined);
      slider.handleMat.emissiveIntensity = hover ? 0.6 : 0;
      if (isHydrogen) {
        const p = s.hydrogen.powerMW;
        const mode = p > 0.05 ? t.hydrogen.fuelCell : p < -0.05 ? t.hydrogen.electrolyser : t.hydrogen.idle;
        const sub = `${mode} · ${t.hydrogen.tank} ${fmt(s.hydrogen.tankMWh, 0)} MWh`;
        const main = `${sp > 0 ? '+' : sp < 0 ? '−' : ''}${fmt(Math.abs(sp))}`;
        base.display.draw(`${sp}|${sub}`, (g, W, H) =>
          drawReadout(g, W, H, main, 'MW', sub, '#9fd8ff', sp < 0 ? '#ffb04a' : '#6dff9a'));
        model.update(s, dt, time);
      base.updateMeter(s.frequencyHz, dt);
        return;
      }
      const short = isConsumer ? s.undelivered[id as ConsumerId] : 0;
      const sub = isConsumer && short > 0.05 ? `${t.panel.missing.toLowerCase()} ${fmt(short)} MW` : undefined;
      const blink = sub && Math.floor(time * 2.5) % 2 === 0;
      base.display.draw(`${sp.toFixed(1)}|${sub}|${blink}`, (g, W, H) =>
        drawReadout(g, W, H, fmt(sp), 'MW', sub, blink ? '#ffe04a' : '#8a7a2a', isConsumer ? '#ffb04a' : '#6dff9a'));
      model.update(s, dt, time);
      base.updateMeter(s.frequencyHz, dt);
    },
  };
}

function batteryStation(
  id: StationId, group: THREE.Group, base: ReturnType<typeof buildBase>,
  model: ReturnType<(typeof MODEL_BUILDERS)['battery']>, anchor: THREE.Vector3,
  obstacles: StationView['obstacles'],
): StationView {
  // A connect/disconnect toggle on the panel (no slider).
  const plate = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.02, 0.2, 2, 0.008), MAT.track);
  plate.position.set(-0.3, 0.025, 0);
  base.panel.add(plate);
  const leverPivot = new THREE.Group();
  leverPivot.position.set(-0.3, 0.04, 0);
  base.panel.add(leverPivot);
  const leverMat = MAT.red.clone();
  leverMat.emissive = new THREE.Color('#ff7a5a');
  leverMat.emissiveIntensity = 0;
  const lever = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.12, 0.06, 2, 0.02), leverMat);
  lever.position.y = 0.06;
  leverPivot.add(lever);
  lever.userData.interact = { stationId: id, role: 'switch' } satisfies Interactable;
  plate.userData.interact = { stationId: id, role: 'switch' } satisfies Interactable;
  const lamp = new THREE.MeshBasicMaterial({ color: '#552222', toneMapped: false });
  const lampMesh = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), lamp);
  lampMesh.position.set(-0.04, 0.04, 0);
  base.panel.add(lampMesh);
  let hover = false;

  return {
    id,
    group,
    anchor,
    obstacles,
    interactables: [lever, plate],
    setHover: (on) => (hover = on),
    update: (s, dt, time) => {
      const on = s.battery.connected;
      leverPivot.rotation.x = on ? -0.5 : 0.5;
      leverMat.emissiveIntensity = hover ? 0.5 : 0;
      lamp.color.set(on ? '#4dff7a' : '#ff4a3a');
      const soc = s.battery.socMWh;
      const key = `${soc.toFixed(1)}|${on}`;
      base.display.draw(key, (g, W, H) =>
        drawReadout(g, W, H, fmt(soc), 'MWh', on ? t.battery.connected : t.battery.disconnected, on ? '#6dff9a' : '#ff8a6a', '#7fd0ff'));
      model.update(s, dt, time);
      base.updateMeter(s.frequencyHz, dt);
    },
  };
}
