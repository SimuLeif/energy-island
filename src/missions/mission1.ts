import { t } from '../i18n/sv';
import type { Mission } from './types';

const HOUSING_MIN_MW = 10;

export const mission1: Mission = {
  id: 'm1',
  number: 1,
  title: t.missions.m1.title,
  summary: t.missions.m1.summary,
  chapter: t.missions.m1.chapter,
  setup: (s) => {
    // Everything starts at 0. Battery half full and disconnected (the player may connect it).
    for (const k of Object.keys(s.setpoint) as (keyof typeof s.setpoint)[]) s.setpoint[k] = 0;
    s.battery.connected = false;
    s.battery.socMWh = 20;
    s.battery.setpointMW = 0;
    s.hydrogen.tankMWh = 400;
  },
  goals: [
    {
      id: 'demand',
      text: t.missions.m1.goals.demand,
      check: (s) => s.demand.housing >= HOUSING_MIN_MW,
    },
    {
      id: 'delivered',
      text: t.missions.m1.goals.delivered,
      check: (s) => s.delivered.housing >= HOUSING_MIN_MW - 1e-6 && s.stationProductionMW >= HOUSING_MIN_MW - 1e-6,
    },
    {
      id: 'hold',
      text: t.missions.m1.goals.hold,
      // The power stations must match demand themselves; the battery doesn't count.
      check: (s) => Math.abs(s.stationMismatchMW) <= 0.5 && s.delivered.housing >= HOUSING_MIN_MW - 1e-6,
      holdSeconds: 10,
    },
  ],
};

export const MISSIONS = [mission1];
