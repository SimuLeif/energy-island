// Energy Island – entry point. Wires the simulation, the 3D scene, the player
// and the game panel together.

import * as THREE from 'three';
import { mountNav } from './site/nav';
import './style.css';

mountNav();
import { createGrid, DEFAULT_SETTINGS, setSetpoint, setTurbine, step, type GridState, type GridSettings } from './sim/grid';
import { H2_CAPACITY_MWH, STATIONS, type SliderId, type StationId } from './sim/stations';
import { LEVELS } from './missions/levels';
import { LevelRunner } from './missions/runner';
import type { Level } from './missions/types';
import { buildWorld, heightAt } from './scene/world';
import { PLACEMENTS, PLAYER_START } from './scene/layout';
import { buildStation, type StationView } from './stations/station';
import { SIGN_POS, type Interactable } from './stations/base';
import { buildGridPanel } from './gridpanel/gridpanel';
import { buildFlows } from './scene/flows';
import { buildPicture } from './scene/render';
import { AutoQuality, LEVELS as DRAW_LEVELS, type DrawLevel } from './scene/autoquality';
import { shadows } from './scene/shared';
import { Player } from './scene/player';
import { GamePanel, overlayOpen, showDone, showGuess, showIntro, type Quality } from './ui/panel';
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
renderer.shadowMap.autoUpdate = false; // redrawn only when something changed, see frame()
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
const flows = buildFlows(anchors, 1.4);
scene.add(flows.group);

let interactables: THREE.Object3D[] = [];

// ------------------------------------------------------------------ player
const player = new Player(camera, renderer.domElement, [
  ...[...stations.values()].flatMap((s) => s.obstacles),
  { x: 0, z: 0, r: gridPanel.radius },
]);
player.place(PLAYER_START.x, PLAYER_START.z, PLAYER_START.yaw);

// ------------------------------------------------------------------ game state
const DKEY = 'energy-island.done';
const done = new Set<string>((() => {
  try { return JSON.parse(localStorage.getItem(DKEY) ?? '[]') as string[]; } catch { return []; }
})());

let level: Level = LEVELS[0];
let grid: GridState = createGrid();
let runner = new LevelRunner(level);
let settings: GridSettings = DEFAULT_SETTINGS;
let doneShown = false;
let doneFor = 0; // seconds since the level was completed

/** Start (or restart) a level. */
function loadLevel(id: string) {
  level = LEVELS.find((l) => l.id === id) ?? LEVELS[0];
  settings = { ...DEFAULT_SETTINGS, balanceToleranceMW: level.toleranceMW };
  grid = createGrid();
  level.setup(grid);
  runner = new LevelRunner(level);
  doneShown = false;
  doneFor = 0;
  grabbing = null;
  // let the needle settle, so the level starts in a steady state
  for (let i = 0; i < 200; i++) step(grid, 1 / SIM_HZ, settings);
  for (const [sid, v] of stations) v.setLook(level.look, level.unlocked.includes(sid));
  interactables = [...stations.values()].flatMap((v) => v.interactables);
  gridPanel.setLook(level.look);
  world.setLight(level.light, true);
  panel.setLevel(level, done);
  player.place(PLAYER_START.x, PLAYER_START.z, PLAYER_START.yaw);
}

function openLevel(id: string) {
  loadLevel(id);
  document.exitPointerLock();
  showIntro(level, () => player.lock(), true);
}

// ------------------------------------------------------------------ quality
const QKEY = 'energy-island.quality';
let quality: Quality = (() => {
  try { return (localStorage.getItem(QKEY) as Quality) || 'auto'; } catch { return 'auto'; }
})();
let auto = new AutoQuality();
const drawLevel = (): DrawLevel =>
  quality === 'fast' ? DRAW_LEVELS[DRAW_LEVELS.length - 1] : quality === 'sharp' ? DRAW_LEVELS[0] : auto.level;

function applyQuality() {
  picture.setEffects(drawLevel().effects);
  world.setDensity(drawLevel().grass);
  renderer.shadowMap.enabled = quality !== 'fast';
  shadows.dirty = true;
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

const panel = new GamePanel(LEVELS, {
  onLevel: openLevel,
  onIntro: () => { document.exitPointerLock(); showIntro(level, () => player.lock(), false); },
  onRestart: () => openLevel(level.id),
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
  next?.view.setHover(true, info?.index);
  hovered = next;
}

const snap = (mw: number) => Math.round(mw * 2) / 2;

renderer.domElement.addEventListener('mousedown', (e) => {
  if (overlayOpen()) return;
  if (!player.locked) { player.lock(); return; }
  if (e.button !== 0 || !hovered) return;
  const { info, view: sv, point } = hovered;
  if (info.role === 'switch' && info.index !== undefined) {
    setTurbine(grid, info.index, !grid.turbines[info.index]);
    return;
  }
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

let tipText = '', helpText = '';
function updateHud() {
  const locked = player.locked;
  crosshair.style.display = locked ? '' : 'none';
  const active = grabbing ? stations.get(grabbing.id)! : hovered?.view;
  crosshair.classList.toggle('hot', !!active);
  // the story steps aside while you use a control
  document.getElementById('story')!.classList.toggle('aside', locked && !!active);
  if (locked && active) {
    const id = active.id;
    let line: string;
    const turbine = hovered?.info.index;
    if (id === 'wind') {
      line = turbine === undefined ? `<b>${t.stations.wind}</b>`
        : `<b>${t.wind.turbine} ${turbine + 1}</b> · ${grid.turbines[turbine] ? t.wind.running : t.wind.stopped}`;
    } else if (level.look === 'lamps') {
      line = `<b>${t.stations[id]}</b>`;
    } else if (id === 'battery') {
      line = `<b>${t.stations.battery}</b> · ${fmt(grid.battery.socMWh)} / 40 MWh`;
    } else {
      const min = STATIONS[id].minMW;
      line = min !== undefined
        ? `<b>${t.stations[id]}</b> · ${grid.setpoint[id] > 0 ? '+' : ''}${fmt(grid.setpoint[id])} MW (${fmt(min, 0)} … +${STATIONS[id].maxMW}) · ${t.hydrogen.tank} ${fmt(grid.hydrogen.tankMWh, 0)} / ${H2_CAPACITY_MWH} MWh`
        : `<b>${t.stations[id]}</b> · ${fmt(grid.setpoint[id])} / ${STATIONS[id].maxMW} MW`;
    }
    if (line !== tipText) tip.innerHTML = tipText = line;
    tip.style.display = 'block';
  } else tip.style.display = 'none';

  let h: string = locked ? t.help.locked : t.help.unlocked;
  if (grabbing) h = t.help.grabbing;
  else if (hovered) h = hovered.info.index !== undefined ? t.help.hoverTurbine : hovered.info.role === 'switch' ? t.help.hoverBattery : level.look === 'lamps' ? t.help.hoverLamps : t.help.hoverSlider;
  if (message && performance.now() < message.until) h = message.text;
  if (h !== helpText) help.textContent = helpText = h;
}

// ------------------------------------------------------------------ pointer to the station in question
const marker = new THREE.Mesh(
  new THREE.ConeGeometry(0.15, 0.3, 24).rotateX(Math.PI),
  new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#3f97ff', emissiveIntensity: 1.6, roughness: 0.5 }),
);
marker.visible = false;
scene.add(marker);

function updateMarker() {
  const target = runner.phase === 'play' ? runner.step?.target : undefined;
  marker.visible = false;
  if (!target) return;
  const p = stations.get(target)!.group.localToWorld(new THREE.Vector3(SIGN_POS.x, 0, SIGN_POS.z));
  // no need to point when you are already there
  if (Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < 2.2) return;
  marker.visible = true;
  marker.position.set(p.x, p.y + 2.05 + Math.sin(time * 3) * 0.09, p.z);
}

// ------------------------------------------------------------------ main loop
const clock = new THREE.Clock();
let simAcc = 0, time = 0;
// once every model is here, get everything ready so nothing stutters later
THREE.DefaultLoadingManager.onLoad = () => setTimeout(picture.warmUp, 50);

function frame() {
  const dt = Math.min(0.1, clock.getDelta());
  time += dt;

  simAcc += dt;
  while (simAcc >= 1 / SIM_HZ) {
    simAcc -= 1 / SIM_HZ;
    step(grid, 1 / SIM_HZ, settings);
    // the story waits while a sheet is open
    if (!overlayOpen()) runner.update(grid, 1 / SIM_HZ);
  }
  if (runner.phase === 'ask' && !overlayOpen()) {
    grabbing = null;
    document.exitPointerLock();
    showGuess(runner.step!.question!, (i) => { runner.answer(i); player.lock(); });
  }
  if (runner.phase === 'play' && runner.step?.light) world.setLight(runner.step.light);
  if (runner.completed) doneFor += dt;
  // a moment to look at the result before the sheet comes
  if (doneFor > 2.5 && !doneShown) {
    doneShown = true;
    grabbing = null;
    done.add(level.id);
    try { localStorage.setItem(DKEY, JSON.stringify([...done])); } catch { /* ignore */ }
    panel.setLevel(level, done);
    document.exitPointerLock();
    const next = LEVELS[LEVELS.indexOf(level) + 1];
    showDone(level, next, () => openLevel(level.id), () => openLevel(next.id));
  }

  player.update(dt);
  pick();
  for (const s of stations.values()) s.update(grid, dt, time);
  gridPanel.update(grid, dt, time);
  flows.update(grid, time);
  world.update(time, camera);
  panel.update(grid, runner);
  updateMarker();
  updateHud();

  // nothing that casts a shadow moves, so they only change with the sun
  if (shadows.dirty) {
    shadows.dirty = false;
    renderer.shadowMap.needsUpdate = true;
  }
  picture.render();

  if (quality === 'auto' && !document.hidden && auto.update(dt)) {
    picture.setEffects(drawLevel().effects);
    world.setDensity(drawLevel().grass);
    resize();
  }
  panel.showSharpness(drawLevel().share);
  requestAnimationFrame(frame);
}

resize();
openLevel((LEVELS.find((l) => l.steps.length && !done.has(l.id)) ?? LEVELS[0]).id);
requestAnimationFrame(frame);

// Handle for automated tests (Playwright) and curious developers.
(window as unknown as { __game: unknown }).__game = {
  get grid() { return grid; },
  get runner() { return runner; },
  open: openLevel,
  setTurbine: (i: number, on: boolean) => setTurbine(grid, i, on),
  answer: (i: number) => runner.answer(i),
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
  /** Stand at a station and put the crosshair on its n-th control. */
  aimAt: (id: StationId, n = 0) => {
    const sv = stations.get(id)!;
    const stand = sv.group.localToWorld(new THREE.Vector3(SIGN_POS.x, 0, SIGN_POS.z + 0.6));
    const to = sv.interactables[n].getWorldPosition(new THREE.Vector3());
    const dx = to.x - stand.x, dz = to.z - stand.z;
    player.place(stand.x, stand.z, Math.atan2(-dx, -dz));
    player.pitch = Math.atan2(to.y - heightAt(stand.x, stand.z) - 1.65, Math.hypot(dx, dz));
  },
  /** Let the game time run ahead (for tests on slow machines). */
  skip: (seconds: number) => {
    for (let i = 0; i < seconds * SIM_HZ; i++) {
      step(grid, 1 / SIM_HZ, settings);
      if (!overlayOpen()) runner.update(grid, 1 / SIM_HZ);
    }
  },
  /** Stand in front of a station's control sign, looking in toward the tower. */
  standAt: (id: StationId, back = 0.7, pitch = -0.35) => {
    const sv = stations.get(id)!;
    const p = sv.group.localToWorld(new THREE.Vector3(SIGN_POS.x, 0, SIGN_POS.z + back));
    player.place(p.x, p.z, sv.group.rotation.y);
    player.pitch = pitch;
  },
};
