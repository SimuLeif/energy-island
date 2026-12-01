// Tracks progress through a mission's goals. Pure logic, unit-tested.

import type { GridState } from '../sim/grid';
import type { Mission } from './types';

export interface GoalProgress {
  done: boolean;
  /** Seconds the condition has held so far (for hold goals). */
  held: number;
  /** Condition true right now. */
  active: boolean;
}

export class MissionTracker {
  progress: Record<string, GoalProgress> = {};
  completed = false;
  completedAt: number | null = null;

  constructor(public mission: Mission) {
    this.reset();
  }

  reset(): void {
    this.progress = {};
    for (const g of this.mission.goals) this.progress[g.id] = { done: false, held: 0, active: false };
    this.completed = false;
    this.completedAt = null;
  }

  update(state: GridState, dt: number): void {
    if (this.completed) return;
    for (const g of this.mission.goals) {
      const p = this.progress[g.id];
      const ok = g.check(state);
      p.active = ok;
      if (g.holdSeconds) {
        p.held = ok ? p.held + dt : 0;
        if (p.held >= g.holdSeconds) {
          p.done = true;
          p.held = g.holdSeconds;
        } else if (g.sticky === false) {
          p.done = false;
        }
      } else if (ok) {
        p.done = true;
      } else if (g.sticky === false) {
        p.done = false;
      }
    }
    if (this.mission.goals.every((g) => this.progress[g.id].done)) {
      this.completed = true;
      this.completedAt = state.time;
    }
  }

  get doneCount(): number {
    return this.mission.goals.filter((g) => this.progress[g.id].done).length;
  }
}
