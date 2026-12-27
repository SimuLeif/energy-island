// Plays a level step by step. Pure logic, unit-tested.

import { setSetpoint, type GridState } from '../sim/grid';
import { CONSUMERS, type ConsumerId } from '../sim/stations';
import type { Level, Step } from './types';

/** The needle counts as "straight up" within this many Hz. */
export const NEEDLE_OK_HZ = 0.2;
/** How fast consumption changes when something happens, MW per second. */
const DEMAND_RAMP = 4;
/** Time to see what an event does before a step can be finished. */
const LOOK_S = 1.5;
/** Pause between two steps. */
const PAUSE_S = 1.6;
/** Quiet seconds at the start, to see what balance looks like before something happens. */
const CALM_S = 4;

export type Phase = 'pause' | 'ask' | 'play' | 'done';

export const inBalance = (s: GridState): boolean => s.balanced && Math.abs(s.frequencyHz - 50) <= NEEDLE_OK_HZ;

export class LevelRunner {
  index = 0;
  phase: Phase = 'done';
  /** Seconds the current step's condition has held. */
  held = 0;
  guess: number | null = null;
  private timer = 0;
  private moved = false;
  private demand: Partial<Record<ConsumerId, number>> = {};

  constructor(public level: Level) {
    const first = level.steps[0];
    if (!first) return;
    if (first.demand || first.question) {
      this.phase = 'pause';
      this.timer = PAUSE_S - CALM_S;
    } else this.begin(0);
  }

  get step(): Step | undefined {
    return this.level.steps[this.index];
  }
  get completed(): boolean {
    return this.level.steps.length > 0 && this.index >= this.level.steps.length;
  }
  /** What to say about the guess, once the student has seen the needle move. */
  get feedback(): { right: boolean; text: string } | null {
    const q = this.step?.question;
    if (!q || this.guess === null || !this.moved) return null;
    return { right: this.guess === q.correct, text: q.explain };
  }

  answer(guess: number): void {
    if (this.phase !== 'ask') return;
    this.guess = guess;
    this.phase = 'play';
    this.timer = 0;
  }

  update(s: GridState, dt: number): void {
    if (this.phase === 'done') return;
    const step = this.step!;
    if (this.phase === 'pause') {
      this.timer += dt;
      if (this.timer >= PAUSE_S) this.begin(this.index);
      return;
    }
    if (this.phase === 'ask') return;
    if (Math.abs(s.frequencyHz - 50) > 0.3) this.moved = true;

    // The event: consumption moves smoothly to its new value.
    this.demand = { ...this.demand, ...step.demand };
    let moving = false;
    for (const id of CONSUMERS) {
      const goal = this.demand[id];
      if (goal === undefined || goal === s.setpoint[id]) continue;
      const d = goal - s.setpoint[id], max = DEMAND_RAMP * dt;
      setSetpoint(s, id, Math.abs(d) <= max ? goal : s.setpoint[id] + Math.sign(d) * max);
      moving = true;
    }
    if (step.windiness !== undefined) s.windiness = step.windiness;

    if (moving) this.timer = 0;
    else this.timer += dt;
    const ok = this.timer >= LOOK_S && step.check(s);
    this.held = ok ? this.held + dt : 0;
    if (this.held < step.holdSeconds) return;
    this.index++;
    this.timer = 0;
    this.phase = this.completed ? 'done' : 'pause';
  }

  private begin(i: number): void {
    this.index = i;
    this.held = 0;
    this.timer = 0;
    this.guess = null;
    this.moved = false;
    this.phase = this.level.steps[i].question ? 'ask' : 'play';
  }
}
