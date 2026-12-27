// The control tower in the middle of the park: a tall four-sided sign with the same
// instruments on every side, so it can be read from anywhere in the park.
// Analog needles point straight up at 50 Hz and 230 V.

import * as THREE from 'three';
import type { GridState } from '../sim/grid';
import { fmt, t } from '../i18n/sv';
import { contactShadow } from '../scene/world';
import { drawGauge } from './gauge';
import { inBalance, NEEDLE_OK_HZ } from '../missions/runner';
import type { Look } from '../missions/types';
import { crispTexture } from '../scene/render';
import { daylight } from '../scene/smoke';
import { loadModel } from '../stations/glb';
import towerUrl from '../models/tower.glb?url';

// Big and high enough to read from the stations (8-9 m away) above the models.
const FACE_W = 2.6, FACE_H = 2.1, FACE_Y = 2.85;
const SIDES = 4;
// Faces point diagonally (45°, 135°, ...), so each side faces two of the eight stations.
const FACE_OFFSET = Math.PI / SIDES;

export interface GridPanel {
  group: THREE.Group;
  /** Radius used for collisions and for attaching energy lines. */
  radius: number;
  setLook: (look: Look) => void;
  update: (s: GridState, dt: number, time: number) => void;
}

export function buildGridPanel(groundY: number): GridPanel {
  const group = new THREE.Group();
  group.position.y = groundY;

  const canvas = document.createElement('canvas');
  // Drawn in a 1024-wide layout, at double resolution so it stays crisp up close.
  const W = 1024, H = Math.round(1024 * (FACE_H / FACE_W)), RES = 2;
  canvas.width = W * RES;
  canvas.height = H * RES;
  const g = canvas.getContext('2d')!;
  g.scale(RES, RES);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  // Mostly self-lit, so sunlight does not wash it out.
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex, color: '#8c8c8c', roughness: 0.9, envMapIntensity: 0.5,
    emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.42,
  });
  crispTexture(faceMat);

  // distance from centre to the middle of each face
  const apothem = FACE_W / (2 * Math.tan(Math.PI / SIDES)) + 0.04;

  for (let i = 0; i < SIDES; i++) {
    const a = (i / SIDES) * Math.PI * 2 + FACE_OFFSET + Math.PI;
    const side = new THREE.Group();
    side.rotation.y = a;
    group.add(side);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(FACE_W, FACE_H), faceMat);
    face.position.set(0, FACE_Y, -apothem - 0.001);
    face.rotation.y = Math.PI;
    side.add(face);
  }
  // The tower itself: stone base, timber column, frames, shingle roof, weather vane.
  let vane: THREE.Object3D | null = null, lamp: THREE.MeshStandardMaterial | null = null;
  loadModel(towerUrl).then((m) => {
    m.root.rotation.y = FACE_OFFSET;
    group.add(m.root);
    vane = m.node('vane');
    lamp = m.materials.lamp;
    lamp.emissive.set('#ffd9a0');
  }).catch((e) => console.error('Could not load the tower', e));
  const sh = contactShadow(4.2, 4.2, 0.45);
  sh.position.y = 0.015;
  group.add(sh);

  // Smoothed values so the needles move like real instruments.
  let hz = 50, v = 230, acc = 0;

  // Face layout, made to be read from a distance: a big Hz meter, a coloured
  // status bar, production and consumption in big digits, a smaller V meter.
  // Heavy letters and no glow: thin or soft text turns fuzzy far away.
  const FONT = '"Segoe UI", Roboto, Arial, sans-serif';
  const INK = '#171b1f';
  const text = (str: string, x: number, y: number, px: number, color = INK, maxW = Infinity) => {
    g.font = `800 ${px}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = color;
    const w = g.measureText(str).width;
    g.save();
    g.translate(x, y);
    if (w > maxW) g.scale(maxW / w, maxW / w);
    g.fillText(str, 0, 0);
    g.restore();
  };
  let drawn = '';
  let look: Look = 'mw';

  /** First levels: only a big needle and words, no numbers. */
  const drawSimple = (s: GridState) => {
    const ok = inBalance(s), low = s.frequencyHz < 50;
    const key = ['simple', hz.toFixed(2), ok, low].join();
    if (key === drawn) return;
    drawn = key;
    g.fillStyle = '#f7f4ec';
    g.fillRect(0, 0, W, H);
    drawGauge(g, { cx: W / 2, cy: 318, r: 278, value: hz, min: 47.6, max: 52.4, nominal: 50, unit: '', okBand: NEEDLE_OK_HZ, simple: true, k: 2 });
    text(t.lamps.little, 130, 560, 58, INK, 220);
    text(t.lamps.much, W - 130, 560, 58, INK, 220);
    g.fillStyle = ok ? '#1f9d4d' : low ? '#ffcf2e' : '#f08a24';
    g.beginPath(); g.roundRect(40, 640, W - 80, 156, 24); g.fill();
    text(ok ? t.lamps.balanced : low ? t.lamps.tooLittle : t.lamps.tooMuch, W / 2, 722, 118, ok ? '#ffffff' : INK, W - 150);
    tex.needsUpdate = true;
  };

  const draw = (s: GridState, time: number) => {
    const ok = s.balanced;
    const blink = !ok && Math.floor(time * 3) % 2 === 0;
    const over = s.productionMW > s.demandMW;
    // Drawing is only needed when something visible has changed.
    const key = [hz.toFixed(2), v.toFixed(1), ok, blink, over, s.productionMW.toFixed(1), s.demandMW.toFixed(1)].join();
    if (key === drawn) return;
    drawn = key;

    g.fillStyle = '#f7f4ec';
    g.fillRect(0, 0, W, H);
    text(t.gridSign.title, 285, 62, 66);

    // Big frequency meter on the left.
    drawGauge(g, { cx: 285, cy: 372, r: 236, value: hz, min: 47, max: 53, nominal: 50, unit: t.gridSign.hz, okBand: 0.1, k: 2 });
    text(`${fmt(hz, 2)} Hz`, 285, 720, 112);

    // Status bar, top right.
    const RX = 782, BW = 432;
    g.fillStyle = ok ? '#1f9d4d' : blink ? '#ffcf2e' : '#c99700';
    g.beginPath(); g.roundRect(RX - BW / 2, 30, BW, 116, 18); g.fill();
    text((ok ? t.panel.balanced : over ? t.panel.tooMuch : t.panel.tooLittle).toUpperCase(), RX, 91, 74, ok ? '#ffffff' : INK, BW - 36);

    // Production and consumption in big digits.
    const readout = (y: number, label: string, val: number, color: string) => {
      text(label, RX, y, 48, INK, BW);
      g.fillStyle = '#0b1310';
      g.beginPath(); g.roundRect(RX - BW / 2, y + 32, BW, 128, 12); g.fill();
      text(fmt(val), RX - 52, y + 99, 116, color);
      text('MW', RX + 150, y + 108, 56, color);
    };
    readout(196, t.gridSign.production, s.productionMW, '#6dff9a');
    readout(406, t.gridSign.consumption, s.demandMW, '#ffb84f');

    // Smaller voltage meter, bottom right.
    drawGauge(g, { cx: RX - 128, cy: 712, r: 84, value: v, min: 200, max: 260, nominal: 230, unit: '', okBand: 0.8, labels: false, k: 1 });
    text(`${fmt(v, 0)} V`, RX + 88, 716, 92, INK, 240);
    tex.needsUpdate = true;
  };

  return {
    group,
    radius: apothem + 0.35,
    setLook: (l) => { look = l; drawn = ''; },
    update: (s, dt, time) => {
      if (vane) vane.rotation.y = 0.7 + Math.sin(time * 0.31) * 0.3 + Math.sin(time * 1.3) * 0.05;
      if (lamp) lamp.emissiveIntensity = 0.4 + (1 - daylight.value) * 3;
      // needles follow with a little lag, like a real moving-coil meter
      const k = Math.min(1, dt * 6);
      hz += (s.frequencyHz - hz) * k;
      v += (s.voltageV - v) * k;
      acc += dt;
      if (acc > 1 / 20) {
        acc = 0;
        if (look === 'lamps') drawSimple(s);
        else draw(s, time);
      }
    },
  };
}
