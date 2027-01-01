import { describe, expect, it } from 'vitest';
import { DEADLINE, START } from '../config';
import { makeParticles, totalParticles } from './particles';

describe('totalParticles', () => {
  it('holds a few particles per day of the countdown', () => {
    // 182 days minus the daylight-saving hour
    expect(totalParticles({ start: START, end: DEADLINE }, 8)).toBe(1456);
    expect(totalParticles({ start: START, end: DEADLINE }, 40)).toBe(7278);
  });
});

describe('makeParticles', () => {
  it('is deterministic for the same seed', () => {
    const a = makeParticles(500, 2027);
    const b = makeParticles(500, 2027);
    expect(a.x).toEqual(b.x);
    expect(a.y).toEqual(b.y);
  });

  it('keeps resting spots on screen', () => {
    const set = makeParticles(2000, 2027);
    for (let i = 0; i < set.count; i++) {
      expect(set.x[i]).toBeGreaterThan(0);
      expect(set.x[i]).toBeLessThan(1);
      expect(set.y[i]).toBeGreaterThan(0);
      expect(set.y[i]).toBeLessThan(1);
    }
  });

  it('is a little denser toward the bottom', () => {
    const set = makeParticles(4000, 2027);
    let lower = 0;
    for (let i = 0; i < set.count; i++) if (set.y[i] > 0.5) lower++;
    expect(lower / set.count).toBeGreaterThan(0.55);
  });
});
