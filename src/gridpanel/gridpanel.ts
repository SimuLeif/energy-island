// The control tower in the middle of the park: a tall four-sided sign with the same
// instruments on every side, so it can be read from anywhere in the park.
// Analog needles point straight up at 50 Hz and 230 V.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GridState } from '../sim/grid';
import { fmt, t } from '../i18n/sv';
import { contactShadow } from '../scene/world';
import { drawGauge, Needle } from './gauge';
import { inBalance, NEEDLE_OK_HZ } from '../missions/runner';
import type { Look } from '../missions/types';
import { crispTexture } from '../scene/render';
import { daylight } from '../scene/shared';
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

  // Laid out 1024 units wide and drawn at double resolution, so it stays crisp up close.
  const W = 1024, H = Math.round(1024 * (FACE_H / FACE_W)), RES = 2, M = FACE_W / W;

  // distance from centre to the middle of each face
  const apothem = FACE_W / (2 * Math.tan(Math.PI / SIDES)) + 0.04;
  const faces = Array.from({ length: SIDES }, (_, i) => {
    const side = new THREE.Group(), face = new THREE.Group();
    side.rotation.y = (i / SIDES) * Math.PI * 2 + FACE_OFFSET + Math.PI;
    face.position.set(0, FACE_Y, -apothem - 0.001);
    face.rotation.y = Math.PI;
    side.add(face);
    group.add(side);
    return face;
  });
  group.updateMatrixWorld(true);
  const toGroup = group.matrixWorld.clone().invert();

  /**
   * A rectangle of the sign with its own picture, shown on all four faces.
   * Only small patches are redrawn while playing: sending the whole sign to the
   * graphics card at every change made the game stutter.
   */
  const patch = (x: number, y: number, w: number, h: number, lift: number) => {
    const canvas = document.createElement('canvas');
    canvas.width = w * RES;
    canvas.height = h * RES;
    const g = canvas.getContext('2d')!;
    g.scale(RES, RES);
    g.translate(-x, -y);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 16;
    // Mostly self-lit, so sunlight does not wash it out.
    const mat = new THREE.MeshStandardMaterial({
      map: tex, color: '#8c8c8c', roughness: 0.9, envMapIntensity: 0.5,
      emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.42,
      polygonOffset: lift > 0, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    crispTexture(mat);
    const quads = faces.map((f) => new THREE.PlaneGeometry(w * M, h * M)
      .translate((x + w / 2 - W / 2) * M, (H / 2 - y - h / 2) * M, lift)
      .applyMatrix4(toGroup.clone().multiply(f.matrixWorld)));
    const mesh = new THREE.Mesh(mergeGeometries(quads)!, mat);
    group.add(mesh);
    let drawn = '', at = -1e9;
    return {
      mesh,
      /** Redraw when the key changes, a few times a second at most. */
      draw: (key: string, fn: (g: CanvasRenderingContext2D) => void) => {
        const now = performance.now();
        if (key === drawn || now - at < 160) return;
        drawn = key;
        at = now;
        g.fillStyle = '#f7f4ec';
        g.fillRect(x, y, w, h);
        fn(g);
        tex.needsUpdate = true;
      },
    };
  };

  const needleMat = new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  const needle = (x: number, y: number, r: number, min: number, max: number, nominal: number, width: number) => faces.map((f) => {
    const n = new Needle(r * M, min, max, nominal, width, needleMat);
    n.mesh.position.set((x - W / 2) * M, (H / 2 - y) * M, 0.012);
    f.add(n.mesh);
    return n;
  });

  // The tower itself: stone base, timber column, frames, shingle roof, weather vane.
  let vane: THREE.Object3D | null = null, lamp: THREE.MeshStandardMaterial | null = null;
  loadModel(towerUrl, ['vane']).then((m) => {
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
  let hz = 50, v = 230;

  // Face layout, made to be read from a distance: a big Hz meter, a coloured
  // status bar, production and consumption in big digits, a smaller V meter.
  // Heavy letters and no glow: thin or soft text turns fuzzy far away.
  const FONT = '"Segoe UI", Roboto, Arial, sans-serif';
  const INK = '#171b1f';
  const text = (g: CanvasRenderingContext2D, str: string, x: number, y: number, px: number, color = INK, maxW = Infinity) => {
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
  let look: Look = 'mw';
  const RX = 782, BW = 432; // middle and width of the right-hand column

  // First levels: only a big needle and words, no numbers.
  const simpleBoard = patch(0, 0, W, H, 0), simpleStatus = patch(36, 636, W - 72, 164, 0.006);
  simpleBoard.draw('once', (g) => {
    drawGauge(g, { cx: W / 2, cy: 318, r: 278, min: 47.6, max: 52.4, nominal: 50, unit: '', okBand: NEEDLE_OK_HZ, simple: true, k: 2 });
    text(g, t.lamps.little, 130, 560, 58, INK, 220);
    text(g, t.lamps.much, W - 130, 560, 58, INK, 220);
  });
  const simpleNeedle = needle(W / 2, 318, 278, 47.6, 52.4, 50, 0.075);
  const drawSimple = (s: GridState) => {
    const ok = inBalance(s), low = s.frequencyHz < 50;
    simpleStatus.draw([ok, low].join(), (g) => {
      g.fillStyle = ok ? '#1f9d4d' : low ? '#ffcf2e' : '#f08a24';
      g.beginPath(); g.roundRect(40, 640, W - 80, 156, 24); g.fill();
      text(g, ok ? t.lamps.balanced : low ? t.lamps.tooLittle : t.lamps.tooMuch, W / 2, 722, 118, ok ? '#ffffff' : INK, W - 150);
    });
  };

  // Later levels: a Hz meter, a status bar, production and consumption, and a small V meter.
  const board = patch(0, 0, W, H, 0);
  board.draw('once', (g) => {
    text(g, t.gridSign.title, 285, 62, 66);
    drawGauge(g, { cx: 285, cy: 372, r: 236, min: 47, max: 53, nominal: 50, unit: t.gridSign.hz, okBand: 0.1, k: 2 });
    text(g, t.gridSign.production, RX, 196, 48, INK, BW);
    text(g, t.gridSign.consumption, RX, 406, 48, INK, BW);
    drawGauge(g, { cx: RX - 128, cy: 712, r: 84, min: 200, max: 260, nominal: 230, unit: '', okBand: 0.8, labels: false, k: 1 });
  });
  const hzNeedle = needle(285, 372, 236, 47, 53, 50, 0.06), vNeedle = needle(RX - 128, 712, 84, 200, 260, 230, 0.06);
  const status = patch(RX - BW / 2 - 4, 26, BW + 8, 124, 0.006), hzText = patch(45, 656, 480, 128, 0.006);
  const made = patch(RX - BW / 2 - 4, 224, BW + 8, 136, 0.006), used = patch(RX - BW / 2 - 4, 434, BW + 8, 136, 0.006);
  const vText = patch(RX - 32, 656, 240, 120, 0.006);
  const draw = (s: GridState, time: number) => {
    const ok = s.balanced;
    const blink = !ok && Math.floor(time * 3) % 2 === 0;
    const over = s.productionMW > s.demandMW;
    status.draw([ok, blink, over].join(), (g) => {
      g.fillStyle = ok ? '#1f9d4d' : blink ? '#ffcf2e' : '#c99700';
      g.beginPath(); g.roundRect(RX - BW / 2, 30, BW, 116, 18); g.fill();
      text(g, (ok ? t.panel.balanced : over ? t.panel.tooMuch : t.panel.tooLittle).toUpperCase(), RX, 91, 74, ok ? '#ffffff' : INK, BW - 36);
    });
    const hzStr = `${fmt(hz, 2)} Hz`, vStr = `${fmt(v, 0)} V`;
    hzText.draw(hzStr, (g) => text(g, hzStr, 285, 720, 112));
    vText.draw(vStr, (g) => text(g, vStr, RX + 88, 716, 92, INK, 236));
    const readout = (p: typeof made, y: number, val: number, color: string) => p.draw(fmt(val), (g) => {
      g.fillStyle = '#0b1310';
      g.beginPath(); g.roundRect(RX - BW / 2, y + 32, BW, 128, 12); g.fill();
      text(g, fmt(val), RX - 52, y + 99, 116, color);
      text(g, 'MW', RX + 150, y + 108, 56, color);
    });
    readout(made, 196, s.productionMW, '#6dff9a');
    readout(used, 406, s.demandMW, '#ffb84f');
  };

  const setLook = (l: Look) => {
    look = l;
    const simple = l === 'lamps';
    for (const o of [simpleBoard, simpleStatus, ...simpleNeedle]) o.mesh.visible = simple;
    for (const o of [board, status, hzText, made, used, vText, ...hzNeedle, ...vNeedle]) o.mesh.visible = !simple;
  };
  setLook('mw');

  return {
    group,
    radius: apothem + 0.35,
    setLook,
    update: (s, dt, time) => {
      if (vane) vane.rotation.y = 0.7 + Math.sin(time * 0.31) * 0.3 + Math.sin(time * 1.3) * 0.05;
      if (lamp) lamp.emissiveIntensity = 0.4 + (1 - daylight.value) * 3;
      // needles follow with a little lag, like a real moving-coil meter
      const k = Math.min(1, dt * 6);
      hz += (s.frequencyHz - hz) * k;
      v += (s.voltageV - v) * k;
      needleMat.color.setScalar(0.5 + 0.4 * daylight.value);
      if (look === 'lamps') {
        for (const n of simpleNeedle) n.set(hz);
        drawSimple(s);
      } else {
        for (const n of hzNeedle) n.set(hz);
        for (const n of vNeedle) n.set(v);
        draw(s, time);
      }
    },
  };
}
