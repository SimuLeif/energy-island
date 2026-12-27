import { setTurbine, type GridState } from '../sim/grid';
import { t } from '../i18n/sv';
import { inBalance } from './runner';
import type { Level } from './types';

/** In the first levels one turbine gives 12 MW, exactly what the village uses. */
const BREEZE = 0.6;
const VILLAGE = 12;

/** One turbine is already running and the village is lit. */
function calmStart(s: GridState): void {
  s.windiness = BREEZE;
  setTurbine(s, 0, true);
  s.output.wind = VILLAGE;
  s.setpoint.housing = VILLAGE;
}

const T = t.levels;

export const LEVELS: Level[] = [
  {
    id: 'light', short: '1', title: T.light.title, intro: T.light.intro, learned: T.light.learned,
    look: 'lamps', light: 'evening', unlocked: ['wind'], toleranceMW: 1.5,
    setup: (s) => {
      s.windiness = BREEZE;
      s.setpoint.housing = VILLAGE;
    },
    steps: [
      { id: 'start', ...T.light.start, target: 'wind', check: inBalance, holdSeconds: 3 },
    ],
  },
  {
    id: 'toomuch', short: '2', title: T.tooMuch.title, intro: T.tooMuch.intro, learned: T.tooMuch.learned,
    look: 'lamps', light: 'day', unlocked: ['wind'], toleranceMW: 1.5,
    setup: calmStart,
    steps: [
      {
        id: 'more', ...T.tooMuch.more, target: 'wind', question: { ...T.tooMuch.question, correct: 2 },
        check: (s) => s.frequencyHz > 50.6, holdSeconds: 1.5,
      },
      { id: 'back', ...T.tooMuch.back, target: 'wind', check: inBalance, holdSeconds: 3 },
    ],
  },
  {
    id: 'coffee', short: '3', title: T.coffee.title, intro: T.coffee.intro, learned: T.coffee.learned,
    look: 'lamps', light: 'morning', unlocked: ['wind', 'bio'], toleranceMW: 1.5,
    setup: calmStart,
    steps: [
      { id: 'wake', ...T.coffee.wake, target: 'bio', demand: { housing: 20 }, check: inBalance, holdSeconds: 3 },
      {
        id: 'work', ...T.coffee.work, target: 'bio', demand: { housing: 14 }, light: 'day',
        question: { ...T.coffee.question, correct: 2 }, check: inBalance, holdSeconds: 3,
      },
    ],
  },
  {
    id: 'free', short: T.free.short, title: T.free.title, intro: T.free.intro, learned: '',
    look: 'mw', light: 'day', toleranceMW: 0.5,
    unlocked: ['wind', 'solar', 'bio', 'hydrogen', 'battery', 'housing', 'factory', 'hospital'],
    setup: () => {},
    steps: [],
  },
];
