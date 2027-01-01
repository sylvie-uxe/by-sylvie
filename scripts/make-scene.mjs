// Builds public/scene.png from the pixel artwork: one grey pixel per art pixel, 500×281.
//
//   node scripts/make-scene.mjs path/to/art.svg            writes public/scene.png
//   node scripts/make-scene.mjs path/to/art.svg --preview  also writes scene-preview.png
//
// The artwork is an SVG of 2×2 squares, each filled with one colour. Colour is dropped:
// each pixel keeps only its brightness (Rec. 709 luma), so the page shows it in white.
// The SVG itself is large (about 20 MB) and stays out of the repo; scene.png is what ships.

import { PNG } from 'pngjs';
import { readFileSync, writeFileSync } from 'node:fs';

const W = 500;
const H = 281;
/** Size of one art pixel in the SVG's own units. */
const CELL = 2;

const OUT = new URL('../public/scene.png', import.meta.url);
const PREVIEW = new URL('../scene-preview.png', import.meta.url);

const input = process.argv.slice(2).find((arg) => !arg.startsWith('--'));
if (!input) {
  console.error('usage: node scripts/make-scene.mjs path/to/art.svg [--preview]');
  process.exit(1);
}

const svg = readFileSync(input, 'utf8');
const gray = new Uint8Array(W * H);
const cellPattern = /fill="rgb\((\d+),(\d+),(\d+)\)"[^>]*?d=" M ([\d.]+) ([\d.]+)/g;
let cells = 0;
for (const match of svg.matchAll(cellPattern)) {
  const [r, g, b] = match.slice(1, 4).map(Number);
  const x = Math.floor(Number(match[4]) / CELL);
  const y = Math.floor(Number(match[5]) / CELL);
  if (x >= W || y >= H) continue; // the SVG's last half-height row
  gray[y * W + x] = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
  cells++;
}
if (cells < W * H) throw new Error(`expected ${W * H} pixels, found ${cells}`);

// pngjs always takes RGBA input; colorType 0 then stores it as one grey byte per pixel.
const png = new PNG({ width: W, height: H });
for (let i = 0; i < W * H; i++) {
  png.data[i * 4] = gray[i];
  png.data[i * 4 + 1] = gray[i];
  png.data[i * 4 + 2] = gray[i];
  png.data[i * 4 + 3] = 255;
}
writeFileSync(OUT, PNG.sync.write(png, { colorType: 0, bitDepth: 8 }));

if (process.argv.includes('--preview')) {
  const S = 2;
  const out = new PNG({ width: W * S, height: H * S });
  for (let y = 0; y < H * S; y++) {
    for (let x = 0; x < W * S; x++) {
      const v = Math.max(17, gray[Math.floor(y / S) * W + Math.floor(x / S)]);
      const i = (y * W * S + x) * 4;
      out.data[i] = v;
      out.data[i + 1] = v;
      out.data[i + 2] = v;
      out.data[i + 3] = 255;
    }
  }
  writeFileSync(PREVIEW, PNG.sync.write(out));
}

const lit = gray.reduce((n, v) => n + (v > 0 ? 1 : 0), 0);
console.log(`wrote public/scene.png (${W}×${H}, ${lit} lit pixels)`);
