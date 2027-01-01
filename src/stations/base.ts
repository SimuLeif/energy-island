// Shared parts of every station: the small control sign (a sloped panel on two
// posts) with the slider and the MW display, plus the name plate.
//
// The model stands directly on the ground. The sign stands beside it on the
// outer side, facing outward (+Z), so the player looks in toward the grid
// panel ("control tower") while using it. Blender models can later replace
// the model without changing any of this.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MAT } from '../scene/materials';
import { drawGauge, Needle } from '../gridpanel/gauge';
import { mergeParts } from './glb';
import { NEEDLE_OK_HZ } from '../missions/runner';
import type { Look } from '../missions/types';

export const PANEL = {
  width: 1.24,
  depth: 0.34,
  tilt: 0.7, // radians, tilted toward the player
  height: 1.0, // centre height above the ground
};
/** Slider track along the panel's local X. */
export const TRACK = { x0: -0.55, x1: 0.1 };

/** Models are built at table-model size and scaled up to stand on the ground. */
export const MODEL_SCALE = 1.8;
/** Where the model sits and where the sign stands, in station-local metres. */
export const MODEL_OFFSET_Z = -0.3;
export const SIGN_POS = { x: 0.95, z: 0.75 };

export interface Interactable {
  stationId: string;
  role: 'handle' | 'track' | 'switch';
  /** Which turbine, for the wind station's buttons. */
  index?: number;
}

function rounded(w: number, h: number, d: number, r = 0.03, mat: THREE.Material = MAT.offWhite) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export { rounded };

/** A small canvas-backed texture for displays and labels. */
export class CanvasDisplay {
  canvas = document.createElement('canvas');
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  private last = '';
  private drawnAt = -1e9;
  /** w and h are the layout size; it is drawn at double resolution to stay crisp. */
  constructor(private w: number, private h: number) {
    this.canvas.width = w * 2;
    this.canvas.height = h * 2;
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.scale(2, 2);
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
  }
  /** Redraw only when the key changes, and at most a few times a second: every
   *  redraw has to be sent to the graphics card. */
  draw(key: string, fn: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
    const now = performance.now();
    if (key === this.last || now - this.drawnAt < 160) return;
    this.last = key;
    this.drawnAt = now;
    fn(this.ctx, this.w, this.h);
    this.texture.needsUpdate = true;
  }
}

export interface Base {
  /** The control sign (posts, panel, name plate). */
  group: THREE.Group;
  /** Group that holds the panel parts; its local X runs along the slider. */
  panel: THREE.Group;
  display: CanvasDisplay;
  /** Move the small frequency meter on the sign (call every frame). */
  updateMeter: (hz: number, dt: number) => void;
  /** Numbers on the meter ('mw') or only colours ('lamps'). */
  setLook: (look: Look) => void;
}

export function buildBase(name: string): Base {
  const group = new THREE.Group();
  const body: THREE.Mesh[] = []; // everything that never changes, merged at the end
  const panelBottom = PANEL.height - Math.sin(PANEL.tilt) * PANEL.depth / 2;

  // Two posts with small concrete feet.
  for (const x of [-0.45, 0.45]) {
    const post = rounded(0.07, panelBottom, 0.07, 0.015, MAT.darkSteel);
    post.position.set(x, panelBottom / 2, -0.02);
    const foot = rounded(0.2, 0.06, 0.2, 0.02, MAT.concrete);
    foot.position.set(x, 0.03, -0.02);
    group.add(post, foot);
    body.push(post, foot);
  }

  // Name plate between the posts, facing the player.
  const plate = new CanvasDisplay(512, 96);
  plate.draw(name, (g, W, H) => {
    g.fillStyle = '#e4e0d6';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#3f454b';
    g.font = '700 56px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(name.toUpperCase(), W / 2, H / 2 + 3);
  });
  const plateBoard = rounded(0.98, 0.2, 0.03, 0.01, MAT.offWhite);
  plateBoard.position.set(0, panelBottom - 0.2, -0.02);
  group.add(plateBoard);
  body.push(plateBoard);
  const plateMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.17),
    new THREE.MeshStandardMaterial({ map: plate.texture, roughness: 0.9 }));
  plateMesh.position.set(0, panelBottom - 0.2, 0.0);
  group.add(plateMesh);

  // The sloped control panel on top of the posts.
  const panel = new THREE.Group();
  panel.position.set(0, PANEL.height, 0);
  panel.rotation.x = PANEL.tilt;
  group.add(panel);
  const top = rounded(PANEL.width, 0.04, PANEL.depth, 0.015, MAT.controlPanel);
  panel.add(top);
  body.push(top);

  // MW display on the right side of the panel.
  const display = new CanvasDisplay(512, 200);
  const dispMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.4, 0.156).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: display.texture, toneMapped: false }),
  );
  dispMesh.position.set(0.36, 0.022, 0);
  panel.add(dispMesh);

  // Small analog frequency meter on an arm above the left post, like the
  // meters next to the stations on the physical table model.
  const MX = -0.45, MY = PANEL.height + 0.42, R = 0.13;
  const arm = rounded(0.05, MY - panelBottom, 0.05, 0.01, MAT.darkSteel);
  arm.position.set(MX, panelBottom + (MY - panelBottom) / 2, -0.12);
  group.add(arm);
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 32).rotateX(Math.PI / 2), MAT.controlPanel);
  housing.position.set(MX, MY, -0.12);
  housing.rotation.x = -0.15;
  group.add(housing);
  body.push(arm, housing);
  const face = new THREE.Mesh(new THREE.CircleGeometry(R, 40), dialMaterial('mw'));
  face.position.set(MX, MY, -0.12);
  face.rotation.x = -0.15;
  face.translateZ(0.032);
  group.add(face);
  const needles: Record<Look, Needle> = { mw: new Needle(R * 0.84, 47, 53, 50, 0.055), lamps: new Needle(R * 0.89, 47.6, 52.4, 50, 0.07) };
  for (const n of Object.values(needles)) {
    n.mesh.position.z = 0.003;
    face.add(n.mesh);
  }
  mergeParts(group, body);

  let hzShown = 50;
  let look: Look = 'mw';
  const setLook = (l: Look) => {
    look = l;
    face.material = dialMaterial(l);
    needles.mw.mesh.visible = l === 'mw';
    needles.lamps.mesh.visible = l === 'lamps';
  };
  setLook('mw');
  return {
    group, panel, display, setLook,
    updateMeter: (hz, dt) => {
      hzShown += (hz - hzShown) * Math.min(1, dt * 6);
      needles[look].set(hzShown);
    },
  };
}

/** The dial behind the needle: drawn once per look and shared by all eight signs. */
const dials: Partial<Record<Look, THREE.MeshBasicMaterial>> = {};
function dialMaterial(look: Look): THREE.MeshBasicMaterial {
  return dials[look] ??= (() => {
    const d = new CanvasDisplay(256, 256);
    d.draw(look, (g, W, H) => {
      g.fillStyle = '#3b4652';
      g.fillRect(0, 0, W, H);
      if (look === 'lamps') drawGauge(g, { cx: W / 2, cy: H / 2, r: 114, min: 47.6, max: 52.4, nominal: 50, unit: '', okBand: NEEDLE_OK_HZ, simple: true, k: 0.8 });
      else drawGauge(g, { cx: W / 2, cy: H / 2, r: 108, min: 47, max: 53, nominal: 50, unit: 'Hz', okBand: 0.1, k: 0.7 });
    });
    return new THREE.MeshBasicMaterial({ map: d.texture, toneMapped: false });
  })();
}

/** Slider track and handle on a base's panel. Returns a setter for the value 0..1. */
export function buildSlider(base: Base, stationId: string, zeroFrac = 0) {
  const len = TRACK.x1 - TRACK.x0;
  const parts = new THREE.Group(); // everything, so the slider can be hidden
  base.panel.add(parts);
  const track = new THREE.Mesh(new RoundedBoxGeometry(len + 0.08, 0.02, 0.07, 2, 0.008), MAT.track);
  track.position.set((TRACK.x0 + TRACK.x1) / 2, 0.022, 0.02);
  track.userData.interact = { stationId, role: 'track' } satisfies Interactable;
  parts.add(track);

  // Tick marks every 10 % (thin light lines), as one piece.
  const ticks = mergeGeometries(Array.from({ length: 11 }, (_, i) => {
    const isZero = zeroFrac > 0 && Math.abs(i / 10 - zeroFrac) < 1e-6;
    return new THREE.BoxGeometry(isZero ? 0.012 : 0.005, 0.002, isZero ? 0.07 : i % 5 === 0 ? 0.05 : 0.03)
      .translate(TRACK.x0 + (len * i) / 10, 0.022, -0.07);
  }))!;
  parts.add(new THREE.Mesh(ticks, new THREE.MeshBasicMaterial({ color: '#c3ccd5' })));

  // Lit fill along the track (LED-like), shows the set point.
  const fill = new THREE.Mesh(new THREE.BoxGeometry(1, 0.004, 0.022),
    new THREE.MeshBasicMaterial({ color: '#59c3ff', toneMapped: false }));
  fill.position.set(TRACK.x0, 0.034, 0.02);
  parts.add(fill);

  const handleMat = MAT.handle.clone();
  handleMat.emissive = new THREE.Color('#5aa8ff');
  handleMat.emissiveIntensity = 0;
  const handle = new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.07, 0.13, 3, 0.02), handleMat);
  handle.position.set(TRACK.x0, 0.06, 0.02);
  handle.userData.interact = { stationId, role: 'handle' } satisfies Interactable;
  parts.add(handle);
  // a grip line on the handle
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.004, 0.1), new THREE.MeshBasicMaterial({ color: '#d8e8ff' }));
  grip.position.y = 0.037;
  handle.add(grip);

  return {
    parts,
    track,
    handle,
    handleMat,
    /** Set the handle to 0..1; the lit fill runs from the zero point to the handle. */
    set(frac: number, color?: string) {
      const x = TRACK.x0 + len * frac;
      handle.position.x = x;
      const a = Math.min(frac, zeroFrac), b = Math.max(frac, zeroFrac);
      fill.scale.x = Math.max(0.0001, len * (b - a));
      fill.position.x = TRACK.x0 + len * (a + b) / 2;
      if (color) (fill.material as THREE.MeshBasicMaterial).color.set(color);
    },
    /** Convert a world point on the track to 0..1. */
    fracFromWorld(p: THREE.Vector3) {
      const local = base.panel.worldToLocal(p.clone());
      return THREE.MathUtils.clamp((local.x - TRACK.x0) / len, 0, 1);
    },
  };
}

/** Draw a seven-segment-style MW readout. */
export function drawReadout(
  g: CanvasRenderingContext2D, W: number, H: number,
  main: string, unit: string, sub?: string, subColor = '#ffd84a', mainColor = '#6dff9a',
) {
  g.fillStyle = '#07100c';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#1d2b25';
  g.lineWidth = 8;
  g.strokeRect(4, 4, W - 8, H - 8);
  g.textBaseline = 'alphabetic';
  g.textAlign = 'right';
  g.font = '800 100px "Segoe UI", Roboto, Arial, sans-serif';
  g.fillStyle = mainColor;
  g.fillText(main, W - 120, sub ? 112 : 132);
  g.font = '700 46px system-ui, sans-serif';
  g.fillText(unit, W - 22, sub ? 112 : 132);
  if (sub) {
    g.fillStyle = subColor;
    g.font = '700 40px system-ui, sans-serif';
    g.textAlign = 'center';
    const tw = g.measureText(sub).width, maxW = W - 40;
    g.save();
    g.translate(W / 2, 170);
    if (tw > maxW) g.scale(maxW / tw, 1);
    g.fillText(sub, 0, 0);
    g.restore();
  }
}

/** Ten lamps in a row, like on the physical table model: how hard the station works. */
export function drawLamps(
  g: CanvasRenderingContext2D, W: number, H: number,
  title: string, share: number, color: string, missingShare = 0, blink = false,
) {
  g.fillStyle = '#07100c';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#e8efe9';
  g.font = '800 50px "Segoe UI", Roboto, Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(title, W / 2, 48);
  const n = 10, w = 40, gap = 8, x0 = (W - n * w - (n - 1) * gap) / 2;
  for (let i = 0; i < n; i++) {
    // a lamp can be partly lit, so small changes show
    const lit = Math.min(1, Math.max(0, share * n - i));
    const missing = Math.min(1, Math.max(0, (share + missingShare) * n - i));
    g.fillStyle = '#26312c';
    g.beginPath(); g.roundRect(x0 + i * (w + gap), 92, w, 82, 10); g.fill();
    if (missing > lit) { g.globalAlpha = missing * (blink ? 1 : 0.3); g.fillStyle = '#ffe23a'; g.fill(); }
    if (lit > 0) { g.globalAlpha = 0.25 + 0.75 * lit; g.fillStyle = color; g.fill(); }
    g.globalAlpha = 1;
  }
}

/** Dark display with a short text, for stations that are not used yet. */
export function drawOff(g: CanvasRenderingContext2D, W: number, H: number, text: string) {
  g.fillStyle = '#0c1210';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#5d6963';
  g.font = '700 46px "Segoe UI", Roboto, Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, W / 2, H / 2);
}

/** Big round buttons with a number and a lamp, one per wind turbine. */
export function buildTurbineButtons(base: Base, count: number) {
  const parts = new THREE.Group();
  base.panel.add(parts);
  const len = TRACK.x1 - TRACK.x0;
  const buttons = Array.from({ length: count }, (_, i) => {
    const x = TRACK.x0 + len * (i + 0.5) / count;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.088, 0.02, 32), MAT.track);
    ring.position.set(x, 0.026, 0.03);
    const mat = MAT.handle.clone();
    mat.emissive = new THREE.Color('#5aa8ff');
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.066, 0.04, 32), mat);
    cap.position.set(x, 0.045, 0.03);
    const label = new CanvasDisplay(96, 96);
    label.draw('n', (g, W, H) => {
      g.fillStyle = '#2f7de1';
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#ffffff';
      g.font = '800 72px "Segoe UI", Roboto, Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(i + 1), W / 2, H / 2 + 5);
    });
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.05, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: label.texture }));
    face.position.y = 0.021;
    cap.add(face);
    const lampMat = new THREE.MeshBasicMaterial({ color: '#33403a', toneMapped: false });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.017, 16, 10), lampMat);
    lamp.position.set(x, 0.03, -0.115);
    for (const m of [ring, cap]) m.userData.interact = { stationId: 'wind', role: 'switch', index: i } satisfies Interactable;
    parts.add(ring, cap, lamp);
    return { ring, cap, mat, lampMat };
  });
  return {
    parts,
    meshes: buttons.flatMap((b) => [b.cap, b.ring]),
    update(on: boolean[], hovered: number | null) {
      buttons.forEach((b, i) => {
        b.cap.position.y += ((on[i] ? 0.032 : 0.048) - b.cap.position.y) * 0.3;
        b.lampMat.color.set(on[i] ? '#4dff7a' : '#33403a');
        b.mat.emissiveIntensity = hovered === i ? 0.7 : 0;
      });
    },
  };
}
