import { mulberry32 } from './prng';

/**
 * A decoded light map: RGBA bytes. Red = flying sparks, green = glow (smoke, lit surfaces),
 * blue = the direction streaks run at that point (0–255 for 0–180°).
 */
export interface LightMap {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export const SPARK = 0;
export const GLOW = 1;

/** Every spark of the countdown, in the order they light up. Positions are in map px. */
export interface SparkSet {
  count: number;
  x: Float32Array;
  y: Float32Array;
  /** SPARK (a flying spark, drawn as a streak) or GLOW (light on a surface, drawn as a dot). */
  kind: Uint8Array;
  /** Brightness bucket, 0 (dim) to 3 (bright). */
  level: Uint8Array;
  /** Direction of the streak, in radians (0 = horizontal). */
  angle: Float32Array;
}

export const LEVELS = 4;

export interface SampleOptions {
  count: number;
  seed: number;
  /** Where the light spreads out from, in map px. */
  arc: { x: number; y: number };
  /** 0 = light up strictly nearest the source first, 1 = random order. */
  orderNoise: number;
}

/**
 * Scatter `count` sparks over the light map, denser where it is brighter, then order
 * them so the light spreads out from the source. Deterministic for a given map and seed.
 */
export function sampleSparks(map: LightMap, opts: SampleOptions): SparkSet {
  const { width, height, data } = map;
  const pixels = width * height;

  const cumulative = new Float64Array(pixels);
  let total = 0;
  for (let i = 0; i < pixels; i++) {
    total += data[i * 4] + data[i * 4 + 1];
    cumulative[i] = total;
  }

  const n = opts.count;
  const rand = mulberry32(opts.seed);
  const xs = new Float32Array(n);
  const ys = new Float32Array(n);
  const kinds = new Uint8Array(n);
  const levels = new Uint8Array(n);
  const angles = new Float32Array(n);
  const keys = new Float64Array(n);
  const maxDist = Math.hypot(
    Math.max(opts.arc.x, width - opts.arc.x),
    Math.max(opts.arc.y, height - opts.arc.y),
  );

  for (let k = 0; k < n; k++) {
    const u = rand() * total;
    let lo = 0;
    let hi = pixels - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cumulative[mid] <= u) lo = mid + 1;
      else hi = mid;
    }
    const red = data[lo * 4];
    const green = data[lo * 4 + 1];
    const x = (lo % width) + rand();
    const y = Math.floor(lo / width) + rand();
    xs[k] = x;
    ys[k] = y;
    kinds[k] = rand() * (red + green) < red ? SPARK : GLOW;
    levels[k] = Math.min(LEVELS - 1, Math.floor(rand() * LEVELS));
    angles[k] = ((data[lo * 4 + 2] + 0.5) / 256) * Math.PI;
    const dist = Math.hypot(x - opts.arc.x, y - opts.arc.y) / maxDist;
    keys[k] = dist * (1 - opts.orderNoise) + rand() * opts.orderNoise;
  }

  const order = new Uint32Array(n);
  for (let k = 0; k < n; k++) order[k] = k;
  order.sort((a, b) => keys[a] - keys[b] || a - b);

  const set: SparkSet = {
    count: n,
    x: new Float32Array(n),
    y: new Float32Array(n),
    kind: new Uint8Array(n),
    level: new Uint8Array(n),
    angle: new Float32Array(n),
  };
  for (let k = 0; k < n; k++) {
    const j = order[k];
    set.x[k] = xs[j];
    set.y[k] = ys[j];
    set.kind[k] = kinds[j];
    set.level[k] = levels[j];
    set.angle[k] = angles[j];
  }
  return set;
}

/** Fetch and decode the light map, with the exact bytes of the PNG (no color conversion). */
export async function loadLightMap(url: string): Promise<LightMap> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url}: ${response.status}`);
  const bitmap = await createImageBitmap(await response.blob(), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  });
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D is not available');
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: canvas.width, height: canvas.height, data };
}
