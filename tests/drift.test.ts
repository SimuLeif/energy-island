import { describe, expect, it } from 'vitest';
import { simulateDay } from '../src/drift/source';
import { GAME_STATION_TECH, TECH, techById } from '../src/content/tech';

describe('simulated lab day', () => {
  const day = simulateDay();

  it('has 288 five-minute steps', () => expect(day.length).toBe(288));

  it('balances every step: production + storage + grid = demand', () => {
    for (const d of day) {
      const supply = d.solar + d.wind + d.diesel + d.fuelcell + d.battery + d.grid;
      expect(supply).toBeCloseTo(d.demand, 6);
    }
  });

  it('keeps the battery between reserve and full, without a jump at midnight', () => {
    for (const d of day) {
      expect(d.soc).toBeGreaterThanOrEqual(19.9);
      expect(d.soc).toBeLessThanOrEqual(92.1);
    }
    expect(Math.abs(day[0].soc - day[day.length - 1].soc)).toBeLessThan(3);
  });

  it('never runs the electrolyser and fuel cell at once, never negative', () => {
    for (const d of day) {
      expect(d.fuelcell).toBeGreaterThanOrEqual(0);
      expect(d.electrolyzer).toBeGreaterThanOrEqual(0);
      expect(d.fuelcell > 0 && d.electrolyzer > 0).toBe(false);
    }
    expect(day.some((d) => d.electrolyzer > 0)).toBe(true);
  });
});

describe('technology texts', () => {
  it('every game station has a wiki article', () => {
    for (const id of Object.values(GAME_STATION_TECH)) expect(techById(id)).toBeDefined();
  });
  it('ids are unique and related links point to real articles', () => {
    const ids = TECH.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of TECH) for (const r of t.related ?? []) expect(ids).toContain(r);
  });
});
