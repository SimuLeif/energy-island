// Drift: the lab's microgrid right now (simulated data for the time being).
// Diagram with the AC bus in the middle, production to the left, storage and
// loads to the right, a detail panel, daily totals and a 24-hour chart.

import { mountNav, pageLink } from '../site/nav';
import { techById } from '../content/tech';
import { drawGauge } from '../gridpanel/gauge';
import { energyKWh, SimulatedSource, type DataSource, type LabSnapshot } from '../drift/source';
import './drift.css';

mountNav();

type AssetId = 'solar' | 'wind' | 'diesel' | 'grid' | 'battery' | 'heatpump' | 'loadbank' | 'hydrogen';

interface Asset {
  id: AssetId;
  tech: string;
  side: 'left' | 'right';
  /** Signed power in kW: + flows INTO the bus, - flows OUT of the bus. */
  toBus: (d: LabSnapshot) => number;
  /** Value shown on the card (kW). */
  value: (d: LabSnapshot) => number;
  signed?: boolean;
  state: (d: LabSnapshot, hist: LabSnapshot[]) => string;
  color: string;
}

const fmt = (v: number, dec = 1) => v.toLocaleString('sv-SE', { minimumFractionDigits: dec, maximumFractionDigits: dec });
const signed = (v: number, dec = 1) => `${v >= 0 ? '+' : '−'}${fmt(Math.abs(v), dec)}`;

const ASSETS: Asset[] = [
  { id: 'solar', tech: 'solceller', side: 'left', color: 'var(--solar)', toBus: (d) => d.solar, value: (d) => d.solar,
    state: (_d, h) => `${fmt(energyKWh(h, (x) => x.solar), 0)} kWh idag` },
  { id: 'wind', tech: 'vindkraft', side: 'left', color: 'var(--wind)', toBus: (d) => d.wind, value: (d) => d.wind,
    state: (_d, h) => `${fmt(energyKWh(h, (x) => x.wind), 0)} kWh idag` },
  { id: 'diesel', tech: 'diesel', side: 'left', color: 'var(--diesel)', toBus: (d) => d.diesel, value: (d) => d.diesel,
    state: (d) => (d.diesel > 0.2 ? 'I drift' : 'Standby') },
  { id: 'grid', tech: 'elnat', side: 'left', color: 'var(--grid)', toBus: (d) => d.grid, value: (d) => d.grid, signed: true,
    state: (_d, h) => { const n = energyKWh(h, (x) => x.grid); return `Netto idag ${signed(n, 0)} kWh`; } },
  { id: 'battery', tech: 'batteri', side: 'right', color: 'var(--battery)', toBus: (d) => d.battery, value: (d) => d.battery, signed: true,
    state: (d) => `${d.battery > 0.2 ? 'Urladdning' : d.battery < -0.2 ? 'Laddning' : 'Väntar'} · ${fmt(d.soc, 0)} %` },
  { id: 'heatpump', tech: 'varmepump', side: 'right', color: '#5fb0c9', toBus: (d) => -d.heatpump, value: (d) => d.heatpump,
    state: (d) => `COP ${fmt(d.cop)}` },
  { id: 'loadbank', tech: 'lastbank', side: 'right', color: 'var(--load)', toBus: (d) => -d.loadbank, value: (d) => d.loadbank,
    state: (d) => `${fmt(d.loadbank, 0)} kW inkopplat` },
  { id: 'hydrogen', tech: 'vatgas', side: 'right', color: 'var(--hydrogen)', toBus: (d) => d.hydrogen, value: (d) => d.hydrogen, signed: true,
    state: (d) => (d.electrolyzer > 0 ? 'Elektrolysör aktiv' : d.fuelcell > 0 ? 'Bränslecell aktiv' : 'Väntar') },
];

const source: DataSource = new SimulatedSource();
const sim = source instanceof SimulatedSource ? source : null;
let selected: AssetId = 'battery';

const root = document.getElementById('drift')!;
const card = (a: Asset) => {
  const t = techById(a.tech)!;
  return `<button class="asset ${a.side}" data-asset="${a.id}" style="--c:${a.color}">
    <span class="asset-badge">${t.icon}</span>
    <span class="asset-body"><span class="asset-name">${t.name}</span>
      <span class="asset-value"><b data-v></b> kW</span><span class="asset-state" data-s></span></span>
    <span class="flow" data-f></span>
  </button>`;
};

root.innerHTML = `
  <div class="page-head drift-head">
    <div>
      <div class="kicker">Drift</div>
      <h1>Labbets microgrid</h1>
      <p>Så flödar energin i energilabbet: produktion till vänster, lagring och förbrukning till höger, och växelströmsbussen i mitten. Klicka på en del för att se den över dygnet.</p>
    </div>
    <span class="chip ${source.live ? 'green' : 'orange'}">${source.live ? 'Live' : 'Simulerade data'}</span>
  </div>

  ${sim ? `<div class="card controls">
    <button class="btn" id="play" aria-label="Pausa">Ⅱ</button>
    <span class="clock" id="clock">08:00</span>
    <input type="range" id="time" min="0" max="${sim.day.length - 1}" value="${sim.index}" aria-label="Tid på dygnet" />
    <label class="speed">Hastighet
      <select id="speed"><option value="1">1×</option><option value="4" selected>4×</option><option value="12">12×</option></select>
    </label>
  </div>` : ''}

  <section class="grid-diagram">
    <div class="col">${ASSETS.filter((a) => a.side === 'left').map(card).join('')}</div>
    <div class="bus card">
      <div class="bus-title">AC-BUSS</div>
      <canvas id="hz" width="320" height="320" aria-label="Frekvens"></canvas>
      <div class="bus-values">
        <div><span>Frekvens</span><b id="hzv"></b></div>
        <div><span>Spänning</span><b id="vv"></b></div>
      </div>
      <div class="bus-status" id="status"></div>
    </div>
    <div class="col">${ASSETS.filter((a) => a.side === 'right').map(card).join('')}</div>
  </section>

  <section class="drift-row">
    <div class="card detail">
      <h2>Vald del</h2>
      <div class="detail-head"><span class="asset-badge" id="dBadge"></span><div><div class="detail-name" id="dName"></div><div class="detail-power"><b id="dPower"></b> kW</div></div></div>
      <p id="dText"></p>
      <svg id="spark" viewBox="0 0 300 80" preserveAspectRatio="none"><path class="spark-area"/><path class="spark-line"/><line class="spark-cursor" y1="0" y2="80"/></svg>
      <a id="dLink" class="more">Läs mer i Teknik →</a>
    </div>
    <div class="card totals">
      <h2>Idag</h2>
      <div class="kv"><span>Producerat</span><b id="tProd"></b></div>
      <div class="kv"><span>Förbrukat</span><b id="tCons"></b></div>
      <div class="kv"><span>CO₂ från diesel</span><b id="tCo2"></b></div>
      <div class="kv"><span>Batteri</span><b id="tSoc"></b></div>
      <div class="soc"><div id="socFill"></div></div>
      <p class="note">Labbet arbetar i kilowatt (kW). Energiön i <a href="${pageLink('spel')}">spelet</a> är ungefär tusen gånger större och arbetar i megawatt (MW).</p>
    </div>
  </section>

  <section class="card chart-card">
    <h2>Effektbalans under dygnet</h2>
    <div class="legend">
      <span style="--c:var(--solar)">Sol</span><span style="--c:var(--wind)">Vind</span><span style="--c:var(--diesel)">Diesel</span>
      <span style="--c:var(--battery)">Batteri</span><span style="--c:var(--hydrogen)">Bränslecell</span><span style="--c:var(--grid)">Nätimport</span>
      <span class="line" style="--c:var(--load)">Förbrukning</span>
    </div>
    <canvas id="chart"></canvas>
  </section>`;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

// ------------------------------------------------------------------ chart
const AREAS: { color: string; get: (d: LabSnapshot) => number }[] = [
  { color: '#e6c835', get: (d) => d.solar },
  { color: '#46b99a', get: (d) => d.wind },
  { color: '#d28b45', get: (d) => d.diesel },
  { color: '#a889e8', get: (d) => Math.max(0, d.battery) },
  { color: '#4fb3e6', get: (d) => Math.max(0, d.fuelcell) },
  { color: '#62a8ff', get: (d) => Math.max(0, d.grid) },
];

function drawChart(day: LabSnapshot[], cursor: number): void {
  const canvas = $<HTMLCanvasElement>('chart');
  const rect = canvas.getBoundingClientRect(), ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(rect.width * ratio);
  canvas.height = Math.round(rect.height * ratio);
  const c = canvas.getContext('2d')!;
  c.scale(ratio, ratio);
  const w = rect.width, h = rect.height, left = 40, right = 10, top = 10, bottom = 24;
  const N = day.length;
  const demand = day.map((d) => d.demand + Math.max(0, -d.battery));
  const stack = day.map((d) => AREAS.reduce((s, a) => s + a.get(d), 0));
  const max = Math.max(20, Math.ceil(Math.max(...stack, ...demand) / 20) * 20);
  const x = (i: number) => left + (i / (N - 1)) * (w - left - right);
  const y = (v: number) => h - bottom - (v / max) * (h - top - bottom);
  c.font = '11px system-ui, sans-serif';
  c.textAlign = 'right'; c.textBaseline = 'middle';
  for (let v = 0; v <= max; v += 20) {
    c.strokeStyle = 'rgba(120,140,150,.18)'; c.beginPath(); c.moveTo(left, y(v)); c.lineTo(w - right, y(v)); c.stroke();
    c.fillStyle = '#6b7c86'; c.fillText(String(v), left - 6, y(v));
  }
  c.textAlign = 'center'; c.textBaseline = 'top';
  for (let hh = 0; hh <= 24; hh += 6) c.fillText(`${String(hh).padStart(2, '0')}:00`, x((hh / 24) * (N - 1)), h - bottom + 6);
  c.textAlign = 'left'; c.fillText('kW', 4, 0);
  let base = new Array(N).fill(0);
  for (const a of AREAS) {
    const topV = day.map((d, i) => base[i] + a.get(d));
    c.beginPath();
    topV.forEach((v, i) => (i ? c.lineTo(x(i), y(v)) : c.moveTo(x(i), y(v))));
    for (let i = N - 1; i >= 0; i--) c.lineTo(x(i), y(base[i]));
    c.closePath(); c.fillStyle = a.color; c.globalAlpha = 0.85; c.fill(); c.globalAlpha = 1;
    base = topV;
  }
  c.beginPath();
  demand.forEach((v, i) => (i ? c.lineTo(x(i), y(v)) : c.moveTo(x(i), y(v))));
  c.strokeStyle = '#f36a72'; c.lineWidth = 2.4; c.stroke();
  // time cursor
  c.strokeStyle = '#26303a'; c.lineWidth = 1.5; c.setLineDash([4, 4]);
  c.beginPath(); c.moveTo(x(cursor), top); c.lineTo(x(cursor), h - bottom); c.stroke(); c.setLineDash([]);
}

function drawSpark(day: LabSnapshot[], cursor: number): void {
  const a = ASSETS.find((x) => x.id === selected)!;
  const vals = day.map(a.value);
  const min = Math.min(0, ...vals), max = Math.max(1, ...vals);
  const pts = vals.map((v, i) => `${i ? 'L' : 'M'}${((i / (vals.length - 1)) * 300).toFixed(1)},${(75 - ((v - min) / (max - min || 1)) * 70).toFixed(1)}`).join(' ');
  const svg = $<HTMLElement>('spark');
  svg.style.setProperty('--c', a.color);
  svg.querySelector('.spark-line')!.setAttribute('d', pts);
  svg.querySelector('.spark-area')!.setAttribute('d', `${pts} L300,80 L0,80 Z`);
  const cx = ((cursor / (vals.length - 1)) * 300).toFixed(1);
  const cur = svg.querySelector('.spark-cursor')!;
  cur.setAttribute('x1', cx); cur.setAttribute('x2', cx);
}

// ------------------------------------------------------------------ update
function update(): void {
  const d = source.current();
  const hist = source.history();
  const day = sim ? sim.day : hist;
  const cursor = sim ? sim.index : hist.length - 1;
  const hh = String(Math.floor(d.h)).padStart(2, '0'), mm = String(Math.round((d.h % 1) * 60)).padStart(2, '0');
  if (sim) {
    $('clock').textContent = `${hh}:${mm}`;
    $<HTMLInputElement>('time').value = String(sim.index);
  }
  for (const a of ASSETS) {
    const el = root.querySelector<HTMLElement>(`[data-asset="${a.id}"]`)!;
    const v = a.value(d);
    el.querySelector('[data-v]')!.textContent = a.signed ? signed(v) : fmt(v);
    el.querySelector('[data-s]')!.textContent = a.state(d, hist);
    const p = a.toBus(d);
    const f = el.querySelector<HTMLElement>('[data-f]')!;
    // Animate toward the bus for +, away from it for -.
    const towardRight = a.side === 'left' ? p >= 0 : p < 0;
    f.classList.toggle('idle', Math.abs(p) < 0.25);
    f.classList.toggle('rtl', !towardRight);
    f.style.animationDuration = `${Math.max(0.5, 2.1 - Math.abs(p) / 28)}s`;
    el.classList.toggle('selected', a.id === selected);
  }
  // bus
  const g = $<HTMLCanvasElement>('hz').getContext('2d')!;
  g.clearRect(0, 0, 320, 320);
  drawGauge(g, { cx: 160, cy: 160, r: 140, value: d.frequency, min: 49.7, max: 50.3, nominal: 50, unit: 'Hz', okBand: 0.1, k: 0.9, decimals: 1 });
  $('hzv').textContent = `${fmt(d.frequency, 2)} Hz`;
  $('vv').textContent = `${fmt(d.voltage, 0)} V`;
  const ok = Math.abs(d.frequency - 50) <= 0.1;
  $('status').innerHTML = `<span class="dot ${ok ? 'ok' : 'warn'}"></span>${ok ? 'Normal drift – nätet håller frekvensen' : 'Frekvensen avviker'}`;
  // detail
  const a = ASSETS.find((x) => x.id === selected)!;
  const t = techById(a.tech)!;
  const badge = $('dBadge');
  badge.innerHTML = t.icon;
  badge.style.setProperty('--c', a.color);
  $('dName').textContent = t.name;
  $('dPower').textContent = a.signed ? signed(a.value(d)) : fmt(a.value(d));
  $('dText').textContent = t.short;
  $<HTMLAnchorElement>('dLink').href = pageLink('teknik', t.id);
  drawSpark(day, cursor);
  // totals
  const prod = energyKWh(hist, (x) => x.solar + x.wind + x.diesel + x.fuelcell);
  $('tProd').textContent = `${fmt(prod, 0)} kWh`;
  $('tCons').textContent = `${fmt(energyKWh(hist, (x) => x.demand), 0)} kWh`;
  $('tCo2').textContent = `${fmt(energyKWh(hist, (x) => x.diesel) * 0.72, 0)} kg`;
  $('tSoc').textContent = `${fmt(d.soc, 0)} %`;
  $('socFill').style.width = `${d.soc}%`;
  drawChart(day, cursor);
}

root.querySelectorAll<HTMLElement>('[data-asset]').forEach((el) =>
  el.addEventListener('click', () => { selected = el.dataset.asset as AssetId; update(); }));
if (sim) {
  const play = $<HTMLButtonElement>('play');
  play.onclick = () => {
    sim.playing = !sim.playing;
    play.textContent = sim.playing ? 'Ⅱ' : '▶';
    play.setAttribute('aria-label', sim.playing ? 'Pausa' : 'Spela');
  };
  $<HTMLInputElement>('time').addEventListener('input', (e) => {
    sim.playing = false;
    play.textContent = '▶';
    sim.seek(+(e.target as HTMLInputElement).value);
  });
  $<HTMLSelectElement>('speed').addEventListener('change', (e) => (sim.speed = +(e.target as HTMLSelectElement).value));
}
source.subscribe(update);
addEventListener('resize', update);
update();
