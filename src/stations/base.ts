// Shared parts of every station: the plinth (base), the sloped control panel
// on its front edge, the slider and the MW display.
//
// Local coordinates: the front (with the controls) faces +Z, toward the grid
// panel. The model sits on the plinth top, behind the control panel.
// Real Blender models can later replace the model part without changing this.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { MAT } from '../scene/materials';
import { PLINTH } from '../scene/layout';

export const PANEL = {
  width: 1.66,
  depth: 0.34,
  tilt: 0.5, // radians, tilted toward the player
};
/** Slider track along the panel's local X. */
export const TRACK = { x0: -0.74, x1: 0.2 };

/** Usable area on top of the plinth for the model (local X/Z ranges). */
export const MODEL_AREA = { x0: -0.85, x1: 0.85, z0: -0.6, z1: 0.22, y: PLINTH.h };

export interface Interactable {
  stationId: string;
  role: 'handle' | 'track' | 'switch';
}

function rounded(w: number, h: number, d: number, r = 0.03, mat: THREE.Material = MAT.plinth) {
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
  constructor(w: number, h: number) {
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
  }
  /** Redraw only when the key changes. */
  draw(key: string, fn: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
    if (key === this.last) return;
    this.last = key;
    fn(this.ctx, this.canvas.width, this.canvas.height);
    this.texture.needsUpdate = true;
  }
}

export interface Base {
  group: THREE.Group;
  /** Group that holds the panel parts; its local X runs along the slider. */
  panel: THREE.Group;
  display: CanvasDisplay;
  /** World-space-ready local point where energy lines attach (front centre, on the ground). */
  anchorLocal: THREE.Vector3;
}

export function buildBase(name: string): Base {
  const group = new THREE.Group();
  const { w, d, h } = PLINTH;

  // Plinth with a slightly darker foot.
  const foot = rounded(w + 0.08, 0.08, d + 0.08, 0.03, MAT.plinthDark);
  foot.position.y = 0.04;
  const body = rounded(w, h - 0.06, d, 0.05);
  body.position.y = 0.06 + (h - 0.06) / 2;
  group.add(foot, body);

  // Name plate on the front face.
  const plate = new CanvasDisplay(512, 96);
  plate.draw(name, (g, W, H) => {
    g.fillStyle = '#d0ccc2';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#4a4f55';
    g.font = '600 54px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(name.toUpperCase(), W / 2, H / 2 + 3);
  });
  const plateMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.17),
    new THREE.MeshStandardMaterial({ map: plate.texture, roughness: 0.9 }),
  );
  plateMesh.position.set(0, 0.3, d / 2 + 0.002);
  group.add(plateMesh);

  // Wedge under the sloped panel.
  const s = new THREE.Shape();
  const run = Math.cos(PANEL.tilt) * PANEL.depth;
  const rise = Math.sin(PANEL.tilt) * PANEL.depth;
  s.moveTo(0, 0);
  s.lineTo(-run, rise);
  s.lineTo(-run, 0);
  s.closePath();
  const wedgeGeo = new THREE.ExtrudeGeometry(s, { depth: PANEL.width, bevelEnabled: false });
  wedgeGeo.rotateY(-Math.PI / 2);
  wedgeGeo.translate(PANEL.width / 2, 0, 0);
  const wedge = new THREE.Mesh(wedgeGeo, MAT.plinth);
  // Low edge at the front (z=0), high edge at the back (z=-run).
  wedge.position.set(0, h, d / 2 - 0.02);
  wedge.castShadow = true;
  group.add(wedge);

  // The sloped control panel.
  const panel = new THREE.Group();
  panel.position.set(0, h + rise / 2 + 0.012, d / 2 - 0.02 - run / 2);
  panel.rotation.x = PANEL.tilt;
  group.add(panel);
  const top = rounded(PANEL.width, 0.03, PANEL.depth, 0.012, MAT.controlPanel);
  panel.add(top);

  // MW display on the right side of the panel.
  const display = new CanvasDisplay(512, 200);
  const dispMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.195).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: display.texture, toneMapped: false }),
  );
  dispMesh.position.set(0.5, 0.017, 0);
  panel.add(dispMesh);

  return { group, panel, display, anchorLocal: new THREE.Vector3(0, 0, d / 2 + 0.25) };
}

/** Slider track and handle on a base's panel. Returns a setter for the value 0..1. */
export function buildSlider(base: Base, stationId: string) {
  const len = TRACK.x1 - TRACK.x0;
  const track = new THREE.Mesh(new RoundedBoxGeometry(len + 0.08, 0.02, 0.07, 2, 0.008), MAT.track);
  track.position.set((TRACK.x0 + TRACK.x1) / 2, 0.018, 0.02);
  track.userData.interact = { stationId, role: 'track' } satisfies Interactable;
  base.panel.add(track);

  // Tick marks every 10 % (thin light lines).
  for (let i = 0; i <= 10; i++) {
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.002, i % 5 === 0 ? 0.05 : 0.03),
      new THREE.MeshBasicMaterial({ color: '#aeb8c2' }));
    tick.position.set(TRACK.x0 + (len * i) / 10, 0.018, -0.07);
    base.panel.add(tick);
  }

  // Lit fill along the track (LED-like), shows the set point.
  const fill = new THREE.Mesh(new THREE.BoxGeometry(1, 0.004, 0.022),
    new THREE.MeshBasicMaterial({ color: '#59c3ff', toneMapped: false }));
  fill.position.set(TRACK.x0, 0.03, 0.02);
  base.panel.add(fill);

  const handleMat = MAT.handle.clone();
  handleMat.emissive = new THREE.Color('#5aa8ff');
  handleMat.emissiveIntensity = 0;
  const handle = new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.07, 0.13, 3, 0.02), handleMat);
  handle.castShadow = true;
  handle.position.set(TRACK.x0, 0.055, 0.02);
  handle.userData.interact = { stationId, role: 'handle' } satisfies Interactable;
  base.panel.add(handle);
  // a grip line on the handle
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.004, 0.1), new THREE.MeshBasicMaterial({ color: '#d8e8ff' }));
  grip.position.y = 0.037;
  handle.add(grip);

  return {
    track,
    handle,
    handleMat,
    set(frac: number) {
      const x = TRACK.x0 + len * frac;
      handle.position.x = x;
      fill.scale.x = Math.max(0.0001, len * frac);
      fill.position.x = TRACK.x0 + (len * frac) / 2;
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
  g.font = '700 96px "Courier New", ui-monospace, monospace';
  g.shadowColor = mainColor;
  g.shadowBlur = 16;
  g.fillStyle = mainColor;
  g.fillText(main, W - 120, sub ? 112 : 132);
  g.font = '700 46px system-ui, sans-serif';
  g.fillText(unit, W - 22, sub ? 112 : 132);
  if (sub) {
    g.shadowColor = subColor;
    g.fillStyle = subColor;
    g.font = '700 40px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(sub, W / 2, 170);
  }
  g.shadowBlur = 0;
}
