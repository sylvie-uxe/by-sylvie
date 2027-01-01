import { describe, expect, it } from 'vitest';
import { DAYLIGHT, DEADLINE, START } from '../config';
import { contrast, daylightAt, mix } from './daylight';

const countdown = { start: START, end: DEADLINE };
const DAY = 24 * 60 * 60 * 1000;
const DARK = '#111111';
const LIME = '#b6f23a';

describe('daylight', () => {
  it('goes from dark to lime, and only ever brightens', () => {
    expect(daylightAt(START, countdown, DAYLIGHT)).toBe(0);
    let previous = 0;
    for (let t = START + DAY; t < DEADLINE - DAY; t += DAY) {
      const light = daylightAt(t, countdown, DAYLIGHT);
      expect(light).toBeGreaterThan(previous);
      previous = light;
    }
  });

  it('is fully lime for the whole last day, and after', () => {
    expect(daylightAt(DEADLINE - DAY, countdown, DAYLIGHT)).toBe(1);
    expect(daylightAt(DEADLINE + 30 * DAY, countdown, DAYLIGHT)).toBe(1);
  });

  it('mixes colours', () => {
    expect(mix(DARK, LIME, 0)).toBe(DARK);
    expect(mix(DARK, LIME, 1)).toBe(LIME);
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
  });

  it('reads short colours, as the build writes them', () => {
    expect(mix('#111', LIME, 0)).toBe(DARK);
    expect(mix('#111', LIME, 1)).toBe(LIME);
    expect(contrast('#111', LIME)).toBe(contrast(DARK, LIME));
  });

  it('measures contrast', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast(LIME, LIME)).toBe(1);
  });

  it('always leaves lime or dark text readable', () => {
    for (let light = 0; light <= 1; light += 0.01) {
      const background = mix(DARK, LIME, light);
      const best = Math.max(contrast(LIME, background), contrast(DARK, background));
      expect(best).toBeGreaterThan(3.5);
    }
  });
});
