import { describe, expect, it } from 'vitest';
import { DEADLINE, START } from '../config';
import { cellDueAt, filledCount, progress } from './countdown';

const cd = { start: START, end: DEADLINE };
const DESKTOP_CELLS = 960 * 540; // 1920×1080 at 2 px
const PHONE_CELLS = 195 * 422; // 390×844 at 2 px

describe('config', () => {
  it('ends at midnight Eastern daylight time, June 1, 2027', () => {
    expect(new Date(DEADLINE).toISOString()).toBe('2027-06-01T04:00:00.000Z');
  });

  it('starts at midnight Eastern standard time, Dec 1, 2026', () => {
    expect(new Date(START).toISOString()).toBe('2026-12-01T05:00:00.000Z');
  });
});

describe('progress', () => {
  it('is 0 at the start, 1 at the deadline, 0.5 halfway', () => {
    expect(progress(START, cd)).toBe(0);
    expect(progress(DEADLINE, cd)).toBe(1);
    expect(progress((START + DEADLINE) / 2, cd)).toBeCloseTo(0.5, 10);
  });

  it('is clamped outside the countdown', () => {
    expect(progress(START - 1e9, cd)).toBe(0);
    expect(progress(DEADLINE + 1e9, cd)).toBe(1);
  });
});

describe('filledCount', () => {
  it('is empty at the start and full at the deadline', () => {
    expect(filledCount(START, DESKTOP_CELLS, cd)).toBe(0);
    expect(filledCount(DEADLINE, DESKTOP_CELLS, cd)).toBe(DESKTOP_CELLS);
    expect(filledCount(DEADLINE + 1, DESKTOP_CELLS, cd)).toBe(DESKTOP_CELLS);
  });

  it('never decreases as time moves forward', () => {
    let previous = 0;
    for (let t = START; t <= DEADLINE; t += 3_600_000 * 7.3) {
      const n = filledCount(t, DESKTOP_CELLS, cd);
      expect(n).toBeGreaterThanOrEqual(previous);
      previous = n;
    }
  });
});

describe('cellDueAt', () => {
  it.each([PHONE_CELLS, DESKTOP_CELLS, 3840 * 2160])(
    'brackets the current count exactly (%i cells)',
    (total) => {
      for (let step = 0; step < 500; step++) {
        const t = Math.floor(START + ((DEADLINE - START) * step) / 500 + step * 977);
        const n = filledCount(t, total, cd);
        expect(cellDueAt(n, total, cd)).toBeLessThanOrEqual(t);
        if (n < total) expect(cellDueAt(n + 1, total, cd)).toBeGreaterThan(t);
      }
    },
  );

  it('is the first millisecond a cell is lit', () => {
    for (const i of [1, 2, 1000, 123_457, DESKTOP_CELLS - 1]) {
      const due = cellDueAt(i, DESKTOP_CELLS, cd);
      expect(filledCount(due, DESKTOP_CELLS, cd)).toBe(i);
      expect(filledCount(due - 1, DESKTOP_CELLS, cd)).toBe(i - 1);
    }
  });
});
