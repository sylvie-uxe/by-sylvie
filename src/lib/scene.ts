import { mulberry32 } from './prng';

/** A decoded light map: RGBA bytes, one grey pixel per art pixel (only red is read). */
export interface LightMap {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/**
 * Every step of the countdown, in order. Each step brightens one art pixel; a pixel
 * takes 1 to `steps` steps to reach its full brightness, like metal heating up.
 */
export interface LightSteps {
  count: number;
  width: number;
  height: number;
  /** Which pixel each step brightens: y × width + x. */
  pixel: Uint32Array;
  /** How much brightness each step adds, 0–1 (white at that opacity, added on top). */
  amount: Float32Array;
}

export interface StepOptions {
  seed: number;
  /** Where the light spreads out from, in art pixels. */
  source: { x: number; y: number };
  /** 0 = strictly nearest the source first, 1 = random order. */
  orderNoise: number;
  /** Most steps one pixel takes to reach full brightness (the brightest pixels take this many). */
  steps: number;
  /** Fade the art's edges into the surrounding darkness. */
  vignette: boolean;
  /** Brightness curve: below 1 lifts the mid-tones, so orange sparks read as white, not grey. */
  gamma: number;
}

/** Below this brightness (after the vignette) a pixel stays dark. */
const MIN_BRIGHTNESS = 0.03;

/** 1 in the middle of the art, easing to 0 toward its edges and corners. */
export function vignette(x: number, y: number, width: number, height: number): number {
  const dx = (x + 0.5) / width - 0.5;
  const dy = (y + 0.5) / height - 0.5;
  const r = Math.hypot(dx / 0.5, dy / 0.5);
  const t = Math.min(1, Math.max(0, (1.08 - r) / (1.08 - 0.7)));
  return t * t * (3 - 2 * t);
}

/** Turn the light map into the ordered list of steps. Deterministic for a given map and seed. */
export function buildSteps(map: LightMap, opts: StepOptions): LightSteps {
  const { width, height, data } = map;
  const rand = mulberry32(opts.seed);
  const maxDist = Math.hypot(
    Math.max(opts.source.x, width - opts.source.x),
    Math.max(opts.source.y, height - opts.source.y),
  );
  // Later steps of the same pixel come later, so pixels warm up gradually as the light spreads.
  const stepGap = 0.5 / opts.steps;

  const pixels: number[] = [];
  const amounts: number[] = [];
  const keys: number[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const fade = opts.vignette ? vignette(x, y, width, height) : 1;
      const brightness = (data[i * 4] / 255) ** opts.gamma * fade;
      if (brightness < MIN_BRIGHTNESS) continue;
      const n = Math.max(1, Math.ceil(brightness * opts.steps));
      const dist = Math.hypot(x + 0.5 - opts.source.x, y + 0.5 - opts.source.y) / maxDist;
      const base = dist * (1 - opts.orderNoise) + rand() * opts.orderNoise;
      for (let s = 0; s < n; s++) {
        pixels.push(i);
        amounts.push(brightness / n);
        keys.push(base + s * stepGap + rand() * stepGap * 0.5);
      }
    }
  }

  const count = pixels.length;
  const order = new Uint32Array(count);
  for (let k = 0; k < count; k++) order[k] = k;
  order.sort((a, b) => keys[a] - keys[b] || a - b);

  const steps: LightSteps = {
    count,
    width,
    height,
    pixel: new Uint32Array(count),
    amount: new Float32Array(count),
  };
  for (let k = 0; k < count; k++) {
    steps.pixel[k] = pixels[order[k]];
    steps.amount[k] = amounts[order[k]];
  }
  return steps;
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
