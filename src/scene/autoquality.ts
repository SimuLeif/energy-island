// Decides how the picture is drawn in "Auto" mode. Pure logic, unit-tested.
//
// Sharpness matters most, so the glow and some of the grass are given up first
// and the resolution last, and never below 75 % of the screen's own pixels.

import type { EffectLevel } from './render';

export interface DrawLevel {
  /** Share of the screen's own pixels that are drawn (1 = fully sharp). */
  share: number;
  effects: EffectLevel;
  /** Share of the grass and flowers that are drawn. */
  grass: number;
}

/** From best to lightest. */
export const LEVELS: DrawLevel[] = [
  { share: 1, effects: 1, grass: 1 },
  { share: 1, effects: 0, grass: 0.7 },
  { share: 1, effects: 0, grass: 0.4 },
  { share: 0.87, effects: 0, grass: 0.4 },
  { share: 0.75, effects: 0, grass: 0.35 },
];

const WARM_UP_S = 4; // loading makes the first seconds slow; ignore them
const PATIENCE_S = 2; // must be slow this long before anything changes
const SLOW_MS = 22; // slower than about 45 pictures per second

export class AutoQuality {
  index = 0;
  private age = 0;
  private slowFor = 0;
  private avg = 16;

  get level(): DrawLevel {
    return LEVELS[this.index];
  }

  /** Call every frame with its length in seconds. True when the level changed. */
  update(dt: number): boolean {
    this.age += dt;
    if (this.age < WARM_UP_S) return false;
    this.avg += (Math.min(dt * 1000, 100) - this.avg) * 0.05;
    this.slowFor = this.avg > SLOW_MS ? this.slowFor + dt : 0;
    if (this.slowFor < PATIENCE_S || this.index === LEVELS.length - 1) return false;
    this.index++;
    this.slowFor = 0;
    this.avg = 16; // measure the new level from scratch
    return true;
  }
}
