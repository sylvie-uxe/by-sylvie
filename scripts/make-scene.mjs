// Builds public/scene.png: the light map the sparks are sampled from.
//
//   node scripts/make-scene.mjs            writes public/scene.png
//   node scripts/make-scene.mjs --preview  also writes scene-preview.png (what the fully lit scene looks like)
//
// The map is 800×500 (16:10). Red = density of flying sparks, green = light falling on
// the welder and the table. Both are smooth fields; the page scatters individual sparks
// over them at runtime. The welder is an original drawing (SVG below), lit by the arc.

import { Resvg } from '@resvg/resvg-js';
import { PNG } from 'pngjs';
import { writeFileSync } from 'node:fs';

const W = 800;
const H = 500;
/** Where the torch meets the metal, in map px. Keep in sync with ARC in src/config.ts. */
const ARC = { x: 345, y: 382 };
/** How much of the light goes to flying sparks rather than the welder (the welder is the subject). */
const SPRAY_GAIN = 0.3;
/** The table's front edge, in map px. */
const TABLE_Y = 385;

// The welder, drawn on a 1600×1000 canvas and rendered at half size. Fill = how much
// light each part reflects (white = a lot). Facing down-left, toward the arc.
const FIGURE_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000">
  <!-- jacket: hunched back, running off the right edge -->
  <path fill="#5c5c5c" d="M1120 440 C1250 385 1430 372 1600 420 L1600 775 L985 775
    C1005 700 1030 625 1070 565 C1095 525 1105 480 1120 440 Z"/>
  <!-- shoulder blade highlight along the back -->
  <path fill="none" stroke="#7a7a7a" stroke-width="40" stroke-linecap="round"
    d="M1190 430 C1300 398 1450 395 1600 430"/>
  <!-- ponytail -->
  <path fill="#6a6a6a" d="M1112 292 C1185 272 1262 302 1305 366 C1272 352 1222 346 1166 362 Z"/>
  <!-- collar -->
  <path fill="#121212" stroke="#121212" stroke-width="14" d="M1040 505 C1090 528 1150 530 1200 505 L1238 566 L1030 588 Z"/>
  <path fill="#8a8a8a" d="M1040 505 C1090 528 1150 530 1200 505 L1238 566 L1030 588 Z"/>
  <!-- near arm (behind): hand resting on the table, holding the work piece -->
  <path fill="none" stroke="#121212" stroke-width="100" stroke-linecap="round" d="M1215 600 L1055 735"/>
  <path fill="none" stroke="#8f8f8f" stroke-width="80" stroke-linecap="round" d="M1215 600 L1055 735"/>
  <path fill="#121212" stroke="#121212" stroke-width="16" d="M990 725 C1020 708 1080 710 1100 735 C1110 752 1098 772 1070 775 L1000 775 C980 768 975 740 990 725 Z"/>
  <path fill="#c8c8c8" d="M990 725 C1020 708 1080 710 1100 735 C1110 752 1098 772 1070 775
    L1000 775 C980 768 975 740 990 725 Z"/>
  <!-- far arm: upper arm and forearm reaching to the torch -->
  <path fill="none" stroke="#121212" stroke-width="122" stroke-linecap="round" d="M1135 570 L965 700 L800 733"/>
  <path fill="none" stroke="#9a9a9a" stroke-width="100" stroke-linecap="round" d="M1135 570 L965 700"/>
  <path fill="none" stroke="#a8a8a8" stroke-width="78" stroke-linecap="round" d="M965 700 L800 733"/>
  <!-- sleeve fold at the elbow -->
  <path fill="none" stroke="#2a2a2a" stroke-width="8" d="M955 660 C975 690 980 720 970 745"/>
  <!-- torch glove -->
  <path fill="#121212" stroke="#121212" stroke-width="16" d="M702 706 C735 688 795 694 822 716 C838 738 826 767 795 773 L722 773 C700 765 690 731 702 706 Z"/>
  <path fill="#dadada" d="M702 706 C735 688 795 694 822 716 C838 738 826 767 795 773 L722 773
    C700 765 690 731 702 706 Z"/>
  <!-- torch and its cable -->
  <path fill="none" stroke="#f0f0f0" stroke-width="15" stroke-linecap="round" d="M748 722 L698 758"/>
  <path fill="none" stroke="#5a5a5a" stroke-width="10" d="M790 712 C860 650 960 640 1060 660"/>
  <!-- helmet shell, with a dark outline so it separates from the body -->
  <path fill="#121212" stroke="#121212" stroke-width="22" d="M905 300 C960 250 1060 240 1120 280 C1170 315 1185 380 1170 440 C1155 495 1110 520 1060 525 L985 540 C945 545 915 520 905 485 C890 430 885 355 905 300 Z"/>
  <path fill="#ececec" d="M905 300 C960 250 1060 240 1120 280 C1170 315 1185 380 1170 440
    C1155 495 1110 520 1060 525 L985 540 C945 545 915 520 905 485 C890 430 885 355 905 300 Z"/>
  <!-- head strap -->
  <path fill="none" stroke="#5a5a5a" stroke-width="14" d="M1000 262 C1060 300 1110 360 1130 430"/>
  <!-- visor glass: dark, with a bright reflection along its lower edge -->
  <path fill="#262626" d="M915 362 L988 346 L1003 452 L931 470 Z"/>
  <path fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round" d="M934 462 L998 446"/>
</svg>`;

function renderFigure() {
  const png = new Resvg(FIGURE_SVG, { fitTo: { mode: 'width', value: W } }).render();
  const { width, height, pixels } = png;
  if (width !== W || height !== H) throw new Error(`unexpected render size ${width}×${height}`);
  const albedo = new Float32Array(W * H);
  const alpha = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const a = pixels[i * 4 + 3] / 255;
    alpha[i] = a;
    // resvg output is premultiplied; undo it to get the surface's own brightness
    albedo[i] = a > 0 ? pixels[i * 4] / 255 / a : 0;
  }
  return { albedo, alpha };
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const gauss = (x, mu, s) => Math.exp(-(((x - mu) / s) ** 2));

/** Smooth ray texture around the arc, so the spray reads as streams rather than fog. */
function rays(phiDeg) {
  const p = (phiDeg * Math.PI) / 180;
  const t =
    Math.sin(p * 11.3) * 0.5 + Math.sin(p * 27.1 + 1.7) * 0.3 + Math.sin(p * 53.9 + 0.4) * 0.2;
  return Math.max(0, 0.5 + 0.5 * t) ** 2.2 * 1.6 + 0.08;
}

/** Density of flying sparks at offset (dx, dy) from the arc, above the table. */
function sprayAbove(dx, dy) {
  const r = Math.hypot(dx, dy);
  const phi = (Math.atan2(-dy, dx) * 180) / Math.PI; // 0 = right, 90 = up, 180 = left
  const fan =
    gauss(phi, 128, 38) + // main plume, up and to the left
    0.12 * gauss(phi, 70, 10) + // a thin jet up and to the right, toward the helmet
    0.7 * gauss(phi, 176, 5) + // sparks skidding left along the table
    0.35 * gauss(phi, 4, 5); // and a few to the right
  const radial = Math.exp(-r / 80) + 0.22 * Math.exp(-r / 230);
  const core = Math.exp(-((r / 9) ** 2)) * 3;
  return core + fan * rays(phi) * radial;
}

function buildMap() {
  const { albedo, alpha } = renderFigure();
  const spray = new Float32Array(W * H);
  const light = new Float32Array(W * H);

  const albedoAt = (x, y) => {
    const xi = Math.round(x);
    const yi = Math.round(y);
    if (xi < 0 || yi < 0 || xi >= W || yi >= H) return 0;
    const j = yi * W + xi;
    return albedo[j] * alpha[j];
  };

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const dx = x - ARC.x;
      const dy = y - ARC.y;
      const d = Math.hypot(dx, dy);
      const a = alpha[i];

      // Flying sparks: in the air above the table, plus a faint reflection on its surface.
      let s = 0;
      if (y <= TABLE_Y) s = sprayAbove(dx, dy);
      else s = 0.07 * sprayAbove(dx, -(y - TABLE_Y) * 3.2 - (TABLE_Y - ARC.y));
      spray[i] = s * SPRAY_GAIN * (1 - 0.85 * a);

      // Light on the welder: falls off with distance from the arc, brighter on edges facing it.
      let l = 0;
      if (a > 0) {
        const ux = -dx / (d || 1);
        const uy = -dy / (d || 1);
        // Rim: this pixel is brighter than its neighbour toward the arc, so it is an edge facing the light.
        const here = albedo[i] * a;
        const rim =
          clamp01(here - albedoAt(x + ux * 3, y + uy * 3)) * 0.6 +
          clamp01(here - albedoAt(x + ux * 6, y + uy * 6)) * 0.4;
        const falloff = 1 / (1 + (d / 170) ** 2);
        l = here * (0.035 + falloff * (0.3 + 1.8 * rim));
      }
      // The table top: a pool of light around the arc, squashed by perspective.
      if (y > TABLE_Y) {
        const ty = y - TABLE_Y;
        l += 0.24 / (1 + (dx / 110) ** 2 + (ty / 9) ** 2);
        if (ty < 2) l += 0.22 / (1 + (dx / 240) ** 2); // the table's lit front edge
      }
      light[i] = l;
    }
  }
  return { spray, light };
}

function toPng({ spray, light }) {
  const png = new PNG({ width: W, height: H, colorType: 2, inputHasAlpha: false });
  const data = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) {
    data[i * 3] = Math.round(clamp01(spray[i]) ** 0.9 * 255);
    data[i * 3 + 1] = Math.round(clamp01(light[i]) ** 0.9 * 255);
    data[i * 3 + 2] = 0;
  }
  png.data = data;
  return PNG.sync.write(png, {
    colorType: 2,
    inputHasAlpha: false,
    deflateLevel: 9,
    filterType: -1,
  });
}

/** Rough picture of the fully lit scene: dots scattered in proportion to the map. */
function preview({ spray, light }, count = 140000) {
  const out = new Float32Array(W * 2 * H * 2 * 3);
  const weights = new Float64Array(W * H);
  let total = 0;
  for (let i = 0; i < W * H; i++) {
    total += Math.min(1, spray[i]) + Math.min(1, light[i]);
    weights[i] = total;
  }
  let seed = 7;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let k = 0; k < count; k++) {
    const u = rand() * total;
    let lo = 0;
    let hi = W * H - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (weights[mid] < u) lo = mid + 1;
      else hi = mid;
    }
    const s = Math.min(1, spray[lo]);
    const l = Math.min(1, light[lo]);
    const warm = rand() * (s + l) < s;
    const x = Math.floor(((lo % W) + rand()) * 2);
    const y = Math.floor((Math.floor(lo / W) + rand()) * 2);
    const j = (y * W * 2 + x) * 3;
    const c = warm ? [1, 0.85, 0.6] : [1, 0.3, 0.18];
    for (let ch = 0; ch < 3; ch++) out[j + ch] += c[ch] * 0.6;
  }
  const png = new PNG({ width: W * 2, height: H * 2 });
  for (let i = 0; i < W * 2 * H * 2; i++) {
    png.data[i * 4] = Math.min(255, 17 + out[i * 3] * 255);
    png.data[i * 4 + 1] = Math.min(255, 17 + out[i * 3 + 1] * 255);
    png.data[i * 4 + 2] = Math.min(255, 17 + out[i * 3 + 2] * 255);
    png.data[i * 4 + 3] = 255;
  }
  return PNG.sync.write(png);
}

const map = buildMap();
writeFileSync(new URL('../public/scene.png', import.meta.url), toPng(map));
if (process.argv.includes('--preview')) {
  writeFileSync(new URL('../scene-preview.png', import.meta.url), preview(map));
}
console.log('wrote public/scene.png');
