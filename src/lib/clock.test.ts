import { describe, expect, it } from 'vitest';
import { createClock } from './clock';

describe('createClock', () => {
  it('uses real time by default', () => {
    let real = 1_000;
    const clock = createClock('', () => real);
    real = 1_500;
    expect(clock.now()).toBe(1_500);
    expect(clock.realDelayUntil(2_000)).toBe(500);
  });

  it('starts from ?now and keeps running', () => {
    let real = 0;
    const clock = createClock('?now=2027-03-01T00:00:00Z', () => real);
    expect(clock.now()).toBe(Date.parse('2027-03-01T00:00:00Z'));
    real = 1_000;
    expect(clock.now()).toBe(Date.parse('2027-03-01T00:00:01Z'));
  });

  it('runs faster with ?speed', () => {
    let real = 0;
    const clock = createClock('?speed=100', () => real);
    real = 10;
    expect(clock.now()).toBe(1_000);
    expect(clock.realDelayUntil(2_000)).toBe(10);
  });

  it('ignores invalid values', () => {
    const clock = createClock('?now=soon&speed=-3', () => 42);
    expect(clock.now()).toBe(42);
  });
});
