// Builds public/scene.png: the light map the sparks are sampled from.
//
//   node scripts/make-scene.mjs            writes public/scene.png
//   node scripts/make-scene.mjs --preview  also writes scene-preview.png (what the fully lit scene looks like)
//
// Source: scripts/reference.png (the reference photo), turned to black and white.
// The map is 800×450 (16:9):
//   red   = flying sparks: fine bright detail (the photo minus a blurred copy of itself)
//   green = glow: the soft light of smoke and lit surfaces (the blurred copy)
//   blue  = the direction of the streaks at that point, 0–255 for 0–180°, so each spark
//           on the page is drawn along the same line as the sparks in the photo.

import { PNG } from 'pngjs';
import { readFileSync, writeFileSync } from 'node:fs';

const W = 800;
const H = 450;

const SOURCE = new URL('./reference.png', import.meta.url);
const OUT = new URL('../public/scene.png', import.meta.url);
const PREVIEW = new URL('../scene-preview.png', import.meta.url);

/** Luminance below this is treated as black (the photo's shadows are not pure black). */
const BLACK_POINT = 0.07;
/** How much of the light goes to sparks vs glow. Sparks dominate, so they read as crisp streaks. */
const SPARK_GAIN = 4.5;
const GLOW_GAIN = 0.28;

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** Read the photo and scale it to W×H by area averaging, as luminance 0–1. */
function loadLuminance() {
  const src = PNG.sync.read(readFileSync(SOURCE));
  const lum = new Float32Array(W * H);
  const sx = src.width / W;
  const sy = src.height / H;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let sum = 0;
      let n = 0;
      for (let yy = Math.floor(y * sy); yy < Math.ceil((y + 1) * sy); yy++) {
        for (let xx = Math.floor(x * sx); xx < Math.ceil((x + 1) * sx); xx++) {
          const i = (yy * src.width + xx) * 4;
          // Rec. 709 luma on the sRGB values: colour is dropped, only brightness kept.
          sum += (0.2126 * src.data[i] + 0.7152 * src.data[i + 1] + 0.0722 * src.data[i + 2]) / 255;
          n++;
        }
      }
      lum[y * W + x] = clamp01((sum / n - BLACK_POINT) / (1 - BLACK_POINT));
    }
  }
  return lum;
}

/** Separable Gaussian blur. */
function blur(src, sigma) {
  const radius = Math.ceil(sigma * 3);
  const kernel = [];
  let total = 0;
  for (let k = -radius; k <= radius; k++) {
    const v = Math.exp(-(k * k) / (2 * sigma * sigma));
    kernel.push(v);
    total += v;
  }
  for (let k = 0; k < kernel.length; k++) kernel[k] /= total;
  const tmp = new Float32Array(W * H);
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let s = 0;
      for (let k = -radius; k <= radius; k++) {
        const xx = Math.min(W - 1, Math.max(0, x + k));
        s += src[y * W + xx] * kernel[k + radius];
      }
      tmp[y * W + x] = s;
    }
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let s = 0;
      for (let k = -radius; k <= radius; k++) {
        const yy = Math.min(H - 1, Math.max(0, y + k));
        s += tmp[yy * W + x] * kernel[k + radius];
      }
      out[y * W + x] = s;
    }
  }
  return out;
}

/** Local streak direction from the structure tensor: along the lines, not across them. */
function orientation(lum) {
  const jxx = new Float32Array(W * H);
  const jyy = new Float32Array(W * H);
  const jxy = new Float32Array(W * H);
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      const gx = (lum[i + 1] - lum[i - 1]) / 2;
      const gy = (lum[i + W] - lum[i - W]) / 2;
      jxx[i] = gx * gx;
      jyy[i] = gy * gy;
      jxy[i] = gx * gy;
    }
  }
  const sxx = blur(jxx, 2.5);
  const syy = blur(jyy, 2.5);
  const sxy = blur(jxy, 2.5);
  const angle = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    // Dominant gradient direction, turned 90°: the direction the streak runs.
    const across = 0.5 * Math.atan2(2 * sxy[i], sxx[i] - syy[i]);
    const along = across + Math.PI / 2;
    angle[i] = ((along % Math.PI) + Math.PI) % Math.PI;
  }
  return angle;
}

function buildMap() {
  const lum = loadLuminance();
  // A tight blur for spark detection (so sparks land on the photo's own streaks),
  // a wide one for the glow of smoke and lit surfaces.
  const near = blur(lum, 1.6);
  const soft = blur(lum, 6);
  const angle = orientation(lum);
  const spark = new Float32Array(W * H);
  const glow = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const detail = Math.max(0, lum[i] - near[i]) + 0.15 * Math.max(0, near[i] - soft[i]);
    // Square roots flatten the peaks, so the brightest areas don't pile up into solid white.
    spark[i] = clamp01(Math.sqrt(clamp01(detail * SPARK_GAIN * (0.3 + lum[i]))) * 0.8);
    glow[i] = clamp01(Math.sqrt(clamp01(soft[i] ** 1.6 * GLOW_GAIN + lum[i] ** 2.5 * 0.22)) * 0.35);
  }
  return { spark, glow, angle };
}

function toPng({ spark, glow, angle }) {
  const png = new PNG({ width: W, height: H, colorType: 2, inputHasAlpha: false });
  const data = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) {
    data[i * 3] = Math.round(spark[i] * 255);
    data[i * 3 + 1] = Math.round(glow[i] * 255);
    data[i * 3 + 2] = Math.min(255, Math.floor((angle[i] / Math.PI) * 256));
  }
  png.data = data;
  return PNG.sync.write(png, { colorType: 2, inputHasAlpha: false, deflateLevel: 9 });
}

/** Rough picture of the fully lit scene: sparks as short white streaks, glow as dots. */
function preview({ spark, glow, angle }, count = 150000) {
  const S = 2;
  const out = new Float32Array(W * S * H * S);
  const cumulative = new Float64Array(W * H);
  let total = 0;
  for (let i = 0; i < W * H; i++) {
    total += spark[i] + glow[i];
    cumulative[i] = total;
  }
  let seed = 7;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const plot = (x, y, v) => {
    const xi = Math.round(x);
    const yi = Math.round(y);
    if (xi >= 0 && yi >= 0 && xi < W * S && yi < H * S) out[yi * W * S + xi] += v;
  };
  for (let k = 0; k < count; k++) {
    const u = rand() * total;
    let lo = 0;
    let hi = W * H - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cumulative[mid] <= u) lo = mid + 1;
      else hi = mid;
    }
    const x = ((lo % W) + rand()) * S;
    const y = (Math.floor(lo / W) + rand()) * S;
    if (rand() * (spark[lo] + glow[lo]) < spark[lo]) {
      const a = angle[lo];
      for (let t = -3; t <= 3; t++) plot(x + Math.cos(a) * t, y + Math.sin(a) * t, 0.35);
    } else {
      plot(x, y, 0.3);
    }
  }
  const png = new PNG({ width: W * S, height: H * S });
  for (let i = 0; i < W * S * H * S; i++) {
    const v = Math.min(255, 17 + out[i] * 255);
    png.data[i * 4] = v;
    png.data[i * 4 + 1] = v;
    png.data[i * 4 + 2] = v;
    png.data[i * 4 + 3] = 255;
  }
  return PNG.sync.write(png);
}

const map = buildMap();
writeFileSync(OUT, toPng(map));
if (process.argv.includes('--preview')) writeFileSync(PREVIEW, preview(map));
console.log('wrote public/scene.png');
