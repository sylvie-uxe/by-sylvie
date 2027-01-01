import { describe, expect, it } from 'vitest';
import { buildSteps, vignette, type LightMap } from './scene';
import { frameFor } from './view';

/** A 20×10 grey map: white in the left half, mid grey in the right half. */
function testMap(): LightMap {
  const width = 20;
  const height = 10;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      data[i] = x < 10 ? 255 : 128;
      data[i + 3] = 255;
    }
  }
  return { width, height, data };
}

const opts = {
  seed: 2027,
  source: { x: 10, y: 5 },
  orderNoise: 0.35,
  steps: 4,
  vignette: false,
  gamma: 1,
};

describe('buildSteps', () => {
  it('is deterministic for the same map and seed', () => {
    const a = buildSteps(testMap(), opts);
    const b = buildSteps(testMap(), opts);
    expect(a.pixel).toEqual(b.pixel);
    expect(a.amount).toEqual(b.amount);
  });

  it('gives bright pixels more steps, and their steps add up to the pixel brightness', () => {
    const set = buildSteps(testMap(), opts);
    // 100 white pixels × 4 steps + 100 grey pixels × 3 steps
    expect(set.count).toBe(700);
    const total = new Map<number, number>();
    for (let i = 0; i < set.count; i++) {
      total.set(set.pixel[i], (total.get(set.pixel[i]) ?? 0) + set.amount[i]);
    }
    expect(total.get(0)).toBeCloseTo(1, 5);
    expect(total.get(15)).toBeCloseTo(128 / 255, 5);
  });

  it('lights pixels near the source before far ones', () => {
    const set = buildSteps(testMap(), opts);
    const dist = (i: number) =>
      Math.hypot((set.pixel[i] % 20) + 0.5 - 10, Math.floor(set.pixel[i] / 20) + 0.5 - 5);
    const mean = (from: number, to: number) => {
      let sum = 0;
      for (let i = from; i < to; i++) sum += dist(i);
      return sum / (to - from);
    };
    expect(mean(0, 100)).toBeLessThan(mean(600, 700));
  });

  it('leaves dark pixels and the faded edges out', () => {
    const set = buildSteps(testMap(), { ...opts, vignette: true });
    expect(set.count).toBeLessThan(700);
    expect([...set.pixel]).not.toContain(0); // the corner is faded to black
  });
});

describe('vignette', () => {
  it('is full in the middle and zero in the corners', () => {
    expect(vignette(250, 140, 500, 281)).toBeCloseTo(1, 5);
    expect(vignette(0, 0, 500, 281)).toBe(0);
  });
});

describe('frameFor', () => {
  const frame = {
    share: 0.6,
    narrowShare: 0.94,
    narrowBelow: 640,
    heightShare: 0.62,
    narrowCenterY: 0.3,
  };

  it('centres the art with whole-pixel cells', () => {
    const f = frameFor({ width: 1440, height: 900 }, 1, { width: 500, height: 281 }, frame);
    expect(f.cell).toBe(2);
    expect(f.x).toBe(220);
    const f2 = frameFor({ width: 1440, height: 900 }, 2, { width: 500, height: 281 }, frame);
    expect(f2.cell).toBe(3);
    expect(f2.x).toBe(Math.round((2880 - 1500) / 2));
  });

  it('makes the art larger on phones and places it above the message', () => {
    const f = frameFor({ width: 390, height: 844 }, 3, { width: 500, height: 281 }, frame);
    expect(f.cell).toBe(3); // 500 CSS px wide: runs past the sides, where it fades out
    expect(f.y + (f.cell * 281) / 2).toBeCloseTo(844 * 3 * 0.3, -1);
  });
});
