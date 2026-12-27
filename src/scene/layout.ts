// Where things stand in the park. Like the physical table model, the stations
// form a ring around the grid panel (the "control tower"). Each station's
// controls (slider and display) face OUTWARD, so the player stands outside the
// ring and looks in over the model toward the tower while adjusting it.
// Units are metres.

import type { StationId } from '../sim/stations';

export const PARK_RADIUS = 15; // the player cannot walk further out than this

export interface Placement {
  id: StationId;
  x: number;
  z: number;
}

/** Distance from the tower to each station's centre. */
export const RING_RADIUS = 8.4;

// An even ring: one station every 45°, measured from south (+Z, the entrance)
// toward east (+X). The entrance path comes in between biopower and
// wind, next to the village: the first levels only need those three.
// The tower's four faces point at ±45° and ±135°, so each station sees one
// face from a slight angle.
const ring = (id: StationId, deg: number): Placement => {
  const a = (deg * Math.PI) / 180;
  return { id, x: Math.sin(a) * RING_RADIUS, z: Math.cos(a) * RING_RADIUS };
};

export const PLACEMENTS: Placement[] = [
  ring('bio', -22.5),
  ring('hydrogen', -67.5),
  ring('solar', -112.5),
  ring('battery', -157.5),
  ring('wind', 22.5),
  ring('housing', 67.5),
  ring('factory', 112.5),
  ring('hospital', 157.5),
];

/** Rotation about Y so that the station's local +Z (front, with the controls) faces away from the centre. */
export function facingOutward(p: { x: number; z: number }): number {
  return Math.atan2(p.x, p.z);
}

export const PLAYER_START = { x: 0, z: 13, yaw: 0 };

/** Ring radius of the walkway outside the stations (where you stand at the controls). */
export const WALK_RING = 10;

/** Paths drawn on the ground (polylines of [x, z]). */
export const PATHS: [number, number][][] = [
  // entrance from the south to the walkway
  [[0, 22], [0.6, 16], [0, WALK_RING]],
  // walkway ring outside the stations
  ...(() => {
    const ring: [number, number][] = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const r = WALK_RING + Math.sin(a * 4) * 0.2;
      ring.push([Math.sin(a) * r, Math.cos(a) * r]);
    }
    return [ring];
  })(),
  // a path in to the tower between bio and wind, and one toward the shore
  [[0, WALK_RING], [0.3, 5], [0, 1.6]],
  [[0, -WALK_RING], [-0.8, -12], [0, -19]],
];
