// The eight stations on the island and their limits.
// Pure data: no rendering code may be imported here.

export type ProducerId = 'wind' | 'solar' | 'hydro' | 'bio';
export type ConsumerId = 'housing' | 'factory' | 'hospital';
export type StationId = ProducerId | ConsumerId | 'battery';

export type StationKind = 'production' | 'consumption' | 'storage';

export interface StationSpec {
  id: StationId;
  kind: StationKind;
  /** Maximum power in MW (for the battery: max charge/discharge power). */
  maxMW: number;
}

export const PRODUCERS: ProducerId[] = ['wind', 'solar', 'hydro', 'bio'];
export const CONSUMERS: ConsumerId[] = ['housing', 'factory', 'hospital'];

export const STATIONS: Record<StationId, StationSpec> = {
  wind: { id: 'wind', kind: 'production', maxMW: 60 },
  solar: { id: 'solar', kind: 'production', maxMW: 35 },
  hydro: { id: 'hydro', kind: 'production', maxMW: 30 },
  bio: { id: 'bio', kind: 'production', maxMW: 30 },
  housing: { id: 'housing', kind: 'consumption', maxMW: 45 },
  factory: { id: 'factory', kind: 'consumption', maxMW: 45 },
  hospital: { id: 'hospital', kind: 'consumption', maxMW: 10 },
  battery: { id: 'battery', kind: 'storage', maxMW: 20 },
};

export const BATTERY_CAPACITY_MWH = 40;

/** Stations that have a slider (everything except the battery). */
export const SLIDER_STATIONS: Exclude<StationId, 'battery'>[] = [...PRODUCERS, ...CONSUMERS];
