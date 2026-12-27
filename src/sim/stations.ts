// The eight stations on the island and their limits.
// Pure data: no rendering code may be imported here.

export type ProducerId = 'wind' | 'solar' | 'bio';
export type ConsumerId = 'housing' | 'factory' | 'hospital';
export type StationId = ProducerId | ConsumerId | 'hydrogen' | 'battery';
/** Stations controlled with a slider (everything except the battery). */
export type SliderId = Exclude<StationId, 'battery'>;

export type StationKind = 'production' | 'consumption' | 'storage';

export interface StationSpec {
  id: StationId;
  kind: StationKind;
  /** Maximum power in MW (for storage: max discharge/production). */
  maxMW: number;
  /** Lowest slider value in MW (negative = the station consumes). Default 0. */
  minMW?: number;
}

export const PRODUCERS: ProducerId[] = ['wind', 'solar', 'bio'];
export const CONSUMERS: ConsumerId[] = ['housing', 'factory', 'hospital'];

export const STATIONS: Record<StationId, StationSpec> = {
  wind: { id: 'wind', kind: 'production', maxMW: 60 },
  solar: { id: 'solar', kind: 'production', maxMW: 35 },
  bio: { id: 'bio', kind: 'production', maxMW: 30 },
  // Hydrogen: + = fuel cell makes electricity, - = electrolyser uses electricity.
  hydrogen: { id: 'hydrogen', kind: 'storage', maxMW: 30, minMW: -30 },
  housing: { id: 'housing', kind: 'consumption', maxMW: 45 },
  factory: { id: 'factory', kind: 'consumption', maxMW: 45 },
  hospital: { id: 'hospital', kind: 'consumption', maxMW: 10 },
  battery: { id: 'battery', kind: 'storage', maxMW: 20 },
};

/** The wind station has separate turbines that are started one by one. */
export const TURBINES = 3;
export const TURBINE_MW = 20;

export const BATTERY_CAPACITY_MWH = 40;

/** Hydrogen tank size, counted as the energy content of the stored hydrogen. */
export const H2_CAPACITY_MWH = 600;
/** Electricity -> hydrogen. */
export const ELECTROLYSER_EFFICIENCY = 0.65;
/** Hydrogen -> electricity. Round trip about 0.65 * 0.55 = 36 %. */
export const FUEL_CELL_EFFICIENCY = 0.55;

export const SLIDER_STATIONS: SliderId[] = [...PRODUCERS, 'hydrogen', ...CONSUMERS];
