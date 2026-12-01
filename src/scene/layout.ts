// Where things stand in the park. Station fronts (with slider and display)
// face the grid panel in the middle. Units are metres.

import type { StationId } from '../sim/stations';

export const PARK_RADIUS = 15; // the player cannot walk further out than this
export const PLINTH = { w: 1.8, d: 1.3, h: 0.62 };

export interface Placement {
  id: StationId;
  x: number;
  z: number;
}

export const PLACEMENTS: Placement[] = [
  { id: 'wind', x: -5.2, z: -7.2 },
  { id: 'solar', x: -8.6, z: -1.6 },
  { id: 'hydro', x: -8.2, z: 4.4 },
  { id: 'bio', x: -4.2, z: 8.4 },
  { id: 'hospital', x: 5.2, z: -7.2 },
  { id: 'factory', x: 8.6, z: -1.6 },
  { id: 'housing', x: 8.2, z: 4.4 },
  { id: 'battery', x: 4.2, z: 8.4 },
];

/** Rotation about Y so that the station's local +Z (front) faces the centre. */
export function facingCentre(p: { x: number; z: number }): number {
  return Math.atan2(-p.x, -p.z);
}

export const PLAYER_START = { x: 0, z: 13.5, yaw: 0 };

/** Paths drawn on the ground (polylines of [x, z]). */
export const PATHS: [number, number][][] = [
  // entrance from the south up to the grid panel
  [[0, 22], [0.6, 16], [-0.3, 11], [0, 2]],
  // ring connecting the stations
  ...(() => {
    const ring: [number, number][] = [];
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const r = 6.4 + Math.sin(a * 3) * 0.35;
      ring.push([Math.sin(a) * r, Math.cos(a) * r]);
    }
    return [ring];
  })(),
  // a path toward the shore viewpoint in the north
  [[0, -2], [-1, -8], [0.5, -14], [0, -19]],
];
