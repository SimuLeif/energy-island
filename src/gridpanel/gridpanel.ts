// The central grid panel: a free-standing four-sided sign with the same
// instruments on every side, so it can be read from anywhere in the park.
// Analog needles point straight up at 50 Hz and 230 V.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { GridState } from '../sim/grid';
import { fmt, t } from '../i18n/sv';
import { MAT } from '../scene/materials';
import { contactShadow } from '../scene/world';

const FACE_W = 1.5, FACE_H = 0.95, FACE_Y = 1.45;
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
  const faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.12 });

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
    const frameT = 0.07;
    const fr = (w: number, h: number, x: number, y: number) => {
      const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.07, 2, 0.015), MAT.wood);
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
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, FACE_Y - FACE_H / 2, 16), MAT.woodDark);
  post.position.y = (FACE_Y - FACE_H / 2) / 2;
  post.castShadow = true;
  group.add(post);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 0.12, 24), MAT.concrete);
  foot.position.y = 0.06;
  foot.receiveShadow = true;
  group.add(foot);
  const sh = contactShadow(2.6, 2.6, 0.45);
  sh.position.y = 0.015;
  group.add(sh);

  // Smoothed values so the needles move like real instruments.
  let hz = 50, v = 230, acc = 0;

  const draw = (s: GridState, time: number) => {
    const W = canvas.width, H = canvas.height;
    g.fillStyle = '#f3efe4';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#4a4f55';
    g.font = '700 46px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(t.gridSign.title, W / 2, 44);

    const gauge = (cx: number, cy: number, r: number, val: number, min: number, max: number, nominal: number, unit: string, okBand: number) => {
      // dial
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(cx, cy, r + 10, 0, Math.PI * 2); g.fill();
      g.lineWidth = 6; g.strokeStyle = '#3d4248'; g.stroke();
      const span = Math.PI * 0.75; // ±135°
      const ang = (x: number) => -Math.PI / 2 + ((x - nominal) / (max - min)) * 2 * span;
      // green band around nominal
      g.lineWidth = 16;
      g.strokeStyle = '#7cc47f';
      g.beginPath(); g.arc(cx, cy, r - 14, ang(nominal - okBand), ang(nominal + okBand)); g.stroke();
      g.strokeStyle = '#e2a24f';
      g.beginPath(); g.arc(cx, cy, r - 14, ang(min), ang(nominal - okBand * 6)); g.stroke();
      g.beginPath(); g.arc(cx, cy, r - 14, ang(nominal + okBand * 6), ang(max)); g.stroke();
      // ticks and labels
      g.strokeStyle = '#2b2f33';
      g.fillStyle = '#2b2f33';
      g.font = '600 26px system-ui, sans-serif';
      const steps = 6;
      for (let i = 0; i <= steps * 2; i++) {
        const x = min + ((max - min) * i) / (steps * 2);
        const a = ang(x);
        const major = i % 2 === 0;
        g.lineWidth = major ? 4 : 2;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * (r - (major ? 34 : 26)), cy + Math.sin(a) * (r - (major ? 34 : 26)));
        g.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
        g.stroke();
        if (major) g.fillText(String(Math.round(x)), cx + Math.cos(a) * (r - 60), cy + Math.sin(a) * (r - 60));
      }
      g.font = '700 34px system-ui, sans-serif';
      g.fillText(unit, cx, cy + r * 0.45);
      // needle
      const a = ang(Math.min(max, Math.max(min, val)));
      g.strokeStyle = '#c8322a';
      g.lineWidth = 7;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(cx - Math.cos(a) * 20, cy - Math.sin(a) * 20);
      g.lineTo(cx + Math.cos(a) * (r - 18), cy + Math.sin(a) * (r - 18));
      g.stroke();
      g.fillStyle = '#2b2f33';
      g.beginPath(); g.arc(cx, cy, 14, 0, Math.PI * 2); g.fill();
    };

    const r = 150;
    gauge(250, 270, r, hz, 47, 53, 50, t.gridSign.hz, 0.1);
    gauge(W - 250, 270, r, v, 200, 260, 230, t.gridSign.volt, 0.8);
    // precise values under the gauges
    g.font = '700 40px "Courier New", ui-monospace, monospace';
    g.fillStyle = '#2b2f33';
    g.fillText(`${fmt(hz, 2)} Hz`, 250, 470);
    g.fillText(`${fmt(v, 0)} V`, W - 250, 470);

    // balance lamp
    const ok = s.balanced;
    const blink = !ok && Math.floor(time * 3) % 2 === 0;
    g.fillStyle = ok ? '#3fcf5f' : blink ? '#ffd23a' : '#8a7a2a';
    g.beginPath(); g.arc(W / 2, 220, 34, 0, Math.PI * 2); g.fill();
    g.lineWidth = 5; g.strokeStyle = '#3d4248'; g.stroke();
    g.fillStyle = '#2b2f33';
    g.font = '700 26px system-ui, sans-serif';
    g.fillText(ok ? t.panel.balanced.toUpperCase() : (s.productionMW > s.demandMW ? t.panel.tooMuch : t.panel.tooLittle).toUpperCase(), W / 2, 286);

    // digital readouts
    const readout = (x: number, label: string, val: number, color: string) => {
      g.fillStyle = '#4a4f55';
      g.font = '700 26px system-ui, sans-serif';
      g.fillText(label, x, 528);
      g.fillStyle = '#0b1310';
      g.fillRect(x - 170, 548, 340, 82);
      g.fillStyle = color;
      g.shadowColor = color; g.shadowBlur = 12;
      g.font = '700 58px "Courier New", ui-monospace, monospace';
      g.fillText(`${fmt(val)} MW`, x, 592);
      g.shadowBlur = 0;
    };
    readout(W * 0.27, t.gridSign.production, s.productionMW, '#6dff9a');
    readout(W * 0.73, t.gridSign.consumption, s.demandMW, '#ffb04a');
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
