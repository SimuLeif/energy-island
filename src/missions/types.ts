// Missions are data: start state, goals and the checks that tick them off.
// Inspired by Autolab: a short chapter first, then a checklist that is ticked
// off automatically while you play. No time pressure except where a goal
// explicitly asks you to hold a state.

import type { GridState } from '../sim/grid';

export interface Goal {
  id: string;
  /** Text shown in the checklist. */
  text: string;
  /** True when the condition is met right now. */
  check: (s: GridState) => boolean;
  /**
   * If set, the condition must hold continuously for this many seconds.
   * The timer restarts whenever the condition breaks.
   */
  holdSeconds?: number;
  /** Goals marked sticky stay ticked once reached (default true). */
  sticky?: boolean;
}

export interface Mission {
  id: string;
  number: number;
  title: string;
  /** Short chapter shown before the mission (paragraphs). */
  chapter: string[];
  /** One-line summary shown in the game panel. */
  summary: string;
  setup: (s: GridState) => void;
  goals: Goal[];
}
