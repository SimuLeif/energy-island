// The control tower in the middle of the park: a tall four-sided sign with the same
// instruments on every side, so it can be read from anywhere in the park.
// Analog needles point straight up at 50 Hz and 230 V.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { GridState } from '../sim/grid';
import { fmt, t } from '../i18n/sv';
import { MAT } from '../scene/materials';
import { contactShadow } from '../scene/world';
import { drawGauge } from './gauge';

// Big and high enough to read from the stations (8-9 m away) above the models.
const FACE_W = 2.6, FACE_H = 2.1, FACE_Y = 2.85;
const SIDES = 4;
// Faces point diagonally (45°, 135°, ...), so each side faces two of the eight stations.
const FACE_OFFSET = Math.PI / SIDES;

export interface GridPanel {
  group: THREE.Group;
  /** Radius used for collisions and for attaching energy lines. */
  radius: number;
  update: (s: GridState, dt: number, time: number) => void;
}

export function buildGridPanel(groundY: number): GridPanel {
  const group = new THREE.Group();
  group.position.y = groundY;

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round(1024 * (FACE_H / FACE_W));
  const g = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const faceMat = new THREE.MeshStandardMaterial({ map: tex, color: '#8c8c8c', roughness: 0.9, envMapIntensity: 0.5, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.32 }) // mostly self-lit, so sunlight does not wash it out;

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
    // wooden frame
    const frameT = 0.1;
    const fr = (w: number, h: number, x: number, y: number) => {
      const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.1, 2, 0.02), MAT.wood);
      m.position.set(x, y, -apothem + 0.02);
      m.castShadow = true;
      side.add(m);
    };
    fr(FACE_W + frameT * 2, frameT, 0, FACE_Y + FACE_H / 2 + frameT / 2);
    fr(FACE_W + frameT * 2, frameT, 0, FACE_Y - FACE_H / 2 - frameT / 2);
    fr(frameT, FACE_H, -FACE_W / 2 - frameT / 2, FACE_Y);
    fr(frameT, FACE_H, FACE_W / 2 + frameT / 2, FACE_Y);
  }
  // body behind the faces (a prism whose flat sides line up with the faces)
  const corner = (inner: number) => inner / Math.cos(Math.PI / SIDES);
  const prismTurn = FACE_OFFSET - Math.PI / SIDES; // CylinderGeometry already has faces between its vertices
  const body = new THREE.Mesh(new THREE.CylinderGeometry(corner(apothem - 0.04), corner(apothem - 0.04), FACE_H + 0.1, SIDES, 1), MAT.woodDark);
  body.rotation.y = prismTurn;
  body.position.y = FACE_Y;
  group.add(body);
  // roof cap
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, corner(apothem + 0.1), 0.3, SIDES, 1), MAT.roofGray);
  cap.rotation.y = prismTurn;
  cap.position.y = FACE_Y + FACE_H / 2 + 0.22;
  cap.castShadow = true;
  group.add(cap);
  // centre post and stone foot
  const post = new THREE.Mesh(new RoundedBoxGeometry(0.6, FACE_Y - FACE_H / 2, 0.6, 2, 0.04), MAT.woodDark);
  post.rotation.y = Math.PI / 4;
  post.position.y = (FACE_Y - FACE_H / 2) / 2;
  post.castShadow = true;
  group.add(post);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, 0.14, 32), MAT.concrete);
  foot.position.y = 0.07;
  foot.receiveShadow = true;
  group.add(foot);
  const sh = contactShadow(4.2, 4.2, 0.45);
  sh.position.y = 0.015;
  group.add(sh);

  // Smoothed values so the needles move like real instruments.
  let hz = 50, v = 230, acc = 0;

  // Face layout, made to be read from a distance: one big Hz meter, the
  // balance lamp, production and consumption in big digits, a smaller V meter.
  const draw = (s: GridState, time: number) => {
    const W = canvas.width, H = canvas.height;
    g.fillStyle = '#f3efe4';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#4a4f55';
    g.font = '800 64px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(t.gridSign.title, W / 2, 56);

    // Big frequency meter on the left.
    drawGauge(g, { cx: 300, cy: 400, r: 250, value: hz, min: 47, max: 53, nominal: 50, unit: t.gridSign.hz, okBand: 0.1, k: 1.6 });
    g.fillStyle = '#2b2f33';
    g.font = '700 70px "Courier New", ui-monospace, monospace';
    g.fillText(`${fmt(hz, 2)} Hz`, 300, 730);

    // Balance lamp, top right.
    const RX = 790;
    const ok = s.balanced;
    const blink = !ok && Math.floor(time * 3) % 2 === 0;
    g.fillStyle = ok ? '#3fcf5f' : blink ? '#ffd23a' : '#8a7a2a';
    g.beginPath(); g.arc(RX - 150, 170, 52, 0, Math.PI * 2); g.fill();
    g.lineWidth = 7; g.strokeStyle = '#3d4248'; g.stroke();
    g.fillStyle = '#2b2f33';
    g.font = '800 44px system-ui, sans-serif';
    g.textAlign = 'left';
    const status = (ok ? t.panel.balanced : (s.productionMW > s.demandMW ? t.panel.tooMuch : t.panel.tooLittle)).toUpperCase();
    const maxW = W - 24 - (RX - 82), tw = g.measureText(status).width;
    g.save();
    g.translate(RX - 82, 172);
    if (tw > maxW) g.scale(maxW / tw, 1);
    g.fillText(status, 0, 0);
    g.restore();
    g.textAlign = 'center';

    // Production and consumption in big digits.
    const readout = (y: number, label: string, val: number, color: string) => {
      g.fillStyle = '#4a4f55';
      g.font = '700 36px system-ui, sans-serif';
      g.fillText(label, RX, y);
      g.fillStyle = '#0b1310';
      g.fillRect(RX - 200, y + 26, 400, 100);
      g.fillStyle = color;
      g.shadowColor = color; g.shadowBlur = 14;
      g.font = '700 76px "Courier New", ui-monospace, monospace';
      g.fillText(`${fmt(val)}`, RX - 30, y + 78);
      g.font = '700 40px system-ui, sans-serif';
      g.fillText('MW', RX + 150, y + 82);
      g.shadowBlur = 0;
    };
    readout(270, t.gridSign.production, s.productionMW, '#6dff9a');
    readout(440, t.gridSign.consumption, s.demandMW, '#ffb04a');

    // Smaller voltage meter, bottom right.
    drawGauge(g, { cx: RX - 70, cy: 720, r: 92, value: v, min: 200, max: 260, nominal: 230, unit: t.gridSign.volt, okBand: 0.8, labels: false, k: 0.7 });
    g.fillStyle = '#2b2f33';
    g.font = '700 54px "Courier New", ui-monospace, monospace';
    g.textAlign = 'left';
    g.fillText(`${fmt(v, 0)} V`, RX + 40, 724);
    g.textAlign = 'center';
    tex.needsUpdate = true;
  };

  return {
    group,
    radius: apothem + 0.35,
    update: (s, dt, time) => {
      // needles follow with a little lag, like a real moving-coil meter
      const k = Math.min(1, dt * 6);
      hz += (s.frequencyHz - hz) * k;
      v += (s.voltageV - v) * k;
      acc += dt;
      if (acc > 1 / 20) {
        acc = 0;
        draw(s, time);
      }
    },
  };
}
