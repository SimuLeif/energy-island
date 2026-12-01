// Where the Drift page gets its numbers from.
//
// Today: SimulatedSource plays back one simulated day (5-minute steps).
// Later: an MqttSource can implement the same DataSource interface with live
// values from the lab (for example via MQTT over WebSocket), and the page
// will work without other changes.

/** One moment in the lab's microgrid. Powers in kW. */
export interface LabSnapshot {
  /** Hour of day, 0..24. */
  h: number;
  solar: number;
  wind: number;
  diesel: number;
  /** + import from the grid, - export. */
  grid: number;
  /** + discharging into the bus, - charging. */
  battery: number;
  /** Battery state of charge, %. */
  soc: number;
  heatpump: number;
  loadbank: number;
  electrolyzer: number;
  fuelcell: number;
  /** + fuel cell into the bus, - electrolyser from the bus. */
  hydrogen: number;
  /** Total consumption incl. electrolyser. */
  demand: number;
  frequency: number;
  /** Phase-to-phase voltage, V. */
  voltage: number;
  /** Heat pump coefficient of performance. */
  cop: number;
}

export interface DataSource {
  /** True for real measurements, false for simulated playback. */
  readonly live: boolean;
  /** Snapshots so far today (for charts and daily totals). */
  history(): LabSnapshot[];
  /** The latest snapshot. */
  current(): LabSnapshot;
  /** Called whenever new data is available. Returns an unsubscribe function. */
  subscribe(cb: () => void): () => void;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const gauss = (x: number, c: number, w: number) => Math.exp(-0.5 * ((x - c) / w) ** 2);

/**
 * One simulated day in 5-minute steps (288 steps), based on the previous
 * website's data but with a clear priority order that is worth teaching:
 *   surplus:  battery charges -> electrolyser makes hydrogen -> export
 *   shortage: battery discharges -> fuel cell (evening) -> diesel (only during
 *             the big load test) -> import
 * The day is simulated twice and the second run is kept, so the battery's
 * state of charge at midnight matches where the day starts (no jump).
 */
export function simulateDay(): LabSnapshot[] {
  const N = 288;
  const BATTERY_KWH = 55, CHARGE_MAX = 12, DISCHARGE_MAX = 16, SOC_MIN = 20, SOC_MAX = 92;
  const ELECTROLYZER_MAX = 7, ELECTROLYZER_MIN = 1.5, FUELCELL_MAX = 3.5;
  let soc = 60;
  let out: LabSnapshot[] = [];
  for (let run = 0; run < 2; run++) {
    out = [];
    for (let i = 0; i < N; i++) {
      const h = i / 12;
      const solar = Math.max(0, 29 * Math.sin((Math.PI * (h - 5.7)) / 13.5)) * (0.86 + 0.1 * Math.sin(i * 0.19));
      const wind = clamp(9 + 5 * Math.sin(i * 0.061 + 1.3) + 3.2 * Math.sin(i * 0.17), 1.2, 18);
      const heatpump = 6.5 + 2.6 * gauss(h, 6.8, 2.1) + 1.7 * gauss(h, 20.5, 2.6);
      const loadbank = (h >= 9 && h < 11 ? 20 : 0) + (h >= 13.25 && h < 15.5 ? 40 : 0) + (h >= 18 && h < 18.7 ? 20 : 0);
      const base = 4.2 + 2.2 * gauss(h, 8, 2.4) + 3.1 * gauss(h, 17, 3.1);
      let rest = heatpump + loadbank + base - solar - wind; // + shortage, - surplus
      let battery = 0, electrolyzer = 0, fuelcell = 0, diesel = 0;
      const stepH = 5 / 60;
      if (rest < 0) {
        // Surplus: charge the battery first ...
        const room = ((SOC_MAX - soc) / 100) * BATTERY_KWH / stepH / 0.94;
        battery = -Math.min(-rest, CHARGE_MAX, Math.max(0, room));
        rest -= battery;
        // ... then make hydrogen with what is left.
        if (-rest >= ELECTROLYZER_MIN) electrolyzer = Math.min(-rest, ELECTROLYZER_MAX);
        rest += electrolyzer;
      } else {
        // Shortage: the battery first, down to its reserve ...
        const avail = ((soc - SOC_MIN) / 100) * BATTERY_KWH / stepH / 1.04;
        battery = Math.min(rest, DISCHARGE_MAX, Math.max(0, avail));
        rest -= battery;
        // ... the fuel cell in the evening ...
        if (h >= 17 && h < 22 && rest > 0.5) fuelcell = Math.min(rest, FUELCELL_MAX);
        rest -= fuelcell;
        // ... and diesel only during the big load test.
        if (h >= 13.25 && h < 15.5 && rest > 8) diesel = Math.min(26, rest - 4);
        rest -= diesel;
      }
      soc = clamp(soc - ((battery * stepH) / BATTERY_KWH) * 100 * (battery >= 0 ? 1.04 : 0.94), 0, 100);
      const grid = rest; // whatever is left is imported (+) or exported (-)
      const demand = heatpump + loadbank + base + electrolyzer;
      const hydrogen = fuelcell > 0 ? fuelcell : -electrolyzer;
      const frequency = 50 + 0.018 * Math.sin(i * 0.23) - (loadbank > 20 ? 0.012 : 0);
      const voltage = 400 + 1.6 * Math.sin(i * 0.13 + 0.8) - grid * 0.025;
      const cop = 3.15 + 0.15 * Math.sin(i / 30);
      out.push({ h, solar, wind, diesel, grid, battery, soc, heatpump, loadbank, electrolyzer, fuelcell, hydrogen, demand, frequency, voltage, cop });
    }
  }
  return out;
}

/** Plays back the simulated day, with play/pause, speed and seeking. */
export class SimulatedSource implements DataSource {
  readonly live = false;
  readonly day = simulateDay();
  index = 96; // 08:00
  playing = true;
  /** 5-minute steps per second. */
  speed = 4;
  private subs = new Set<() => void>();

  constructor() {
    setInterval(() => {
      if (!this.playing) return;
      this.index = (this.index + this.speed) % this.day.length;
      this.emit();
    }, 1000);
  }
  history(): LabSnapshot[] { return this.day.slice(0, this.index + 1); }
  current(): LabSnapshot { return this.day[this.index]; }
  subscribe(cb: () => void): () => void { this.subs.add(cb); return () => this.subs.delete(cb); }
  seek(i: number): void { this.index = clamp(Math.round(i), 0, this.day.length - 1); this.emit(); }
  private emit(): void { this.subs.forEach((f) => f()); }
}

/** kWh from 5-minute kW samples. */
export function energyKWh(list: LabSnapshot[], get: (d: LabSnapshot) => number): number {
  return list.reduce((s, d) => s + get(d), 0) * (5 / 60);
}
