import { describe, expect, it } from 'vitest';
import { createGrid, DEFAULT_SETTINGS, setSetpoint, setTurbine, step } from '../src/sim/grid';
import { LEVELS } from '../src/missions/levels';
import { LevelRunner } from '../src/missions/runner';

function play(id: string) {
  const level = LEVELS.find((l) => l.id === id)!;
  const s = createGrid();
  level.setup(s);
  const r = new LevelRunner(level);
  const wait = (sec: number) => {
    for (let t = 0; t < sec; t += 0.05) {
      step(s, 0.05, { ...DEFAULT_SETTINGS, balanceToleranceMW: level.toleranceMW });
      r.update(s, 0.05);
    }
  };
  return { s, r, wait };
}

describe('levels', () => {
  it('no level finishes by itself', () => {
    for (const l of LEVELS) {
      const { r, wait } = play(l.id);
      wait(40);
      expect(r.completed).toBe(false);
    }
  });

  it('1: the needle is left in the dark; one turbine lights the village', () => {
    const { s, r, wait } = play('light');
    wait(8);
    expect(s.frequencyHz).toBeLessThan(49.2);
    setTurbine(s, 0, true);
    setTurbine(s, 1, true); // one too many does not count
    wait(12);
    expect(r.completed).toBe(false);
    setTurbine(s, 1, false);
    wait(12);
    expect(r.completed).toBe(true);
  });

  it('2: guess, see too much, then find the way back', () => {
    const { s, r, wait } = play('toomuch');
    wait(5);
    expect(r.phase).toBe('ask');
    r.answer(0);
    setTurbine(s, 1, true);
    wait(2);
    expect(r.feedback?.right).toBe(false);
    wait(8);
    expect(r.index).toBe(1);
    setTurbine(s, 1, false);
    wait(12);
    expect(r.completed).toBe(true);
  });

  it('3: consumption changes by itself and biopower follows', () => {
    const { s, r, wait } = play('coffee');
    wait(3);
    expect(s.setpoint.housing).toBe(12); // calm first
    wait(9);
    expect(s.setpoint.housing).toBe(20);
    expect(s.frequencyHz).toBeLessThan(49.6);
    setSetpoint(s, 'bio', 7);
    wait(10);
    expect(r.phase).toBe('ask');
    expect(s.setpoint.housing).toBe(20); // nothing happens until they have guessed
    r.answer(2);
    wait(6);
    expect(r.feedback?.right).toBe(true);
    expect(s.frequencyHz).toBeGreaterThan(50.2);
    expect(r.completed).toBe(false);
    setSetpoint(s, 'bio', 2);
    wait(10);
    expect(r.completed).toBe(true);
  });
});
