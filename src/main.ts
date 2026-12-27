// Energy Island – entry point. Wires the simulation, the 3D scene, the player
// and the game panel together.

import * as THREE from 'three';
import { mountNav } from './site/nav';
import './style.css';

mountNav();
import { createGrid, setSetpoint, step, type GridState } from './sim/grid';
import { H2_CAPACITY_MWH, STATIONS, type SliderId, type StationId } from './sim/stations';
import { MISSIONS } from './missions/mission1';
import { MissionTracker } from './missions/tracker';
import { buildWorld, heightAt } from './scene/world';
import { PLACEMENTS, PLAYER_START } from './scene/layout';
import { buildStation, type StationView } from './stations/station';
import { SIGN_POS, type Interactable } from './stations/base';
import { buildGridPanel } from './gridpanel/gridpanel';
import { buildFlows } from './scene/flows';
import { buildPicture } from './scene/render';
import { AutoQuality, type DrawLevel } from './scene/autoquality';
import { Player } from './scene/player';
import { GamePanel, overlayOpen, showChapter, showComplete, type Quality } from './ui/panel';
import { fmt, t } from './i18n/sv';

const SIM_HZ = 20;
const REACH = 3.2; // metres the crosshair can reach
const DRAG_PX_FULL = 420; // mouse pixels for the full slider range

// ------------------------------------------------------------------ renderer
const view = document.getElementById('view')!;
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping; // keeps the palette's colours clean
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // redrawn every other frame, see frame()
view.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(68, 1, 0.05, 3000);
const world = buildWorld(scene, renderer);
const picture = buildPicture(renderer, scene, camera);

// ------------------------------------------------------------------ stations & panel
const stations = new Map<StationId, StationView>();
for (const p of PLACEMENTS) {
  const v = buildStation(p, heightAt(p.x, p.z));
  stations.set(p.id, v);
  scene.add(v.group);
}
const gridPanel = buildGridPanel(heightAt(0, 0));
scene.add(gridPanel.group);
const anchors = Object.fromEntries([...stations].map(([id, v]) => [id, v.anchor])) as Record<StationId, THREE.Vector3>;
const flows = buildFlows(anchors, gridPanel.radius);
scene.add(flows.group);

const interactables: THREE.Object3D[] = [...stations.values()].flatMap((s) => s.interactables);

// ------------------------------------------------------------------ player
const player = new Player(camera, renderer.domElement, [
  ...[...stations.values()].flatMap((s) => s.obstacles),
  { x: 0, z: 0, r: gridPanel.radius },
]);
player.place(PLAYER_START.x, PLAYER_START.z, PLAYER_START.yaw);

// ------------------------------------------------------------------ game state
const mission = MISSIONS[0];
let grid: GridState = createGrid();
mission.setup(grid);
let tracker = new MissionTracker(mission);
let completeShown = false;

function restart() {
  grid = createGrid();
  mission.setup(grid);
  tracker = new MissionTracker(mission);
  completeShown = false;
  player.place(PLAYER_START.x, PLAYER_START.z, PLAYER_START.yaw);
}

// ------------------------------------------------------------------ quality
const QKEY = 'energy-island.quality';
let quality: Quality = (() => {
  try { return (localStorage.getItem(QKEY) as Quality) || 'auto'; } catch { return 'auto'; }
})();
let auto = new AutoQuality();
const drawLevel = (): DrawLevel =>
  quality === 'fast' ? { share: 0.75, effects: 0 } : quality === 'sharp' ? { share: 1, effects: 2 } : auto.level;

function applyQuality() {
  picture.setEffects(drawLevel().effects);
  renderer.shadowMap.enabled = quality !== 'fast';
  scene.traverse((o) => { if ((o as THREE.Mesh).material) ((o as THREE.Mesh).material as THREE.Material).needsUpdate = true; });
  resize();
}

// The view's size in the screen's own pixels. Browsers can report it exactly;
// matching it one to one avoids a slight blur on screens zoomed to e.g. 125 %.
let exact: { w: number; h: number } | null = null;
function resize() {
  const dpr = window.devicePixelRatio || 1;
  const w = exact?.w ?? Math.round(view.clientWidth * dpr), h = exact?.h ?? Math.round(view.clientHeight * dpr);
  // above 2 pixels per point nobody sees the difference, but it costs a lot
  const share = drawLevel().share * Math.min(1, 2 / dpr);
  const bw = Math.max(1, Math.round(w * share)), bh = Math.max(1, Math.round(h * share));
  renderer.setPixelRatio(1);
  renderer.setSize(bw, bh, false);
  picture.resize(bw, bh);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
try {
  new ResizeObserver(([e]) => {
    const box = e.devicePixelContentBoxSize?.[0];
    // trust it only if it agrees with the ordinary measure (some setups report points, not pixels)
    const near = box && Math.abs(box.inlineSize - view.clientWidth * (window.devicePixelRatio || 1)) < 2;
    exact = near ? { w: box.inlineSize, h: box.blockSize } : null;
    resize();
  }).observe(renderer.domElement, { box: 'device-pixel-content-box' });
} catch { /* older browsers: resize() uses the rounded size */ }
addEventListener('resize', resize);

const panel = new GamePanel(mission, {
  onChapter: () => { document.exitPointerLock(); showChapter(mission, () => player.lock(), false); },
  onRestart: () => restart(),
  onQuality: () => {
    quality = quality === 'auto' ? 'fast' : quality === 'fast' ? 'sharp' : 'auto';
    try { localStorage.setItem(QKEY, quality); } catch { /* ignore */ }
    auto = new AutoQuality(); // choosing Auto again gives it a fresh try
    applyQuality();
    return quality;
  },
}, quality);
applyQuality();

// ------------------------------------------------------------------ interaction
const ray = new THREE.Raycaster();
ray.far = REACH;
const centre = new THREE.Vector2(0, 0);
let hovered: { view: StationView; info: Interactable; point: THREE.Vector3 } | null = null;
let grabbing: { id: SliderId; acc: number } | null = null;
let message: { text: string; until: number } | null = null;
const crosshair = document.getElementById('crosshair')!;
const tip = document.getElementById('tip')!;
const help = document.getElementById('help')!;

function pick() {
  ray.setFromCamera(centre, camera);
  const hit = ray.intersectObjects(interactables, false)[0];
  const info = hit?.object.userData.interact as Interactable | undefined;
  const next = info ? { view: stations.get(info.stationId as StationId)!, info, point: hit.point } : null;
  if (hovered?.view !== next?.view) hovered?.view.setHover(false);
  next?.view.setHover(true);
  hovered = next;
}

const snap = (mw: number) => Math.round(mw * 2) / 2;

renderer.domElement.addEventListener('mousedown', (e) => {
  if (overlayOpen()) return;
  if (!player.locked) { player.lock(); return; }
  if (e.button !== 0 || !hovered) return;
  const { info, view: sv, point } = hovered;
  if (info.role === 'switch') {
    grid.battery.connected = !grid.battery.connected;
    message = { text: grid.battery.connected ? t.help.batteryOn : t.help.batteryOff, until: performance.now() + 3500 };
    return;
  }
  const id = sv.id as SliderId;
  if (info.role === 'track' && sv.mwFromHit) setSetpoint(grid, id, sv.mwFromHit(point));
  grabbing = { id, acc: grid.setpoint[id] };
  player.lookEnabled = false;
});
addEventListener('mouseup', () => {
  grabbing = null;
  player.lookEnabled = true;
});
document.addEventListener('mousemove', (e) => {
  if (!grabbing || !player.locked) return;
  const spec = STATIONS[grabbing.id], min = spec.minMW ?? 0;
  grabbing.acc = THREE.MathUtils.clamp(grabbing.acc + (e.movementX / DRAG_PX_FULL) * (spec.maxMW - min), min, spec.maxMW);
  setSetpoint(grid, grabbing.id, snap(grabbing.acc));
});
renderer.domElement.addEventListener('wheel', (e) => {
  if (!player.locked || !hovered || hovered.info.role === 'switch') return;
  e.preventDefault();
  const id = hovered.view.id as SliderId;
  setSetpoint(grid, id, snap(grid.setpoint[id] + (e.deltaY < 0 ? 0.5 : -0.5)));
}, { passive: false });
document.addEventListener('pointerlockchange', () => {
  if (!player.locked) { grabbing = null; player.lookEnabled = true; }
});

function updateHud() {
  const locked = player.locked;
  crosshair.style.display = locked ? '' : 'none';
  const active = grabbing ? stations.get(grabbing.id)! : hovered?.view;
  crosshair.classList.toggle('hot', !!active);
  if (locked && active) {
    const id = active.id;
    let line: string;
    if (id === 'battery') {
      line = `<b>${t.stations.battery}</b> · ${fmt(grid.battery.socMWh)} / 40 MWh`;
    } else {
      const min = STATIONS[id].minMW;
      line = min !== undefined
        ? `<b>${t.stations[id]}</b> · ${grid.setpoint[id] > 0 ? '+' : ''}${fmt(grid.setpoint[id])} MW (${fmt(min, 0)} … +${STATIONS[id].maxMW}) · ${t.hydrogen.tank} ${fmt(grid.hydrogen.tankMWh, 0)} / ${H2_CAPACITY_MWH} MWh`
        : `<b>${t.stations[id]}</b> · ${fmt(grid.setpoint[id])} / ${STATIONS[id].maxMW} MW`;
    }
    tip.innerHTML = line;
    tip.style.display = 'block';
  } else tip.style.display = 'none';

  let h: string = locked ? t.help.locked : t.help.unlocked;
  if (grabbing) h = t.help.grabbing;
  else if (hovered) h = hovered.info.role === 'switch' ? t.help.hoverBattery : t.help.hoverSlider;
  if (message && performance.now() < message.until) h = message.text;
  help.textContent = h;
}

// ------------------------------------------------------------------ main loop
const clock = new THREE.Clock();
let simAcc = 0, time = 0, frameNo = 0;

function frame() {
  const dt = Math.min(0.1, clock.getDelta());
  time += dt;

  simAcc += dt;
  while (simAcc >= 1 / SIM_HZ) {
    simAcc -= 1 / SIM_HZ;
    step(grid, 1 / SIM_HZ);
    tracker.update(grid, 1 / SIM_HZ);
  }
  if (tracker.completed && !completeShown) {
    completeShown = true;
    grabbing = null;
    document.exitPointerLock();
    showComplete(() => { restart(); player.lock(); }, () => player.lock());
  }

  player.update(dt);
  pick();
  for (const s of stations.values()) s.update(grid, dt, time);
  gridPanel.update(grid, dt, time);
  flows.update(grid, time);
  world.update(time, camera);
  panel.update(grid, tracker);
  updateHud();

  if (frameNo++ % 2 === 0) renderer.shadowMap.needsUpdate = true;
  picture.render();

  if (quality === 'auto' && !document.hidden && auto.update(dt)) {
    picture.setEffects(drawLevel().effects);
    resize();
  }
  panel.showSharpness(drawLevel().share);
  requestAnimationFrame(frame);
}

resize();
showChapter(mission, () => player.lock(), true);
requestAnimationFrame(frame);

// Handle for automated tests (Playwright) and curious developers.
(window as unknown as { __game: unknown }).__game = {
  get grid() { return grid; },
  get tracker() { return tracker; },
  /** What one frame costs to draw. */
  cost: () => {
    renderer.info.autoReset = false;
    renderer.info.reset();
    picture.render();
    const { calls, triangles } = renderer.info.render;
    renderer.info.autoReset = true;
    return { calls, triangles, ...drawLevel() };
  },
  setSetpoint: (id: SliderId, mw: number) => setSetpoint(grid, id, mw),
  setBattery: (on: boolean) => { grid.battery.connected = on; },
  teleport: (x: number, z: number, yaw: number, pitch = -0.12) => { player.place(x, z, yaw); player.pitch = pitch; },
  /** Stand in front of a station's control sign, looking in toward the tower. */
  standAt: (id: StationId, back = 0.7, pitch = -0.35) => {
    const sv = stations.get(id)!;
    const p = sv.group.localToWorld(new THREE.Vector3(SIGN_POS.x, 0, SIGN_POS.z + back));
    player.place(p.x, p.z, sv.group.rotation.y);
    player.pitch = pitch;
  },
};
