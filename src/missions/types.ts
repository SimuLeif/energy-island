// Levels are data: a start state and a few small steps.
//
// The learning goal is that production and consumption must be in balance.
// In the first levels there are NO numbers: students see what happens on the
// island and read the needle. Something happens for a reason, sometimes they
// guess first, and then the world waits until they have found the balance.

import type { GridState } from '../sim/grid';
import type { ConsumerId, StationId } from '../sim/stations';

/** 'lamps' = no numbers, only needle and lamp rows. 'mw' = numbers everywhere. */
export type Look = 'lamps' | 'mw';
export type Light = 'evening' | 'morning' | 'day';

export interface Question {
  text: string;
  /** Index into the three answers: 0 = left, 1 = stays, 2 = right. */
  correct: 0 | 1 | 2;
  /** Said afterwards, whatever the student guessed. */
  explain: string;
}

export interface Step {
  id: string;
  /** What happens on the island. */
  story: string;
  /** What the student should do. */
  goal: string;
  /** Station to point at. */
  target?: StationId;
  /** Asked before the event happens. */
  question?: Question;
  /** The event: new consumption (changes smoothly), wind or light. */
  demand?: Partial<Record<ConsumerId, number>>;
  windiness?: number;
  light?: Light;
  /** Done when this has been true for holdSeconds. */
  check: (s: GridState) => boolean;
  holdSeconds: number;
}

export interface Level {
  id: string;
  /** Shown on the level button. */
  short: string;
  title: string;
  intro: string[];
  look: Look;
  light: Light;
  /** Stations the player can control. */
  unlocked: StationId[];
  /** Difference in MW that still counts as balance. */
  toleranceMW: number;
  setup: (s: GridState) => void;
  steps: Step[];
  /** Shown when the level is done. */
  learned: string;
}
