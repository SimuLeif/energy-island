import { describe, expect, it } from 'vitest';
import { AutoQuality, LEVELS } from '../src/scene/autoquality';

const run = (q: AutoQuality, seconds: number, fps: number) => {
  for (let i = 0; i < seconds * fps; i++) q.update(1 / fps);
};

describe('auto graphics quality', () => {
  it('stays fully sharp with all effects at normal speed', () => {
    const q = new AutoQuality();
    run(q, 60, 60);
    expect(q.level).toEqual({ share: 1, effects: 1, grass: 1 });
  });

  it('ignores slow loading and a short hiccup', () => {
    const q = new AutoQuality();
    run(q, 3.5, 5);
    run(q, 10, 60);
    run(q, 1, 10);
    run(q, 10, 60);
    expect(q.index).toBe(0);
  });

  it('gives up effects and grass before sharpness, and never goes below 75 %', () => {
    const q = new AutoQuality();
    run(q, 9, 20);
    expect(q.level.share).toBe(1);
    expect(q.level.effects).toBe(0);
    expect(q.level.grass).toBeLessThan(1);
    run(q, 120, 10);
    expect(q.index).toBe(LEVELS.length - 1);
    expect(q.level.share).toBe(0.75);
  });
});
