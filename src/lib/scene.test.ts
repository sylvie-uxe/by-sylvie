import { describe, expect, it } from 'vitest';
import { GLOW, SPARK, sampleSparks, type LightMap } from './scene';
import { coverView } from './view';

/** A 20×10 map: sparks (red) in the left half, light (green) in the right half. */
function testMap(): LightMap {
  const width = 20;
  const height = 10;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (x < 10) data[i] = 200;
      else data[i + 1] = 100;
      data[i + 2] = 128; // streaks run vertically
      data[i + 3] = 255;
    }
  }
  return { width, height, data };
}

const opts = { count: 3000, seed: 2027, arc: { x: 10, y: 5 }, orderNoise: 0.35 };

describe('sampleSparks', () => {
  it('is deterministic for the same map and seed', () => {
    const a = sampleSparks(testMap(), opts);
    const b = sampleSparks(testMap(), opts);
    expect(a.x).toEqual(b.x);
    expect(a.y).toEqual(b.y);
    expect(a.kind).toEqual(b.kind);
  });

  it('places sparks where the map is bright, in proportion', () => {
    const set = sampleSparks(testMap(), opts);
    let left = 0;
    for (let i = 0; i < set.count; i++) {
      expect(set.x[i]).toBeGreaterThanOrEqual(0);
      expect(set.x[i]).toBeLessThan(20);
      if (set.x[i] < 10) {
        left++;
        expect(set.kind[i]).toBe(SPARK);
      } else {
        expect(set.kind[i]).toBe(GLOW);
      }
    }
    // red 200 vs green 100: about two thirds on the left
    expect(left / set.count).toBeGreaterThan(0.6);
    expect(left / set.count).toBeLessThan(0.73);
  });

  it('reads the streak direction from the blue channel', () => {
    const set = sampleSparks(testMap(), opts);
    expect(set.angle[0]).toBeCloseTo(Math.PI / 2, 1);
  });

  it('lights sparks near the source before far ones', () => {
    const set = sampleSparks(testMap(), opts);
    const dist = (i: number) => Math.hypot(set.x[i] - 10, set.y[i] - 5);
    const mean = (from: number, to: number) => {
      let sum = 0;
      for (let i = from; i < to; i++) sum += dist(i);
      return sum / (to - from);
    };
    expect(mean(0, 500)).toBeLessThan(mean(2500, 3000));
  });
});

describe('coverView', () => {
  it('covers a wide screen edge to edge', () => {
    const v = coverView(
      { width: 1600, height: 800 },
      { width: 800, height: 500 },
      { x: 0.5, y: 0.5 },
    );
    expect(v.scale).toBe(2);
    expect(v.ox).toBe(0);
    expect(v.oy).toBe(-100);
  });

  it('keeps the focus point in view on a tall screen, without gaps', () => {
    const v = coverView(
      { width: 400, height: 800 },
      { width: 800, height: 500 },
      { x: 0.52, y: 0.62 },
    );
    expect(v.scale).toBe(1.6);
    const focusX = v.ox + 0.52 * 800 * v.scale;
    expect(focusX).toBeCloseTo(200, 5);
    expect(v.ox).toBeLessThanOrEqual(0);
    expect(v.ox + 800 * v.scale).toBeGreaterThanOrEqual(400);
  });
});
