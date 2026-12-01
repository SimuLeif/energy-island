// The electricity grid simulation.
//
// Pure TypeScript: no three.js, no DOM. It is advanced with fixed time steps
// by `step()` and is unit-tested in tests/grid.test.ts.
//
// Simplified physics (a teaching model, not a load-flow model):
//  - Production follows the set points (later missions may limit wind/solar by weather).
//  - Consumers ask for their set point ("demand"). If there is not enough
//    production, what exists is shared out and the rest is "undelivered".
//  - Frequency follows a simplified swing equation driven by the mismatch
//    between production and demand: too little production -> frequency falls,
//    too much -> it rises. Damping pulls it back toward 50 Hz.
//  - Voltage follows the same mismatch with a small first-order lag.
//  - The battery, when connected, works as an automatic buffer: it discharges
//    to cover a shortage and charges from a surplus (max 20 MW, 0-40 MWh).

import {
  BATTERY_CAPACITY_MWH,
  CONSUMERS,
  PRODUCERS,
  STATIONS,
  type ConsumerId,
  type ProducerId,
} from './stations';

export const NOMINAL_HZ = 50;
export const NOMINAL_V = 230;

export type AllocationPolicy = 'proportional' | 'hospitalFirst';

export interface GridSettings {
  /** Inertia constant H in seconds (bigger = slower frequency changes). */
  inertiaH: number;
  /** System base power in MVA used in the swing equation. */
  baseMVA: number;
  /** Damping toward 50 Hz, per second. */
  damping: number;
  /** How undelivered demand is shared out. */
  allocation: AllocationPolicy;
  /** |production - demand| at or below this counts as balanced (MW). */
  balanceToleranceMW: number;
  /** Simulated seconds per real second (used for the battery energy). */
  timeScale: number;
}

export const DEFAULT_SETTINGS: GridSettings = {
  inertiaH: 4,
  baseMVA: 100,
  damping: 0.65,
  allocation: 'proportional',
  balanceToleranceMW: 0.5,
  timeScale: 1,
};

export interface BatteryState {
  connected: boolean;
  /** 'auto' = balances the grid by itself; 'manual' = follows setpointMW. */
  mode: 'auto' | 'manual';
  /** Stored energy in MWh (0..40). */
  socMWh: number;
  /** Requested power: + discharges into the grid, - charges. */
  setpointMW: number;
  /** Actual power after limits. */
  powerMW: number;
}

export interface GridState {
  /** Elapsed simulated time in seconds. */
  time: number;
  /** Set points from the sliders, MW. */
  setpoint: Record<ProducerId | ConsumerId, number>;
  /** Actual production per producer, MW. */
  output: Record<ProducerId, number>;
  /** Requested power per consumer, MW. */
  demand: Record<ConsumerId, number>;
  /** Delivered power per consumer, MW. */
  delivered: Record<ConsumerId, number>;
  /** Requested but not delivered, MW. */
  undelivered: Record<ConsumerId, number>;
  battery: BatteryState;
  /** Production from the power stations only (no battery), MW. */
  stationProductionMW: number;
  /** Station production minus consumer demand, ignoring the battery, MW. */
  stationMismatchMW: number;
  /** Total production into the grid (incl. battery discharge), MW. */
  productionMW: number;
  /** Total demand (incl. battery charging), MW. */
  demandMW: number;
  /** Total delivered to consumers, MW. */
  deliveredMW: number;
  frequencyHz: number;
  voltageV: number;
  /** True when |production - demand| is within tolerance. */
  balanced: boolean;
}

const zeroProducers = (): Record<ProducerId, number> => ({ wind: 0, solar: 0, hydro: 0, bio: 0 });
const zeroConsumers = (): Record<ConsumerId, number> => ({ housing: 0, factory: 0, hospital: 0 });

export function createGrid(init?: Partial<{ battery: Partial<BatteryState> }>): GridState {
  return {
    time: 0,
    setpoint: { ...zeroProducers(), ...zeroConsumers() },
    output: zeroProducers(),
    demand: zeroConsumers(),
    delivered: zeroConsumers(),
    undelivered: zeroConsumers(),
    battery: { connected: false, mode: 'auto', socMWh: 20, setpointMW: 0, powerMW: 0, ...init?.battery },
    stationProductionMW: 0,
    stationMismatchMW: 0,
    productionMW: 0,
    demandMW: 0,
    deliveredMW: 0,
    frequencyHz: NOMINAL_HZ,
    voltageV: NOMINAL_V,
    balanced: true,
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Change a slider set point, clamped to the station's range. */
export function setSetpoint(state: GridState, id: ProducerId | ConsumerId, mw: number): void {
  state.setpoint[id] = clamp(mw, 0, STATIONS[id].maxMW);
}

/** Share `available` MW between consumers according to the policy. */
export function allocate(
  demand: Record<ConsumerId, number>,
  available: number,
  policy: AllocationPolicy,
): Record<ConsumerId, number> {
  const out = zeroConsumers();
  let left = Math.max(0, available);
  const share = (ids: ConsumerId[]) => {
    const total = ids.reduce((s, id) => s + demand[id], 0);
    if (total <= 0) return;
    const f = Math.min(1, left / total);
    for (const id of ids) out[id] = demand[id] * f;
    left -= total * f;
  };
  if (policy === 'hospitalFirst') {
    share(['hospital']);
    share(CONSUMERS.filter((c) => c !== 'hospital'));
  } else {
    share(CONSUMERS);
  }
  return out;
}

/** Advance the simulation by dt seconds (real time). */
export function step(state: GridState, dt: number, settings: GridSettings = DEFAULT_SETTINGS): void {
  state.time += dt;

  // Production follows set points (weather limits come in later missions).
  let production = 0;
  for (const id of PRODUCERS) {
    state.output[id] = state.setpoint[id];
    production += state.output[id];
  }

  let demand = 0;
  for (const id of CONSUMERS) {
    state.demand[id] = state.setpoint[id];
    demand += state.demand[id];
  }

  state.stationProductionMW = production;
  state.stationMismatchMW = production - demand;

  // Battery: + discharge adds production, - charge adds demand.
  const b = state.battery;
  b.powerMW = 0;
  if (b.connected) {
    const max = STATIONS.battery.maxMW;
    const wanted = b.mode === 'auto' ? demand - production : b.setpointMW;
    let p = clamp(wanted, -max, max);
    const hours = (dt * settings.timeScale) / 3600;
    if (p > 0) p = Math.min(p, b.socMWh / Math.max(hours, 1e-9));
    if (p < 0) p = Math.max(p, -(BATTERY_CAPACITY_MWH - b.socMWh) / Math.max(hours, 1e-9));
    b.powerMW = p;
    b.socMWh = clamp(b.socMWh - p * hours, 0, BATTERY_CAPACITY_MWH);
  }
  const batteryIn = Math.max(0, b.powerMW);
  const batteryOut = Math.max(0, -b.powerMW);

  state.productionMW = production + batteryIn;
  state.demandMW = demand + batteryOut;

  // Consumers share what is available after battery charging.
  const forConsumers = Math.max(0, state.productionMW - batteryOut);
  state.delivered = allocate(state.demand, forConsumers, settings.allocation);
  state.deliveredMW = 0;
  for (const id of CONSUMERS) {
    state.undelivered[id] = Math.max(0, state.demand[id] - state.delivered[id]);
    state.deliveredMW += state.delivered[id];
  }

  // Frequency: df/dt = dP / (2 H S) * f0 - D (f - f0)
  const mismatch = state.productionMW - state.demandMW;
  const f = state.frequencyHz;
  const dfdt =
    (mismatch / (2 * settings.inertiaH * settings.baseMVA)) * NOMINAL_HZ -
    settings.damping * (f - NOMINAL_HZ);
  state.frequencyHz = clamp(f + dfdt * dt, 47, 53);

  // Voltage: about +-1 V per MW of mismatch, with a 0.5 s lag.
  const vTarget = clamp(NOMINAL_V + mismatch * 1.0, 195, 265);
  state.voltageV += (vTarget - state.voltageV) * Math.min(1, dt / 0.5);

  state.balanced = Math.abs(mismatch) <= settings.balanceToleranceMW;
}
